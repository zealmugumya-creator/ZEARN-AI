/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Owner-scoped durable file identity and explicit context association store.
 */

import { createHash, randomUUID } from 'node:crypto';

export const FILE_OWNER_QUOTA_BYTES = 100 * 1024 * 1024;
export const FILE_CONTEXT_TYPES = new Set(['conversation', 'project', 'task', 'notebook', 'knowledge_library']);

const MIME_BY_KIND = Object.freeze({
  text: 'text/plain; charset=utf-8',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'legacy-doc': 'application/msword',
  archive: 'application/zip',
});

export function hashFileContent(content) {
  if (!Buffer.isBuffer(content)) throw new TypeError('File content must be a Buffer.');
  return createHash('sha256').update(content).digest('hex');
}

export async function persistFileBatch({ pool, ownerKey, files, quotaBytes = FILE_OWNER_QUOTA_BYTES, idFactory = randomUUID }) {
  if (!pool || typeof pool.connect !== 'function') return { persisted: false, files: [] };
  if (typeof ownerKey !== 'string' || !ownerKey.trim() || ownerKey === 'anonymous') {
    const error = new Error('A verified file owner is required.');
    error.statusCode = 401;
    throw error;
  }
  if (!Array.isArray(files) || !files.length || files.length > 10) {
    const error = new Error('Upload batch must contain between 1 and 10 files.');
    error.statusCode = 400;
    throw error;
  }
  const prepared = files.map(({ buffer, processed }) => {
    if (!Buffer.isBuffer(buffer) || buffer.length < 1 || buffer.length > 12 * 1024 * 1024) {
      const error = new Error('Each stored file must be 12 MiB or smaller.');
      error.statusCode = 413;
      throw error;
    }
    const kind = processed?.kind;
    if (!MIME_BY_KIND[kind] || typeof processed?.status !== 'string') {
      const error = new Error('This upload has no supported file-processing result.');
      error.statusCode = 415;
      throw error;
    }
    return {
      id: idFactory(), hash: hashFileContent(buffer), buffer, processed, kind,
      filename: String(processed.filename || 'file').slice(0, 240),
      mime: MIME_BY_KIND[kind],
    };
  });
  const batchBytes = prepared.reduce((sum, item) => sum + item.buffer.length, 0);
  if (batchBytes > 24 * 1024 * 1024) {
    const error = new Error('Combined files exceed the 24 MiB batch limit.');
    error.statusCode = 413;
    throw error;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [ownerKey]);
    const usedResult = await client.query(
      'SELECT COALESCE(SUM(size_bytes),0)::bigint AS used_bytes FROM public.zearn_files WHERE owner_key=$1',
      [ownerKey],
    );
    let used = Number(usedResult.rows[0]?.used_bytes || 0);
    const seen = new Map();
    const results = [];
    for (const item of prepared) {
      const duplicateInBatch = seen.get(item.hash);
      if (duplicateInBatch) {
        results.push({ ...duplicateInBatch, filename: item.filename, reused: true });
        continue;
      }
      const existing = await client.query(
        'SELECT id FROM public.zearn_files WHERE owner_key=$1 AND sha256=$2',
        [ownerKey, item.hash],
      );
      if (existing.rowCount) {
        const file = { fileId: existing.rows[0].id, filename: item.filename, reused: true };
        seen.set(item.hash, file);
        results.push(file);
        continue;
      }
      if (used + item.buffer.length > quotaBytes) {
        const error = new Error('Your stored-file quota is full. Delete files you no longer need and try again.');
        error.statusCode = 413;
        throw error;
      }
      const inserted = await client.query(
        `INSERT INTO public.zearn_files
           (id, owner_key, sha256, original_name, detected_kind, media_type, size_bytes, content, processing_status, processing_metadata)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)
         RETURNING id`,
        [item.id, ownerKey, item.hash, item.filename, item.kind, item.mime, item.buffer.length, item.buffer,
          item.processed.status, JSON.stringify({ warnings: item.processed.warnings || [], ...(item.processed.metadata || {}) })],
      );
      const fileId = inserted.rows[0].id;
      const processor = item.processed.processor || `unsupported-${item.kind}`;
      await client.query(
        `INSERT INTO public.zearn_file_extractions
           (id, file_id, owner_key, processor, status, extracted_text, metadata)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
        [idFactory(), fileId, ownerKey, processor, item.processed.status,
          String(item.processed.text || '').slice(0, 120000), JSON.stringify({
            entries: item.processed.entries || [],
            warnings: item.processed.warnings || [],
            ...(item.processed.metadata || {}),
          })],
      );
      const file = { fileId, filename: item.filename, reused: false };
      seen.set(item.hash, file);
      results.push(file);
      used += item.buffer.length;
    }
    await client.query('COMMIT');
    return { persisted: true, files: results };
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    throw error;
  } finally {
    client.release();
  }
}

async function verifyContext(client, ownerKey, contextType, contextId) {
  if (!FILE_CONTEXT_TYPES.has(contextType) || typeof contextId !== 'string' || !contextId.trim() || contextId.length > 160) {
    const error = new Error('A valid file context is required.');
    error.statusCode = 400;
    throw error;
  }
  if (contextType === 'conversation') {
    const result = await client.query('SELECT 1 FROM public.conversations WHERE id=$1 AND session_id=$2', [contextId, ownerKey]);
    if (!result.rowCount) return false;
  } else if (contextType === 'project') {
    const result = await client.query('SELECT 1 FROM public.zearn_projects WHERE id=$1 AND owner_key=$2', [contextId, ownerKey]);
    if (!result.rowCount) return false;
  } else if (contextType === 'task') {
    const result = await client.query(
      `SELECT 1 FROM public.zearn_tasks t JOIN public.zearn_projects p
         ON p.id=t.project_id AND p.owner_key=t.owner_key
       WHERE t.id=$1 AND t.owner_key=$2`, [contextId, ownerKey],
    );
    if (!result.rowCount) return false;
  } else if (contextType === 'knowledge_library' && contextId !== 'personal') {
    return false;
  }
  return true;
}

export async function associateFiles({ pool, ownerKey, fileIds, contextType, contextId }) {
  if (!pool || typeof pool.connect !== 'function') throw new Error('File storage is unavailable.');
  if (!Array.isArray(fileIds) || !fileIds.length || fileIds.length > 10
      || fileIds.some(file => !file || typeof file.fileId !== 'string')) {
    const error = new Error('File association must contain 1 to 10 valid file references.');
    error.statusCode = 400;
    throw error;
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const contextExists = await verifyContext(client, ownerKey, contextType, contextId);
    if (!contextExists) {
      await client.query('ROLLBACK');
      return { ok: false, notFound: true };
    }
    const purpose = contextType === 'project' ? 'project_file'
      : contextType === 'notebook' ? 'notebook_source'
      : contextType === 'knowledge_library' ? 'knowledge_source' : 'attachment';
    const associatedFiles = [];
    for (const ref of fileIds) {
      const exists = await client.query('SELECT 1 FROM public.zearn_files WHERE id=$1 AND owner_key=$2 FOR UPDATE', [ref.fileId, ownerKey]);
      if (!exists.rowCount) {
        await client.query('ROLLBACK');
        return { ok: false, notFound: true };
      }
      const safePath = ref.relativePath == null ? null : String(ref.relativePath).replaceAll('\\', '/');
      if (safePath && (safePath.startsWith('/') || /^[a-z]:/i.test(safePath)
          || safePath.split('/').some(part => !part || part === '.' || part === '..'))) {
        const error = new Error('File association path is unsafe.');
        error.statusCode = 400;
        throw error;
      }
      const associated = await client.query(
        `INSERT INTO public.zearn_file_associations
           (id, file_id, owner_key, context_type, context_id, relative_path, purpose)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [randomUUID(), ref.fileId, ownerKey, contextType, contextId, safePath, purpose],
      );
      await client.query('UPDATE public.zearn_files SET expires_at=NULL WHERE id=$1 AND owner_key=$2', [ref.fileId, ownerKey]);
      associatedFiles.push({ fileId: ref.fileId, reused: associated.rowCount === 0, relativePath: safePath });
    }
    await client.query('COMMIT');
    return { ok: true, contextType, contextId, files: associatedFiles };
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    throw error;
  } finally {
    client.release();
  }
}

export async function associateFile({ pool, ownerKey, fileId, contextType, contextId, relativePath = null }) {
  const result = await associateFiles({
    pool, ownerKey, fileIds: [{ fileId, relativePath }], contextType, contextId,
  });
  if (!result.ok) return result;
  return { ok: true, reused: result.files[0].reused, contextType, contextId, relativePath: result.files[0].relativePath };
}

export async function getFileInContext({ query, ownerKey, fileId, contextType, contextId, relativePath = null }) {
  const result = await query(
    `SELECT f.id, f.original_name, f.detected_kind, f.media_type, f.size_bytes,
            f.processing_status, f.processing_metadata, e.extracted_text, e.metadata AS extraction_metadata,
            a.relative_path, a.purpose
     FROM public.zearn_files f
     JOIN public.zearn_file_associations a ON a.file_id=f.id AND a.owner_key=f.owner_key
     LEFT JOIN LATERAL (
       SELECT extracted_text, metadata FROM public.zearn_file_extractions
       WHERE file_id=f.id AND owner_key=f.owner_key ORDER BY created_at DESC LIMIT 1
     ) e ON TRUE
     WHERE f.id=$1 AND f.owner_key=$2 AND a.context_type=$3 AND a.context_id=$4
       AND ($5::text IS NULL OR a.relative_path=$5)
       AND (f.expires_at IS NULL OR f.expires_at>NOW())
     LIMIT 1`,
    [fileId, ownerKey, contextType, contextId, relativePath],
  );
  return result.rows[0] || null;
}

export async function deleteOwnedFile({ query, ownerKey, fileId }) {
  const result = await query('DELETE FROM public.zearn_files WHERE id=$1 AND owner_key=$2 RETURNING id', [fileId, ownerKey]);
  return result.rowCount > 0;
}


/** Postgres undefined_table / undefined_column: the file-intelligence migration is not applied yet. */
export function isMissingFileSchemaError(error) {
  return error?.code === '42P01' || error?.code === '42703';
}

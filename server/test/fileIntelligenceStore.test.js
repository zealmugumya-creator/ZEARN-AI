/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { associateFile, hashFileContent, persistFileBatch } from '../fileIntelligenceStore.js';

function fakePool() {
  const files = new Map();
  const associations = new Set();
  const extractions = [];
  const client = {
    async query(sql, params = []) {
      if (/^BEGIN|^COMMIT|^ROLLBACK|pg_advisory_xact_lock/.test(sql.trim())) return { rowCount: 1, rows: [] };
      if (sql.includes('SUM(size_bytes)')) return { rowCount: 1, rows: [{ used_bytes: [...files.values()].filter(file => file.owner === params[0]).reduce((sum, file) => sum + file.size, 0) }] };
      if (sql.includes('SELECT id FROM public.zearn_files WHERE owner_key=$1 AND sha256=$2')) {
        const value = files.get(`${params[0]}:${params[1]}`);
        return { rowCount: value ? 1 : 0, rows: value ? [{ id: value.id }] : [] };
      }
      if (sql.includes('INSERT INTO public.zearn_files')) {
        const [id, owner, hash, name, kind, media, size, content, status] = params;
        files.set(`${owner}:${hash}`, { id, owner, hash, name, kind, media, size, content, status });
        return { rowCount: 1, rows: [{ id }] };
      }
      if (sql.includes('INSERT INTO public.zearn_file_extractions')) {
        extractions.push({ params });
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes('SELECT 1 FROM public.zearn_files WHERE id=$1 AND owner_key=$2')) {
        const found = [...files.values()].some(file => file.id === params[0] && file.owner === params[1]);
        return { rowCount: found ? 1 : 0, rows: found ? [{ '?column?': 1 }] : [] };
      }
      if (sql.includes('SELECT 1 FROM public.conversations')) {
        return { rowCount: params[0] === 'conversation-1' && params[1] === 'owner-1' ? 1 : 0, rows: [] };
      }
      if (sql.includes('INSERT INTO public.zearn_file_associations')) {
        const key = params.slice(1, 6).join(':');
        if (associations.has(key)) return { rowCount: 0, rows: [] };
        associations.add(key);
        return { rowCount: 1, rows: [{ id: params[0] }] };
      }
      if (sql.includes('UPDATE public.zearn_files SET expires_at=NULL')) return { rowCount: 1, rows: [] };
      throw new Error(`Unexpected query: ${sql}`);
    },
    release() {},
  };
  return { files, associations, extractions, connect: async () => client };
}

function textFile(filename, content) {
  const buffer = Buffer.from(content);
  return { buffer, processed: { filename, kind: 'text', status: 'ready', processor: 'utf8-text-v1', text: content, warnings: [] } };
}

test('stores a file with owner-scoped content hash and reuses a duplicate for the same owner', async () => {
  const pool = fakePool();
  const first = textFile('a.txt', 'repeatable content');
  const firstResult = await persistFileBatch({ pool, ownerKey: 'owner-1', files: [first], idFactory: () => 'file-1' });
  const duplicate = textFile('renamed.txt', 'repeatable content');
  const duplicateResult = await persistFileBatch({ pool, ownerKey: 'owner-1', files: [duplicate], idFactory: () => 'file-2' });
  assert.equal(firstResult.files[0].fileId, 'file-1');
  assert.equal(duplicateResult.files[0].fileId, 'file-1');
  assert.equal(duplicateResult.files[0].reused, true);
  assert.equal(pool.files.size, 1);
  assert.equal(hashFileContent(first.buffer).length, 64);
  assert.equal(pool.extractions.length, 1);
});

test('does not deduplicate identical content across owners and enforces the owner quota', async () => {
  const pool = fakePool();
  const file = textFile('a.txt', 'private per owner');
  await persistFileBatch({ pool, ownerKey: 'owner-1', files: [file], idFactory: () => 'file-1' });
  await persistFileBatch({ pool, ownerKey: 'owner-2', files: [file], idFactory: () => 'file-2' });
  assert.equal(pool.files.size, 2);
  await assert.rejects(
    persistFileBatch({ pool, ownerKey: 'owner-3', files: [textFile('large.txt', 'too much')], quotaBytes: 2 }),
    /quota is full/,
  );
});

test('context association requires the owner and a context record before reuse', async () => {
  const pool = fakePool();
  await persistFileBatch({ pool, ownerKey: 'owner-1', files: [textFile('a.txt', 'scoped')], idFactory: () => 'file-1' });
  const association = await associateFile({ pool, ownerKey: 'owner-1', fileId: 'file-1', contextType: 'conversation', contextId: 'conversation-1' });
  assert.equal(association.ok, true);
  const wrongOwner = await associateFile({ pool, ownerKey: 'owner-2', fileId: 'file-1', contextType: 'conversation', contextId: 'conversation-1' });
  assert.deepEqual(wrongOwner, { ok: false, notFound: true });
  const wrongConversation = await associateFile({ pool, ownerKey: 'owner-1', fileId: 'file-1', contextType: 'conversation', contextId: 'another-conversation' });
  assert.deepEqual(wrongConversation, { ok: false, notFound: true });
});


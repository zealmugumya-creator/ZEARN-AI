/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Owner-scoped durable project artifacts stored in PostgreSQL.
 */

const MAX_ARTIFACT_BYTES = 6 * 1024 * 1024;

export async function saveArtifact({ query, id, ownerKey, projectId = null, filename, format, content }) {
  if (!Buffer.isBuffer(content) || content.length === 0 || content.length > MAX_ARTIFACT_BYTES) {
    return { ok: false, error: 'Artifact must be a non-empty file of 6 MB or less.' };
  }
  if (typeof filename !== 'string' || !/^[a-zA-Z0-9_.-]{1,180}$/.test(filename)) {
    return { ok: false, error: 'Artifact filename is invalid.' };
  }
  if (!['zip'].includes(format)) return { ok: false, error: 'Artifact format is not supported for durable storage.' };

  const result = await query(
    `INSERT INTO zearn_artifacts (id, owner_key, project_id, filename, format, size_bytes, content)
     SELECT $1, $2, $3, $4, $5, $6, $7
     WHERE $3::text IS NULL OR EXISTS (
       SELECT 1 FROM zearn_projects WHERE id=$3 AND owner_key=$2
     )
     RETURNING id, project_id, filename, format, size_bytes, created_at`,
    [id, ownerKey, projectId, filename, format, content.length, content]
  );
  return result.rowCount ? { ok: true, artifact: result.rows[0] } : { ok: false, notFound: true };
}

export async function listArtifacts({ query, ownerKey, projectId = null }) {
  const result = await query(
    `SELECT a.id, a.project_id, a.filename, a.format, a.size_bytes, a.created_at
     FROM zearn_artifacts a
     WHERE a.owner_key=$1 AND ($2::text IS NULL OR a.project_id=$2)
     ORDER BY a.created_at DESC LIMIT 100`,
    [ownerKey, projectId]
  );
  return result.rows;
}

export async function getArtifact({ query, ownerKey, artifactId }) {
  const result = await query(
    `SELECT id, project_id, filename, format, size_bytes, content, created_at
     FROM zearn_artifacts WHERE id=$1 AND owner_key=$2`,
    [artifactId, ownerKey]
  );
  return result.rows[0] || null;
}

export async function deleteArtifact({ query, ownerKey, artifactId }) {
  const result = await query(
    'DELETE FROM zearn_artifacts WHERE id=$1 AND owner_key=$2 RETURNING id',
    [artifactId, ownerKey]
  );
  return result.rowCount > 0;
}

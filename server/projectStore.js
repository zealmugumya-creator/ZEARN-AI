/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

export function validateProjectInput({ name, description = '' } = {}) {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
    return { ok: false, error: 'Project name must be between 1 and 100 characters.' };
  }
  if (typeof description !== 'string' || description.length > 4000) {
    return { ok: false, error: 'Project description must be 4,000 characters or fewer.' };
  }
  return { ok: true, name: name.trim(), description: description.trim() };
}

export async function createProject({ query, ownerKey, id, name, description }) {
  const result = validateProjectInput({ name, description });
  if (!result.ok) return result;
  const created = await query(
    `INSERT INTO zearn_projects (id, owner_key, name, description)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, description, created_at, updated_at`,
    [id, ownerKey, result.name, result.description]
  );
  return { ok: true, project: created.rows[0] };
}

export async function listProjects({ query, ownerKey }) {
  const result = await query(
    `SELECT p.id, p.name, p.description, p.created_at, p.updated_at,
            COUNT(c.id)::int AS conversation_count
     FROM zearn_projects p
     LEFT JOIN conversations c ON c.project_id=p.id AND c.session_id=p.owner_key
     WHERE p.owner_key=$1
     GROUP BY p.id
     ORDER BY p.updated_at DESC, p.name ASC
     LIMIT 100`,
    [ownerKey]
  );
  return result.rows;
}

export async function getProject({ query, ownerKey, projectId }) {
  const result = await query(
    `SELECT id, name, description, created_at, updated_at
     FROM zearn_projects WHERE id=$1 AND owner_key=$2`,
    [projectId, ownerKey]
  );
  return result.rows[0] || null;
}

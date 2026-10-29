/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

const TASK_STATUSES = new Set(['todo', 'in_progress', 'blocked', 'done']);
const TASK_PRIORITIES = new Set(['low', 'normal', 'high']);

export function validateTaskInput({ title, description = '', priority = 'normal' } = {}) {
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 180) {
    return { ok: false, error: 'Task title must be between 1 and 180 characters.' };
  }
  if (typeof description !== 'string' || description.length > 4000) {
    return { ok: false, error: 'Task description must be 4,000 characters or fewer.' };
  }
  if (!TASK_PRIORITIES.has(priority)) return { ok: false, error: 'Task priority is invalid.' };
  return { ok: true, title: title.trim(), description: description.trim(), priority };
}

export async function createTask({ query, ownerKey, projectId, id, input }) {
  const valid = validateTaskInput(input);
  if (!valid.ok) return valid;
  const result = await query(
    `INSERT INTO zearn_tasks (id, owner_key, project_id, title, description, priority)
     SELECT $1, $2, $3, $4, $5, $6
     WHERE EXISTS (
       SELECT 1 FROM zearn_projects WHERE id=$3 AND owner_key=$2
     )
     RETURNING id, project_id, title, description, status, priority, created_at, updated_at`,
    [id, ownerKey, projectId, valid.title, valid.description, valid.priority]
  );
  return result.rowCount ? { ok: true, task: result.rows[0] } : { ok: false, notFound: true };
}

export async function listProjectTasks({ query, ownerKey, projectId }) {
  const result = await query(
    `SELECT t.id, t.project_id, t.title, t.description, t.status, t.priority, t.created_at, t.updated_at
     FROM zearn_tasks t
     JOIN zearn_projects p ON p.id=t.project_id AND p.owner_key=t.owner_key
     WHERE t.owner_key=$1 AND t.project_id=$2
     ORDER BY CASE t.status WHEN 'in_progress' THEN 0 WHEN 'todo' THEN 1 WHEN 'blocked' THEN 2 ELSE 3 END,
              CASE t.priority WHEN 'high' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END,
              t.updated_at DESC
     LIMIT 200`,
    [ownerKey, projectId]
  );
  return result.rows;
}

export async function updateProjectTask({ query, ownerKey, projectId, taskId, patch }) {
  if (!patch || Object.keys(patch).length !== 1 || !TASK_STATUSES.has(patch.status)) {
    return { ok: false, error: 'A valid task status is required.' };
  }
  const result = await query(
    `UPDATE zearn_tasks t SET status=$4, updated_at=NOW()
     FROM zearn_projects p
     WHERE t.id=$1 AND t.owner_key=$2 AND t.project_id=$3
       AND p.id=t.project_id AND p.owner_key=$2
     RETURNING t.id, t.project_id, t.title, t.description, t.status, t.priority, t.created_at, t.updated_at`,
    [taskId, ownerKey, projectId, patch.status]
  );
  return result.rowCount ? { ok: true, task: result.rows[0] } : { ok: false, notFound: true };
}

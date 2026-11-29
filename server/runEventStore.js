/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Owner-scoped, redacted records of ZEARN task and tool activity.
 * Deliberately stores no prompts, files, tool inputs, model outputs, or secrets.
 */

const EVENT_TYPES = new Set([
  'run.started', 'run.completed', 'run.failed', 'run.cancelled',
  'tool.started', 'tool.completed', 'tool.failed', 'tool.denied', 'policy.changed',
]);
const ACTORS = new Set(['user', 'executive', 'system', 'mcp', 'brain', 'admin']);
const STATUSES = new Set(['running', 'succeeded', 'failed', 'cancelled', 'denied']);
const SAFE_METADATA_KEYS = new Set(['surface', 'tool', 'provider', 'reasonCode']);

function boundedToken(value, max = 100) {
  if (typeof value !== 'string') return null;
  const clean = value.trim();
  return clean && clean.length <= max && /^[a-zA-Z0-9_.:/-]+$/.test(clean) ? clean : null;
}

export function redactRunMetadata(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const result = {};
  for (const key of SAFE_METADATA_KEYS) {
    const token = boundedToken(value[key], key === 'tool' ? 120 : 100);
    if (token) result[key] = token;
  }
  return result;
}

export async function appendRunEvent({
  query, taskId, ownerKey, scopeType = 'task', scopeId, type, actor = 'system', status, metadata = {},
} = {}) {
  if (typeof query !== 'function') throw new TypeError('Run events need a database query function.');
  if (!boundedToken(taskId, 160)) throw new TypeError('Run events need a valid task ID.');
  if (typeof ownerKey !== 'string' || !ownerKey.trim() || ownerKey.length > 240) throw new TypeError('Run events need an owner key.');
  if (!boundedToken(scopeType, 40) || !boundedToken(scopeId, 240)) throw new TypeError('Run events need a valid scope.');
  if (!EVENT_TYPES.has(type)) throw new TypeError('Unsupported run event type.');
  if (!ACTORS.has(actor)) throw new TypeError('Unsupported run event actor.');
  if (!STATUSES.has(status)) throw new TypeError('Unsupported run event status.');

  const safeMetadata = redactRunMetadata(metadata);
  const result = await query(
    `INSERT INTO run_events (task_id, owner_key, scope_type, scope_id, event_type, actor, status, metadata)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)
     RETURNING event_sequence, task_id, scope_type, scope_id, event_type, actor, status, metadata, created_at`,
    [taskId, ownerKey.trim(), scopeType, scopeId, type, actor, status, JSON.stringify(safeMetadata)],
  );
  return result.rows?.[0] ?? null;
}

export async function listRunEvents({ query, ownerKey, taskId, limit = 100, newestFirst = false } = {}) {
  if (typeof query !== 'function') throw new TypeError('Run events need a database query function.');
  if (typeof ownerKey !== 'string' || !ownerKey.trim()) throw new TypeError('Run events need an owner key.');
  const safeLimit = Math.max(1, Math.min(250, Math.trunc(Number(limit) || 100)));
  const order = newestFirst === true ? 'DESC' : 'ASC';
  if (taskId != null && !boundedToken(taskId, 160)) throw new TypeError('Invalid task ID.');
  const result = taskId == null
    ? await query(
      `SELECT event_sequence, task_id, scope_type, scope_id, event_type, actor, status, metadata, created_at
       FROM run_events WHERE owner_key=$1 ORDER BY event_sequence ${order} LIMIT $2`,
      [ownerKey.trim(), safeLimit],
    )
    : await query(
      `SELECT event_sequence, task_id, scope_type, scope_id, event_type, actor, status, metadata, created_at
       FROM run_events WHERE owner_key=$1 AND task_id=$2 ORDER BY event_sequence ${order} LIMIT $3`,
      [ownerKey.trim(), taskId, safeLimit],
    );
  return result.rows ?? [];
}

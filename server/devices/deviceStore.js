/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Device persistence. `query(sql, params)` is injected (same convention as
 * projectRunStore) and must return `{ rows }`.
 *
 * Concurrency rules, all enforced in SQL rather than in JavaScript:
 *   - a pairing code is redeemed by one guarded UPDATE, so it works once;
 *   - a task is claimed by UPDATE ... FOR UPDATE SKIP LOCKED, so two pollers
 *     can never both receive it;
 *   - events are unique on (task_id, event_id) and every status change is a
 *     guarded UPDATE, so a replayed event changes nothing.
 */

import { redactProjectRunText } from '../projectRunStore.js';
import {
  ACTIVE_STATUSES, CAPABILITIES, EVENT_EFFECTS, EVENT_TYPES, LEASE_SECONDS,
  APPROVAL_TTL_SECONDS, MAX_EVENT_BYTES, MAX_EVENTS_PER_TASK, MAX_OPEN_TASKS_PER_DEVICE, OPEN_STATUSES,
  PLATFORMS, computeActionHash, decide, isUuid, validateTaskRequest,
} from './devicePolicy.js';
import { checkCommand } from './commandPolicy.js';
import {
  formatPairingCode, generatePairingCode, newRefreshSecret, normalizePairingCode,
  sha256Hex, verifyRefreshSecret,
} from './deviceCrypto.js';

const PUBLIC_DEVICE_COLUMNS = `id, owner_key, name, platform, app_version, capabilities, status,
  created_at, last_seen_at, revoked_at, revoked_reason`;

const TASK_COLUMNS = `id, owner_key, device_id, kind, capability, level, payload, action_hash, status,
  retry_safe, created_by, created_at, claimed_at, lease_expires_at, completed_at,
  cancel_requested_at, result, failure_reason`;

export async function writeAudit({ query, ownerKey, deviceId = null, taskId = null, action, detail = {}, logger = console }) {
  try {
    await query(
      `INSERT INTO public.zearn_device_audit (owner_key, device_id, task_id, action, detail)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [ownerKey, deviceId, taskId, action, JSON.stringify(detail)],
    );
  } catch (error) {
    // Auditing must never take the action down with it, but a silent gap in an
    // audit trail is worse than noise, so say so.
    logger.error('[Devices] audit write failed:', action, error.message);
  }
}

// ── Pairing ──────────────────────────────────────────────────────────

export async function createPairingCode({ query, ownerKey, ttlSeconds = 600, maxActive = 3 }) {
  const active = await query(
    `SELECT COUNT(*)::int AS n FROM public.zearn_device_pairing_codes
     WHERE owner_key=$1 AND used_at IS NULL AND expires_at > NOW()`,
    [ownerKey],
  );
  if (active.rows[0].n >= maxActive) return { ok: false, error: 'too_many_active_codes' };
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const raw = generatePairingCode();
    try {
      const inserted = await query(
        `INSERT INTO public.zearn_device_pairing_codes (owner_key, code_hash, expires_at)
         VALUES ($1, $2, NOW() + make_interval(secs => $3::int))
         RETURNING expires_at`,
        [ownerKey, sha256Hex(raw), ttlSeconds],
      );
      await writeAudit({ query, ownerKey, action: 'pairing.code_created' });
      return { ok: true, code: formatPairingCode(raw), expiresAt: inserted.rows[0].expires_at };
    } catch (error) {
      if (error.code !== '23505') throw error; // unique collision: draw another code
    }
  }
  return { ok: false, error: 'could_not_generate_code' };
}

function sanitizeCapabilities(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter(item => typeof item === 'string' && /^[a-z0-9._-]{1,40}$/.test(item)))].slice(0, 32);
}

export async function redeemPairingCode({ query, code, name, platform, appVersion, capabilities }) {
  const normalized = normalizePairingCode(code);
  const cleanName = typeof name === 'string' ? name.trim().slice(0, 80) : '';
  if (!normalized) return { ok: false, error: 'invalid_or_expired_code' };
  if (!cleanName) return { ok: false, error: 'device_name_required' };
  if (!PLATFORMS.includes(platform)) return { ok: false, error: 'invalid_platform' };

  // One statement: the code is consumed if and only if it is valid right now.
  const claimed = await query(
    `UPDATE public.zearn_device_pairing_codes SET used_at = NOW()
     WHERE code_hash=$1 AND used_at IS NULL AND expires_at > NOW()
     RETURNING id, owner_key`,
    [sha256Hex(normalized)],
  );
  const row = claimed.rows[0];
  // Same answer for unknown, used and expired so the endpoint is not an oracle.
  if (!row) return { ok: false, error: 'invalid_or_expired_code' };

  const refreshSecret = newRefreshSecret();
  const device = (await query(
    `INSERT INTO public.zearn_devices (owner_key, name, platform, app_version, capabilities, refresh_hash, last_seen_at)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, NOW())
     RETURNING ${PUBLIC_DEVICE_COLUMNS}`,
    [
      row.owner_key, cleanName, platform,
      typeof appVersion === 'string' ? appVersion.slice(0, 40) : null,
      JSON.stringify(sanitizeCapabilities(capabilities)), sha256Hex(refreshSecret),
    ],
  )).rows[0];
  await query('UPDATE public.zearn_device_pairing_codes SET device_id=$2 WHERE id=$1', [row.id, device.id]);
  await writeAudit({ query, ownerKey: row.owner_key, deviceId: device.id, action: 'device.paired', detail: { platform } });
  return { ok: true, device, refreshSecret };
}

// ── Device lookup / auth / revocation ───────────────────────────────

export async function listDevices({ query, ownerKey }) {
  const result = await query(
    `SELECT ${PUBLIC_DEVICE_COLUMNS} FROM public.zearn_devices WHERE owner_key=$1 ORDER BY created_at DESC LIMIT 100`,
    [ownerKey],
  );
  return result.rows;
}

export async function getDevice({ query, ownerKey, deviceId }) {
  if (!isUuid(deviceId)) return null;
  const result = await query(
    `SELECT ${PUBLIC_DEVICE_COLUMNS} FROM public.zearn_devices WHERE id=$1 AND owner_key=$2`,
    [deviceId, ownerKey],
  );
  return result.rows[0] || null;
}

/** Used on EVERY companion request, so revocation takes effect immediately. */
export async function getDeviceForAuth({ query, deviceId }) {
  if (!isUuid(deviceId)) return null;
  const result = await query(
    `SELECT ${PUBLIC_DEVICE_COLUMNS} FROM public.zearn_devices WHERE id=$1`,
    [deviceId],
  );
  return result.rows[0] || null;
}

export async function exchangeRefreshSecret({ query, deviceId, refreshSecret }) {
  if (!isUuid(deviceId) || typeof refreshSecret !== 'string') return { ok: false, error: 'invalid_credentials' };
  const result = await query('SELECT id, owner_key, status, refresh_hash FROM public.zearn_devices WHERE id=$1', [deviceId]);
  const row = result.rows[0];
  if (!row || !verifyRefreshSecret(refreshSecret, row.refresh_hash)) return { ok: false, error: 'invalid_credentials' };
  if (row.status !== 'active') return { ok: false, error: 'device_revoked' };
  await touchDevice({ query, deviceId });
  return { ok: true, deviceId: row.id, ownerKey: row.owner_key };
}

export async function touchDevice({ query, deviceId }) {
  await query(`UPDATE public.zearn_devices SET last_seen_at = NOW() WHERE id=$1 AND status='active'`, [deviceId]);
}

export async function revokeDevice({ query, ownerKey, deviceId, reason = 'user_revoked' }) {
  if (!isUuid(deviceId)) return { ok: false, notFound: true };
  const revoked = await query(
    `UPDATE public.zearn_devices SET status='revoked', revoked_at=NOW(), revoked_reason=$3
     WHERE id=$1 AND owner_key=$2 AND status='active' RETURNING id`,
    [deviceId, ownerKey, String(reason).slice(0, 80)],
  );
  if (!revoked.rows.length) {
    const existing = await getDevice({ query, ownerKey, deviceId });
    if (!existing) return { ok: false, notFound: true };
    return { ok: true, alreadyRevoked: true, cancelledTasks: 0 };
  }
  const cancelled = await query(
    `UPDATE public.zearn_device_tasks
     SET status='cancelled', completed_at=NOW(), failure_reason='device_revoked', lease_expires_at=NULL
     WHERE device_id=$1 AND status = ANY($2::text[]) RETURNING id`,
    [deviceId, OPEN_STATUSES],
  );
  await writeAudit({ query, ownerKey, deviceId, action: 'device.revoked', detail: { reason, cancelledTasks: cancelled.rows.length } });
  return { ok: true, cancelledTasks: cancelled.rows.length };
}

// ── Permissions ──────────────────────────────────────────────────────

export async function setPermission({ query, ownerKey, deviceId, capability, enabled = true, autoMaxLevel = 1, scope = {} }) {
  if (!CAPABILITIES.includes(capability)) return { ok: false, error: 'unknown_capability' };
  if (![1, 2].includes(autoMaxLevel)) return { ok: false, error: 'auto_max_level_must_be_1_or_2' };
  if (!scope || typeof scope !== 'object' || Array.isArray(scope) || JSON.stringify(scope).length > 4000) {
    return { ok: false, error: 'invalid_scope' };
  }
  if (!isUuid(deviceId)) return { ok: false, notFound: true };
  const result = await query(
    `INSERT INTO public.zearn_device_permissions (device_id, capability, enabled, auto_max_level, scope)
     SELECT d.id, $3, $4, $5, $6::jsonb FROM public.zearn_devices d
     WHERE d.id=$1 AND d.owner_key=$2 AND d.status='active'
     ON CONFLICT (device_id, capability) DO UPDATE
       SET enabled=EXCLUDED.enabled, auto_max_level=EXCLUDED.auto_max_level,
           scope=EXCLUDED.scope, updated_at=NOW()
     RETURNING device_id, capability, enabled, auto_max_level, scope, updated_at`,
    [deviceId, ownerKey, capability, Boolean(enabled), autoMaxLevel, JSON.stringify(scope)],
  );
  if (!result.rows.length) return { ok: false, notFound: true };
  await writeAudit({ query, ownerKey, deviceId, action: 'permission.set', detail: { capability, enabled: Boolean(enabled), autoMaxLevel } });
  return { ok: true, permission: result.rows[0] };
}

export async function listPermissions({ query, ownerKey, deviceId }) {
  if (!isUuid(deviceId)) return [];
  const result = await query(
    `SELECT p.device_id, p.capability, p.enabled, p.auto_max_level, p.scope, p.updated_at
     FROM public.zearn_device_permissions p JOIN public.zearn_devices d ON d.id=p.device_id
     WHERE p.device_id=$1 AND d.owner_key=$2 ORDER BY p.capability`,
    [deviceId, ownerKey],
  );
  return result.rows;
}

// ── Tasks ────────────────────────────────────────────────────────────

export async function createTask({ query, ownerKey, device, kind, payload, createdBy }) {
  const checked = validateTaskRequest(kind, payload);
  if (!checked.ok) return { ok: false, error: checked.error };
  if (!device || device.status !== 'active') return { ok: false, error: 'device_not_active' };

  const { spec } = checked;
  const permission = (await query(
    'SELECT enabled, auto_max_level, scope FROM public.zearn_device_permissions WHERE device_id=$1 AND capability=$2',
    [device.id, spec.capability],
  )).rows[0] || null;
  const verdict = decide({ permission, level: spec.level, implicit: spec.implicit === true });
  if (verdict.decision === 'deny') {
    await writeAudit({ query, ownerKey, deviceId: device.id, action: 'task.denied', detail: { kind, reason: verdict.reason } });
    return { ok: false, error: verdict.reason, denied: true };
  }

  const open = await query(
    `SELECT COUNT(*)::int AS n FROM public.zearn_device_tasks WHERE device_id=$1 AND status = ANY($2::text[])`,
    [device.id, OPEN_STATUSES],
  );
  if (open.rows[0].n >= MAX_OPEN_TASKS_PER_DEVICE) return { ok: false, error: 'too_many_open_tasks' };

  const status = verdict.decision === 'allow' ? 'pending' : 'awaiting_approval';
  const task = (await query(
    `INSERT INTO public.zearn_device_tasks
       (owner_key, device_id, kind, capability, level, payload, action_hash, status, retry_safe, created_by)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10)
     RETURNING ${TASK_COLUMNS}`,
    [
      ownerKey, device.id, kind, spec.capability, spec.level, JSON.stringify(checked.payload),
      computeActionHash({ deviceId: device.id, kind, payload: checked.payload }),
      status, spec.retrySafe === true, String(createdBy || ownerKey).slice(0, 120),
    ],
  )).rows[0];
  await writeAudit({ query, ownerKey, deviceId: device.id, taskId: task.id, action: 'task.created', detail: { kind, level: spec.level, status, reason: verdict.reason } });
  return { ok: true, task, decision: verdict };
}

/**
 * Lazy lease sweep (no timer needed, so it also works on a host that sleeps).
 * Read-only kinds go back to the queue; anything else is failed rather than
 * silently run a second time.
 */
export async function expireLeases({ query, deviceId = null }) {
  const result = await query(
    `UPDATE public.zearn_device_tasks SET
       status = CASE WHEN status='cancel_requested' THEN 'cancelled'
                     WHEN retry_safe THEN 'pending' ELSE 'failed' END,
       failure_reason = CASE WHEN status='cancel_requested' THEN 'device_stopped_before_cancel_ack'
                             WHEN retry_safe THEN NULL ELSE 'lease_expired' END,
       completed_at = CASE WHEN status='cancel_requested' OR NOT retry_safe THEN NOW() ELSE NULL END,
       claimed_at = CASE WHEN status<>'cancel_requested' AND retry_safe THEN NULL ELSE claimed_at END,
       lease_expires_at = NULL
     WHERE status = ANY($1::text[]) AND lease_expires_at IS NOT NULL AND lease_expires_at < NOW()
       AND ($2::uuid IS NULL OR device_id = $2::uuid)
     RETURNING id, status`,
    [ACTIVE_STATUSES, deviceId],
  );
  return result.rows;
}

export async function claimNextTask({ query, deviceId, ownerKey, leaseSeconds = LEASE_SECONDS }) {
  const result = await query(
    `UPDATE public.zearn_device_tasks SET status='claimed', claimed_at=NOW(),
       lease_expires_at = NOW() + make_interval(secs => $3::int)
     WHERE id = (
       SELECT id FROM public.zearn_device_tasks
       WHERE device_id=$1 AND owner_key=$2 AND status='pending'
       ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED)
     RETURNING id, kind, capability, level, payload, action_hash, retry_safe, lease_expires_at, created_at`,
    [deviceId, ownerKey, leaseSeconds],
  );
  return result.rows[0] || null;
}

/**
 * Approvals are bound to the exact action (the hash of device + kind + payload the
 * person saw), expire after APPROVAL_TTL_SECONDS, and need the capability to still
 * be switched on. A command the classifier blocks can never be approved.
 */
export async function expireApprovals({ query, ownerKey = null }) {
  const result = await query(
    `UPDATE public.zearn_device_tasks SET status='cancelled', failure_reason='approval_expired', completed_at=NOW()
     WHERE status='awaiting_approval' AND created_at < NOW() - make_interval(secs => $1::int)
       AND ($2::text IS NULL OR owner_key=$2::text)
     RETURNING id, owner_key, device_id`,
    [APPROVAL_TTL_SECONDS, ownerKey],
  );
  for (const row of result.rows) await writeAudit({ query, ownerKey: row.owner_key, deviceId: row.device_id, taskId: row.id, action: 'task.approval_expired' });
  return result.rows;
}

/** The running (already approved and claimed) task of this device, or null. Used to release files only to the task that needs them. */
export async function getClaimedTaskForDevice({ query, deviceId, taskId }) {
  if (!isUuid(taskId)) return null;
  const row = (await query(
    `SELECT ${TASK_COLUMNS} FROM public.zearn_device_tasks WHERE id=$1 AND device_id=$2 AND status = ANY($3::text[])`,
    [taskId, deviceId, ['claimed', 'running']],
  )).rows[0];
  return row || null;
}

export async function approveTask({ query, ownerKey, taskId, actionHash }) {
  if (!isUuid(taskId)) return { ok: false, notFound: true };
  await expireApprovals({ query, ownerKey });
  const task = (await query(
    `SELECT t.id, t.device_id, t.kind, t.capability, t.payload, t.action_hash, t.status, d.status AS device_status
     FROM public.zearn_device_tasks t JOIN public.zearn_devices d ON d.id=t.device_id
     WHERE t.id=$1 AND t.owner_key=$2`, [taskId, ownerKey])).rows[0];
  if (!task) return { ok: false, notFound: true };
  if (task.status !== 'awaiting_approval') return { ok: false, error: `task_not_awaiting_approval`, status: task.status };
  if (typeof actionHash !== 'string' || actionHash !== task.action_hash) return { ok: false, error: 'action_changed_or_missing_hash' };
  if (task.device_status !== 'active') return { ok: false, error: 'device_not_active' };
  if (task.kind === 'command') {
    const check = checkCommand(task.payload?.command);
    if (check.blocked) return { ok: false, error: 'command_blocked', reason: check.reason };
  }
  const permission = (await query('SELECT enabled FROM public.zearn_device_permissions WHERE device_id=$1 AND capability=$2', [task.device_id, task.capability])).rows[0];
  if (!permission || permission.enabled !== true) return { ok: false, error: 'capability_not_granted' };
  const updated = await query(
    `UPDATE public.zearn_device_tasks SET status='pending'
     WHERE id=$1 AND owner_key=$2 AND status='awaiting_approval' AND action_hash=$3 RETURNING ${TASK_COLUMNS}`,
    [taskId, ownerKey, actionHash],
  );
  if (!updated.rows[0]) return { ok: false, error: 'task_not_awaiting_approval' };
  await writeAudit({ query, ownerKey, deviceId: task.device_id, taskId, action: 'task.approved', detail: { kind: task.kind, action_hash: actionHash.slice(0, 16) } });
  return { ok: true, task: updated.rows[0] };
}

export async function rejectTask({ query, ownerKey, taskId }) {
  if (!isUuid(taskId)) return { ok: false, notFound: true };
  const updated = await query(
    `UPDATE public.zearn_device_tasks SET status='cancelled', failure_reason='rejected_by_user', completed_at=NOW()
     WHERE id=$1 AND owner_key=$2 AND status='awaiting_approval' RETURNING ${TASK_COLUMNS}`,
    [taskId, ownerKey],
  );
  if (updated.rows[0]) {
    await writeAudit({ query, ownerKey, deviceId: updated.rows[0].device_id, taskId, action: 'task.rejected' });
    return { ok: true, task: updated.rows[0] };
  }
  const existing = await query('SELECT status FROM public.zearn_device_tasks WHERE id=$1 AND owner_key=$2', [taskId, ownerKey]);
  if (!existing.rows[0]) return { ok: false, notFound: true };
  return { ok: false, error: 'task_not_awaiting_approval', status: existing.rows[0].status };
}

export async function listCancelRequests({ query, deviceId }) {
  const result = await query(
    `SELECT id FROM public.zearn_device_tasks WHERE device_id=$1 AND status='cancel_requested'`,
    [deviceId],
  );
  return result.rows.map(row => row.id);
}

export async function requestCancel({ query, ownerKey, taskId }) {
  if (!isUuid(taskId)) return { ok: false, notFound: true };
  const updated = await query(
    `UPDATE public.zearn_device_tasks SET
       status = CASE WHEN status IN ('awaiting_approval','pending') THEN 'cancelled' ELSE 'cancel_requested' END,
       cancel_requested_at = NOW(),
       completed_at = CASE WHEN status IN ('awaiting_approval','pending') THEN NOW() ELSE NULL END
     WHERE id=$1 AND owner_key=$2 AND status IN ('awaiting_approval','pending','claimed','running')
     RETURNING ${TASK_COLUMNS}`,
    [taskId, ownerKey],
  );
  if (updated.rows[0]) {
    await writeAudit({ query, ownerKey, deviceId: updated.rows[0].device_id, taskId, action: 'task.cancel_requested', detail: { status: updated.rows[0].status } });
    return { ok: true, task: updated.rows[0] };
  }
  const existing = await query(`SELECT ${TASK_COLUMNS} FROM public.zearn_device_tasks WHERE id=$1 AND owner_key=$2`, [taskId, ownerKey]);
  if (!existing.rows[0]) return { ok: false, notFound: true };
  // Cancelling twice is not an error; cancelling a finished task is a conflict.
  if (['cancel_requested', 'cancelled'].includes(existing.rows[0].status)) return { ok: true, task: existing.rows[0], already: true };
  return { ok: false, error: `task_already_${existing.rows[0].status}` };
}

function redactData(value, depth = 0) {
  if (typeof value === 'string') return redactProjectRunText(value).slice(0, 8000);
  if (depth >= 4 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.slice(0, 50).map(item => redactData(item, depth + 1));
  return Object.fromEntries(Object.entries(value).slice(0, 50).map(([k, v]) => [k, redactData(v, depth + 1)]));
}

export async function ingestEvent({ query, deviceId, taskId, eventId, type, data }) {
  if (!isUuid(taskId)) return { ok: false, notFound: true };
  if (!EVENT_TYPES.includes(type)) return { ok: false, error: 'unknown_event_type' };
  if (typeof eventId !== 'string' || !/^[A-Za-z0-9._:-]{1,100}$/.test(eventId)) return { ok: false, error: 'invalid_event_id' };
  const body = data == null ? {} : data;
  if (typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'event_data_must_be_object' };
  if (Buffer.byteLength(JSON.stringify(body)) > MAX_EVENT_BYTES) return { ok: false, error: 'event_too_large' };

  const owned = await query('SELECT status FROM public.zearn_device_tasks WHERE id=$1 AND device_id=$2', [taskId, deviceId]);
  if (!owned.rows[0]) return { ok: false, notFound: true };

  const clean = redactData(body);
  const inserted = await query(
    `INSERT INTO public.zearn_device_task_events (task_id, event_id, type, data)
     SELECT $1, $2, $3, $4::jsonb
     WHERE (SELECT COUNT(*) FROM public.zearn_device_task_events WHERE task_id=$1) < $5
     ON CONFLICT (task_id, event_id) DO NOTHING RETURNING id`,
    [taskId, eventId, type, JSON.stringify(clean), MAX_EVENTS_PER_TASK],
  );
  const isNew = inserted.rows.length > 0;
  if (!isNew) {
    const known = await query('SELECT 1 FROM public.zearn_device_task_events WHERE task_id=$1 AND event_id=$2', [taskId, eventId]);
    if (!known.rows.length) return { ok: false, error: 'event_limit_reached', limited: true };
  }

  // Always apply the guarded effect, even for a duplicate: if the first delivery
  // recorded the event but died before the status UPDATE, the retry completes it.
  // The guard (WHERE status = ANY(from)) makes a second application a no-op.
  const effect = EVENT_EFFECTS[type];
  if (effect) {
    const failureReason = type === 'failed' ? String(clean.error || clean.reason || 'device_reported_failure').slice(0, 300) : null;
    const result = ['completed', 'failed'].includes(type) ? clean : null;
    await query(
      `UPDATE public.zearn_device_tasks SET status=$3,
         completed_at = CASE WHEN $3 IN ('succeeded','failed','cancelled') THEN NOW() ELSE completed_at END,
         lease_expires_at = CASE WHEN $3 = 'running' THEN NOW() + make_interval(secs => $6::int) ELSE NULL END,
         result = COALESCE($4::jsonb, result),
         failure_reason = COALESCE($5, failure_reason)
       WHERE id=$1 AND device_id=$2 AND status = ANY($7::text[])`,
      [taskId, deviceId, effect.to, result ? JSON.stringify(result) : null, failureReason, LEASE_SECONDS, effect.from],
    );
  } else {
    await query(
      `UPDATE public.zearn_device_tasks SET lease_expires_at = NOW() + make_interval(secs => $3::int)
       WHERE id=$1 AND device_id=$2 AND status = ANY($4::text[])`,
      [taskId, deviceId, LEASE_SECONDS, ACTIVE_STATUSES],
    );
  }
  const current = await query('SELECT status FROM public.zearn_device_tasks WHERE id=$1', [taskId]);
  return { ok: true, duplicate: !isNew, status: current.rows[0]?.status };
}

const TASK_WITH_DEVICE = `SELECT t.id, t.owner_key, t.device_id, t.kind, t.capability, t.level, t.payload, t.action_hash,
  t.status, t.retry_safe, t.created_by, t.created_at, t.claimed_at, t.lease_expires_at, t.completed_at,
  t.cancel_requested_at, t.result, t.failure_reason,
  d.name AS device_name, d.status AS device_status, d.last_seen_at AS device_last_seen_at
  FROM public.zearn_device_tasks t JOIN public.zearn_devices d ON d.id=t.device_id`;

export async function getTaskWithEvents({ query, ownerKey, taskId, afterEventId = 0, limit = 200 }) {
  if (!isUuid(taskId)) return null;
  const task = (await query(`${TASK_WITH_DEVICE} WHERE t.id=$1 AND t.owner_key=$2`, [taskId, ownerKey])).rows[0];
  if (!task) return null;
  const events = (await query(
    `SELECT id, event_id, type, data, created_at FROM public.zearn_device_task_events
     WHERE task_id=$1 AND id > $2 ORDER BY id LIMIT $3`,
    [taskId, Math.max(0, Number(afterEventId) || 0), Math.min(Math.max(Number(limit) || 200, 1), 500)],
  )).rows;
  return { task, events };
}

export async function listTasks({ query, ownerKey, deviceId = null, limit = 50 }) {
  const result = await query(
    `${TASK_WITH_DEVICE} WHERE t.owner_key=$1 AND ($2::uuid IS NULL OR t.device_id=$2::uuid)
     ORDER BY t.created_at DESC LIMIT $3`,
    [ownerKey, deviceId && isUuid(deviceId) ? deviceId : null, Math.min(Math.max(Number(limit) || 50, 1), 200)],
  );
  return result.rows;
}

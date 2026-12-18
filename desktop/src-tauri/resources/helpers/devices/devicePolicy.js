/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN device policy — pure functions, no I/O.
 *
 * Three rules this file exists to enforce:
 *   1. The SERVER decides a task's risk level from its kind. A caller can never
 *      choose its own level.
 *   2. Level 3 never runs automatically, whatever a permission row says.
 *   3. A task whose lease expires is only re-run if its kind is read-only
 *      (retrySafe). Anything else is failed, never silently run twice.
 */

import { createHash } from 'node:crypto';
import { levelOf, LEVEL, validateParams } from '../phone/policy.js';

export const DEVICE_ONLINE_WINDOW_MS = 90_000;
export const LEASE_SECONDS = 60;
export const MAX_OPEN_TASKS_PER_DEVICE = 50;
export const MAX_PAYLOAD_BYTES = 16 * 1024;
export const APPROVAL_TTL_SECONDS = 10 * 60;
export const MAX_EVENT_BYTES = 64 * 1024;
export const MAX_EVENTS_PER_TASK = 5000;

export const PLATFORMS = Object.freeze(['windows', 'android', 'browser', 'other']);

export const CAPABILITIES = Object.freeze([
  'files.read', 'files.write', 'terminal.run', 'process.monitor',
  'screen.observe', 'input.control', 'browser.operate', 'app.launch', 'notify',
  'phone.read', 'phone.control', 'camera.observe', 'microphone.observe',
]);

export const SENSOR_CAPABILITIES = Object.freeze(['camera.observe', 'microphone.observe']);

/**
 * Task kinds the server will accept. `level` is authoritative.
 * `command` is deliberately level 3 until the Phase 2 command-policy
 * classifier exists: no shell command runs on a person's PC without approval.
 */
export const TASK_KINDS = Object.freeze({
  'ping': { capability: 'device.ping', level: 1, implicit: true, retrySafe: true },
  'project.inspect': { capability: 'files.read', level: 1, retrySafe: true, requires: { path: 'string' } },
  // Phone, relayed through the paired PC's companion (which has the USB/Wi-Fi debugging link).
  // Only read and confirm-level actions travel this way. Dangerous ones (SMS, calls, install, shell, reboot)
  // stay on the local helper, where a code is typed on the PC console. Screenshots stay local too (too large to relay).
  'phone.read': { capability: 'phone.read', level: 1, retrySafe: true, requires: { action: 'string' }, optional: { params: 'object' }, phoneLevel: LEVEL.READ },
  'phone.action': { capability: 'phone.control', level: 3, retrySafe: false, requires: { action: 'string' }, optional: { params: 'object' }, phoneLevel: LEVEL.CONFIRM },
  'command': { capability: 'terminal.run', level: 3, retrySafe: false, requires: { command: 'string' }, optional: { cwd: 'string', timeout_seconds: 'number' } },
  // Run a ZEARN project on the person's own PC (free, no cloud sandbox). Level 3: always needs an on-screen Approve.
  // The files are fetched by the companion from ZEARN for THIS approved task only; the commands are fixed by the companion.
  'project.run': { capability: 'terminal.run', level: 3, retrySafe: false, requires: { project_id: 'string' }, optional: { mode: 'string', timeout_seconds: 'number' } },
});

export const PROJECT_RUN_MODES = Object.freeze(['test', 'start']);
export const PROJECT_ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;

export const TASK_STATUSES = Object.freeze([
  'awaiting_approval', 'pending', 'claimed', 'running',
  'succeeded', 'failed', 'cancel_requested', 'cancelled',
]);

export const TERMINAL_STATUSES = Object.freeze(['succeeded', 'failed', 'cancelled']);
export const OPEN_STATUSES = Object.freeze(['awaiting_approval', 'pending', 'claimed', 'running', 'cancel_requested']);
export const ACTIVE_STATUSES = Object.freeze(['claimed', 'running', 'cancel_requested']);

const TRANSITIONS = {
  awaiting_approval: ['pending', 'cancelled'],
  pending: ['claimed', 'cancelled'],
  claimed: ['running', 'succeeded', 'failed', 'cancel_requested', 'cancelled', 'pending'],
  running: ['succeeded', 'failed', 'cancel_requested', 'cancelled'],
  cancel_requested: ['cancelled', 'succeeded', 'failed'],
  succeeded: [], failed: [], cancelled: [],
};

export function canTransition(from, to) {
  return Boolean(TRANSITIONS[from]?.includes(to));
}

export const EVENT_TYPES = Object.freeze(['started', 'output', 'progress', 'heartbeat', 'completed', 'failed', 'cancelled']);

/**
 * What each device event does to task status. `from` is the set of states the
 * transition may start in; the store turns it into a guarded UPDATE so replaying
 * an event cannot move a task twice.
 */
export const EVENT_EFFECTS = Object.freeze({
  started:   { to: 'running',   from: ['claimed'] },
  completed: { to: 'succeeded', from: ['claimed', 'running', 'cancel_requested'] },
  failed:    { to: 'failed',    from: ['claimed', 'running', 'cancel_requested'] },
  cancelled: { to: 'cancelled', from: ['claimed', 'running', 'cancel_requested'] },
});

export function isUuid(value) {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** Permission decision. `permission` is the row for (device, capability) or null. */
export function decide({ permission, level, implicit = false }) {
  if (![1, 2, 3].includes(level)) return { decision: 'deny', reason: 'invalid_level' };
  if (implicit && level === 1) return { decision: 'allow', reason: 'implicit_low_risk' };
  if (!permission || permission.enabled !== true) return { decision: 'deny', reason: 'capability_not_granted' };
  if (level === 3) return { decision: 'needs_approval', reason: 'high_impact_always_requires_approval' };
  if (level <= Number(permission.auto_max_level || 0)) return { decision: 'allow', reason: 'within_auto_level' };
  return { decision: 'needs_approval', reason: 'above_auto_level' };
}

/**
 * A durable device grant alone never starts a sensor. Each capture session must
 * also have fresh in-session consent, an active indicator, local processing,
 * and no media upload. This helper only decides eligibility; it does not capture.
 */
export function decideSensorObservation({ capability, permission, sessionConsent = false,
  activeIndicator = false, localProcessing = false, mediaUpload = false, expiresAt, now = Date.now() } = {}) {
  if (!SENSOR_CAPABILITIES.includes(capability)) return { decision: 'deny', reason: 'not_a_sensor_capability' };
  if (!permission || permission.enabled !== true) return { decision: 'deny', reason: 'capability_not_granted' };
  if (sessionConsent !== true) return { decision: 'deny', reason: 'session_consent_required' };
  if (activeIndicator !== true) return { decision: 'deny', reason: 'visible_indicator_required' };
  if (localProcessing !== true) return { decision: 'deny', reason: 'local_processing_required' };
  if (mediaUpload !== false) return { decision: 'deny', reason: 'media_upload_forbidden' };
  const expiry = typeof expiresAt === 'number' ? expiresAt : Date.parse(expiresAt);
  if (!Number.isFinite(expiry) || expiry <= now) return { decision: 'deny', reason: 'session_consent_expired' };
  return { decision: 'allow', reason: 'explicit_local_session' };
}

export function validateTaskRequest(kind, payload) {
  const spec = TASK_KINDS[kind];
  if (!spec) return { ok: false, error: 'unknown_task_kind' };
  const body = payload == null ? {} : payload;
  if (typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'payload_must_be_object' };
  let size;
  try { size = Buffer.byteLength(JSON.stringify(body)); } catch { return { ok: false, error: 'payload_not_serializable' }; }
  if (size > MAX_PAYLOAD_BYTES) return { ok: false, error: 'payload_too_large' };
  for (const [field, type] of Object.entries(spec.requires || {})) {
    const value = body[field];
    if (typeof value !== type || (type === 'string' && (value.length === 0 || value.length > 2000))) {
      return { ok: false, error: `payload_${field}_invalid` };
    }
  }
  for (const [field, type] of Object.entries(spec.optional || {})) {
    const value = body[field];
    if (value === undefined) continue;
    if (type === 'object') { if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, error: `payload_${field}_invalid` }; continue; }
    if (typeof value !== type) return { ok: false, error: `payload_${field}_invalid` };
    if (type === 'string' && (value.length === 0 || value.length > 2000)) return { ok: false, error: `payload_${field}_invalid` };
    if (type === 'number' && !(value >= 1 && value <= 600)) return { ok: false, error: `payload_${field}_invalid` };
  }
  if (kind === 'project.run') {
    if (!PROJECT_ID_PATTERN.test(body.project_id)) return { ok: false, error: 'payload_project_id_invalid' };
    if (body.mode !== undefined && !PROJECT_RUN_MODES.includes(body.mode)) return { ok: false, error: 'payload_mode_invalid' };
    const clean = { project_id: body.project_id, mode: body.mode || 'test' };
    if (body.timeout_seconds !== undefined) clean.timeout_seconds = body.timeout_seconds;
    return { ok: true, spec, payload: clean };
  }
  if (spec.phoneLevel) {
    if (levelOf(body.action) !== spec.phoneLevel || body.action === 'screenshot') return { ok: false, error: 'payload_action_not_relayable' };
    try { return { ok: true, spec, payload: { action: body.action, params: validateParams(body.action, body.params || {}) } }; }
    catch { return { ok: false, error: 'payload_params_invalid' }; }
  }
  return { ok: true, spec, payload: body };
}

function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

/** Canonical hash of exactly what will run and where. Phase 3 binds approvals to this. */
export function computeActionHash({ deviceId, kind, payload }) {
  return createHash('sha256').update(stableStringify({ deviceId, kind, payload: payload || {} })).digest('hex');
}

export function isDeviceOnline(device, now = Date.now()) {
  if (!device || device.status !== 'active' || !device.last_seen_at) return false;
  return now - new Date(device.last_seen_at).getTime() <= DEVICE_ONLINE_WINDOW_MS;
}

/**
 * Status shown to people. A pending task for an offline device is reported as
 * waiting, never as done or running.
 */
export function displayStatus(task, device, now = Date.now()) {
  if (task.status === 'pending' && !isDeviceOnline(device, now)) return 'waiting_for_device';
  return task.status;
}

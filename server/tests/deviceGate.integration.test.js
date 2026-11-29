/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Phase 1 acceptance gate. Runs the real routes over HTTP against a real
 * Postgres with a scripted companion. Skipped unless ZEARN_TEST_DATABASE_URL is
 * set, because atomic claiming and event de-duplication are properties of the
 * database, and a mock would only prove the mock.
 *
 *   ZEARN_TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/db npm run test:core
 */

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import pg from 'pg';
import { registerDeviceRoutes } from '../devices/deviceRoutes.js';
import { getConversationOwnerKey } from '../authUtils.js';

const DB_URL = process.env.ZEARN_TEST_DATABASE_URL;
const skip = DB_URL ? false : 'set ZEARN_TEST_DATABASE_URL to run the device gate against Postgres';
const here = path.dirname(fileURLToPath(import.meta.url));
const MIGRATION = path.resolve(here, '../../services/database/migrations/20261101_001_devices.sql');
const ACTION_POLICY_MIGRATION = path.resolve(here, '../../services/database/migrations/20261129_001_run_events.sql');

let pool; let server; let base;
const SESSIONS = { 'alice-token': { uid: 'alice' }, 'bob-token': { uid: 'bob' } };

const q = (sql, params) => pool.query(sql, params);

async function call(method, url, { token, body, headers = {} } = {}) {
  const res = await fetch(`${base}${url}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try { json = await res.json(); } catch { /* empty */ }
  return { status: res.status, body: json };
}

async function pairDevice(userToken = 'alice-token', name = 'Test PC') {
  const code = await call('POST', '/api/devices/pairing-codes', { token: userToken });
  assert.equal(code.status, 201);
  const paired = await call('POST', '/api/device/pair', { body: { code: code.body.code, name, platform: 'windows' } });
  assert.equal(paired.status, 201);
  return { ...paired.body, code: code.body.code };
}

before(async () => {
  if (skip) return;
  pool = new pg.Pool({ connectionString: DB_URL, max: 10 });
  await pool.query(await readFile(MIGRATION, 'utf8'));
  await pool.query(await readFile(ACTION_POLICY_MIGRATION, 'utf8'));
  const app = express();
  app.use(express.json());
  registerDeviceRoutes(app, {
    query: q,
    validateSession: async token => SESSIONS[token] || null,
    getOwnerKey: getConversationOwnerKey,
    adminToken: 'admin-token-value',
    deviceTokenSecret: 'g'.repeat(40),
    logger: { error() {} },
    sleep: ms => new Promise(r => setTimeout(r, Math.min(ms, 40))),
  });
  await new Promise(resolve => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (skip) return;
  await new Promise(resolve => server.close(resolve));
  await pool.end();
});

test('TEST pairing: a code works once, expires, and cannot be guessed into a device', { skip }, async () => {
  const guest = await call('POST', '/api/devices/pairing-codes', { headers: { 'x-session-id': `g_${'a'.repeat(48)}` } });
  assert.equal(guest.status, 401);

  const first = await pairDevice();
  assert.ok(first.device_id && first.refresh_secret.startsWith('zdr_') && first.access_token);
  const reuse = await call('POST', '/api/device/pair', { body: { code: first.code, name: 'Second', platform: 'windows' } });
  assert.equal(reuse.status, 400);
  assert.equal(reuse.body.error, 'invalid_or_expired_code');

  const wrong = await call('POST', '/api/device/pair', { body: { code: 'ZZZZ-ZZZZ', name: 'X', platform: 'windows' } });
  assert.equal(wrong.body.error, 'invalid_or_expired_code');

  const aboutToExpire = await call('POST', '/api/devices/pairing-codes', { token: 'alice-token' });
  await q(`UPDATE public.zearn_device_pairing_codes SET expires_at = NOW() - interval '1 minute' WHERE owner_key='user:alice' AND used_at IS NULL`);
  const expired = await call('POST', '/api/device/pair', { body: { code: aboutToExpire.body.code, name: 'Late', platform: 'windows' } });
  assert.equal(expired.body.error, 'invalid_or_expired_code');

  const stored = await q('SELECT code_hash FROM public.zearn_device_pairing_codes LIMIT 1');
  assert.match(stored.rows[0].code_hash, /^[0-9a-f]{64}$/, 'only a hash of the code is stored');
  const device = await q('SELECT refresh_hash FROM public.zearn_devices WHERE id=$1', [first.device_id]);
  assert.notEqual(device.rows[0].refresh_hash, first.refresh_secret, 'the refresh secret is not stored in the clear');
});

test('TEST pairing: concurrent redemption of one code yields exactly one device', { skip }, async () => {
  const code = await call('POST', '/api/devices/pairing-codes', { token: 'alice-token' });
  const attempts = await Promise.all(Array.from({ length: 8 }, (_, i) =>
    call('POST', '/api/device/pair', { body: { code: code.body.code, name: `Racer ${i}`, platform: 'windows' } })));
  assert.equal(attempts.filter(a => a.status === 201).length, 1);
  assert.equal(attempts.filter(a => a.status === 400).length, 7);
});

test('TEST isolation: another account cannot see, task, change or revoke a device', { skip }, async () => {
  const dev = await pairDevice('alice-token', 'Alice laptop');
  const task = await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  assert.equal(task.status, 201);

  assert.equal((await call('GET', '/api/devices', { token: 'bob-token' })).body.devices.some(d => d.id === dev.device_id), false);
  assert.equal((await call('GET', `/api/devices/${dev.device_id}`, { token: 'bob-token' })).status, 404);
  assert.equal((await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'bob-token', body: { kind: 'ping' } })).status, 404);
  assert.equal((await call('PUT', `/api/devices/${dev.device_id}/permissions/files.read`, { token: 'bob-token', body: {} })).status, 404);
  assert.equal((await call('POST', `/api/devices/${dev.device_id}/revoke`, { token: 'bob-token' })).status, 404);
  assert.equal((await call('GET', `/api/device-tasks/${task.body.task.id}`, { token: 'bob-token' })).status, 404);
  assert.equal((await call('POST', `/api/device-tasks/${task.body.task.id}/cancel`, { token: 'bob-token' })).status, 404);
  assert.equal((await call('GET', `/api/devices/${dev.device_id}`, { token: 'alice-token' })).status, 200);
  assert.equal((await call('GET', '/api/devices/not-a-uuid', { token: 'alice-token' })).status, 404, 'a malformed id is a 404, not a 500');

  const asDevice = await call('GET', '/api/devices', { token: dev.access_token });
  assert.equal(asDevice.status, 401, 'a device token is not an account session');
  const asUser = await call('GET', '/api/device/tasks/next', { token: 'alice-token' });
  assert.equal(asUser.status, 401, 'an account session is not a device token');
});

test('TEST permissions: ungranted capabilities are denied, granted ones run, commands need approval', { skip }, async () => {
  const dev = await pairDevice();
  const id = dev.device_id;

  assert.equal((await call('POST', `/api/devices/${id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } })).status, 201);
  const denied = await call('POST', `/api/devices/${id}/tasks`, { token: 'alice-token', body: { kind: 'project.inspect', payload: { path: 'C:/p' } } });
  assert.equal(denied.status, 403);
  assert.equal(denied.body.error, 'capability_not_granted');

  const granted = await call('PUT', `/api/devices/${id}/permissions/files.read`, { token: 'alice-token', body: { enabled: true, auto_max_level: 1 } });
  assert.equal(granted.status, 200);
  const allowed = await call('POST', `/api/devices/${id}/tasks`, { token: 'alice-token', body: { kind: 'project.inspect', payload: { path: 'C:/p' } } });
  assert.equal(allowed.status, 201);
  assert.equal(allowed.body.task.status, 'pending');

  assert.equal((await call('PUT', `/api/devices/${id}/permissions/terminal.run`, { token: 'alice-token', body: { auto_max_level: 2 } })).status, 200);
  const command = await call('POST', `/api/devices/${id}/tasks`, { token: 'alice-token', body: { kind: 'command', payload: { command: 'del /s /q C:\\' } } });
  assert.equal(command.status, 201);
  assert.equal(command.body.task.status, 'awaiting_approval', 'even with terminal.run at auto level 2, a command is level 3');
  assert.equal(command.body.approval_required, true);

  assert.equal((await call('PUT', `/api/devices/${id}/permissions/made.up`, { token: 'alice-token', body: {} })).status, 400);
  assert.equal((await call('PUT', `/api/devices/${id}/permissions/files.read`, { token: 'alice-token', body: { auto_max_level: 3 } })).status, 400);
  assert.equal((await call('POST', `/api/devices/${id}/tasks`, { token: 'alice-token', body: { kind: 'rm-everything' } })).status, 400);
  const blocked = await call('POST', `/api/device-tasks/${command.body.task.id}/approve`, { token: 'alice-token', body: { action_hash: command.body.task.action_hash } });
  assert.equal(blocked.status, 403, 'a command the safety check blocks can never be approved');
  assert.equal(blocked.body.error, 'command_blocked');
});

async function commandTask(dev, command = 'git status', extra = {}) {
  await call('PUT', `/api/devices/${dev.device_id}/permissions/terminal.run`, { token: 'alice-token', body: { enabled: true, auto_max_level: 1 } });
  const made = await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'command', payload: { command, cwd: 'C:\\p', ...extra } } });
  assert.equal(made.status, 201); assert.equal(made.body.task.status, 'awaiting_approval');
  return made.body.task;
}

test('TEST approvals: approval is bound to the shown action, single-use, delivered only after approval', { skip }, async () => {
  const dev = await pairDevice();
  const task = await commandTask(dev);
  assert.ok(task.approval_expires_at); assert.equal(task.command_check.blocked, false);

  assert.equal((await call('POST', `/api/device-tasks/${task.id}/approve`, { token: 'alice-token', body: {} })).body.error, 'action_changed_or_missing_hash');
  assert.equal((await call('POST', `/api/device-tasks/${task.id}/approve`, { token: 'alice-token', body: { action_hash: 'f'.repeat(64) } })).status, 409);
  assert.equal((await call('POST', `/api/device-tasks/${task.id}/approve`, { token: 'bob-token', body: { action_hash: task.action_hash } })).status, 404, 'another account cannot approve it');
  assert.equal((await call('GET', '/api/device/tasks/next', { token: dev.access_token })).body.task, null, 'not delivered before approval');

  const ok = await call('POST', `/api/device-tasks/${task.id}/approve`, { token: 'alice-token', body: { action_hash: task.action_hash } });
  assert.equal(ok.status, 200); assert.equal(ok.body.task.status, 'pending');
  assert.equal((await call('POST', `/api/device-tasks/${task.id}/approve`, { token: 'alice-token', body: { action_hash: task.action_hash } })).status, 409, 'approval is single-use');
  const next = await call('GET', '/api/device/tasks/next', { token: dev.access_token });
  assert.equal(next.body.task.id, task.id);
  assert.equal(next.body.task.action_hash, task.action_hash, 'the device receives the hash so it can verify the action itself');
  const audit = await q(`SELECT action FROM public.zearn_device_audit WHERE task_id=$1 ORDER BY id`, [task.id]);
  assert.ok(audit.rows.some((r) => r.action === 'task.approved'));
});

test('TEST approvals: reject, expiry, and switching the capability off all stop a command', { skip }, async () => {
  const dev = await pairDevice();
  const a = await commandTask(dev, 'npm test');
  const rej = await call('POST', `/api/device-tasks/${a.id}/reject`, { token: 'alice-token' });
  assert.equal(rej.status, 200); assert.equal(rej.body.task.status, 'cancelled');
  assert.equal((await call('POST', `/api/device-tasks/${a.id}/approve`, { token: 'alice-token', body: { action_hash: a.action_hash } })).status, 409);

  const b = await commandTask(dev, 'npm run build');
  await q(`UPDATE public.zearn_device_tasks SET created_at = NOW() - interval '11 minutes' WHERE id=$1`, [b.id]);
  const expired = await call('POST', `/api/device-tasks/${b.id}/approve`, { token: 'alice-token', body: { action_hash: b.action_hash } });
  assert.equal(expired.status, 409, 'an approval that took too long is refused');
  const view = await call('GET', `/api/device-tasks/${b.id}`, { token: 'alice-token' });
  assert.equal(view.body.task.status, 'cancelled'); assert.equal(view.body.task.failure_reason, 'approval_expired');

  const c = await commandTask(dev, 'node --version');
  await call('PUT', `/api/devices/${dev.device_id}/permissions/terminal.run`, { token: 'alice-token', body: { enabled: false } });
  const off = await call('POST', `/api/device-tasks/${c.id}/approve`, { token: 'alice-token', body: { action_hash: c.action_hash } });
  assert.equal(off.status, 403); assert.equal(off.body.error, 'capability_not_granted');

  await call('PUT', `/api/devices/${dev.device_id}/permissions/terminal.run`, { token: 'alice-token', body: { enabled: true, auto_max_level: 1 } });
  const d = await commandTask(dev, 'git status');
  await call('POST', `/api/devices/${dev.device_id}/revoke`, { token: 'alice-token' });
  const after = await call('GET', `/api/device-tasks/${d.id}`, { token: 'alice-token' });
  assert.equal(after.body.task.status, 'cancelled', 'revoking the device cancels commands waiting for approval');
});

test('TEST G: an unapproved command is never delivered to the device', { skip }, async () => {
  const dev = await pairDevice();
  await call('PUT', `/api/devices/${dev.device_id}/permissions/terminal.run`, { token: 'alice-token', body: { auto_max_level: 2 } });
  const command = await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'command', payload: { command: 'format C:' } } });
  for (let i = 0; i < 3; i += 1) {
    const next = await call('GET', '/api/device/tasks/next', { token: dev.access_token });
    assert.equal(next.body.task, null);
  }
  const events = await call('POST', `/api/device/tasks/${command.body.task.id}/events`, {
    token: dev.access_token, body: { event_id: 'sneaky', type: 'completed', data: { exit_code: 0 } },
  });
  assert.equal(events.status, 200);
  assert.equal(events.body.status, 'awaiting_approval', 'a device cannot complete or start a task it was never given');
  const row = await q('SELECT status FROM public.zearn_device_tasks WHERE id=$1', [command.body.task.id]);
  assert.equal(row.rows[0].status, 'awaiting_approval');
});

test('TEST I: a task for an offline device waits, and is never reported as done', { skip }, async () => {
  const dev = await pairDevice();
  const task = await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  assert.equal(task.body.task.display_status, 'pending', 'a just-paired device is online');
  await q(`UPDATE public.zearn_devices SET last_seen_at = NOW() - interval '1 hour' WHERE id=$1`, [dev.device_id]);
  const view = await call('GET', `/api/device-tasks/${task.body.task.id}`, { token: 'alice-token' });
  assert.equal(view.body.task.status, 'pending');
  assert.equal(view.body.task.display_status, 'waiting_for_device');
  const list = await call('GET', '/api/devices', { token: 'alice-token' });
  assert.equal(list.body.devices.find(d => d.id === dev.device_id).online, false);

  const back = await call('GET', '/api/device/tasks/next', { token: dev.access_token });
  assert.equal(back.body.task.id, task.body.task.id, 'when the device returns it receives the waiting task');
});

test('TEST sync: two pollers can never both receive one task', { skip }, async () => {
  const dev = await pairDevice();
  await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  const polls = await Promise.all(Array.from({ length: 12 }, () => call('GET', '/api/device/tasks/next', { token: dev.access_token })));
  assert.equal(polls.filter(p => p.body.task).length, 1);
});

test('TEST sync: a long poll returns as soon as a task arrives', { skip }, async () => {
  const dev = await pairDevice();
  const started = Date.now();
  const waiting = call('GET', '/api/device/tasks/next?wait=10', { token: dev.access_token });
  await new Promise(r => setTimeout(r, 200));
  await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  const got = await waiting;
  assert.ok(got.body.task, 'the poll returned the new task');
  assert.ok(Date.now() - started < 5000);
  const empty = await call('GET', '/api/device/tasks/next?wait=0', { token: dev.access_token });
  assert.equal(empty.body.task, null);
});

test('TEST sync: a duplicate event is recorded once and a replay cannot change the outcome', { skip }, async () => {
  const dev = await pairDevice();
  const created = await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  const taskId = created.body.task.id;
  await call('GET', '/api/device/tasks/next', { token: dev.access_token });
  const send = (event_id, type, data) => call('POST', `/api/device/tasks/${taskId}/events`, { token: dev.access_token, body: { event_id, type, data } });

  assert.equal((await send('e1', 'started', {})).body.status, 'running');
  const out1 = await send('e2', 'output', { stream: 'stdout', text: 'hello' });
  const out2 = await send('e2', 'output', { stream: 'stdout', text: 'hello' });
  assert.equal(out1.body.duplicate, false);
  assert.equal(out2.body.duplicate, true);
  assert.equal((await send('e3', 'completed', { exit_code: 0 })).body.status, 'succeeded');
  const replay = await send('e3', 'completed', { exit_code: 0 });
  assert.equal(replay.body.duplicate, true);
  assert.equal(replay.body.status, 'succeeded');

  const late = await send('e4', 'failed', { error: 'too late' });
  assert.equal(late.body.status, 'succeeded', 'a finished task cannot be failed afterwards');

  const count = await q('SELECT COUNT(*)::int AS n FROM public.zearn_device_task_events WHERE task_id=$1 AND event_id=$2', [taskId, 'e2']);
  assert.equal(count.rows[0].n, 1);
  const view = await call('GET', `/api/device-tasks/${taskId}`, { token: 'alice-token' });
  assert.equal(view.body.task.status, 'succeeded');
  assert.deepEqual(view.body.events.map(e => e.event_id), ['e1', 'e2', 'e3', 'e4']);
});

test('TEST sync: a duplicate delivery finishes a status change the first attempt did not', { skip }, async () => {
  const dev = await pairDevice();
  const created = await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  const taskId = created.body.task.id;
  await call('GET', '/api/device/tasks/next', { token: dev.access_token });
  // Simulate the server dying after storing the event but before updating the task.
  await q(`INSERT INTO public.zearn_device_task_events (task_id, event_id, type, data) VALUES ($1, 'crashed', 'completed', '{}')`, [taskId]);
  const retry = await call('POST', `/api/device/tasks/${taskId}/events`, { token: dev.access_token, body: { event_id: 'crashed', type: 'completed', data: { exit_code: 0 } } });
  assert.equal(retry.body.duplicate, true);
  assert.equal(retry.body.status, 'succeeded');
});

test('TEST secrets: device output is redacted before it is stored', { skip }, async () => {
  const dev = await pairDevice();
  const created = await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  const taskId = created.body.task.id;
  await call('GET', '/api/device/tasks/next', { token: dev.access_token });
  await call('POST', `/api/device/tasks/${taskId}/events`, {
    token: dev.access_token,
    body: { event_id: 'o1', type: 'output', data: { stream: 'stdout', text: 'api_key=sk-live-123456 password=hunter2 ok' } },
  });
  const stored = await q(`SELECT data FROM public.zearn_device_task_events WHERE task_id=$1 AND event_id='o1'`, [taskId]);
  const text = JSON.stringify(stored.rows[0].data);
  assert.ok(!text.includes('sk-live-123456') && !text.includes('hunter2'));
  assert.ok(text.includes('[REDACTED]'));
});

test('TEST sync: a device cannot post events to another device\'s task', { skip }, async () => {
  const a = await pairDevice('alice-token', 'A');
  const b = await pairDevice('bob-token', 'B');
  const task = await call('POST', `/api/devices/${a.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  await call('GET', '/api/device/tasks/next', { token: a.access_token });
  const attack = await call('POST', `/api/device/tasks/${task.body.task.id}/events`, {
    token: b.access_token, body: { event_id: 'x', type: 'completed', data: {} },
  });
  assert.equal(attack.status, 404);
  const row = await q('SELECT status FROM public.zearn_device_tasks WHERE id=$1', [task.body.task.id]);
  assert.equal(row.rows[0].status, 'claimed');
});

test('TEST sync: an expired lease requeues a read-only task but fails anything else', { skip }, async () => {
  const dev = await pairDevice();
  const readOnly = await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  const first = await call('GET', '/api/device/tasks/next', { token: dev.access_token });
  assert.equal(first.body.task.id, readOnly.body.task.id);
  await q(`UPDATE public.zearn_device_tasks SET lease_expires_at = NOW() - interval '1 second' WHERE id=$1`, [readOnly.body.task.id]);
  const second = await call('GET', '/api/device/tasks/next', { token: dev.access_token });
  assert.equal(second.body.task.id, readOnly.body.task.id, 'read-only work is safe to hand out again');

  const risky = await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  await q(`UPDATE public.zearn_device_tasks SET retry_safe=false, status='running', lease_expires_at = NOW() - interval '1 second' WHERE id=$1`, [risky.body.task.id]);
  await call('GET', '/api/device/tasks/next', { token: dev.access_token });
  const view = await call('GET', `/api/device-tasks/${risky.body.task.id}`, { token: 'alice-token' });
  assert.equal(view.body.task.status, 'failed');
  assert.equal(view.body.task.failure_reason, 'lease_expired', 'non-read-only work is failed, never silently run twice');
});

test('TEST J: cancelling a running task asks the device to stop and only completes on acknowledgement', { skip }, async () => {
  const dev = await pairDevice();
  const created = await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  const taskId = created.body.task.id;
  await call('GET', '/api/device/tasks/next', { token: dev.access_token });
  await call('POST', `/api/device/tasks/${taskId}/events`, { token: dev.access_token, body: { event_id: 's', type: 'started' } });

  const cancel = await call('POST', `/api/device-tasks/${taskId}/cancel`, { token: 'alice-token' });
  assert.equal(cancel.body.task.status, 'cancel_requested', 'not cancelled until the device confirms');
  assert.equal((await call('POST', `/api/device-tasks/${taskId}/cancel`, { token: 'alice-token' })).body.already, true);

  const next = await call('GET', '/api/device/tasks/next', { token: dev.access_token });
  assert.deepEqual(next.body.cancel, [taskId]);
  const ack = await call('POST', `/api/device/tasks/${taskId}/events`, { token: dev.access_token, body: { event_id: 'c', type: 'cancelled' } });
  assert.equal(ack.body.status, 'cancelled');

  const queued = await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  const direct = await call('POST', `/api/device-tasks/${queued.body.task.id}/cancel`, { token: 'alice-token' });
  assert.equal(direct.body.task.status, 'cancelled', 'a task nobody has claimed is cancelled immediately');
  assert.equal((await call('POST', `/api/device-tasks/${taskId}/cancel`, { token: 'alice-token' })).body.already, true);
  const done = await call('POST', '/api/devices/' + dev.device_id + '/tasks', { token: 'alice-token', body: { kind: 'ping' } });
  await call('GET', '/api/device/tasks/next', { token: dev.access_token });
  await call('POST', `/api/device/tasks/${done.body.task.id}/events`, { token: dev.access_token, body: { event_id: 'd', type: 'completed' } });
  assert.equal((await call('POST', `/api/device-tasks/${done.body.task.id}/cancel`, { token: 'alice-token' })).status, 409);
});

test('TEST H: revoking a device ends its access immediately and cancels its open work', { skip }, async () => {
  const dev = await pairDevice();
  await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  assert.equal((await call('GET', '/api/device/tasks/next', { token: dev.access_token })).status, 200);

  const revoke = await call('POST', `/api/devices/${dev.device_id}/revoke`, { token: 'alice-token' });
  assert.equal(revoke.status, 200);
  assert.equal(revoke.body.cancelled_tasks, 2);

  const after = await call('GET', '/api/device/tasks/next', { token: dev.access_token });
  assert.equal(after.status, 403, 'the still-valid access token stops working at once');
  assert.equal(after.body.error, 'device_revoked');
  assert.equal((await call('POST', '/api/device/heartbeat', { token: dev.access_token })).status, 403);
  const refresh = await call('POST', '/api/device/token', { body: { device_id: dev.device_id, refresh_secret: dev.refresh_secret } });
  assert.equal(refresh.status, 403, 'the refresh secret no longer mints tokens');

  const open = await q(`SELECT COUNT(*)::int AS n FROM public.zearn_device_tasks WHERE device_id=$1 AND status NOT IN ('cancelled','succeeded','failed')`, [dev.device_id]);
  assert.equal(open.rows[0].n, 0);
  assert.equal((await call('POST', `/api/devices/${dev.device_id}/revoke`, { token: 'alice-token' })).body.already_revoked, true);
  const blocked = await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  assert.equal(blocked.status, 400);
  const audit = await q(`SELECT action FROM public.zearn_device_audit WHERE device_id=$1 ORDER BY id`, [dev.device_id]);
  assert.ok(audit.rows.some(r => r.action === 'device.paired') && audit.rows.some(r => r.action === 'device.revoked'));
});

test('TEST auth: refresh exchange works for the real secret and not for a wrong one', { skip }, async () => {
  const dev = await pairDevice();
  const ok = await call('POST', '/api/device/token', { body: { device_id: dev.device_id, refresh_secret: dev.refresh_secret } });
  assert.equal(ok.status, 200);
  assert.equal((await call('POST', '/api/device/heartbeat', { token: ok.body.access_token })).status, 200);
  const bad = await call('POST', '/api/device/token', { body: { device_id: dev.device_id, refresh_secret: 'zdr_not-the-secret' } });
  assert.equal(bad.status, 401);
  const other = await pairDevice('alice-token', 'Other');
  const crossed = await call('POST', '/api/device/token', { body: { device_id: dev.device_id, refresh_secret: other.refresh_secret } });
  assert.equal(crossed.status, 401, 'one device\'s secret does not unlock another');
});

test('TEST RLS: an API-facing role (like Supabase anon) can read and write nothing in the device tables', { skip }, async (t) => {
  const dev = await pairDevice();
  await call('POST', `/api/devices/${dev.device_id}/tasks`, { token: 'alice-token', body: { kind: 'ping' } });
  const tables = ['zearn_devices', 'zearn_device_pairing_codes', 'zearn_device_permissions',
    'zearn_device_tasks', 'zearn_device_task_events', 'zearn_device_audit'];
  const owned = await q('SELECT COUNT(*)::int AS n FROM public.zearn_devices');
  assert.ok(owned.rows[0].n > 0, 'the owner connection can see rows, so a zero below is meaningful');

  const client = await pool.connect();
  try {
    try { await client.query('CREATE ROLE zearn_rls_probe NOLOGIN'); } catch (error) {
      if (error.code === '42501') return t.skip('test connection may not create roles');
      if (error.code !== '42710') throw error;
    }
    await client.query('GRANT USAGE ON SCHEMA public TO zearn_rls_probe');
    await client.query('GRANT ALL ON ALL TABLES IN SCHEMA public TO zearn_rls_probe');
    await client.query('GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO zearn_rls_probe');
    await client.query('SET ROLE zearn_rls_probe');
    for (const table of tables) {
      const seen = await client.query(`SELECT COUNT(*)::int AS n FROM public.${table}`);
      assert.equal(seen.rows[0].n, 0, `${table} must show an API role no rows`);
    }
    await assert.rejects(
      client.query(`INSERT INTO public.zearn_device_audit (owner_key, action) VALUES ('user:x', 'forged')`),
      /row-level security/,
    );
    const changed = await client.query(`UPDATE public.zearn_devices SET status='revoked'`);
    assert.equal(changed.rowCount, 0, 'an API role cannot modify devices either');
  } finally {
    await client.query('RESET ROLE');
    client.release();
  }
});

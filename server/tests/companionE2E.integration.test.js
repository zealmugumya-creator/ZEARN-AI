/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * The REAL companion runner against the REAL device routes and a REAL Postgres.
 * Skipped unless ZEARN_TEST_DATABASE_URL is set.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import pg from 'pg';
import { registerDeviceRoutes } from '../devices/deviceRoutes.js';
import { getConversationOwnerKey } from '../authUtils.js';
import { createCompanion } from '../companion/runner.js';

const DB_URL = process.env.ZEARN_TEST_DATABASE_URL;
const skip = DB_URL ? false : 'set ZEARN_TEST_DATABASE_URL';
const here = path.dirname(fileURLToPath(import.meta.url));
let pool; let server; let base;

async function call(method, url, { token, body } = {}) {
  const res = await fetch(`${base}${url}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  let json = null; try { json = await res.json(); } catch { /* empty */ }
  return { status: res.status, body: json };
}

before(async () => {
  if (skip) return;
  pool = new pg.Pool({ connectionString: DB_URL, max: 8 });
  await pool.query(await readFile(path.resolve(here, '../../services/database/migrations/20261101_001_devices.sql'), 'utf8'));
  // Device routes call assertActionAllowed(), which fails closed without zearn_action_policy (503).
  await pool.query(await readFile(path.resolve(here, '../../services/database/migrations/20261129_001_run_events.sql'), 'utf8'));
  const app = express(); app.use(express.json());
  registerDeviceRoutes(app, { query: (s, p) => pool.query(s, p), validateSession: async (t) => (t === 'zeal-token' ? { uid: 'zeal' } : null), getOwnerKey: getConversationOwnerKey, adminToken: 'admin-token-value', deviceTokenSecret: 'e'.repeat(40), logger: { error() {} }, sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 30))) });
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { if (skip) return; await new Promise((r) => server.close(r)); await pool.end(); });

async function pairCompanion(folders, { allowCommands = false, allowPhone = false, controller = null } = {}) {
  const code = await call('POST', '/api/devices/pairing-codes', { token: 'zeal-token' });
  const paired = await call('POST', '/api/device/pair', { body: { code: code.body.code, name: 'E2E PC', platform: 'windows' } });
  assert.equal(paired.status, 201);
  await call('PUT', `/api/devices/${paired.body.device_id}/permissions/files.read`, { token: 'zeal-token', body: { enabled: true, auto_max_level: 1 } });
  const companion = createCompanion({ base, deviceId: paired.body.device_id, getRefreshSecret: async () => paired.body.refresh_secret, getApprovedFolders: async () => folders, getAllowCommands: async () => allowCommands, getAllowPhone: async () => allowPhone, getPhoneController: async () => controller, log() {}, waitSeconds: 0, sleep: async () => {} });
  return { id: paired.body.device_id, companion };
}
const events = async (taskId) => (await call('GET', `/api/device-tasks/${taskId}`, { token: 'zeal-token' })).body;

test('E2E: ping and a real folder inspection succeed with real output; outside folders is refused', { skip }, async () => {
  const proj = await mkdtemp(path.join(tmpdir(), 'e2e-proj-'));
  execFileSync('git', ['init', '-q'], { cwd: proj });
  await writeFile(path.join(proj, 'package.json'), JSON.stringify({ name: 'e2e-demo', scripts: { test: 'x' } }));
  await writeFile(path.join(proj, '.env'), 'API_KEY=supersecretvalue');
  const { id, companion } = await pairCompanion([proj]);

  const ping = (await call('POST', `/api/devices/${id}/tasks`, { token: 'zeal-token', body: { kind: 'ping' } })).body.task;
  const insp = (await call('POST', `/api/devices/${id}/tasks`, { token: 'zeal-token', body: { kind: 'project.inspect', payload: { path: proj } } })).body.task;
  const outside = (await call('POST', `/api/devices/${id}/tasks`, { token: 'zeal-token', body: { kind: 'project.inspect', payload: { path: tmpdir() } } })).body.task;
  for (let i = 0; i < 4; i++) await companion.step();

  const p = await events(ping.id); const i2 = await events(insp.id); const o = await events(outside.id);
  assert.equal(p.task.status, 'succeeded'); assert.match(JSON.stringify(p.events), /pong/);
  assert.equal(i2.task.status, 'succeeded');
  const text = JSON.stringify(i2.events);
  assert.match(text, /e2e-demo/); assert.match(text, /git changes/); assert.ok(!text.includes('supersecretvalue'));
  assert.equal(o.task.status, 'failed'); assert.match(JSON.stringify(o.events), /outside the folders approved/);
});

test('E2E: a command task is held for approval and the companion never receives or runs it', { skip }, async () => {
  const { id, companion } = await pairCompanion([tmpdir()]);
  await call('PUT', `/api/devices/${id}/permissions/terminal.run`, { token: 'zeal-token', body: { enabled: true, auto_max_level: 2 } });
  const cmd = (await call('POST', `/api/devices/${id}/tasks`, { token: 'zeal-token', body: { kind: 'command', payload: { command: 'echo hi' } } })).body.task;
  for (let i = 0; i < 3; i++) await companion.step();
  const state = await events(cmd.id);
  assert.equal(state.task.status, 'awaiting_approval');
  assert.equal(state.events.length, 0);
});

test('E2E: revoking the device makes the companion stop, and an offline device shows waiting, not done', { skip }, async () => {
  const { id, companion } = await pairCompanion([tmpdir()]);
  const t = (await call('POST', `/api/devices/${id}/tasks`, { token: 'zeal-token', body: { kind: 'ping' } })).body.task;
  const before = await events(t.id);
  assert.notEqual(before.task.status, 'succeeded');
  assert.equal(await call('POST', `/api/devices/${id}/revoke`, { token: 'zeal-token' }).then((r) => r.status), 200);
  const result = await companion.run();
  assert.equal(result.revoked, true);
  assert.notEqual((await events(t.id)).task.status, 'succeeded');
});

test('E2E: an approved command really runs on the PC, streams output, and a failing one reports its exit code', { skip }, async () => {
  const proj = await mkdtemp(path.join(tmpdir(), 'e2e-cmd-'));
  await writeFile(path.join(proj, 'marker.txt'), 'x');
  const { id, companion } = await pairCompanion([proj], { allowCommands: true });
  await call('PUT', `/api/devices/${id}/permissions/terminal.run`, { token: 'zeal-token', body: { enabled: true, auto_max_level: 1 } });
  const make = async (command) => (await call('POST', `/api/devices/${id}/tasks`, { token: 'zeal-token', body: { kind: 'command', payload: { command, cwd: proj } } })).body.task;
  const good = await make(`node -e "console.log(require('fs').readdirSync('.').join(','))"`);
  const bad = await make('node -e "console.error(\'boom\'); process.exit(7)"');
  for (let i = 0; i < 2; i++) await companion.step();
  assert.equal((await events(good.id)).task.status, 'awaiting_approval', 'nothing runs before approval');

  for (const t of [good, bad]) assert.equal((await call('POST', `/api/device-tasks/${t.id}/approve`, { token: 'zeal-token', body: { action_hash: t.action_hash } })).status, 200);
  for (let i = 0; i < 3; i++) { await companion.step(); await companion.idle(); }
  const g = await events(good.id); const b = await events(bad.id);
  assert.equal(g.task.status, 'succeeded'); assert.match(JSON.stringify(g.events), /marker\.txt/);
  assert.equal(b.task.status, 'failed'); assert.equal(b.task.result.exit_code, 7); assert.match(JSON.stringify(b.events), /boom/);
});

test('E2E: commands switched off on the PC refuse an approved command', { skip }, async () => {
  const proj = await mkdtemp(path.join(tmpdir(), 'e2e-off-'));
  const { id, companion } = await pairCompanion([proj], { allowCommands: false });
  await call('PUT', `/api/devices/${id}/permissions/terminal.run`, { token: 'zeal-token', body: { enabled: true, auto_max_level: 1 } });
  const t = (await call('POST', `/api/devices/${id}/tasks`, { token: 'zeal-token', body: { kind: 'command', payload: { command: 'node --version', cwd: proj } } })).body.task;
  await call('POST', `/api/device-tasks/${t.id}/approve`, { token: 'zeal-token', body: { action_hash: t.action_hash } });
  await companion.step(); await companion.idle();
  const r = await events(t.id);
  assert.equal(r.task.status, 'failed'); assert.match(JSON.stringify(r.events), /switched off on this PC/);
});

test('E2E: cancelling a running approved command kills it', { skip }, async () => {
  const proj = await mkdtemp(path.join(tmpdir(), 'e2e-kill-'));
  const { id, companion } = await pairCompanion([proj], { allowCommands: true });
  await call('PUT', `/api/devices/${id}/permissions/terminal.run`, { token: 'zeal-token', body: { enabled: true, auto_max_level: 1 } });
  const t = (await call('POST', `/api/devices/${id}/tasks`, { token: 'zeal-token', body: { kind: 'command', payload: { command: 'node -e "setInterval(()=>{},1000)"', cwd: proj } } })).body.task;
  await call('POST', `/api/device-tasks/${t.id}/approve`, { token: 'zeal-token', body: { action_hash: t.action_hash } });
  await companion.step(); // starts the command and returns, still polling for cancels
  for (let i = 0; i < 50 && (await events(t.id)).task.status !== 'running'; i++) await new Promise((r) => setTimeout(r, 100));
  assert.equal((await events(t.id)).task.status, 'running');
  await call('POST', `/api/device-tasks/${t.id}/cancel`, { token: 'zeal-token' });
  await companion.step(); // busy: polls for cancel only, and sees it
  await companion.idle();
  assert.equal((await events(t.id)).task.status, 'cancelled');
});

test('E2E phone relay: read runs, taps wait for approval then run, risky and screenshot actions are refused', { skip }, async () => {
  const seen = [];
  const controller = { async execute(action, params, opts) { seen.push({ action, params, approved: opts?.approved }); return action === 'battery' ? { level: 81, charging: false } : { done: true }; } };
  const { id, companion } = await pairCompanion([tmpdir()], { allowPhone: true, controller });
  for (const cap of ['phone.read', 'phone.control']) await call('PUT', `/api/devices/${id}/permissions/${cap}`, { token: 'zeal-token', body: { enabled: true, auto_max_level: 1 } });
  const make = (kind, payload) => call('POST', `/api/devices/${id}/tasks`, { token: 'zeal-token', body: { kind, payload } });

  const battery = (await make('phone.read', { action: 'battery' })).body.task;
  const tap = (await make('phone.action', { action: 'tap', params: { x: 10, y: 20 } })).body.task;
  assert.equal(tap.status, 'awaiting_approval'); assert.match(tap.approval_summary, /Tap the screen at \(10, 20\)/);
  for (const bad of [['phone.read', { action: 'screenshot' }], ['phone.read', { action: 'tap', params: { x: 1, y: 1 } }], ['phone.action', { action: 'send_sms', params: { number: '0782806631', text: 'hi' } }],
    ['phone.action', { action: 'call', params: { number: '0782806631' } }], ['phone.action', { action: 'shell', params: { command: 'ls' } }], ['phone.action', { action: 'tap', params: { x: -5, y: 1 } }]]) {
    assert.equal((await make(...bad)).status, 400, JSON.stringify(bad));
  }
  await companion.step(); await companion.step();
  assert.equal((await events(battery.id)).task.status, 'succeeded');
  assert.equal((await events(battery.id)).task.result.result.level, 81);
  assert.equal((await events(tap.id)).task.status, 'awaiting_approval'); assert.equal(seen.length, 1, 'the tap has not run');

  assert.equal((await call('POST', `/api/device-tasks/${tap.id}/approve`, { token: 'zeal-token', body: { action_hash: tap.action_hash } })).status, 200);
  await companion.step();
  assert.equal((await events(tap.id)).task.status, 'succeeded');
  assert.deepEqual(seen.at(-1), { action: 'tap', params: { x: 10, y: 20 }, approved: true });
});

test('E2E phone relay: refused when the PC has phone control switched off or no phone is set up', { skip }, async () => {
  const off = await pairCompanion([tmpdir()], { allowPhone: false, controller: { async execute() { throw new Error('must not run'); } } });
  await call('PUT', `/api/devices/${off.id}/permissions/phone.read`, { token: 'zeal-token', body: { enabled: true, auto_max_level: 1 } });
  const t = (await call('POST', `/api/devices/${off.id}/tasks`, { token: 'zeal-token', body: { kind: 'phone.read', payload: { action: 'battery' } } })).body.task;
  await off.companion.step();
  assert.match(JSON.stringify((await events(t.id)).events), /switched off on this PC/);
  const none = await pairCompanion([tmpdir()], { allowPhone: true, controller: null });
  await call('PUT', `/api/devices/${none.id}/permissions/phone.read`, { token: 'zeal-token', body: { enabled: true, auto_max_level: 1 } });
  const t2 = (await call('POST', `/api/devices/${none.id}/tasks`, { token: 'zeal-token', body: { kind: 'phone.read', payload: { action: 'battery' } } })).body.task;
  await none.companion.step();
  assert.match(JSON.stringify((await events(t2.id)).events), /No phone is set up/);
});

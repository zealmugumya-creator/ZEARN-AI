/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * A ZEARN project really runs through the REAL companion, REAL device routes and REAL Postgres.
 * Skipped unless ZEARN_TEST_DATABASE_URL is set.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import pg from 'pg';
import { registerDeviceRoutes } from '../devices/deviceRoutes.js';
import { getConversationOwnerKey } from '../authUtils.js';
import { createCompanion } from '../companion/runner.js';
import { buildBlueprintProject } from '../blueprintBuilder.js';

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
  await pool.query(await readFile(path.resolve(here, '../../services/database/migrations/20261129_001_run_events.sql'), 'utf8'));
  const farm = buildBlueprintProject('Build a website for farmers with all the backend ready');
  const app = express(); app.use(express.json());
  registerDeviceRoutes(app, {
    query: (s, p) => pool.query(s, p), validateSession: async (t) => (t === 'zeal-token' ? { uid: 'zeal' } : null), getOwnerKey: getConversationOwnerKey,
    adminToken: 'admin-token-value-for-tests-only-0000', deviceTokenSecret: 'x'.repeat(40),
    loadProjectSource: async ({ projectId }) => (projectId === 'farm1' ? { project: { id: 'farm1', name: farm.name }, files: farm.files } : null),
  });
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { if (skip) return; await new Promise((r) => server.close(r)); await pool.end(); });

async function pair(folders, { allowCommands = true } = {}) {
  const code = await call('POST', '/api/devices/pairing-codes', { token: 'zeal-token' });
  const paired = await call('POST', '/api/device/pair', { body: { code: code.body.code, name: 'Run PC', platform: 'windows' } });
  assert.equal(paired.status, 201);
  await call('PUT', `/api/devices/${paired.body.device_id}/permissions/terminal.run`, { token: 'zeal-token', body: { enabled: true, auto_max_level: 1 } });
  const companion = createCompanion({ base, deviceId: paired.body.device_id, getRefreshSecret: async () => paired.body.refresh_secret, getApprovedFolders: async () => folders, getAllowCommands: async () => allowCommands, waitSeconds: 0, log: () => {} });
  return { id: paired.body.device_id, secret: paired.body.refresh_secret, companion };
}
const state = async (taskId) => (await call('GET', `/api/device-tasks/${taskId}`, { token: 'zeal-token' })).body;
async function request(id, payload) {
  const made = await call('POST', `/api/devices/${id}/tasks`, { token: 'zeal-token', body: { kind: 'project.run', payload } });
  assert.equal(made.status, 201); assert.equal(made.body.approval_required, true);
  return made.body.task;
}

test('a project run waits for approval and nothing is written or fetched before it', { skip }, async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'run-'));
  const { id, companion } = await pair([folder]);
  const task = await request(id, { project_id: 'farm1' });
  for (let i = 0; i < 2; i++) await companion.step();
  const s = await state(task.id);
  assert.equal(s.task.status, 'awaiting_approval'); assert.equal(s.events.length, 0);
  assert.match(s.task.approval_summary, /Download project farm1/);
});

test('approved: the farm project is downloaded to the PC and its own tests really pass', { skip }, async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'run-'));
  const { id, companion } = await pair([folder]);
  const task = await request(id, { project_id: 'farm1', mode: 'test' });
  assert.equal((await call('POST', `/api/device-tasks/${task.id}/approve`, { token: 'zeal-token', body: { action_hash: task.action_hash } })).status, 200);
  await companion.step(); await companion.idle();
  const s = await state(task.id);
  const text = JSON.stringify(s.events);
  assert.equal(s.task.status, 'succeeded', text.slice(0, 600));
  assert.match(text, /wrote \d+ files/); assert.match(text, /pass/);
  assert.equal(await readFile(path.join(folder, 'zearn-projects', 'farmers-market', 'package.json'), 'utf8').then(Boolean), true);
});

test('approved start: the real backend answers on a local port, then Stop ends it', { skip }, async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'run-'));
  const { id, companion } = await pair([folder]);
  const task = await request(id, { project_id: 'farm1', mode: 'start' });
  await call('POST', `/api/device-tasks/${task.id}/approve`, { token: 'zeal-token', body: { action_hash: task.action_hash } });
  await companion.step();
  let url = null;
  for (let i = 0; i < 40 && !url; i++) {
    await new Promise((r) => setTimeout(r, 500));
    const m = JSON.stringify((await state(task.id)).events).match(/Open (http:\/\/localhost:\d+)/);
    if (m) url = m[1];
  }
  assert.ok(url, 'the companion reported a local address');
  const page = await fetch(url); assert.equal(page.status, 200); assert.match(await page.text(), /<html/i);
  await call('POST', `/api/device-tasks/${task.id}/cancel`, { token: 'zeal-token' });
  await companion.step(); await companion.idle();
  assert.equal((await state(task.id)).task.status, 'cancelled');
});

test('commands switched off on this PC refuse the run, and a rejected task is never run', { skip }, async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'run-'));
  const off = await pair([folder], { allowCommands: false });
  const t1 = await request(off.id, { project_id: 'farm1' });
  await call('POST', `/api/device-tasks/${t1.id}/approve`, { token: 'zeal-token', body: { action_hash: t1.action_hash } });
  await off.companion.step(); await off.companion.idle();
  const s1 = await state(t1.id);
  assert.equal(s1.task.status, 'failed'); assert.match(JSON.stringify(s1.events), /switched off on this PC/);
  const on = await pair([folder]);
  const t2 = await request(on.id, { project_id: 'farm1' });
  await call('POST', `/api/device-tasks/${t2.id}/reject`, { token: 'zeal-token' });
  await on.companion.step();
  assert.equal((await state(t2.id)).task.status, 'cancelled');
});

test('project files are released only to the device holding that approved task', { skip }, async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'run-'));
  const a = await pair([folder]); const b = await pair([folder]);
  const task = await request(a.id, { project_id: 'farm1' });
  const tokenFor = async (dev) => (await call('POST', '/api/device/token', { body: { device_id: dev.id, refresh_secret: dev.secret } })).body.access_token;
  // not approved yet
  assert.equal((await call('GET', `/api/device/tasks/${task.id}/project`, { token: await tokenFor(a) })).status, 404);
  await call('POST', `/api/device-tasks/${task.id}/approve`, { token: 'zeal-token', body: { action_hash: task.action_hash } });
  // approved but not yet claimed by anyone
  assert.equal((await call('GET', `/api/device/tasks/${task.id}/project`, { token: await tokenFor(a) })).status, 404);
  const next = await call('GET', '/api/device/tasks/next?wait=0', { token: await tokenFor(a) });
  assert.equal(next.body.task.id, task.id);
  assert.equal((await call('GET', `/api/device/tasks/${task.id}/project`, { token: await tokenFor(b) })).status, 404, 'another device gets nothing');
  const mine = await call('GET', `/api/device/tasks/${task.id}/project`, { token: await tokenFor(a) });
  assert.equal(mine.status, 200); assert.ok(mine.body.files.length > 3);
});

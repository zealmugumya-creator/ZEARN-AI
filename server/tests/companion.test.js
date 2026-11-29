/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { redact, isSensitiveName } from '../companion/redact.js';
import { resolveApproved } from '../companion/scope.js';
import { inspectProject } from '../companion/inspect.js';
import { protectSecret, unprotectSecret } from '../companion/secretStore.js';
import { createCompanion } from '../companion/runner.js';

test('redaction covers keys, bearer, URLs with credentials and quoted passwords with spaces', () => {
  const t = redact('password = "p@ss w0rd"\nAPI_KEY=abc123\nsk-abcdefghijklmnopqrstuv\nhttps://user:pw@host/x\nghp_abcdefghijklmnopqrstuvwx\nplain text');
  for (const leak of ['p@ss', 'abc123', 'sk-abcdefghijkl', 'user:pw', 'ghp_abcdef']) assert.ok(!t.includes(leak), leak);
  assert.match(t, /plain text/);
  assert.ok(isSensitiveName('.env') && isSensitiveName('server.key') && !isSensitiveName('index.js'));
});

test('scope: only approved folders, no escape through .. or symlinks, no folders approved means refusal', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'zc-'));
  const ok = path.join(root, 'ok'); const other = path.join(root, 'other');
  await mkdir(ok); await mkdir(other); await mkdir(path.join(ok, 'sub'));
  assert.equal(await resolveApproved(path.join(ok, 'sub'), [ok]), path.join(await (await import('node:fs/promises')).realpath(ok), 'sub'));
  await assert.rejects(resolveApproved(other, [ok]), /outside/);
  await assert.rejects(resolveApproved(path.join(ok, '..', 'other'), [ok]), /outside/);
  await symlink(other, path.join(ok, 'link')).catch(() => {});
  await assert.rejects(resolveApproved(path.join(ok, 'link'), [ok]), /outside|does not exist/);
  await assert.rejects(resolveApproved(ok, []), /No folders are approved/);
  await assert.rejects(resolveApproved('', [ok]), /required/);
});

test('inspect lists items, package scripts, git state, and never reads .env contents', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'zi-'));
  await writeFile(path.join(dir, 'package.json'), JSON.stringify({ name: 'demo', scripts: { test: 'x', build: 'y' } }));
  await writeFile(path.join(dir, '.env'), 'SECRET=hunter2');
  const git = async (args) => (args[0] === 'rev-parse' ? { ok: true, out: 'true\n' } : args[0] === 'branch' ? { ok: true, out: 'main\n' } : { ok: true, out: ' M a.js\n?? b.js\n' });
  const out = await inspectProject(dir, { approvedFolders: [dir], git });
  assert.match(out, /demo/); assert.match(out, /scripts: test, build/); assert.match(out, /git branch: main/); assert.match(out, /git changes: 2/);
  assert.match(out, /\.env.*sensitive/); assert.ok(!out.includes('hunter2'));
});

test('secret store round trips and DPAPI path refuses on non-Windows', async () => {
  assert.equal(await unprotectSecret(await protectSecret('s3cret', { platform: 'linux' }), { platform: 'linux' }), 's3cret');
  const calls = [];
  const run = async (script, input) => { calls.push(input); return 'BLOB'; };
  assert.equal(await protectSecret('abc', { platform: 'win32', run }), 'dpapi:BLOB');
  await assert.rejects(unprotectSecret('dpapi:BLOB', { platform: 'linux' }), /Windows/);
});

function fakeServer(tasks) {
  const events = []; let revoked = false; let polls = 0;
  const fetchFn = async (url, opts = {}) => {
    const u = new URL(url); const body = opts.body ? JSON.parse(opts.body) : null;
    const reply = (status, json) => ({ status, json: async () => json });
    if (u.pathname === '/api/device/token') return revoked ? reply(403, { error: 'device_revoked' }) : reply(200, { access_token: 't' });
    if (u.pathname === '/api/device/tasks/next') { polls++; return revoked ? reply(403, {}) : reply(200, { task: tasks.shift() || null, cancel: [] }); }
    const m = u.pathname.match(/tasks\/([^/]+)\/events/); if (m) { events.push({ id: m[1], ...body }); return reply(200, { ok: true }); }
    return reply(404, {});
  };
  return { fetchFn, events, revoke: () => { revoked = true; }, polls: () => polls };
}

test('companion runs ping and inspect, refuses level>1 and unknown kinds, reports every event with unique ids', async () => {
  const srv = fakeServer([
    { id: 'a', kind: 'ping', level: 1 },
    { id: 'b', kind: 'project.inspect', level: 1, payload: { path: '/x' } },
    { id: 'c', kind: 'command', level: 3, payload: { command: 'rm -rf /' } },
    { id: 'd', kind: 'mystery', level: 1 },
  ]);
  const c = createCompanion({ base: 'http://x', deviceId: 'd1', getRefreshSecret: async () => 's', getApprovedFolders: async () => [], fetchFn: srv.fetchFn, log() {}, waitSeconds: 0, inspect: async () => 'INSPECTED' });
  for (let i = 0; i < 5; i++) await c.step();
  const by = (id) => srv.events.filter((e) => e.id === id).map((e) => e.type);
  assert.deepEqual(by('a'), ['started', 'output', 'completed']);
  assert.deepEqual(by('b'), ['started', 'output', 'completed']);
  assert.deepEqual(by('c'), ['failed']); assert.deepEqual(by('d'), ['failed']);
  assert.match(srv.events.find((e) => e.id === 'c').data.error, /does not match what was approved/);
  assert.equal(new Set(srv.events.map((e) => e.event_id)).size, srv.events.length);
});

test('companion reports a refused folder as failed and stops cleanly when revoked', async () => {
  const srv = fakeServer([{ id: 'x', kind: 'project.inspect', level: 1, payload: { path: '/nope' } }]);
  const c = createCompanion({ base: 'http://x', deviceId: 'd1', getRefreshSecret: async () => 's', getApprovedFolders: async () => [], fetchFn: srv.fetchFn, log() {}, waitSeconds: 0, sleep: async () => {} });
  await c.step();
  assert.deepEqual(srv.events.filter((e) => e.id === 'x').map((e) => e.type), ['started', 'failed']);
  srv.revoke();
  const result = await c.run();
  assert.equal(result.revoked, true);
});

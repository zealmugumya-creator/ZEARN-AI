/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Unit tests for running a ZEARN project on the person's own PC (free sandbox).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { safeProjectFiles, checkPackageScripts, runProject, slugify } from '../companion/projectRunner.js';
import { validateTaskRequest, TASK_KINDS } from '../devices/devicePolicy.js';

const pkg = (scripts, deps) => ({ path: 'package.json', content: JSON.stringify({ name: 'x', scripts, ...(deps ? { dependencies: deps } : {}) }) });

test('project.run is level 3, so it can never run without an on-screen approval', () => {
  assert.equal(TASK_KINDS['project.run'].level, 3);
  assert.equal(TASK_KINDS['project.run'].retrySafe, false);
});

test('project.run requests are validated and normalised', () => {
  assert.equal(validateTaskRequest('project.run', { project_id: 'abc-123' }).payload.mode, 'test');
  assert.equal(validateTaskRequest('project.run', { project_id: 'abc-123', mode: 'start' }).payload.mode, 'start');
  assert.equal(validateTaskRequest('project.run', { project_id: '../etc' }).error, 'payload_project_id_invalid');
  assert.equal(validateTaskRequest('project.run', { project_id: 'ok', mode: 'rm -rf' }).error, 'payload_mode_invalid');
  assert.equal(validateTaskRequest('project.run', {}).ok, false);
  assert.deepEqual(Object.keys(validateTaskRequest('project.run', { project_id: 'ok', command: 'calc' }).payload).sort(), ['mode', 'project_id'], 'a caller cannot smuggle a command into the payload');
});

test('unsafe file paths from the server are refused', () => {
  for (const p of ['../evil.js', '/etc/passwd', 'C:\\Windows\\x.js', 'a/../../b.js', 'node_modules/x/index.js', '.git/config', 'a//b.js', 'con<fig.js']) {
    assert.throws(() => safeProjectFiles([{ path: p, content: 'x' }]), /Unsafe|Not allowed/, p);
  }
  assert.throws(() => safeProjectFiles([{ path: 'a.js', content: 'x' }, { path: 'A.js', content: 'y' }]), /Duplicate/);
  assert.throws(() => safeProjectFiles([{ path: 'big.js', content: 'x'.repeat(600 * 1024) }]), /too large/);
  assert.throws(() => safeProjectFiles([]), /no files/);
  assert.equal(safeProjectFiles([{ path: 'public/app.js', content: 'ok' }])[0].rel, 'public/app.js');
});

test('scripts are held to the never-allowed list, and install scripts are checked too', () => {
  const ok = safeProjectFiles([pkg({ test: 'node --test' })]);
  assert.equal(checkPackageScripts(ok, 'test').ok, true);
  assert.equal(checkPackageScripts(ok, 'start').ok, false, 'no start script');
  const bad = safeProjectFiles([pkg({ test: 'node --test', postinstall: 'powershell -enc AAAAAAAAAAAAAAAAAAAAAAAA' })]);
  assert.match(checkPackageScripts(bad, 'test').error, /postinstall/);
  const bad2 = safeProjectFiles([pkg({ test: 'shutdown /s' })]);
  assert.match(checkPackageScripts(bad2, 'test').error, /not allowed/);
  assert.equal(checkPackageScripts(safeProjectFiles([{ path: 'a.js', content: 'x' }]), 'test').ok, false, 'no package.json');
  assert.equal(checkPackageScripts(safeProjectFiles([pkg({ test: 'node --test' }, { left: '1' })]), 'test').needsInstall, true);
});

test('runProject writes inside the approved folder, runs only fixed commands, and never installs scripts', async () => {
  const base = await mkdtemp(path.join(tmpdir(), 'pr-'));
  const calls = []; const out = [];
  const run = async (o) => { calls.push(o.command); return { status: 'completed', exitCode: 0 }; };
  const r = await runProject({
    project: { id: 'p1', name: 'My Farm!' }, baseFolder: base, mode: 'test', run, onOutput: (c) => out.push(c.text),
    files: [pkg({ test: 'node --test' }, { dep: '1.0.0' }), { path: 'src/a.js', content: 'export {}' }],
  });
  assert.equal(r.status, 'completed');
  assert.deepEqual(calls, ['npm install --ignore-scripts --no-audit --no-fund', 'npm test']);
  assert.equal(path.relative(base, r.folder), path.join('zearn-projects', 'my-farm'));
  assert.equal(await readFile(path.join(r.folder, 'src', 'a.js'), 'utf8'), 'export {}');
  assert.ok(out.some(t => /installing dependencies/.test(t)));
  assert.equal(slugify('../../x'), 'x');
});

test('a project whose scripts are refused is never written or run', async () => {
  const base = await mkdtemp(path.join(tmpdir(), 'pr-'));
  let ran = false;
  const r = await runProject({ project: { name: 'bad' }, baseFolder: base, mode: 'test', run: async () => { ran = true; return { status: 'completed' }; }, files: [pkg({ test: 'shutdown /s' })] });
  assert.equal(r.status, 'failed'); assert.equal(ran, false);
});

test('start mode reports the local address once the port answers', async () => {
  const base = await mkdtemp(path.join(tmpdir(), 'pr-'));
  const out = [];
  const r = await runProject({
    project: { name: 'site' }, baseFolder: base, mode: 'start', port: 4555, probe: async () => true,
    run: async (o) => { assert.equal(o.command, 'npm start'); assert.equal(o.env.PORT, '4555'); return { status: 'cancelled', exitCode: null }; },
    onOutput: (c) => out.push(c.text), files: [pkg({ start: 'node server.js' })],
  });
  assert.equal(r.url, 'http://localhost:4555');
  assert.ok(out.some(t => /Open http:\/\/localhost:4555/.test(t)));
});

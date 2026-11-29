/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createDockerProjectRuntime } from '../dockerProjectRuntime.js';
import { selectProjectRuntime } from '../projectRuntimeSelector.js';

const env = {
  ZEARN_PROJECT_EXECUTION_ENABLED: 'true', ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD: '1',
  ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY: '1', ZEARN_DOCKER_RUNTIME_ENABLED: 'true',
  ZEARN_DOCKER_RUNTIME_IMAGE: 'node:22-alpine',
};
const files = [{ path: 'package.json', content: '{"scripts":{"test":"echo ok"}}' }];

test('docker runtime runs with no network, no caps, limits, and returns output', async () => {
  let seen;
  const rt = createDockerProjectRuntime({ env, runner: async args => { seen = args; return { exitCode: 0, stdout: 'ok', stderr: '' }; } });
  const r = await rt.run({ files, command: 'npm test' });
  assert.equal(r.provider, 'docker'); assert.equal(r.exitCode, 0); assert.equal(r.output, 'ok');
  const line = seen.join(' ');
  for (const flag of ['--network none', '--cap-drop ALL', 'no-new-privileges', '--read-only', '--memory 512m', '--pids-limit 256']) assert.ok(line.includes(flag), flag);
  assert.equal(seen.at(-3), 'sh');
});

test('docker runtime refuses unapproved commands, secrets, bad images and disabled state', async () => {
  const ok = createDockerProjectRuntime({ env, runner: async () => ({ exitCode: 0, stdout: '', stderr: '' }) });
  await assert.rejects(ok.run({ files, command: 'rm -rf /' }), /approved/);
  await assert.rejects(ok.run({ files: [{ path: '.env', content: 'X=1' }], command: 'npm test' }), /credentials|unsafe/);
  await assert.rejects(createDockerProjectRuntime({ env: { ...env, ZEARN_DOCKER_RUNTIME_IMAGE: 'x; rm -rf /' } }).run({ files, command: 'npm test' }), /IMAGE/);
  await assert.rejects(createDockerProjectRuntime({ env: { ...env, ZEARN_DOCKER_RUNTIME_ENABLED: 'false' } }).run({ files, command: 'npm test' }), /not enabled/);
});

test('docker runtime stops a timed-out container and reports a missing Docker honestly', async () => {
  const calls = [];
  const slow = createDockerProjectRuntime({ env, runner: async a => { calls.push(a[0]); return a[0] === 'run' ? { killed: true, exitCode: null, stdout: '', stderr: '' } : { exitCode: 0, stdout: '', stderr: '' }; } });
  await assert.rejects(slow.run({ files, command: 'npm test' }), /time limit/);
  assert.deepEqual(calls, ['run', 'rm']);
  const none = createDockerProjectRuntime({ env, runner: async () => ({ exitCode: null, spawnError: 'ENOENT', stdout: '', stderr: '' }) });
  await assert.rejects(none.run({ files, command: 'npm test' }), /Docker could not be started/);
});

test('selector offers docker only as the last standard Linux fallback', () => {
  assert.deepEqual(selectProjectRuntime({ env }), { ok: true, provider: 'docker', reason: null });
  assert.equal(selectProjectRuntime({ env, requirements: { dataPolicy: 'local-only' } }).ok, false);
  assert.equal(selectProjectRuntime({ env, requirements: { needsDocker: true } }).ok, false);
  assert.equal(selectProjectRuntime({ env: { ...env, E2B_API_KEY: 'k', E2B_PROJECT_TEMPLATE: 't' } }).provider, 'e2b');
});

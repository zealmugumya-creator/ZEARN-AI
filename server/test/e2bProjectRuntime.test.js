/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createE2BProjectRuntime } from '../e2bProjectRuntime.js';

const readyEnv = {
  ZEARN_PROJECT_EXECUTION_ENABLED: 'true',
  ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD: '5',
  ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY: '1',
  E2B_API_KEY: 'never-log-this-token',
  E2B_PROJECT_TEMPLATE: 'reviewed-node-template',
};

function fakeSdk({ result = { exitCode: 0, stdout: 'tests passed', stderr: '' }, runError, gate } = {}) {
  const calls = [];
  const sandbox = {
    sandboxId: 'e2b-test-sandbox',
    files: {
      async makeDir(...args) { calls.push(['makeDir', ...args]); },
      async write(...args) { calls.push(['write', ...args]); },
    },
    commands: {
      async run(...args) {
        calls.push(['run', ...args]);
        if (gate) await gate;
        if (runError) throw runError;
        return result;
      },
    },
    async kill(...args) { calls.push(['kill', ...args]); return true; },
  };
  const Sandbox = { async create(...args) { calls.push(['create', ...args]); return sandbox; } };
  return { calls, loadSdk: async () => ({ Sandbox }) };
}

test('E2B creates a short-lived, private, network-disabled sandbox and cleans it up', async () => {
  const fake = fakeSdk();
  const runtime = createE2BProjectRuntime({ env: readyEnv, loadSdk: fake.loadSdk });
  const result = await runtime.run({ files: [{ path: 'src/index.js', content: 'console.log("ok")' }], command: 'npm test' });
  const [, template, options] = fake.calls.find(call => call[0] === 'create');
  assert.equal(template, 'reviewed-node-template');
  assert.equal(options.apiKey, readyEnv.E2B_API_KEY);
  assert.equal(options.timeoutMs, 120_000);
  assert.equal(options.allowInternetAccess, false);
  assert.deepEqual(options.network.allowOut, []);
  assert.deepEqual(options.network.denyOut, ['0.0.0.0/0', '::/0']);
  assert.equal(options.network.allowPublicTraffic, false);
  assert.equal(fake.calls.find(call => call[0] === 'write')[1], '/home/user/zearn-project/src/index.js');
  const run = fake.calls.find(call => call[0] === 'run');
  assert.equal(run[1], 'npm test');
  assert.equal(run[2].cwd, '/home/user/zearn-project');
  assert.equal(run[2].timeoutMs, 60_000);
  assert.equal(fake.calls.at(-1)[0], 'kill');
  assert.equal(result.provider, 'e2b');
  assert.equal(result.exitCode, 0);
  assert.equal(result.output, 'tests passed');
});

test('E2B validates files, commands and execution limits before provider calls', async () => {
  const fake = fakeSdk();
  const runtime = createE2BProjectRuntime({ env: readyEnv, loadSdk: fake.loadSdk });
  await assert.rejects(runtime.run({ files: [{ path: '../escape', content: 'x' }], command: 'npm test' }), /unsafe file path/);
  await assert.rejects(runtime.run({ files: [{ path: '.env', content: 'x' }], command: 'npm test' }), /credentials/);
  await assert.rejects(runtime.run({ files: [{ path: 'package.json', content: '{"api_key":"abcdefgh123456"}' }], command: 'npm test' }), /credentials/);
  await assert.rejects(runtime.run({ files: [{ path: 'ok.txt', content: 'ok' }], command: 'curl example.com' }), /approved check list/);
  await assert.rejects(runtime.run({ files: [{ path: 'ok.txt', content: 'ok' }], command: 'npm test', timeoutSeconds: 1000 }), /timeout/);
  assert.equal(fake.calls.length, 0);
});

test('E2B requires explicit project execution, key, reviewed template, budget and concurrency', async () => {
  const fake = fakeSdk();
  for (const [env, message] of [
    [{ ...readyEnv, ZEARN_PROJECT_EXECUTION_ENABLED: 'false' }, /disabled/],
    [{ ...readyEnv, E2B_API_KEY: '' }, /not configured/],
    [{ ...readyEnv, E2B_PROJECT_TEMPLATE: '' }, /reviewed E2B project template/],
    [{ ...readyEnv, ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD: '' }, /budget and concurrency/],
  ]) {
    await assert.rejects(createE2BProjectRuntime({ env, loadSdk: fake.loadSdk }).run({
      files: [{ path: 'test.js', content: 'ok' }], command: 'npm test',
    }), message);
  }
  assert.equal(fake.calls.length, 0);
});

test('E2B captures nonzero test results and cleans up after command or upload failure', async () => {
  const failedCommand = fakeSdk({ runError: Object.assign(new Error('tests failed'), {
    exitCode: 2, stdout: 'assertion failed', stderr: 'stack',
  }) });
  const runtime = createE2BProjectRuntime({ env: readyEnv, loadSdk: failedCommand.loadSdk });
  const result = await runtime.run({ files: [{ path: 'test.js', content: 'throw new Error()' }], command: 'npm test' });
  assert.equal(result.exitCode, 2);
  assert.match(result.output, /assertion failed/);
  assert.match(result.output, /stack/);
  assert.equal(failedCommand.calls.at(-1)[0], 'kill');

  const uploadFailure = fakeSdk();
  const sandbox = (await uploadFailure.loadSdk()).Sandbox;
  const originalCreate = sandbox.create;
  sandbox.create = async (...args) => {
    const instance = await originalCreate(...args);
    instance.files.write = async () => { throw new Error('upload failed'); };
    return instance;
  };
  const failedUpload = createE2BProjectRuntime({ env: readyEnv, loadSdk: uploadFailure.loadSdk });
  await assert.rejects(failedUpload.run({ files: [{ path: 'test.js', content: 'ok' }], command: 'npm test' }), /upload failed/);
  assert.equal(uploadFailure.calls.at(-1)[0], 'kill');
});

test('E2B enforces configured in-process concurrency and handles pre-aborted requests', async () => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const fake = fakeSdk({ gate });
  const runtime = createE2BProjectRuntime({ env: readyEnv, loadSdk: fake.loadSdk });
  const first = runtime.run({ files: [{ path: 'test.js', content: 'ok' }], command: 'npm test' });
  await new Promise(resolve => setImmediate(resolve));
  await assert.rejects(runtime.run({ files: [{ path: 'test.js', content: 'ok' }], command: 'npm test' }), /concurrency limit/);
  release();
  assert.equal((await first).exitCode, 0);

  const controller = new AbortController();
  controller.abort();
  await assert.rejects(runtime.run({ files: [{ path: 'test.js', content: 'ok' }], command: 'npm test', signal: controller.signal }), /cancelled/);
});

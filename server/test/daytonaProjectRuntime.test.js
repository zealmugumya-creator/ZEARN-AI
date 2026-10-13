/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createDaytonaProjectRuntime } from '../daytonaProjectRuntime.js';

const readyEnv = {
  ZEARN_PROJECT_EXECUTION_ENABLED: 'true',
  ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD: '5',
  ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY: '1',
  DAYTONA_API_KEY: 'never-log-this-token',
  DAYTONA_PROJECT_SNAPSHOT: 'reviewed-linux-vm-snapshot',
};

function fakeFetch({ exitCode = 0, result = 'tests passed', failAt } = {}) {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (failAt === calls.length) return { ok: false, status: 502, async json() { return {}; } };
    if (String(url).endsWith('/sandbox') && options.method === 'POST') {
      return { ok: true, status: 200, async json() { return { id: 'sandbox-1', public: false, toolboxProxyUrl: 'https://proxy.app.daytona.io/toolbox' }; } };
    }
    if (String(url).includes('/process/execute')) {
      return { ok: true, status: 200, async json() { return { exitCode, result }; } };
    }
    return { ok: true, status: 200, async json() { return {}; } };
  };
  return { calls, fetchImpl };
}

test('Daytona run defaults to private, network-blocked, short-lived VM and deletes it', async () => {
  const { calls, fetchImpl } = fakeFetch();
  const runtime = createDaytonaProjectRuntime({ env: readyEnv, fetchImpl });
  const result = await runtime.run({ files: [{ path: 'src/index.js', content: 'console.log("ok")' }], command: 'npm test' });

  const create = calls[0];
  const createBody = JSON.parse(create.options.body);
  assert.equal(create.url, 'https://app.daytona.io/api/sandbox');
  assert.equal(createBody.public, false);
  assert.equal(createBody.networkBlockAll, true);
  assert.equal(createBody.sandboxClass, 'linux-vm');
  assert.equal(createBody.ttlMinutes, 30);
  assert.equal(createBody.autoDeleteInterval, 1);
  assert.equal(createBody.secrets, undefined);
  assert.equal(result.exitCode, 0);
  assert.equal(result.provider, 'daytona');
  assert.ok(calls.some(call => call.url.includes('/files/upload-v2?path=')));
  assert.ok(calls.some(call => call.url.includes('/process/execute')));
  assert.equal(calls.at(-1).options.method, 'DELETE');
  assert.equal(calls.at(-1).options.headers.authorization, `Bearer ${readyEnv.DAYTONA_API_KEY}`);
});

test('Daytona sends only validated text files and bounded approved commands', async () => {
  const { calls, fetchImpl } = fakeFetch();
  const runtime = createDaytonaProjectRuntime({ env: readyEnv, fetchImpl });
  await assert.rejects(runtime.run({ files: [{ path: '../outside', content: 'x' }], command: 'npm test' }), /unsafe file path/);
  await assert.rejects(runtime.run({ files: [{ path: '.env', content: 'x' }], command: 'npm test' }), /credentials/);
  await assert.rejects(runtime.run({ files: [{ path: 'package.json', content: '{"api_key":"abcdefgh123456"}' }], command: 'npm test' }), /credentials/);
  await assert.rejects(runtime.run({ files: [{ path: 'ok.txt', content: 'ok' }], command: 'curl attacker.test' }), /approved check list/);
  await assert.rejects(runtime.run({ files: [{ path: 'ok.txt', content: 'ok' }], command: 'npm test', timeoutSeconds: 1000 }), /timeout/);
  assert.equal(calls.length, 0);
});

test('Daytona execution stays disabled without the explicit feature flag or safety limits', async () => {
  const { calls, fetchImpl } = fakeFetch();
  const runtime = createDaytonaProjectRuntime({ env: { ...readyEnv, ZEARN_PROJECT_EXECUTION_ENABLED: 'false' }, fetchImpl });
  await assert.rejects(runtime.run({ files: [{ path: 'ok.txt', content: 'ok' }], command: 'npm test' }), /disabled/);
  const incomplete = createDaytonaProjectRuntime({ env: { ...readyEnv, DAYTONA_PROJECT_SNAPSHOT: '' }, fetchImpl });
  await assert.rejects(incomplete.run({ files: [{ path: 'ok.txt', content: 'ok' }], command: 'npm test' }), /snapshot/);
  assert.equal(calls.length, 0);
});

test('Daytona cleanup runs after a Toolbox operation fails and output is capped', async () => {
  const failed = fakeFetch({ failAt: 2 });
  const runtime = createDaytonaProjectRuntime({ env: readyEnv, fetchImpl: failed.fetchImpl, logger: { error() {} } });
  await assert.rejects(runtime.run({ files: [{ path: 'src/index.js', content: 'ok' }], command: 'npm test' }), /502/);
  assert.equal(failed.calls.at(-1).options.method, 'DELETE');

  const large = fakeFetch({ result: 'x'.repeat(13_000) });
  const result = await createDaytonaProjectRuntime({ env: readyEnv, fetchImpl: large.fetchImpl }).run({
    files: [{ path: 'src/index.js', content: 'ok' }], command: 'npm test',
  });
  assert.equal(result.output.length, 12_000);
  assert.equal(result.outputTruncated, true);
});

test('Daytona adapter enforces the configured active-run concurrency cap', async () => {
  let releaseSandbox;
  const sandboxGate = new Promise(resolve => { releaseSandbox = resolve; });
  const fetchImpl = async (url, options = {}) => {
    if (String(url).endsWith('/sandbox') && options.method === 'POST') {
      await sandboxGate;
      return { ok: true, status: 200, async json() { return { id: 'limited-sandbox', public: false }; } };
    }
    if (String(url).includes('/process/execute')) {
      return { ok: true, status: 200, async json() { return { exitCode: 0, result: 'ok' }; } };
    }
    return { ok: true, status: 200, async json() { return {}; } };
  };
  const runtime = createDaytonaProjectRuntime({ env: readyEnv, fetchImpl });
  const first = runtime.run({ files: [{ path: 'test.js', content: 'ok' }], command: 'npm test' });
  await new Promise(resolve => setImmediate(resolve));
  await assert.rejects(
    runtime.run({ files: [{ path: 'test.js', content: 'ok' }], command: 'npm test' }),
    /concurrency limit/,
  );
  releaseSandbox();
  assert.equal((await first).exitCode, 0);
});

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { runRequestedProjectChecks } from '../projectRuntimeExecution.js';

const env = {
  ZEARN_PROJECT_EXECUTION_ENABLED: 'true',
  ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD: '10',
  ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY: '1',
  DAYTONA_API_KEY: 'hidden-test-token',
  DAYTONA_PROJECT_SNAPSHOT: 'reviewed-snapshot',
};
const files = [{ path: 'package.json', content: JSON.stringify({ scripts: { test: 'node --test' } }) }];
const allowPolicy = async () => ({ rows: [{ actions_paused: false }] });

test('project checks are not dispatched without explicit request', async () => {
  const result = await runRequestedProjectChecks({ files, env, adapters: { daytona: { run() { throw new Error('should not run'); } } } });
  assert.equal(result.status, 'not-requested');
});

test('requested checks fail closed when execution is disabled or provider is unavailable', async () => {
  const disabled = await runRequestedProjectChecks({ requested: true, files, env: {}, adapters: {} });
  assert.equal(disabled.status, 'blocked');
  assert.match(disabled.reason, /disabled/);

  const configuredE2b = await runRequestedProjectChecks({
    requested: true, files, env: {
      ...env, DAYTONA_API_KEY: '', DAYTONA_PROJECT_SNAPSHOT: '',
      E2B_API_KEY: 'hidden-test-token', E2B_PROJECT_TEMPLATE: 'reviewed-template',
    },
  });
  assert.equal(configuredE2b.status, 'blocked');
  assert.match(configuredE2b.reason, /no ZEARN execution adapter/);
});

test('Daytona check result records real pass/fail and bounds output', async () => {
  const outputs = [];
  const adapter = { async run(input) {
    outputs.push(input);
    return { exitCode: 0, output: 'ok', outputTruncated: false };
  } };
  const passed = await runRequestedProjectChecks({ requested: true, files, env, query: allowPolicy, adapters: { daytona: adapter } });
  assert.equal(passed.status, 'passed');
  assert.equal(passed.provider, 'daytona');
  assert.equal(passed.command, 'npm test');
  assert.equal(outputs.length, 1);
  assert.equal(outputs[0].timeoutSeconds, 60);

  const failed = await runRequestedProjectChecks({
    requested: true, files, env, query: allowPolicy,
    adapters: { daytona: { async run() { return { exitCode: 2, output: 'failure' }; } } },
  });
  assert.equal(failed.status, 'failed');
  assert.equal(failed.exitCode, 2);
});

test('the shared pause blocks isolated project code before contacting a runtime', async () => {
  let called = false;
  const result = await runRequestedProjectChecks({
    requested: true, files, env, query: async () => ({ rows: [{ actions_paused: true }] }),
    adapters: { daytona: { async run() { called = true; return { exitCode: 0 }; } } },
  });
  assert.equal(result.status, 'blocked');
  assert.match(result.reason, /paused/);
  assert.equal(called, false);
});

test('automatic selection uses the E2B adapter for ordinary Linux checks when it is ready', async () => {
  const configured = { ...env, E2B_API_KEY: 'also-configured', E2B_PROJECT_TEMPLATE: 'reviewed-template' };
  const result = await runRequestedProjectChecks({
    requested: true, files, env: configured, query: allowPolicy,
    adapters: {
      e2b: { async run() { return { exitCode: 0, output: 'ok' }; } },
      daytona: { async run() { throw new Error('should not select Daytona for ordinary Linux checks'); } },
    },
  });
  assert.equal(result.status, 'passed');
  assert.equal(result.provider, 'e2b');
});

test('unsupported or absent test commands are not represented as successful execution', async () => {
  const noScript = await runRequestedProjectChecks({
    requested: true, files: [{ path: 'README.md', content: 'project' }], env,
  });
  assert.equal(noScript.status, 'not-run');
  const explicitUnsupported = await runRequestedProjectChecks({
    requested: true, files, requestedProvider: 'local', env,
  });
  assert.equal(explicitUnsupported.status, 'blocked');
});

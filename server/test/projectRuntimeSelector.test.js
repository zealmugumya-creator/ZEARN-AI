/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectProjectRuntimeConfig, selectProjectRuntime } from '../projectRuntimeSelector.js';

const enabled = {
  NODE_ENV: 'production',
  ZEARN_PROJECT_EXECUTION_ENABLED: 'true',
  ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD: '25',
  ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY: '2',
  DAYTONA_PROJECT_SNAPSHOT: 'reviewed-snapshot',
};

test('execution is disabled by default and reports missing guardrails', () => {
  const status = inspectProjectRuntimeConfig({});
  assert.equal(status.enabled, false);
  assert.equal(selectProjectRuntime({ env: {} }).ok, false);
  assert.match(status.reasons.join(' '), /disabled/);
});

test('auto selects E2B for ordinary Linux builds when available', () => {
  const result = selectProjectRuntime({ env: { ...enabled, E2B_API_KEY: 'present', E2B_PROJECT_TEMPLATE: 'reviewed-template', DAYTONA_API_KEY: 'present' } });
  assert.deepEqual(result, { ok: true, provider: 'e2b', reason: null });
});

test('auto selects Daytona for Windows or nested-Docker requirements', () => {
  const env = { ...enabled, E2B_API_KEY: 'present', E2B_PROJECT_TEMPLATE: 'reviewed-template', DAYTONA_API_KEY: 'present' };
  assert.equal(selectProjectRuntime({ env, requirements: { os: 'windows' } }).provider, 'daytona');
  assert.equal(selectProjectRuntime({ env, requirements: { needsDocker: true } }).provider, 'daytona');
});

test('unconfigured or incompatible explicit provider fails closed without fallback', () => {
  const result = selectProjectRuntime({
    requestedProvider: 'e2b', env: { ...enabled, DAYTONA_API_KEY: 'present' }, requirements: { os: 'windows' },
  });
  assert.equal(result.ok, false);
  assert.equal(result.provider, null);
});

test('local-only policy selects only a declared isolated local runner', () => {
  const env = {
    ...enabled,
    ZEARN_LOCAL_RUNTIME_ENABLED: 'true',
    ZEARN_LOCAL_RUNTIME_URL: 'https://runner.zearn.internal',
    ZEARN_LOCAL_RUNTIME_TOKEN: 'present',
    ZEARN_LOCAL_RUNTIME_ISOLATION: 'microvm',
    ZEARN_LOCAL_RUNTIME_OS: 'linux',
    E2B_API_KEY: 'present', E2B_PROJECT_TEMPLATE: 'reviewed-template',
  };
  const result = selectProjectRuntime({ env, requirements: { dataPolicy: 'local-only' } });
  assert.deepEqual(result, { ok: true, provider: 'local', reason: null });
});

test('local-only policy never falls back to managed providers', () => {
  const result = selectProjectRuntime({
    env: { ...enabled, E2B_API_KEY: 'present', E2B_PROJECT_TEMPLATE: 'reviewed-template' }, requirements: { dataPolicy: 'local-only' },
  });
  assert.equal(result.ok, false);
  assert.equal(result.provider, null);
});

test('local runner is not selected for OS or Docker capabilities it has not declared', () => {
  const env = {
    ...enabled,
    ZEARN_LOCAL_RUNTIME_ENABLED: 'true',
    ZEARN_LOCAL_RUNTIME_URL: 'https://runner.zearn.internal',
    ZEARN_LOCAL_RUNTIME_TOKEN: 'present',
    ZEARN_LOCAL_RUNTIME_ISOLATION: 'microvm',
    ZEARN_LOCAL_RUNTIME_OS: 'linux',
  };
  assert.equal(selectProjectRuntime({ env, requirements: { os: 'windows' } }).ok, false);
  assert.equal(selectProjectRuntime({ env, requirements: { needsDocker: true } }).ok, false);
});

test('local runner requires HTTPS, a token, explicit opt-in, and declared VM isolation', () => {
  const env = {
    ...enabled,
    ZEARN_LOCAL_RUNTIME_ENABLED: 'true',
    ZEARN_LOCAL_RUNTIME_URL: 'http://runner.example.invalid',
    ZEARN_LOCAL_RUNTIME_TOKEN: 'present',
    ZEARN_LOCAL_RUNTIME_ISOLATION: 'docker',
    ZEARN_LOCAL_RUNTIME_OS: 'linux',
  };
  assert.equal(inspectProjectRuntimeConfig(env).configured.local, false);
});

test('local-only runner rejects public endpoints even when they use HTTPS', () => {
  const env = {
    ...enabled,
    ZEARN_LOCAL_RUNTIME_ENABLED: 'true',
    ZEARN_LOCAL_RUNTIME_URL: 'https://public-runner.example.com',
    ZEARN_LOCAL_RUNTIME_TOKEN: 'present',
    ZEARN_LOCAL_RUNTIME_ISOLATION: 'microvm',
    ZEARN_LOCAL_RUNTIME_OS: 'linux',
  };
  assert.equal(inspectProjectRuntimeConfig(env).configured.local, false);
});

test('status object never returns configured secret values', () => {
  const status = inspectProjectRuntimeConfig({
    ...enabled, E2B_API_KEY: 'do-not-leak', E2B_PROJECT_TEMPLATE: 'reviewed-template', DAYTONA_API_KEY: 'also-do-not-leak',
  });
  assert.equal(JSON.stringify(status).includes('do-not-leak'), false);
  assert.deepEqual(status.configured, { daytona: true, e2b: true, local: false, docker: false });
});

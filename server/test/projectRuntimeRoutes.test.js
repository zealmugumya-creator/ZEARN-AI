/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { registerProjectRuntimeStatusRoute } from '../projectRuntimeRoutes.js';

test('runtime status is identity-protected and reports configured provider adapter availability', () => {
  const routes = new Map();
  const identity = () => {};
  registerProjectRuntimeStatusRoute({ get: (path, middleware, handler) => routes.set(path, { middleware, handler }) }, {
    resolveIdentity: identity,
    env: {
      NODE_ENV: 'production',
      ZEARN_PROJECT_EXECUTION_ENABLED: 'true',
      ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD: '20',
      ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY: '1',
      E2B_API_KEY: 'private-test-key',
      E2B_PROJECT_TEMPLATE: 'reviewed-template',
    },
    adapters: { e2b: { run() {} } },
    previewRuntime: { inspect() { return { available: false, provider: null, reason: 'Interactive preview is disabled.' }; } },
  });
  const route = routes.get('/api/project-runtime/status');
  assert.equal(route.middleware, identity);
  let payload;
  route.handler({}, { json(value) { payload = value; return this; } });
  assert.equal(payload.executionEnabled, true);
  assert.equal(payload.configurationReady, true);
  assert.equal(payload.executionMode, 'e2b-opt-in-checks');
  assert.equal(payload.executionAdapterAvailable, true);
  assert.equal(payload.recommendedProvider, 'e2b');
  assert.equal(payload.interactivePreview.available, false);
  assert.equal(JSON.stringify(payload).includes('private-test-key'), false);
});

test('runtime status rejects incomplete provider config without leaking secret values', () => {
  const routes = new Map();
  registerProjectRuntimeStatusRoute({ get: (path, _middleware, handler) => routes.set(path, handler) }, {
    resolveIdentity: () => {}, env: { DAYTONA_API_KEY: 'private-test-key' },
  });
  let payload;
  routes.get('/api/project-runtime/status')({}, { json(value) { payload = value; return this; } });
  assert.equal(payload.executionEnabled, false);
  assert.equal(payload.configurationReady, false);
  assert.equal(payload.recommendedProvider, null);
  assert.equal(payload.executionAdapterAvailable, false);
  assert.equal(JSON.stringify(payload).includes('private-test-key'), false);
});

test('runtime status does not mark Daytona ready when its reviewed snapshot is missing', () => {
  const routes = new Map();
  registerProjectRuntimeStatusRoute({ get: (path, _middleware, handler) => routes.set(path, handler) }, {
    resolveIdentity: () => {}, env: {
      ZEARN_PROJECT_EXECUTION_ENABLED: 'true',
      ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD: '10',
      ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY: '1',
      DAYTONA_API_KEY: 'secret-value',
    },
  });
  let payload;
  routes.get('/api/project-runtime/status')({}, { json(value) { payload = value; return this; } });
  assert.equal(payload.executionAdapterAvailable, false);
  assert.equal(payload.recommendedProvider, null);
  assert.ok(payload.diagnostics.some(reason => reason.includes('DAYTONA_PROJECT_SNAPSHOT')));
  assert.equal(JSON.stringify(payload).includes('secret-value'), false);
});

test('runtime status exposes the selected managed provider opt-in mode only with full config', () => {
  const routes = new Map();
  registerProjectRuntimeStatusRoute({ get: (path, _middleware, handler) => routes.set(path, handler) }, {
    resolveIdentity: () => {}, env: {
      ZEARN_PROJECT_EXECUTION_ENABLED: 'true',
      ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD: '10',
      ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY: '1',
      DAYTONA_API_KEY: 'secret-value',
      DAYTONA_PROJECT_SNAPSHOT: 'reviewed-snapshot',
    },
    adapters: { daytona: { run() {} } },
  });
  let payload;
  routes.get('/api/project-runtime/status')({}, { json(value) { payload = value; return this; } });
  assert.equal(payload.executionAdapterAvailable, true);
  assert.equal(payload.executionMode, 'daytona-opt-in-checks');
  assert.equal(payload.recommendedProvider, 'daytona');
  assert.equal(JSON.stringify(payload).includes('secret-value'), false);
  assert.match(payload.budgetPolicy, /not a ZEARN-enforced hard billing cap/);
});

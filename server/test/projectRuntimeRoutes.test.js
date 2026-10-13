/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { registerProjectRuntimeStatusRoute } from '../projectRuntimeRoutes.js';

test('runtime status is identity-protected and clearly reports selection-only state', () => {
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
    },
  });
  const route = routes.get('/api/project-runtime/status');
  assert.equal(route.middleware, identity);
  let payload;
  route.handler({}, { json(value) { payload = value; return this; } });
  assert.equal(payload.executionEnabled, false);
  assert.equal(payload.configurationReady, true);
  assert.equal(payload.executionMode, 'provider-selection-only');
  assert.equal(payload.recommendedProvider, 'e2b');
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
  assert.equal(JSON.stringify(payload).includes('private-test-key'), false);
});

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { registerProjectSourceRoute } from '../projectSourceRoutes.js';

function makeRoute(overrides = {}) {
  const routes = new Map();
  const resolveIdentity = () => {};
  const app = {
    get: (path, middleware, handler) => routes.set(`GET ${path}`, { middleware, handler }),
    post: (path, middleware, handler) => routes.set(`POST ${path}`, { middleware, handler }),
  };
  registerProjectSourceRoute(app, {
    resolveIdentity,
    query: async () => ({ rows: [{ actions_paused: false }], rowCount: 1 }),
    getProject: async () => ({ id: 'project-1', name: 'Private app' }),
    listArtifacts: async () => [
      { id: 'archive-2', project_id: 'project-1', format: 'zip' },
      { id: 'not-zip', project_id: 'project-1', format: 'pdf' },
    ],
    getArtifact: async () => ({ id: 'archive-2', project_id: 'project-1', format: 'zip', content: Buffer.from('zip') }),
    extractProjectArchive: async () => [{ path: 'index.html', content: '<h1>App</h1>' }],
    ...overrides,
  });
  return {
    route: routes.get('GET /api/projects/:projectId/source'),
    previewRoute: routes.get('POST /api/projects/:projectId/interactive-preview'),
    simulationCheckRoute: routes.get('POST /api/projects/:projectId/simulation-checks'),
    listMeasurementsRoute: routes.get('GET /api/projects/:projectId/simulation-checks'),
    resolveIdentity,
  };
}

function response() {
  return {
    code: 200, headers: {}, body: null,
    status(code) { this.code = code; return this; },
    setHeader(name, value) { this.headers[name] = value; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('project source route requires owner middleware and returns only verified project files without caching', async () => {
  const { route, resolveIdentity } = makeRoute();
  assert.equal(route.middleware, resolveIdentity);
  const res = response();
  await route.handler({ conversationOwnerKey: 'user:owner-a', params: { projectId: 'project-1' } }, res);
  assert.equal(res.code, 200);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.deepEqual(res.body, {
    project: { id: 'project-1', name: 'Private app' },
    files: [{ path: 'index.html', content: '<h1>App</h1>' }],
  });
});

test('project source route does not disclose a project belonging to another owner', async () => {
  const { route } = makeRoute({ getProject: async ({ ownerKey }) => ownerKey === 'user:owner-a' ? { id: 'project-1' } : null });
  const res = response();
  await route.handler({ conversationOwnerKey: 'user:owner-b', params: { projectId: 'project-1' } }, res);
  assert.equal(res.code, 404);
  assert.equal(res.body.error, 'Project source archive not found.');
});

test('project source route rejects a mismatched archive even when an owner-scoped artifact lookup returns it', async () => {
  const { route } = makeRoute({ getArtifact: async () => ({ id: 'wrong-project-archive', project_id: 'other-project', format: 'zip', content: Buffer.from('zip') }) });
  const res = response();
  await route.handler({ conversationOwnerKey: 'user:owner-a', params: { projectId: 'project-1' } }, res);
  assert.equal(res.code, 404);
});

test('interactive preview is created from the owner-scoped saved project ZIP, never request-supplied files', async () => {
  let input;
  const { previewRoute, resolveIdentity } = makeRoute({
    previewRuntime: { async start(value) { input = value; return { id: 'eprev_abc', url: 'https://4173-test.e2b.app', expiresAt: '2026-10-14T12:00:00.000Z', provider: 'e2b' }; } },
  });
  assert.equal(previewRoute.middleware, resolveIdentity);
  const res = response();
  await previewRoute.handler({ conversationOwnerKey: 'user:owner-a', params: { projectId: 'project-1' }, body: { files: [{ path: 'pwned', content: 'ignored' }] } }, res);
  assert.equal(res.code, 201);
  assert.equal(input.ownerKey, 'user:owner-a');
  assert.equal(input.projectId, 'project-1');
  assert.deepEqual(input.files, [{ path: 'index.html', content: '<h1>App</h1>' }]);
  assert.deepEqual(res.body, {
    preview_id: 'eprev_abc', project_id: 'project-1', preview_url: 'https://4173-test.e2b.app',
    preview_expires_at: '2026-10-14T12:00:00.000Z', preview_provider: 'e2b',
  });
});

test('the shared action pause blocks interactive preview before invoking the sandbox', async () => {
  let called = false;
  const { previewRoute } = makeRoute({
    query: async () => ({ rows: [{ actions_paused: true }] }),
    previewRuntime: { async start() { called = true; } },
  });
  const res = response();
  await previewRoute.handler({ conversationOwnerKey: 'user:owner-a', params: { projectId: 'project-1' } }, res);
  assert.equal(res.code, 423);
  assert.match(res.body.error, /paused/);
  assert.equal(called, false);
});

test('interactive preview hides another owner project and fails clearly if preview runtime is not configured', async () => {
  let called = false;
  const { previewRoute: denied } = makeRoute({
    getProject: async () => null,
    previewRuntime: { async start() { called = true; } },
  });
  const deniedResponse = response();
  await denied.handler({ conversationOwnerKey: 'user:owner-b', params: { projectId: 'project-1' } }, deniedResponse);
  assert.equal(deniedResponse.code, 404);
  assert.equal(called, false);

  const { previewRoute: unavailable } = makeRoute();
  const unavailableResponse = response();
  await unavailable.handler({ conversationOwnerKey: 'user:owner-a', params: { projectId: 'project-1' } }, unavailableResponse);
  assert.equal(unavailableResponse.code, 503);
});

test('software test measurement requires explicit execution opt-in and uses only owner-validated archived files', async () => {
  let input;
  let persistedResult;
  const result = { id: 'measurement-1', project_id: 'project-1', source_artifact_id: 'archive-2', status: 'passed' };
  const { simulationCheckRoute, resolveIdentity } = makeRoute({
    runChecks: async request => { input = request; return { status: 'passed', provider: 'e2b', command: 'npm test', exitCode: 0, output: 'password=secret-value' }; },
    query: async (sql, values) => {
      if (sql.includes('zearn_action_policy')) return { rows: [{ actions_paused: false }], rowCount: 1 };
      if (sql.includes('INSERT INTO zearn_simulation_measurements')) {
        persistedResult = JSON.parse(values[5]);
        return { rowCount: 1, rows: [result] };
      }
      return { rowCount: 1, rows: [result] };
    },
  });
  assert.equal(simulationCheckRoute.middleware, resolveIdentity);
  const denied = response();
  await simulationCheckRoute.handler({ conversationOwnerKey: 'user:owner-a', params: { projectId: 'project-1' }, body: {} }, denied);
  assert.equal(denied.code, 400);
  assert.equal(input, undefined);

  const res = response();
  await simulationCheckRoute.handler({ conversationOwnerKey: 'user:owner-a', params: { projectId: 'project-1' }, body: { execute: true } }, res);
  assert.equal(res.code, 201);
  assert.deepEqual(input.files, [{ path: 'index.html', content: '<h1>App</h1>' }]);
  assert.equal(input.requested, true);
  assert.equal(res.body.status, 'passed');
  assert.equal(persistedResult.measured, true);
  assert.equal(persistedResult.outputExcerpt.includes('secret-value'), false);
  assert.equal(persistedResult.outputHash.length, 64);
});

test('software test measurement hides projects owned by another user', async () => {
  let executed = false;
  const { simulationCheckRoute } = makeRoute({
    getProject: async () => null,
    runChecks: async () => { executed = true; return { status: 'passed' }; },
  });
  const res = response();
  await simulationCheckRoute.handler({ conversationOwnerKey: 'user:owner-b', params: { projectId: 'project-1' }, body: { execute: true } }, res);
  assert.equal(res.code, 404);
  assert.equal(executed, false);
});

test('software measurement history remains scoped to its project owner', async () => {
  const { listMeasurementsRoute } = makeRoute({ query: async () => ({ rows: [{ id: 'measurement-1', status: 'passed' }] }) });
  const owner = response();
  await listMeasurementsRoute.handler({ conversationOwnerKey: 'user:owner-a', params: { projectId: 'project-1' } }, owner);
  assert.equal(owner.code, 200);
  assert.equal(owner.body.measurements[0].id, 'measurement-1');

  const { listMeasurementsRoute: deniedRoute } = makeRoute({ getProject: async () => null, query: async () => { throw new Error('Should not query another tenant'); } });
  const denied = response();
  await deniedRoute.handler({ conversationOwnerKey: 'user:owner-b', params: { projectId: 'project-1' } }, denied);
  assert.equal(denied.code, 404);
});

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { registerProjectSourceRoute } from '../projectSourceRoutes.js';

function makeRoute(overrides = {}) {
  const routes = new Map();
  const resolveIdentity = () => {};
  registerProjectSourceRoute({ get: (path, middleware, handler) => routes.set(path, { middleware, handler }) }, {
    resolveIdentity,
    query: () => {},
    getProject: async () => ({ id: 'project-1', name: 'Private app' }),
    listArtifacts: async () => [
      { id: 'archive-2', project_id: 'project-1', format: 'zip' },
      { id: 'not-zip', project_id: 'project-1', format: 'pdf' },
    ],
    getArtifact: async () => ({ id: 'archive-2', project_id: 'project-1', format: 'zip', content: Buffer.from('zip') }),
    extractProjectArchive: async () => [{ path: 'index.html', content: '<h1>App</h1>' }],
    ...overrides,
  });
  return { route: routes.get('/api/projects/:projectId/source'), resolveIdentity };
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
  assert.equal(res.body.error, 'Project not found.');
});

test('project source route rejects a mismatched archive even when an owner-scoped artifact lookup returns it', async () => {
  const { route } = makeRoute({ getArtifact: async () => ({ id: 'wrong-project-archive', project_id: 'other-project', format: 'zip', content: Buffer.from('zip') }) });
  const res = response();
  await route.handler({ conversationOwnerKey: 'user:owner-a', params: { projectId: 'project-1' } }, res);
  assert.equal(res.code, 404);
});

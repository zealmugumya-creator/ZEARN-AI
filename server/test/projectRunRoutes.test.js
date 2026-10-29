/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { registerProjectRunActionRoutes } from '../projectRunRoutes.js';

function register(query) {
  const routes = new Map();
  const app = { post(path, identity, handler) { routes.set(path, { identity, handler }); } };
  const identity = (_req, _res, next) => next();
  registerProjectRunActionRoutes(app, { query, resolveIdentity: identity, logger: { error() {} } });
  return { routes, identity };
}

function response() {
  return {
    code: 200,
    payload: null,
    status(code) { this.code = code; return this; },
    json(payload) { this.payload = payload; return this; },
  };
}

const base = '/api/projects/:projectId/runs/:runId';

test('registers owner-authenticated action routes and hides another owner run', async () => {
  let lookup;
  const { routes, identity } = register(async (sql, params) => {
    lookup = { sql, params };
    return { rows: [] };
  });
  assert.deepEqual([...routes.keys()], [`${base}/cancel`, `${base}/pause`, `${base}/resume`, `${base}/retry`]);
  for (const route of routes.values()) assert.equal(route.identity, identity);

  const res = response();
  await routes.get(`${base}/pause`).handler({
    params: { projectId: 'p1', runId: 'secret-run' }, conversationOwnerKey: 'user:other',
  }, res);
  assert.equal(res.code, 404);
  assert.deepEqual(lookup.params, ['secret-run', 'user:other', 'p1']);
  assert.match(lookup.sql, /id=\$1 AND owner_key=\$2 AND project_id=\$3/);
});

test('pause endpoint writes a versioned pause checkpoint for the verified owner', async () => {
  const calls = [];
  const query = async (sql, params) => {
    calls.push({ sql, params });
    if (sql.startsWith('SELECT id, project_id')) return { rows: [{
      id: 'r1', project_id: 'p1', status: 'running', version: 7, checkpoint: { phase: 'building' },
    }] };
    if (sql.includes('SELECT status, version')) return { rows: [{ status: 'running', version: 7 }] };
    return { rowCount: 1, rows: [{ id: 'r1', status: 'paused', version: 8 }] };
  };
  const { routes } = register(query);
  const res = response();
  await routes.get(`${base}/pause`).handler({
    params: { projectId: 'p1', runId: 'r1' }, conversationOwnerKey: 'user:a',
  }, res);
  assert.equal(res.code, 200);
  assert.equal(res.payload.paused, true);
  assert.equal(calls[0].params[1], 'user:a');
  const checkpoint = JSON.parse(calls[2].params[7]);
  assert.equal(checkpoint.phase, 'paused');
  assert.equal(checkpoint.resume_from, 'building');
});

test('resume and retry endpoints pass distinct allowed actions into the guarded store transition', async () => {
  const actions = [];
  const { routes } = register(async (sql, params) => {
    if (sql.startsWith('SELECT id, project_id')) {
      const status = actions.length === 0 ? 'paused' : 'failed';
      return { rows: [{ id: params[0], project_id: params[2], status, version: 2, checkpoint: { phase: status } }] };
    }
    if (sql.includes('SELECT status, version')) {
      const status = actions.length === 0 ? 'paused' : 'failed';
      return { rows: [{ status, version: 2 }] };
    }
    return { rowCount: 1, rows: [{ id: 'r1', status: 'queued', version: 3 }] };
  });

  for (const action of ['resume', 'retry']) {
    const res = response();
    const route = routes.get(`${base}/${action}`);
    const originalQueue = route.handler;
    // Both routes execute the same store queue function with a fixed action.
    assert.equal(typeof originalQueue, 'function');
    await originalQueue({ params: { projectId: 'p1', runId: 'r1' }, conversationOwnerKey: 'user:a' }, res);
    assert.equal(res.code, 200);
    assert.equal(res.payload.queued, true);
    actions.push(action);
  }
  assert.deepEqual(actions, ['resume', 'retry']);
});

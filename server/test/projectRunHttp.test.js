/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { registerProjectRunActionRoutes } from '../projectRunRoutes.js';

test('project-run HTTP actions require identity and hide runs from other owners', async t => {
  let express;
  try {
    ({ default: express } = await import('express'));
  } catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND') {
      t.skip('Install server dependencies to run the project-run HTTP integration test');
      return;
    }
    throw error;
  }

  const record = {
    id: 'run-1', project_id: 'project-1', status: 'running', version: 4,
    checkpoint: { phase: 'building' },
  };
  const query = async (sql, params = []) => {
    if (sql.startsWith('SELECT id, project_id')) {
      const [runId, ownerKey, projectId] = params;
      return runId === record.id && ownerKey === 'user:zeal' && projectId === record.project_id
        ? { rows: [{ ...record }] }
        : { rows: [] };
    }
    if (sql.includes('SELECT status, version')) {
      const [runId, ownerKey, projectId] = params;
      return runId === record.id && ownerKey === 'user:zeal' && projectId === record.project_id
        ? { rows: [{ status: record.status, version: record.version }] }
        : { rows: [] };
    }
    if (sql.startsWith('UPDATE zearn_project_runs SET')) {
      const [runId, ownerKey, projectId, expectedVersion, status] = params;
      if (runId !== record.id || ownerKey !== 'user:zeal' || projectId !== record.project_id) {
        return { rowCount: 0, rows: [] };
      }
      if (expectedVersion !== record.version) return { rowCount: 0, rows: [] };
      record.status = status;
      record.version += 1;
      return { rowCount: 1, rows: [{ ...record }] };
    }
    throw new Error(`Unexpected project-run SQL: ${sql.slice(0, 80)}`);
  };

  const app = express();
  const resolveIdentity = (req, res, next) => {
    const owner = req.get('x-test-owner');
    if (!owner) return res.status(401).json({ error: 'Authentication required' });
    req.conversationOwnerKey = owner;
    next();
  };
  registerProjectRunActionRoutes(app, { query, resolveIdentity, logger: { error() {} } });

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const url = `${origin}/api/projects/project-1/runs/run-1/pause`;

  const anonymous = await fetch(url, { method: 'POST' });
  assert.equal(anonymous.status, 401);
  assert.equal(record.status, 'running');

  const otherOwner = await fetch(url, {
    method: 'POST', headers: { 'x-test-owner': 'user:other' },
  });
  assert.equal(otherOwner.status, 404);
  assert.deepEqual(await otherOwner.json(), { error: 'Project run not found' });
  assert.equal(record.status, 'running');

  const owner = await fetch(url, {
    method: 'POST', headers: { 'x-test-owner': 'user:zeal' },
  });
  assert.equal(owner.status, 200);
  const result = await owner.json();
  assert.equal(result.paused, true);
  assert.equal(result.run.status, 'paused');
  assert.equal(result.run.version, 5);
});

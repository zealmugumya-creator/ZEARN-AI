/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createProjectRun, getProjectRun, listProjectRuns, updateProjectRun, recoverExpiredProjectRuns,
  queueProjectRun,
  validateProjectRunInput, redactProjectRunText,
} from '../projectRunStore.js';

test('validates bounded owner-scoped run requests and structured objects', () => {
  assert.equal(validateProjectRunInput({ ownerKey: 'user:a', projectId: 'p1', requestSummary: 'Build a site' }).ok, true);
  assert.equal(validateProjectRunInput({ ownerKey: '', projectId: 'p1', requestSummary: 'Build a site' }).ok, false);
  assert.equal(validateProjectRunInput({ ownerKey: 'user:a', projectId: 'p1', requestSummary: ' ' }).ok, false);
  assert.equal(validateProjectRunInput({ ownerKey: 'user:a', projectId: 'p1', requestSummary: 'x'.repeat(8001) }).ok, false);
  assert.equal(validateProjectRunInput({ ownerKey: 'user:a', projectId: 'p1', requestSummary: 'valid', specification: [] }).ok, false);
  assert.equal(validateProjectRunInput({ ownerKey: 'user:a', projectId: 'p1', requestSummary: 'valid', runtimeProfile: { x: 'y'.repeat(9000) } }).ok, false);
});

test('redacts common credential forms before persisting run summaries', () => {
  const text = redactProjectRunText('api_key=sk-live123 password: dont-save-me Authorization: Bearer eyJhbGciOi.test');
  assert.doesNotMatch(text, /sk-live123|dont-save-me|eyJhbGciOi\.test/);
  assert.match(text, /\[REDACTED\]/);
});

test('creates a run only for a project owned by the verified owner', async () => {
  let call;
  const created = await createProjectRun({
    query: async (sql, params) => { call = { sql, params }; return { rowCount: 1, rows: [{ id: 'run-1', status: 'queued' }] }; },
    id: 'run-1', ownerKey: 'user:a', projectId: 'project-a', requestSummary: 'Build a site',
    specification: { summary: 'A small site' }, runtimeProfile: { language: 'html' },
  });
  assert.equal(created.run.status, 'queued');
  assert.match(call.sql, /FROM zearn_projects p WHERE p\.id=\$3 AND p\.owner_key=\$2/);
  assert.deepEqual(call.params, ['run-1', 'user:a', 'project-a', 'Build a site', '{"summary":"A small site"}', '{"language":"html"}']);

  const missing = await createProjectRun({
    query: async () => ({ rowCount: 0, rows: [] }), id: 'run-2', ownerKey: 'user:b',
    projectId: 'project-a', requestSummary: 'Build another site',
  });
  assert.equal(missing.notFound, true);
});

test('lists and loads runs with owner and project predicates', async () => {
  const calls = [];
  const query = async (sql, params) => { calls.push({ sql, params }); return { rows: [{ id: 'run-1' }] }; };
  assert.equal((await listProjectRuns({ query, ownerKey: 'user:a', projectId: 'p1', limit: 1000 })).length, 1);
  assert.deepEqual(calls[0].params, ['user:a', 'p1', 100]);
  assert.match(calls[0].sql, /WHERE owner_key=\$1 AND project_id=\$2/);
  assert.equal((await getProjectRun({ query, ownerKey: 'user:a', projectId: 'p1', runId: 'r1' })).id, 'run-1');
  assert.deepEqual(calls[1].params, ['r1', 'user:a', 'p1']);
});

test('uses optimistic versions and rejects invalid lifecycle transitions', async () => {
  const calls = [];
  const query = async (sql, params) => {
    calls.push({ sql, params });
    if (sql.includes('SELECT status, version')) return { rows: [{ status: 'running', version: 2 }] };
    return { rowCount: 1, rows: [{ id: 'r1', status: params[4], version: 3 }] };
  };
  const updated = await updateProjectRun({
    query, ownerKey: 'user:a', projectId: 'p1', runId: 'r1', expectedVersion: 2,
    patch: { status: 'paused', checkpoint: { phase: 'building' } },
  });
  assert.equal(updated.run.status, 'paused');
  assert.match(calls[0].sql, /id=\$1 AND owner_key=\$2 AND project_id=\$3/);
  assert.match(calls[1].sql, /version=version\+1/);
  assert.match(calls[1].sql, /version=\$4/);
  assert.match(calls[1].sql, /failure_summary=CASE WHEN \$10 THEN \$9 ELSE failure_summary END/);
  assert.equal(calls[1].params[9], false, 'checkpoint-only updates must preserve an existing failure summary');
  assert.equal(calls[1].params[7], '{"phase":"building"}');

  const stale = await updateProjectRun({ query, ownerKey: 'user:a', projectId: 'p1', runId: 'r1', expectedVersion: 1, patch: { status: 'cancelled' } });
  assert.equal(stale.conflict, true);
  const invalid = await updateProjectRun({ query, ownerKey: 'user:a', projectId: 'p1', runId: 'r1', expectedVersion: 2, patch: { status: 'queued' } });
  assert.match(invalid.error, /cannot transition/);
});

test('rejects unsupported fields and oversized checkpoints', async () => {
  const query = async () => ({ rows: [{ status: 'running', version: 1 }] });
  const unsupported = await updateProjectRun({ query, ownerKey: 'u', projectId: 'p', runId: 'r', expectedVersion: 1, patch: { command: 'rm -rf' } });
  assert.equal(unsupported.ok, false);
  const oversized = await updateProjectRun({ query, ownerKey: 'u', projectId: 'p', runId: 'r', expectedVersion: 1, patch: { checkpoint: { data: 'x'.repeat(40 * 1024) } } });
  assert.equal(oversized.ok, false);
});

test('restart recovery fails only expired running leases and preserves the interrupted phase as explicitly non-resumable', async () => {
  let call;
  const rows = [{ id: 'run-expired', project_id: 'p1', status: 'failed', checkpoint: { phase: 'interrupted', resumable: false } }];
  const recovered = await recoverExpiredProjectRuns({ query: async (sql, params) => { call = { sql, params }; return { rows }; } });
  assert.equal(recovered.length, 1);
  assert.match(call.sql, /status='running' AND lease_expires_at IS NOT NULL AND lease_expires_at <= NOW\(\)/);
  assert.match(call.sql, /'interrupted_phase', checkpoint->>'phase'/);
  assert.match(call.sql, /'resumable', false/);
  assert.match(call.sql, /version=version\+1/);
  assert.match(call.sql, /RETURNING id, project_id, status, checkpoint/);
  assert.deepEqual(call.params, undefined);
});

test('resume queues a paused run from its saved phase, clearing failure state without sharing across owners', async () => {
  const calls = [];
  const query = async (sql, params) => {
    calls.push({ sql, params });
    if (sql.startsWith('SELECT id, project_id')) return { rows: [{
      id: 'run-paused', project_id: 'p1', status: 'paused', version: 4,
      checkpoint: { phase: 'paused', resume_from: 'review', attempt: 1 },
    }] };
    if (sql.includes('SELECT status, version')) return { rows: [{ status: 'paused', version: 4 }] };
    return { rowCount: 1, rows: [{ id: 'run-paused', status: 'queued', version: 5 }] };
  };
  const resumed = await queueProjectRun({ query, ownerKey: 'user:a', projectId: 'p1', runId: 'run-paused', action: 'resume' });
  assert.equal(resumed.ok, true);
  assert.equal(resumed.run.status, 'queued');
  assert.match(calls[0].sql, /WHERE id=\$1 AND owner_key=\$2 AND project_id=\$3/);
  assert.deepEqual(JSON.parse(calls[2].params[7]), {
    phase: 'queued', resume_from: 'review', queued_from: 'paused', attempt: 2,
    queued_at: JSON.parse(calls[2].params[7]).queued_at,
  });
  assert.equal(calls[2].params[9], true);

  const hidden = await queueProjectRun({ query: async () => ({ rows: [] }), ownerKey: 'user:other', projectId: 'p1', runId: 'run-paused', action: 'resume' });
  assert.equal(hidden.notFound, true);
});

test('retry queues failed runs only; it does not silently retry active or completed work', async () => {
  let lookupStatus = 'failed';
  const query = async sql => {
    if (sql.startsWith('SELECT id, project_id')) return { rows: [{ id: 'r1', project_id: 'p1', status: lookupStatus, version: 1, checkpoint: { phase: 'interrupted', interrupted_phase: 'building' } }] };
    if (sql.includes('SELECT status, version')) return { rows: [{ status: 'failed', version: 1 }] };
    return { rowCount: 1, rows: [{ id: 'r1', status: 'queued' }] };
  };
  const queued = await queueProjectRun({ query, ownerKey: 'u', projectId: 'p1', runId: 'r1', action: 'retry' });
  assert.equal(queued.ok, true);
  lookupStatus = 'running';
  const rejected = await queueProjectRun({ query, ownerKey: 'u', projectId: 'p1', runId: 'r1', action: 'retry' });
  assert.equal(rejected.conflict, true);
});

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createTask, listProjectTasks, updateProjectTask, validateTaskInput } from '../taskStore.js';

test('validates bounded task content, statuses, and priorities', () => {
  assert.deepEqual(validateTaskInput({ title: '  Build login ', description: ' Use email ', priority: 'high' }), {
    ok: true, title: 'Build login', description: 'Use email', priority: 'high',
  });
  assert.equal(validateTaskInput({ title: ' ' }).ok, false);
  assert.equal(validateTaskInput({ title: 'x'.repeat(181) }).ok, false);
  assert.equal(validateTaskInput({ title: 'Valid', priority: 'urgent' }).ok, false);
  assert.equal(validateTaskInput({ title: 'Valid', description: 'x'.repeat(4001) }).ok, false);
});

test('creates a task only when the project belongs to the verified owner', async () => {
  let call;
  const result = await createTask({
    query: async (sql, params) => {
      call = { sql, params };
      return { rowCount: 1, rows: [{ id: 'task-1', status: 'todo' }] };
    },
    ownerKey: 'user:owner-a', projectId: 'project-1', id: 'task-1',
    input: { title: 'Build login', description: '', priority: 'high' },
  });
  assert.equal(result.task.id, 'task-1');
  assert.match(call.sql, /EXISTS\s*\(\s*SELECT 1 FROM zearn_projects WHERE id=\$3 AND owner_key=\$2/s);
  assert.deepEqual(call.params, ['task-1', 'user:owner-a', 'project-1', 'Build login', '', 'high']);
});

test('lists tasks only within both owner and project scope', async () => {
  let call;
  const tasks = await listProjectTasks({
    query: async (sql, params) => { call = { sql, params }; return { rows: [{ id: 'task-1' }] }; },
    ownerKey: 'user:owner-a', projectId: 'project-1',
  });
  assert.equal(tasks.length, 1);
  assert.match(call.sql, /t\.owner_key=\$1 AND t\.project_id=\$2/);
  assert.match(call.sql, /p\.owner_key=t\.owner_key/);
  assert.deepEqual(call.params, ['user:owner-a', 'project-1']);
});

test('updates only a valid status on an owner-owned task in the project', async () => {
  let call;
  const updated = await updateProjectTask({
    query: async (sql, params) => { call = { sql, params }; return { rowCount: 1, rows: [{ id: 'task-1', status: 'done' }] }; },
    ownerKey: 'user:owner-a', projectId: 'project-1', taskId: 'task-1', patch: { status: 'done' },
  });
  assert.equal(updated.task.status, 'done');
  assert.match(call.sql, /t\.id=\$1 AND t\.owner_key=\$2 AND t\.project_id=\$3/);
  assert.deepEqual(call.params, ['task-1', 'user:owner-a', 'project-1', 'done']);
  assert.equal((await updateProjectTask({ query: async () => ({ rowCount: 0, rows: [] }), ownerKey: 'u', projectId: 'p', taskId: 't', patch: { status: 'unknown' } })).ok, false);
});

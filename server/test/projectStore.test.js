/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createProject, getProject, listProjects, validateProjectInput } from '../projectStore.js';

test('validates project names and descriptions with bounded plain-text input', () => {
  assert.deepEqual(validateProjectInput({ name: '  Alpha  ', description: '  A project  ' }), {
    ok: true, name: 'Alpha', description: 'A project',
  });
  assert.equal(validateProjectInput({ name: ' ' }).ok, false);
  assert.equal(validateProjectInput({ name: 'x'.repeat(101) }).ok, false);
  assert.equal(validateProjectInput({ name: 'Alpha', description: 'x'.repeat(4001) }).ok, false);
});

test('creates projects using the verified owner key and parameterized values', async () => {
  let call;
  const result = await createProject({
    query: async (sql, params) => {
      call = { sql, params };
      return { rows: [{ id: 'project-1', name: 'Alpha', description: '' }] };
    },
    ownerKey: 'user:account-a', id: 'project-1', name: ' Alpha ', description: '',
  });
  assert.equal(result.project.id, 'project-1');
  assert.match(call.sql, /INSERT INTO zearn_projects/);
  assert.deepEqual(call.params, ['project-1', 'user:account-a', 'Alpha', '']);
});

test('lists and reads projects with explicit owner predicates', async () => {
  const calls = [];
  const query = async (sql, params) => {
    calls.push({ sql, params });
    return { rows: sql.includes('LEFT JOIN') ? [{ id: 'project-1', conversation_count: 2 }] : [] };
  };
  const listed = await listProjects({ query, ownerKey: 'user:account-a' });
  const missing = await getProject({ query, ownerKey: 'user:account-b', projectId: 'project-1' });
  assert.equal(listed[0].conversation_count, 2);
  assert.equal(missing, null);
  assert.match(calls[0].sql, /WHERE p\.owner_key=\$1/);
  assert.deepEqual(calls[0].params, ['user:account-a']);
  assert.match(calls[1].sql, /id=\$1 AND owner_key=\$2/);
  assert.deepEqual(calls[1].params, ['project-1', 'user:account-b']);
});

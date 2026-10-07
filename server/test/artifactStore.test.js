/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteArtifact, getArtifact, listArtifacts, saveArtifact } from '../artifactStore.js';

test('stores only bounded ZIP artifacts and requires project ownership when linked', async () => {
  let call;
  const content = Buffer.from('PK test archive');
  const saved = await saveArtifact({
    query: async (sql, params) => { call = { sql, params }; return { rowCount: 1, rows: [{ id: 'a1', filename: 'project.zip' }] }; },
    id: 'a1', ownerKey: 'user:one', projectId: 'p1', filename: 'project.zip', format: 'zip', content,
  });
  assert.equal(saved.ok, true);
  assert.match(call.sql, /EXISTS\s*\(\s*SELECT 1 FROM zearn_projects WHERE id=\$3 AND owner_key=\$2/s);
  assert.deepEqual(call.params, ['a1', 'user:one', 'p1', 'project.zip', 'zip', content.length, content]);
  assert.equal((await saveArtifact({ id: 'a2', ownerKey: 'u', filename: '../escape.zip', format: 'zip', content })).ok, false);
  assert.equal((await saveArtifact({ id: 'a2', ownerKey: 'u', filename: 'x.bin', format: 'exe', content })).ok, false);
  assert.equal((await saveArtifact({ id: 'a2', ownerKey: 'u', filename: 'empty.zip', format: 'zip', content: Buffer.alloc(0) })).ok, false);
});

test('lists metadata and reads binary content only for the verified owner', async () => {
  const calls = [];
  const query = async (sql, params) => {
    calls.push({ sql, params });
    return { rowCount: 1, rows: [{ id: 'a1', filename: 'project.zip', content: Buffer.from('PK') }] };
  };
  const list = await listArtifacts({ query, ownerKey: 'user:one', projectId: 'p1' });
  assert.equal(list[0].id, 'a1');
  assert.match(calls[0].sql, /a\.owner_key=\$1 AND \(\$2::text IS NULL OR a\.project_id=\$2\)/);
  assert.deepEqual(calls[0].params, ['user:one', 'p1']);
  const artifact = await getArtifact({ query, ownerKey: 'user:one', artifactId: 'a1' });
  assert.equal(artifact.content.toString(), 'PK');
  assert.match(calls[1].sql, /WHERE id=\$1 AND owner_key=\$2/);
  assert.deepEqual(calls[1].params, ['a1', 'user:one']);
  assert.equal(await deleteArtifact({ query, ownerKey: 'user:one', artifactId: 'a1' }), true);
  assert.match(calls[2].sql, /DELETE FROM zearn_artifacts WHERE id=\$1 AND owner_key=\$2/);
  assert.deepEqual(calls[2].params, ['a1', 'user:one']);
});

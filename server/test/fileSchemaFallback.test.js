import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { isMissingFileSchemaError } from '../fileIntelligenceStore.js';

test('only missing table or column errors count as an unapplied file migration', () => {
  assert.equal(isMissingFileSchemaError({ code: '42P01' }), true);
  assert.equal(isMissingFileSchemaError({ code: '42703' }), true);
  for (const code of ['23505', '53300', '08006', undefined]) assert.equal(isMissingFileSchemaError({ code }), false);
  assert.equal(isMissingFileSchemaError(null), false);
});

test('upload falls back to this-message-only when file tables are missing, and still rejects other failures', async () => {
  const src = await readFile(new URL('../serverPatch.js', import.meta.url), 'utf8');
  assert.match(src, /if \(isMissingFileSchemaError\(storeError\)\) \{[\s\S]*storageStatus = 'ephemeral'[\s\S]*\} else \{[\s\S]*File storage is temporarily unavailable/);
});

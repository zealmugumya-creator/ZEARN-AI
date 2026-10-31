import test from 'node:test';
import assert from 'node:assert/strict';
import { expandTestTargets } from '../scripts/run-tests.mjs';

const fakeFs = tree => ({
  existsSync: p => p in tree,
  statSync: p => ({ isDirectory: () => Array.isArray(tree[p]) }),
  readdirSync: p => tree[p],
});

test('expands a directory to its test files only, sorted', () => {
  const fs = fakeFs({ tests: ['b.test.js', 'a.test.js', 'helper.js', 'x.test.mjs', 'notes.md'] });
  assert.deepEqual(expandTestTargets(['tests'], fs), ['tests/a.test.js', 'tests/b.test.js', 'tests/x.test.mjs']);
});

test('passes explicit files through and removes duplicates', () => {
  const fs = fakeFs({ tests: ['a.test.js'], 'tests/a.test.js': 'file', 'test/z.test.js': 'file' });
  assert.deepEqual(expandTestTargets(['tests', 'test/z.test.js', 'tests/a.test.js'], fs), ['tests/a.test.js', 'test/z.test.js']);
});

test('fails loudly on a missing target instead of silently running nothing', () => {
  assert.throws(() => expandTestTargets(['nope'], fakeFs({})), /not found/);
});

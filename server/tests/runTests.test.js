/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { expandTestTargets } from '../scripts/run-tests.mjs';

// Directory targets are joined with path.join, so expectations must use the host separator.
const joined = (...parts) => path.join(...parts);

const fakeFs = tree => ({
  existsSync: p => p in tree,
  statSync: p => ({ isDirectory: () => Array.isArray(tree[p]) }),
  readdirSync: p => tree[p],
});

test('expands a directory to its test files only, sorted', () => {
  const fs = fakeFs({ tests: ['b.test.js', 'a.test.js', 'helper.js', 'x.test.mjs', 'notes.md'] });
  assert.deepEqual(expandTestTargets(['tests'], fs),
    [joined('tests', 'a.test.js'), joined('tests', 'b.test.js'), joined('tests', 'x.test.mjs')]);
});

test('passes explicit files through and removes duplicates', () => {
  const dirFile = joined('tests', 'a.test.js');
  const explicitFile = joined('test', 'z.test.js');
  const fs = fakeFs({ tests: ['a.test.js'], [dirFile]: 'file', [explicitFile]: 'file' });
  assert.deepEqual(expandTestTargets(['tests', explicitFile, dirFile], fs), [dirFile, explicitFile]);
});

test('fails loudly on a missing target instead of silently running nothing', () => {
  assert.throws(() => expandTestTargets(['nope'], fakeFs({})), /not found/);
});

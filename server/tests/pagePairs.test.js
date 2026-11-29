/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { comparePair, summarize } from '../pagePairs.js';

const require = createRequire(import.meta.url);
const { shouldCopyServerPage, createBuildId } = require('../buildPolicy.cjs');

const b = s => Buffer.from(s);

test('identical pages are reported as same', () => {
  const r = comparePair(b('<html>a</html>'), b('<html>a</html>'));
  assert.deepEqual([r.state, r.risk, r.delta], ['same', 'none', 0]);
});

test('a much larger client copy is high risk and the build policy preserves it', () => {
  const r = comparePair(b('x'.repeat(600)), b('y'.repeat(1000)));
  assert.equal(r.state, 'differs');
  assert.equal(r.risk, 'high');
  assert.equal(r.delta, -400);
});

test('a small difference needs review but is not high risk', () => {
  assert.equal(comparePair(b('x'.repeat(990)), b('y'.repeat(1000))).risk, 'review');
  assert.equal(comparePair(b('x'.repeat(1100)), b('y'.repeat(1000))).risk, 'review');
});

test('equal size but different content still differs', () => {
  assert.equal(comparePair(b('aaaa'), b('bbbb')).state, 'differs');
});

test('missing files are handled without throwing', () => {
  assert.equal(comparePair(null, b('x')).state, 'server-missing');
  assert.equal(comparePair(b('x'), null).state, 'client-missing');
});

test('summarize groups pairs', () => {
  const s = summarize({ a: comparePair(b('1'), b('1')), b: comparePair(b('x'.repeat(10)), b('y'.repeat(100))), c: comparePair(b('xx'), b('yy')) });
  assert.deepEqual(s, { same: ['a'], differs: ['b', 'c'], highRisk: ['b'] });
});

test('build only copies identical pages or new client files', () => {
  assert.equal(shouldCopyServerPage(100, 0), true);
  assert.equal(shouldCopyServerPage(100, 100, true), true);
  assert.equal(shouldCopyServerPage(95, 100, false), false);
  assert.equal(shouldCopyServerPage(200, 100, false), false);
});

test('service-worker build id is stable for the same inputs and changes with source', () => {
  const first = createBuildId([['index.html', 'one'], ['sw.js', 'worker']]);
  const sameInputsDifferentOrder = createBuildId([['sw.js', 'worker'], ['index.html', 'one']]);
  const changed = createBuildId([['index.html', 'two'], ['sw.js', 'worker']]);
  assert.equal(first, sameInputsDifferentOrder);
  assert.notEqual(first, changed);
});

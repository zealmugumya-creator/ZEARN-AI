/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSyntheticVisionAnswer } from '../visionBenchmark.js';

test('synthetic vision benchmark accepts the fixture color and shape without unsupported scene details', () => {
  const result = evaluateSyntheticVisionAnswer('A red circular shape on a plain background.');
  assert.equal(result.passed, true);
  assert.deepEqual(result.checks.required.map(check => check.passed), [true, true]);
  assert.deepEqual(result.checks.unsupportedClaims, []);
});

test('synthetic vision benchmark rejects missing expected visual attributes', () => {
  const result = evaluateSyntheticVisionAnswer('A bright object is shown.');
  assert.equal(result.passed, false);
  assert.deepEqual(result.checks.required.map(check => check.passed), [false, false]);
});

test('synthetic vision benchmark flags known absent objects and people', () => {
  const result = evaluateSyntheticVisionAnswer('A red circle beside a man on a bed with a fan.');
  assert.equal(result.passed, false);
  assert.deepEqual(result.checks.unsupportedClaims, ['man', 'bed', 'fan']);
});

test('synthetic vision benchmark does not accept empty model output', () => {
  assert.equal(evaluateSyntheticVisionAnswer('   ').passed, false);
});

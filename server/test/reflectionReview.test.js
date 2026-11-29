/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { proposeReflectionReview } from '../cognition/reflectionReview.js';

test('proposes only aggregate human review when enough cases show a mismatch', () => {
  const rows = [
    ...Array(4).fill({ category: 'correction', expectedAction: 'correction', actualAction: 'neutral' }),
    { category: 'correction', expectedAction: 'correction', actualAction: 'correction' },
    ...Array(5).fill({ category: 'ordinary', expectedAction: 'neutral', actualAction: 'neutral' }),
    { category: 'unknown', expectedAction: 'neutral', actualAction: 'neutral', text: 'private input' },
  ];
  const result = proposeReflectionReview(rows);
  assert.equal(result.proposals.length, 1);
  assert.deepEqual(result.proposals[0], {
    category: 'correction', cases: 5, mismatches: 4, mismatchRate: 0.8,
    action: 'human_review_required',
  });
  assert.equal(result.runtimeChanges, 0);
  assert.equal(JSON.stringify(result).includes('private input'), false);
});

test('does not propose changes below sample or mismatch thresholds', () => {
  const rows = Array(4).fill({ category: 'urgency', expectedAction: 'urgency', actualAction: 'neutral' });
  assert.deepEqual(proposeReflectionReview(rows).proposals, []);
});

test('bounds options and rejects invalid evaluator configuration', () => {
  assert.throws(() => proposeReflectionReview([], { minCases: 0 }), /minCases/);
  assert.throws(() => proposeReflectionReview([], { maxProposals: 21 }), /maxProposals/);
  assert.throws(() => proposeReflectionReview(null), /array/);
});

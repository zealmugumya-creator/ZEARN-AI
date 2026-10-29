/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeCuriosityQuestions } from '../curiosityTopics.js';

test('accepts bounded model-generated questions and deduplicates case-insensitively', () => {
  assert.deepEqual(mergeCuriosityQuestions(['What is vision?'], [
    '  what   is VISION? ',
    'How can ZEARN evaluate image-answer accuracy?',
    'How can citations improve knowledge quality?',
  ]), [
    'What is vision?',
    'How can ZEARN evaluate image-answer accuracy?',
    'How can citations improve knowledge quality?',
  ]);
});

test('rejects malformed, control-character, non-string, and oversized topics', () => {
  assert.deepEqual(mergeCuriosityQuestions([], [
    null,
    42,
    '  ',
    'ab',
    'bad\nsecond line',
    'x'.repeat(201),
    'A valid research question?',
  ]), ['A valid research question?']);
});

test('bounds generated additions and total queue size', () => {
  const current = Array.from({ length: 49 }, (_, index) => `existing topic ${index}`);
  const next = mergeCuriosityQuestions(current, [
    'new topic A', 'new topic B', 'new topic C',
  ]);
  assert.equal(next.length, 50);
  assert.equal(next.at(-1), 'new topic B');
  assert.equal(next.includes('existing topic 0'), false);
});

test('does not add anything for malformed model output', () => {
  assert.deepEqual(mergeCuriosityQuestions(['kept topic'], '{not an array}'), ['kept topic']);
});

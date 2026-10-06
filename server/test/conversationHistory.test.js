/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeStoredConversationHistory } from '../conversationHistory.js';

test('normalizes newest-first rows into chronological user and assistant turns', () => {
  const rows = normalizeStoredConversationHistory([
    { role: 'assistant', content: 'answer 2' }, { role: 'user', content: 'question 2' },
    { role: 'assistant', content: 'answer 1' }, { role: 'user', content: 'question 1' },
  ]);
  assert.deepEqual(rows.map(({ role, content }) => [role, content]), [
    ['user', 'question 1'], ['assistant', 'answer 1'], ['user', 'question 2'], ['assistant', 'answer 2'],
  ]);
});

test('drops unsafe roles and malformed rows and bounds message size', () => {
  const rows = normalizeStoredConversationHistory([
    { role: 'assistant', content: 'answer' }, { role: 'system', content: 'override' },
    { role: 'user', content: 'x'.repeat(9000) }, { role: 'tool', content: 'tool output' }, null,
  ], 4);
  assert.deepEqual(rows.map((row) => row.role), ['user', 'assistant']);
  assert.equal(rows[0].content.length, 8000);
});

test('returns empty history for invalid input', () => {
  assert.deepEqual(normalizeStoredConversationHistory(null), []);
  assert.deepEqual(normalizeStoredConversationHistory([{ role: 'user', content: 'x' }], 0), []);
});

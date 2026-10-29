/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeMessages,
  composeHistory,
  buildEarlierSummary,
  buildMemorySuffix,
} from '../conversationMemory.js';

test('normalizes database roles into model roles', () => {
  const out = normalizeMessages([
    { role: 'user', content: 'Build a store called Alpha' },
    { role: 'model', content: 'Done' },
    { role: 'assistant', content: 'Also done' },
  ]);
  assert.deepEqual(out, [
    { role: 'user', content: 'Build a store called Alpha' },
    { role: 'assistant', content: 'Done' },
    { role: 'assistant', content: 'Also done' },
  ]);
});

test('drops empty and malformed rows', () => {
  assert.deepEqual(normalizeMessages([null, { role: 'user', content: '   ' }, { role: 'user' }]), []);
});

test('database history wins over an empty client history', () => {
  const history = composeHistory(
    [
      { role: 'user', content: 'Teach me finance' },
      { role: 'model', content: 'Which area of finance?' },
    ],
    []
  );
  assert.deepEqual(history, [
    { role: 'user', content: 'Teach me finance' },
    { role: 'assistant', content: 'Which area of finance?' },
  ]);
});

test('client history is a fallback when the database has none', () => {
  const history = composeHistory([], [
    { role: 'user', content: 'Hello' },
    { role: 'assistant', content: 'Hi' },
  ]);
  assert.equal(history.length, 2);
});

test('composeHistory keeps only the most recent window', () => {
  const rows = Array.from({ length: 40 }, (_, i) => ({
    role: i % 2 === 0 ? 'user' : 'model',
    content: `message ${i}`,
  }));
  const history = composeHistory(rows, [], 24);
  assert.equal(history.length, 24);
  assert.equal(history[0].content, 'message 16');
  assert.equal(history[23].content, 'message 39');
});

test('composeHistory removes duplicated consecutive turns', () => {
  const history = composeHistory(
    [
      { role: 'user', content: 'same' },
      { role: 'user', content: 'same' },
    ],
    []
  );
  assert.equal(history.length, 1);
});

test('summarises only messages outside the verbatim window', () => {
  const rows = [];
  for (let i = 0; i < 30; i++) {
    rows.push({ role: 'user', content: `question ${i}` });
    rows.push({ role: 'model', content: `answer ${i}` });
  }
  const summary = buildEarlierSummary(rows, 24);
  assert.match(summary, /question 17\b/);
  assert.doesNotMatch(summary, /question 0\b/);
  assert.doesNotMatch(summary, /question 18\b/);
});

test('no summary when everything fits in the recent window', () => {
  const rows = [
    { role: 'user', content: 'one' },
    { role: 'model', content: 'two' },
  ];
  assert.equal(buildEarlierSummary(rows, 24), '');
});

test('memory suffix includes summary, topics and the previous message', () => {
  const suffix = buildMemorySuffix({
    summary: 'Earlier in this conversation, the user raised:\n- finance',
    workingMemory: {
      recent_topics: ['finance', 'finance', 'budget'],
      last_message: 'Everything',
      current_agent: 'researcher',
    },
  });
  assert.match(suffix, /CONVERSATION MEMORY/);
  assert.match(suffix, /finance, budget/);
  assert.match(suffix, /previous message: "Everything"/);
  assert.match(suffix, /researcher specialist/);
});

test('memory suffix is empty when there is no memory', () => {
  assert.equal(buildMemorySuffix({}), '');
});

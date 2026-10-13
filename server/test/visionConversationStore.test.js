/** Copyright (C) 2026 Mugumya Zeal. All rights reserved. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidVisionConversationId, loadVisionConversation, saveVisionExchange } from '../visionConversationStore.js';

const id = '123e4567-e89b-42d3-a456-426614174000';

test('vision conversation identifiers must be UUID v4 values', () => {
  assert.equal(isValidVisionConversationId(id), true);
  assert.equal(isValidVisionConversationId('not-a-uuid'), false);
  assert.equal(isValidVisionConversationId('../private'), false);
});

test('Vision exchange transaction stores only bounded question and answer text', async () => {
  const calls = [];
  const result = await saveVisionExchange({
    ownerKey: 'user:owner-1', conversationId: id,
    question: '  What is visible?  ', answer: 'A red mug.',
    withTransaction: fn => fn({ query: async (sql, params) => {
      calls.push({ sql, params });
      if (sql.includes('SELECT id FROM conversations')) return { rowCount: 1, rows: [{ id }] };
      return { rowCount: 1, rows: [] };
    } }),
  });
  assert.equal(result, id);
  assert.deepEqual(calls.map(call => call.params), [
    [id, 'user:owner-1'],
    [id, 'What is visible?', calls[1].params[2], 'A red mug.'],
    [id, 'user:owner-1'],
  ]);
  assert.match(calls[1].sql, /conversation_messages/);
  assert.doesNotMatch(JSON.stringify(calls), /base64|image\/jpeg|frame bytes/i);
});

test('Vision exchange cannot write to a conversation owned by another account', async () => {
  let writes = 0;
  const result = await saveVisionExchange({
    ownerKey: 'user:owner-2', conversationId: id,
    question: 'Question', answer: 'Answer',
    withTransaction: fn => fn({ query: async sql => {
      if (sql.includes('SELECT id FROM conversations')) return { rowCount: 0, rows: [] };
      writes++;
      return { rowCount: 1, rows: [] };
    } }),
  });
  assert.equal(result, null);
  assert.equal(writes, 0);
});

test('first successful Vision exchange creates a titled conversation for its authenticated owner', async () => {
  const calls = [];
  const createdId = await saveVisionExchange({
    ownerKey: 'user:owner-1', question: 'What is in this image?', answer: 'A red mug.',
    withTransaction: fn => fn({ query: async (sql, params) => {
      calls.push({ sql, params });
      return { rowCount: 1, rows: [] };
    } }),
  });
  assert.match(createdId, /^[0-9a-f-]{36}$/i);
  assert.match(calls[0].sql, /INSERT INTO conversations/);
  assert.deepEqual(calls[0].params.slice(1), ['user:owner-1', 'Vision: What is in this image?']);
  assert.doesNotMatch(JSON.stringify(calls), /base64|image\/jpeg|frame bytes|data:image/i);
});

test('Vision conversation reload checks owner before reading transcript', async () => {
  const calls = [];
  const snapshot = await loadVisionConversation({
    ownerKey: 'user:owner-1', conversationId: id,
    query: async (sql, params) => {
      calls.push({ sql, params });
      return calls.length === 1
        ? { rowCount: 1, rows: [{ id, title: 'Vision: mug' }] }
        : { rowCount: 2, rows: [{ role: 'user', content: 'What is visible?' }, { role: 'assistant', content: 'A red mug.' }] };
    },
  });
  assert.equal(snapshot.title, 'Vision: mug');
  assert.equal(snapshot.messages.length, 2);
  assert.deepEqual(calls[0].params, [id, 'user:owner-1']);
  assert.match(calls[1].sql, /ORDER BY id ASC LIMIT 500/);
});

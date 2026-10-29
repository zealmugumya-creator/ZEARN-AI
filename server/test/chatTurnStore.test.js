/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { claimChatTurn, classifyExistingChatTurn, completeChatTurn, hashChatPayload, isValidChatRequestId, loadConversationSnapshot } from '../chatTurnStore.js';

const requestId = 'b3e1f082-3511-4c53-9f0d-1b3dc8b6599d';

test('accepts browser UUID v4 request IDs and rejects malformed identifiers', () => {
  assert.equal(isValidChatRequestId(requestId), true);
  assert.equal(isValidChatRequestId('tmp_123'), false);
  assert.equal(isValidChatRequestId('b3e1f082-3511-1c53-9f0d-1b3dc8b6599d'), false);
});

test('hashes the full chat payload deterministically, including image and mode', () => {
  const input = { message: 'hello', mode: 'auto', image: 'abc', imageMime: 'image/jpeg' };
  assert.equal(hashChatPayload(input), hashChatPayload({ ...input }));
  assert.notEqual(hashChatPayload(input), hashChatPayload({ ...input, message: 'different' }));
  assert.notEqual(hashChatPayload(input), hashChatPayload({ ...input, image: 'other' }));
});

test('classifies completed, active, stale, and mismatched idempotency records', () => {
  const now = Date.now();
  assert.equal(classifyExistingChatTurn({ payload_hash: 'h', status: 'completed' }, 'h', now), 'replay');
  assert.equal(classifyExistingChatTurn({ payload_hash: 'h', status: 'processing', updated_at: new Date(now - 1000) }, 'h', now), 'processing');
  assert.equal(classifyExistingChatTurn({ payload_hash: 'h', status: 'processing', updated_at: new Date(now - 6 * 60 * 1000) }, 'h', now), 'reclaim');
  assert.equal(classifyExistingChatTurn({ payload_hash: 'h', status: 'failed' }, 'h', now), 'reclaim');
  assert.equal(classifyExistingChatTurn({ payload_hash: 'h', status: 'completed' }, 'other', now), 'key_reused');
});

function fakeTransactionStore() {
  const state = { turns: new Map(), messages: [] };
  const withTransaction = (fn) => fn({ query: async (sql, params) => {
    if (sql.includes('FROM conversations WHERE id=$1 AND session_id=$2 FOR UPDATE')) return { rowCount: 1, rows: [{ id: params[0] }] };
    if (sql.includes('FROM chat_turns WHERE request_id=$1 FOR UPDATE')) {
      const turn = state.turns.get(params[0]);
      return { rowCount: turn ? 1 : 0, rows: turn ? [{ ...turn }] : [] };
    }
    if (sql.includes("status='processing'") && sql.includes('FROM chat_turns')) {
      const active = [...state.turns.values()].find((turn) => turn.conversation_id === params[0]
        && turn.session_id === params[1] && turn.status === 'processing' && turn.request_id !== params[2]);
      return { rowCount: active ? 1 : 0, rows: active ? [{ request_id: active.request_id }] : [] };
    }
    if (sql.startsWith('INSERT INTO chat_turns')) {
      state.turns.set(params[0], { request_id: params[0], conversation_id: params[1], session_id: params[2], payload_hash: params[3], status: 'processing', user_content: params[4], assistant_content: '', updated_at: new Date() });
      return { rowCount: 1, rows: [] };
    }
    if (sql.includes('SELECT m.role, m.content FROM conversation_messages')) {
      return { rowCount: 0, rows: state.messages.filter((m) => m.request_id !== params[2]).slice(-12).reverse() };
    }
    if (sql.startsWith('INSERT INTO conversation_messages')) {
      if (!state.messages.some((m) => m.conversation_id === params[0] && m.request_id === params[2] && m.role === 'user')) {
        state.messages.push({ conversation_id: params[0], role: 'user', content: params[1], request_id: params[2] });
      }
      return { rowCount: 1, rows: [] };
    }
    throw new Error(`Unexpected SQL in fake store: ${sql}`);
  } });
  return { state, withTransaction };
}

test('claims a turn once, blocks parallel turns, and replays a completed key', async () => {
  const store = fakeTransactionStore();
  const base = { withTransaction: store.withTransaction, conversationId: 'conv-1', sessionId: 'owner-1', payloadHash: 'payload-a' };
  const first = await claimChatTurn({ ...base, requestId, userContent: 'hello' });
  assert.equal(first.state, 'claimed');
  assert.equal(store.state.messages.length, 1);

  const duplicateInFlight = await claimChatTurn({ ...base, requestId, userContent: 'hello' });
  assert.equal(duplicateInFlight.state, 'processing');
  const otherRequest = await claimChatTurn({ ...base, requestId: '8ad6286d-0324-4fe4-a36d-6e69ec15be90', payloadHash: 'payload-b', userContent: 'next' });
  assert.equal(otherRequest.state, 'conversation_busy');
  assert.equal(store.state.messages.length, 1);

  const turn = store.state.turns.get(requestId);
  turn.status = 'completed';
  turn.assistant_content = 'hello back';
  const replay = await claimChatTurn({ ...base, requestId, userContent: 'hello' });
  assert.deepEqual(replay, { state: 'replay', response: 'hello back', modelCalls: [] });

  const reused = await claimChatTurn({ ...base, requestId, payloadHash: 'different', userContent: 'changed payload' });
  assert.equal(reused.state, 'key_reused');
});

test('loads conversation messages and only fresh pending turn metadata for the owner', async () => {
  const calls = [];
  const snapshot = await loadConversationSnapshot({
    conversationId: 'conv-1', sessionId: 'owner-1',
    query: async (sql, params) => {
      calls.push({ sql, params });
      if (sql.includes('FROM conversations')) return { rowCount: 1, rows: [{}] };
      if (sql.includes('FROM conversation_messages')) return { rowCount: 1, rows: [{ role: 'assistant', content: 'hello', request_id: requestId, model_calls: [{ stage: 'answer', provider: 'Groq' }] }] };
      if (sql.includes('FROM chat_turns')) return { rowCount: 1, rows: [{ request_id: requestId, status: 'processing' }] };
      throw new Error(`Unexpected query: ${sql}`);
    },
  });
  assert.equal(snapshot.messages[0].content, 'hello');
  assert.deepEqual(snapshot.messages[0].model_calls, [{ stage: 'answer', provider: 'Groq' }]);
  assert.equal(snapshot.pending[0].request_id, requestId);
  assert.match(calls[1].sql, /c\.id=\$1 AND c\.session_id=\$2/);
  assert.deepEqual(calls[1].params, ['conv-1', 'owner-1']);
  assert.match(calls[2].sql, /session_id=\$2/);
  assert.match(calls[2].sql, /updated_at > NOW\(\) - INTERVAL '5 minutes'/);
  assert.deepEqual(calls[2].params, ['conv-1', 'owner-1']);
});

test('persists only bounded provider/model provenance, never prompts, responses, or secrets', async () => {
  const calls = [];
  const withTransaction = (fn) => fn({ query: async (sql, params) => {
    calls.push({ sql, params });
    if (sql.includes('UPDATE chat_turns')) return { rowCount: 1, rows: [{ request_id: params[0] }] };
    return { rowCount: 1, rows: [] };
  } });
  await completeChatTurn({
    withTransaction, conversationId: 'conv-1', sessionId: 'owner-1', requestId,
    assistantContent: 'private answer text',
    modelCalls: [{ stage: 'answer', taskType: 'general', provider: 'Groq', selectedModel: 'requested/model', actualModel: 'served/model', prompt: 'private prompt', apiKey: 'secret-key' }],
  });
  const update = calls.find((call) => call.sql.includes('UPDATE chat_turns'));
  assert.match(update.sql, /model_calls=\$5::jsonb/);
  assert.deepEqual(JSON.parse(update.params[4]), [{
    stage: 'answer', taskType: 'general', provider: 'Groq', selectedModel: 'requested/model', actualModel: 'served/model',
  }]);
  assert.doesNotMatch(update.params[4], /private prompt|private answer|secret-key/);
});

test('does not load conversation content for a non-owner', async () => {
  const queriedTables = [];
  const snapshot = await loadConversationSnapshot({
    conversationId: 'conv-1', sessionId: 'owner-2',
    query: async (sql) => {
      queriedTables.push(sql.includes('FROM conversations') ? 'conversations' : 'content');
      return { rowCount: 0, rows: [] };
    },
  });
  assert.equal(snapshot, null);
  assert.deepEqual(queriedTables, ['conversations']);
});

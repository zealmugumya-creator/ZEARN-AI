/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { createHash } from 'node:crypto';
import { normalizeStoredConversationHistory } from './conversationHistory.js';

const STALE_TURN_MS = 5 * 60 * 1000;

export function isValidChatRequestId(value) {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function hashChatPayload({ message, mode, image, imageMime }) {
  return createHash('sha256')
    .update(JSON.stringify({ message, mode, image: image || '', imageMime: imageMime || '' }))
    .digest('hex');
}

export function classifyExistingChatTurn(turn, payloadHash, now = Date.now()) {
  if (turn.payload_hash !== payloadHash) return 'key_reused';
  if (turn.status === 'completed') return 'replay';
  if (turn.status === 'processing' && now - new Date(turn.updated_at).getTime() < STALE_TURN_MS) return 'processing';
  return 'reclaim';
}

export async function claimChatTurn({ withTransaction, conversationId, sessionId, requestId, payloadHash, userContent }) {
  return withTransaction(async (client) => {
    const owner = await client.query(
      'SELECT id, project_id FROM conversations WHERE id=$1 AND session_id=$2 FOR UPDATE',
      [conversationId, sessionId]
    );
    if (!owner.rowCount) return { state: 'not_found' };

    const existing = await client.query(
      `SELECT request_id, conversation_id, session_id, payload_hash, status,
              assistant_content, model_calls, updated_at
       FROM chat_turns WHERE request_id=$1 FOR UPDATE`,
      [requestId]
    );
    const turn = existing.rows[0];
    if (turn && (turn.conversation_id !== conversationId || turn.session_id !== sessionId)) {
      return { state: 'key_reused' };
    }
    if (turn) {
      const disposition = classifyExistingChatTurn(turn, payloadHash);
      if (disposition === 'key_reused') return { state: disposition };
      if (disposition === 'replay') return { state: 'replay', response: turn.assistant_content || '', modelCalls: turn.model_calls || [] };
      if (disposition === 'processing') return { state: 'processing' };
      const active = await client.query(
        `SELECT request_id FROM chat_turns
         WHERE conversation_id=$1 AND session_id=$2 AND status='processing'
           AND request_id<>$3 AND updated_at > NOW() - INTERVAL '5 minutes'
         LIMIT 1 FOR UPDATE`,
        [conversationId, sessionId, requestId]
      );
      if (active.rowCount) return { state: 'conversation_busy' };
      await client.query(
        `UPDATE chat_turns SET status='processing', attempts=attempts+1, updated_at=NOW()
         WHERE request_id=$1`,
        [requestId]
      );
    } else {
      const active = await client.query(
        `SELECT request_id FROM chat_turns
         WHERE conversation_id=$1 AND session_id=$2 AND status='processing'
           AND updated_at > NOW() - INTERVAL '5 minutes'
         LIMIT 1 FOR UPDATE`,
        [conversationId, sessionId]
      );
      if (active.rowCount) return { state: 'conversation_busy' };
      await client.query(
        `INSERT INTO chat_turns
           (request_id, conversation_id, session_id, payload_hash, status, user_content)
         VALUES ($1, $2, $3, $4, 'processing', $5)`,
        [requestId, conversationId, sessionId, payloadHash, userContent]
      );
    }

    const stored = await client.query(
      `SELECT m.role, m.content FROM conversation_messages m
       JOIN conversations c ON c.id=m.conversation_id
       WHERE c.id=$1 AND c.session_id=$2
         AND (m.request_id IS NULL OR m.request_id <> $3)
       ORDER BY m.id DESC LIMIT 12`,
      [conversationId, sessionId, requestId]
    );
    const history = normalizeStoredConversationHistory(stored.rows);
    await client.query(
      `INSERT INTO conversation_messages (conversation_id, role, content, request_id)
       VALUES ($1, 'user', $2, $3)
       ON CONFLICT (conversation_id, request_id, role) WHERE request_id IS NOT NULL DO NOTHING`,
      [conversationId, userContent, requestId]
    );
    return { state: 'claimed', history, projectId: owner.rows[0]?.project_id || null };
  });
}

function sanitizeModelCalls(modelCalls) {
  if (!Array.isArray(modelCalls)) return [];
  return modelCalls.slice(0, 8).map((call) => ({
    stage: String(call?.stage || '').slice(0, 24),
    taskType: String(call?.taskType || '').slice(0, 32),
    provider: String(call?.provider || '').slice(0, 80),
    selectedModel: typeof call?.selectedModel === 'string' ? call.selectedModel.slice(0, 160) : null,
    actualModel: typeof call?.actualModel === 'string' ? call.actualModel.slice(0, 160) : null,
  })).filter((call) => call.stage && call.provider);
}

export async function completeChatTurn({ withTransaction, conversationId, sessionId, requestId, assistantContent, modelCalls = [] }) {
  const safeModelCalls = sanitizeModelCalls(modelCalls);
  return withTransaction(async (client) => {
    await client.query(
      `INSERT INTO conversation_messages (conversation_id, role, content, request_id)
       VALUES ($1, 'assistant', $2, $3)
       ON CONFLICT (conversation_id, request_id, role) WHERE request_id IS NOT NULL DO NOTHING`,
      [conversationId, assistantContent.slice(0, 64000), requestId]
    );
    const updated = await client.query(
      `UPDATE chat_turns SET status='completed', assistant_content=$4, model_calls=$5::jsonb, updated_at=NOW()
       WHERE request_id=$1 AND conversation_id=$2 AND session_id=$3 AND status='processing'
       RETURNING request_id`,
      [requestId, conversationId, sessionId, assistantContent.slice(0, 64000), JSON.stringify(safeModelCalls)]
    );
    if (!updated.rowCount) throw new Error('Chat turn state changed before completion');
    await client.query('UPDATE conversations SET updated_at=NOW() WHERE id=$1 AND session_id=$2',
      [conversationId, sessionId]);
  });
}

export async function failChatTurn({ query, conversationId, sessionId, requestId }) {
  await query(
    `UPDATE chat_turns SET status='failed', updated_at=NOW()
     WHERE request_id=$1 AND conversation_id=$2 AND session_id=$3 AND status='processing'`,
    [requestId, conversationId, sessionId]
  );
}

export async function loadConversationSnapshot({ query, conversationId, sessionId }) {
  const owner = await query(
    'SELECT project_id FROM conversations WHERE id=$1 AND session_id=$2',
    [conversationId, sessionId]
  );
  if (!owner.rowCount) return null;

  const [messages, pending] = await Promise.all([
    query(
      `SELECT m.role, m.content, m.created_at, m.request_id,
              CASE WHEN m.role='assistant' THEN t.model_calls ELSE NULL END AS model_calls
       FROM conversation_messages m
       JOIN conversations c ON c.id=m.conversation_id
       LEFT JOIN chat_turns t ON t.request_id=m.request_id
         AND t.conversation_id=m.conversation_id AND t.session_id=c.session_id
       WHERE c.id=$1 AND c.session_id=$2
       ORDER BY m.id ASC LIMIT 500`,
      [conversationId, sessionId]
    ),
    query(
      `SELECT request_id, status, updated_at
       FROM chat_turns
       WHERE conversation_id=$1 AND session_id=$2
         AND ((status='processing' AND updated_at > NOW() - INTERVAL '5 minutes')
           OR (status='failed' AND updated_at > NOW() - INTERVAL '10 minutes'))
       ORDER BY updated_at ASC LIMIT 3`,
      [conversationId, sessionId]
    ),
  ]);
  return { projectId: owner.rows[0]?.project_id || null, messages: messages.rows, pending: pending.rows };
}

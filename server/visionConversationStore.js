/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Vision chat persists text only. Captured image bytes are deliberately never
 * accepted by this module or written to conversation_messages.
 */

import { randomUUID } from 'node:crypto';

const CONVERSATION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidVisionConversationId(value) {
  return typeof value === 'string' && CONVERSATION_ID.test(value);
}

export async function loadVisionConversation({ query, ownerKey, conversationId }) {
  if (!isValidVisionConversationId(conversationId)) return null;
  const owner = await query(
    'SELECT id, title FROM conversations WHERE id=$1 AND session_id=$2',
    [conversationId, ownerKey]
  );
  if (!owner.rowCount) return null;
  const messages = await query(
    `SELECT role, content, created_at FROM conversation_messages
     WHERE conversation_id=$1 ORDER BY id ASC LIMIT 500`,
    [conversationId]
  );
  return { id: conversationId, title: owner.rows[0].title, messages: messages.rows };
}

export async function saveVisionExchange({ withTransaction, ownerKey, conversationId, question, answer }) {
  const userText = typeof question === 'string' ? question.trim().slice(0, 1000) : '';
  const assistantText = typeof answer === 'string' ? answer.trim().slice(0, 64000) : '';
  if (!userText || !assistantText) throw new TypeError('A question and completed answer are required');

  return withTransaction(async (client) => {
    let id = conversationId;
    if (id) {
      if (!isValidVisionConversationId(id)) throw new TypeError('Invalid Vision conversation ID');
      const owner = await client.query(
        'SELECT id FROM conversations WHERE id=$1 AND session_id=$2 FOR UPDATE',
        [id, ownerKey]
      );
      if (!owner.rowCount) return null;
    } else {
      id = randomUUID();
      await client.query(
        `INSERT INTO conversations (id, session_id, title)
         VALUES ($1, $2, $3)`,
        [id, ownerKey, `Vision: ${userText.slice(0, 100)}`]
      );
    }

    const requestId = randomUUID();
    await client.query(
      `INSERT INTO conversation_messages (conversation_id, role, content, request_id)
       VALUES ($1, 'user', $2, $3), ($1, 'assistant', $4, $3)`,
      [id, userText, requestId, assistantText]
    );
    await client.query(
      'UPDATE conversations SET updated_at=NOW() WHERE id=$1 AND session_id=$2',
      [id, ownerKey]
    );
    return id;
  });
}

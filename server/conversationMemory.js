/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — conversation memory helpers.
 * Pure functions so the continuity rules can be tested without a database.
 */

export const DEFAULT_HISTORY_LIMIT = 24;

export function normalizeMessages(rows = []) {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter(m => m && typeof m.content === 'string' && m.content.trim())
    .map(m => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.content.trim(),
    }));
}

function dropConsecutiveDuplicates(messages) {
  const out = [];
  for (const m of messages) {
    const prev = out[out.length - 1];
    if (prev && prev.role === m.role && prev.content === m.content) continue;
    out.push(m);
  }
  return out;
}

/**
 * Database history is authoritative. Client-supplied history is only used
 * when the database has no readable history for the conversation.
 */
export function composeHistory(dbRows = [], clientHistory = [], limit = DEFAULT_HISTORY_LIMIT) {
  const fromDb = normalizeMessages(dbRows);
  const source = fromDb.length > 0 ? fromDb : normalizeMessages(clientHistory);
  return dropConsecutiveDuplicates(source).slice(-Math.max(1, limit));
}

/**
 * Older turns fall outside the verbatim window. Keep the user's earlier
 * topics so the model does not re-ask questions that were already answered.
 */
export function buildEarlierSummary(dbRows = [], recentLimit = DEFAULT_HISTORY_LIMIT, maxUserMessages = 5) {
  const messages = normalizeMessages(dbRows);
  const earlier = messages.slice(0, Math.max(0, messages.length - recentLimit));
  const userMessages = earlier.filter(m => m.role === 'user');
  if (userMessages.length === 0) return '';

  const lines = userMessages
    .slice(-maxUserMessages)
    .map(m => `- ${m.content.replace(/\s+/g, ' ').slice(0, 160)}`);

  return `Earlier in this conversation, the user raised:\n${lines.join('\n')}`;
}

export function buildMemorySuffix({ summary = '', workingMemory = {} } = {}) {
  const parts = [];
  if (summary) parts.push(summary);

  const topics = Array.isArray(workingMemory.recent_topics)
    ? [...new Set(workingMemory.recent_topics)]
    : [];
  if (topics.length > 0) {
    parts.push(`Recent topics: ${topics.slice(-8).join(', ')}.`);
  }
  if (workingMemory.last_message) {
    parts.push(`The user's previous message: "${String(workingMemory.last_message).slice(0, 200)}"`);
  }
  if (workingMemory.current_agent) {
    parts.push(`Continue as the ${workingMemory.current_agent} specialist unless the user changes topic.`);
  }

  if (parts.length === 0) return '';
  return `\n\nCONVERSATION MEMORY (stay continuous; do not re-ask what the user already answered):\n${parts.join('\n')}`;
}

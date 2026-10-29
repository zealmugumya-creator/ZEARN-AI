/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/** Convert newest-first database rows into model-safe chronological context. */
export function normalizeStoredConversationHistory(rows, limit = 12) {
  if (!Array.isArray(rows) || !Number.isInteger(limit) || limit < 1) return [];
  return rows.slice(0, limit).reverse()
    .filter((row) => row && (row.role === 'user' || row.role === 'assistant') && typeof row.content === 'string')
    .map((row) => ({ role: row.role, content: row.content.slice(0, 8000) }));
}

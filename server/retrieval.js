/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — retrieval shaping.
 * Pure functions: the SQL retrievers return rows, this module de-duplicates
 * them and renders one block that the prompt budget can measure.
 */

import { rankKnowledge } from './retrievalRank.js';

/** How the chat route retrieves: a wide candidate pool, reranked, then a short list. */
export const CHAT_RETRIEVAL = Object.freeze({ candidatePool: 60, resultLimit: 10, minMatched: 2 });

export function factKey(row) {
  const text = typeof row === 'string' ? row : row?.fact;
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function toFactRow(row) {
  if (typeof row === 'string') return { fact: row, category: 'general', confidence: 0 };
  if (!row || typeof row.fact !== 'string' || !row.fact.trim()) return null;
  return {
    fact: row.fact.trim(),
    category: row.category || 'general',
    confidence: Number.isFinite(Number(row.confidence)) ? Number(row.confidence) : 0,
  };
}

/**
 * Both retrievers (keyword ILIKE and full-text) usually return overlapping
 * facts. Merge in rank order, drop duplicates, and keep the stronger confidence
 * when the same fact arrives twice. The primary retriever's order is preserved
 * because it carries the category-boost ranking.
 */
export function mergeKnowledgeFacts(primary = [], secondary = [], limit = 10) {
  const merged = new Map();
  for (const list of [primary, secondary]) {
    for (const raw of Array.isArray(list) ? list : []) {
      const row = toFactRow(raw);
      if (!row) continue;
      const key = factKey(row);
      if (!key) continue;
      const existing = merged.get(key);
      if (!existing || row.confidence > existing.confidence) merged.set(key, row);
    }
  }
  return [...merged.values()].slice(0, Math.max(0, limit));
}

export function formatKnowledge(rows = [], header = 'RELEVANT KNOWLEDGE (verified facts from ZEARN memory):') {
  const usable = (Array.isArray(rows) ? rows : [])
    .map(toFactRow)
    .filter(Boolean);
  if (usable.length === 0) return '';
  const lines = usable.map((r, i) => `${i + 1}. [${r.category}] ${r.fact}`);
  return `\n[${header}\n${lines.join('\n')}]\n`;
}

/**
 * A retrieval failure must degrade the turn, not abort it. Callers get an empty
 * list and the prompt is still assembled from whatever did succeed.
 */
export async function safeRetrieve(fn, fallback = []) {
  try {
    const value = await fn();
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

/**
 * Turn retrieved candidates into the facts that go into the prompt.
 *
 * The reranker can say "no sufficient evidence" by returning []. That answer is
 * kept, except when vector search is active: a vector hit may share no words
 * with the question, so the unranked candidates are used instead.
 */
export function selectChatKnowledge(remoteHits = [], localHits = [], query = '', { vectorActive = false, config = CHAT_RETRIEVAL } = {}) {
  const merged = mergeKnowledgeFacts(remoteHits, localHits, config.candidatePool);
  const ranked = rankKnowledge(merged, query, { limit: config.resultLimit, minMatched: config.minMatched });
  const facts = ranked.length || !vectorActive ? ranked : merged.slice(0, config.resultLimit);
  return { facts, candidates: merged.length, rankedCount: ranked.length };
}

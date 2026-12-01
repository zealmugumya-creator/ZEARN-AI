/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Regression cover for F-02: the full-text query ordered by an output alias
 * inside an expression, which PostgreSQL rejects, so every call silently fell
 * through to the keyword scan. No PostgreSQL is available in this environment,
 * so these tests assert the query shape and the fallback behaviour rather than
 * executing SQL.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { initKnowledgeLoader, retrieveKnowledge, getLastRetrievalPath } from '../knowledgeLoader.js';

const row = (fact, confidence = 0.9) => ({ fact, source: 'knowledge.json', category: 'general', confidence, rank: 0.4 });

test('the full-text path computes rank in a subquery instead of ordering by the alias', async () => {
  const seen = [];
  initKnowledgeLoader({
    query: async (sql) => {
      seen.push(sql);
      if (/FROM knowledge_chunks/i.test(sql)) return { rows: [], rowCount: 0 };
      return { rows: [row('PostgreSQL MVCC keeps multiple row versions.')], rowCount: 1 };
    },
  });

  const rows = await retrieveKnowledge('PostgreSQL MVCC', 6);
  assert.equal(rows.length, 1);
  assert.equal(getLastRetrievalPath(), 'full-text');

  const sql = seen[0];
  assert.match(sql, /FROM \(\s*SELECT[\s\S]*AS rank[\s\S]*\)\s*ranked/i,
    'rank must be selected in a subquery so the outer ORDER BY can use it');
  assert.match(sql, /ORDER BY rank \* \(0\.5 \+ confidence\)/i);
});

test('a failing full-text query falls back and says so', async () => {
  const statements = [];
  initKnowledgeLoader({
    query: async (sql) => {
      statements.push(sql);
      if (/FROM knowledge_chunks/i.test(sql)) return { rows: [], rowCount: 0 };
      if (/AS rank/i.test(sql) && /to_tsvector/i.test(sql)) throw new Error('column "rank" does not exist');
      return { rows: [row('Redis stores data in memory.', 0.8)], rowCount: 1 };
    },
  });

  const warnings = [];
  const original = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    const rows = await retrieveKnowledge('redis memory', 6);
    assert.equal(rows.length, 1);
  } finally {
    console.warn = original;
  }

  assert.equal(getLastRetrievalPath(), 'keyword-fallback');
  assert.equal(statements.filter(sql => !/FROM knowledge_chunks/i.test(sql)).length, 2);
  assert.ok(warnings.some(w => w.includes('full-text retrieval failed')), warnings.join(' | '));
});

test('instruction text is filtered out of retrieval results', async () => {
  initKnowledgeLoader({
    query: async (sql) => ({
      ...( /FROM knowledge_chunks/i.test(sql) ? { rows: [], rowCount: 0 } : {
      rows: [
        row('ZEARN IDENTITY: I am Zearn, an AI assistant.'),
        row('Redis supports TTL expiry for cached values.'),
      ],
      rowCount: 2,
      }),
    }),
  });

  const rows = await retrieveKnowledge('redis ttl', 6);
  assert.deepEqual(rows.map(r => r.fact), ['Redis supports TTL expiry for cached values.']);
});

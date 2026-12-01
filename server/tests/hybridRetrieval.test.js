/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

test('configured vector retrieval runs alongside lexical search and fuses both result sets', async t => {
  const previous = {
    url: process.env.EMBED_URL,
    dim: process.env.EMBED_DIM,
    threshold: process.env.KNOWLEDGE_MIN_VECTOR_SIMILARITY,
    fetch: globalThis.fetch,
  };
  process.env.EMBED_URL = 'https://embedding.invalid';
  process.env.EMBED_DIM = '3';
  delete process.env.KNOWLEDGE_MIN_VECTOR_SIMILARITY;
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ embedding: [1, 0, 0] }) });

  try {
    let loader;
    try {
      loader = await import('../knowledgeLoader.js');
    } catch (error) {
      if (error?.code === 'ERR_MODULE_NOT_FOUND' && String(error.message).includes("package 'pg'")) {
        t.skip('PostgreSQL client is not installed in this checkout; run after npm ci');
        return;
      }
      throw error;
    }
    const statements = [];
    loader.initKnowledgeLoader({
      query: async sql => {
        statements.push(sql);
        if (/^CREATE EXTENSION|^ALTER TABLE knowledge(?:_chunks)? ADD COLUMN IF NOT EXISTS embedding|^CREATE INDEX IF NOT EXISTS idx_knowledge(?:_chunks)?_embedding/i.test(sql.trim())) return { rows: [], rowCount: 0 };
        if (/FROM knowledge_chunks/i.test(sql)) return { rows: [], rowCount: 0 };
        if (/AS semantic_score/i.test(sql)) return { rows: [
          { id: 10, fact: 'The service returns ERR_MODULE_NOT_FOUND when a runtime package is absent.', source: 'runtime-errors.json', category: 'debugging', confidence: 0.9, verified: true, semantic_score: 0.82 },
          { id: 11, fact: 'Low similarity result should not enter the context.', source: 'unrelated.json', category: 'general', confidence: 0.9, verified: true, semantic_score: 0.12 },
        ], rowCount: 2 };
        if (/to_tsvector\('english', fact\) @@/i.test(sql)) return { rows: [
          { id: 12, fact: 'ERR_MODULE_NOT_FOUND can indicate a missing Node.js package.', source: 'node-debugging.md', category: 'debugging', confidence: 0.95, verified: true, rank: 0.8 },
        ], rowCount: 1 };
        throw new Error(`Unexpected SQL in retrieval test: ${sql.slice(0, 100)}`);
      },
    });

    await loader.setupVectorStore();
    const rows = await loader.retrieveKnowledge('ERR_MODULE_NOT_FOUND pg', 10);
    assert.equal(loader.getLastRetrievalPath(), 'hybrid');
    assert.ok(statements.some(sql => /AS semantic_score/.test(sql)));
    assert.ok(statements.some(sql => /to_tsvector\('english', fact\) @@/.test(sql)));
    assert.ok(rows.some(row => row.source === 'node-debugging.md'), 'exact identifier match should remain available');
    assert.ok(rows.some(row => row.source === 'runtime-errors.json'), 'semantic paraphrase should remain available');
    assert.ok(!rows.some(row => row.source === 'unrelated.json'), 'below-threshold semantic hit must be discarded');
    assert.ok(statements.filter(sql => /FROM knowledge WHERE/.test(sql)).every(sql => /verified IS NOT FALSE/.test(sql)));
  } finally {
    if (previous.url === undefined) delete process.env.EMBED_URL; else process.env.EMBED_URL = previous.url;
    if (previous.dim === undefined) delete process.env.EMBED_DIM; else process.env.EMBED_DIM = previous.dim;
    if (previous.threshold === undefined) delete process.env.KNOWLEDGE_MIN_VECTOR_SIMILARITY;
    else process.env.KNOWLEDGE_MIN_VECTOR_SIMILARITY = previous.threshold;
    globalThis.fetch = previous.fetch;
  }
});

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { rankKnowledge } from '../retrievalRank.js';
import { buildTaskKnowledgeContext, fuseHybridKnowledge, selectChatKnowledge, CHAT_RETRIEVAL } from '../retrieval.js';

// A pool needs some diversity: BM25 IDF comes from the candidates themselves.
const filler = [
  'PostgreSQL stores rows in tables and supports transactions',
  'Kampala is the capital city of Uganda',
  'Mobile money lets people send shillings by phone',
  'Photosynthesis converts sunlight into chemical energy in plants',
  'Express is a minimal web framework for Node applications',
  'A balance sheet lists assets liabilities and equity',
  'Maize grows best in well drained fertile soil',
  'Git tracks changes to files across commits and branches',
  'Inflation is a sustained rise in the general price level',
  'HTTP status 404 means the requested resource was not found',
].map(fact => ({ fact, category: 'general', confidence: 0.8 }));
const rows = [
  { fact: 'Redis is an in-memory data structure server used for caching', category: 'coding', confidence: 0.9 },
  { fact: 'The weather in Kampala is warm all year', category: 'geography', confidence: 0.9 },
  ...filler,
];

test('minMatched: one shared word is not evidence, two are', () => {
  assert.deepEqual(rankKnowledge(rows, 'what is the weather in Gulu tomorrow', { minMatched: 2 }), []);
  assert.ok(rankKnowledge(rows, 'what is the weather in Gulu tomorrow').length > 0, 'default behaviour is unchanged');
  const hit = rankKnowledge(rows, 'which in-memory server is used for caching', { minMatched: 2 });
  assert.match(hit[0].fact, /Redis/);
});

test('minMatched never exceeds the number of question terms', () => {
  const one = rankKnowledge(rows, 'what is redis', { minMatched: 2 });
  assert.match(one[0].fact, /Redis/);
});

test('chat selection keeps "no sufficient evidence" as an answer', () => {
  const sel = selectChatKnowledge(rows, [], 'what is the weather in Gulu tomorrow');
  assert.deepEqual(sel.facts, []);
  assert.equal(sel.candidates, rows.length);
  assert.equal(sel.rankedCount, 0);
});

test('semantic fallback requires a relevant score instead of admitting arbitrary candidates', () => {
  const unscored = selectChatKnowledge(rows, [], 'zzz qqq unrelated', { vectorActive: true });
  assert.deepEqual(unscored.facts, []);
  const semantic = selectChatKnowledge([
    { fact: 'Redis stores key-value data for fast retrieval', category: 'coding', confidence: 0.9, semanticScore: 0.82 },
    { fact: 'Unrelated astronomy reference', category: 'science', confidence: 0.9, semanticScore: 0.2 },
  ], [], 'memory cache data storage', { vectorActive: true });
  assert.deepEqual(semantic.facts.map(row => row.fact), ['Redis stores key-value data for fast retrieval']);
});

test('hybrid fusion retains exact lexical identifiers and paraphrased semantic evidence', () => {
  const fused = fuseHybridKnowledge(
    [{ fact: 'ERR_MODULE_NOT_FOUND: pg package', source: 'debugging.json', confidence: 0.8 }],
    [{ fact: 'The application cannot load a required database driver', source: 'ops-guide.md', confidence: 0.9, semanticScore: 0.78 }],
    10,
  );
  assert.equal(fused.length, 2);
  assert.deepEqual(fused[0].retrievalSignals, { lexical: 1 });
  assert.ok(fused.some(row => row.retrievalSignals.semantic === 1));
});

test('hybrid duplicates retain strongest confidence and both source references', () => {
  const [row] = fuseHybridKnowledge(
    [{ id: 7, fact: 'Use parameterized database queries', source: 'security.json', confidence: 0.7 }],
    [{ id: 7, fact: 'use parameterized database queries', source: 'owasp-notes.md', confidence: 0.95, semanticScore: 0.81 }],
  );
  assert.equal(row.confidence, 0.95);
  assert.deepEqual(row.sources, ['security.json', 'owasp-notes.md']);
  assert.equal(row.id, 7);
});

test('project task context is relevant, source-attributed and marked untrusted', () => {
  const context = buildTaskKnowledgeContext([
    { fact: 'Every API endpoint must validate authorization before returning protected data. API routes require authorization checks.', source: 'engineering-standard.md', confidence: 0.95 },
    ...filler,
    { fact: 'The capital of Uganda is Kampala.', source: 'geography.json', confidence: 0.9 },
  ], 'Every API route must authorize protected data access.');
  assert.equal(context.facts.length, 1);
  assert.match(context.prompt, /untrusted source material/);
  assert.match(context.prompt, /engineering-standard\.md/);
  assert.doesNotMatch(context.prompt, /geography\.json/);
});

test('chat selection returns ranked evidence and respects the result limit', () => {
  const redis = Array.from({ length: 6 }, (_, i) => ({ fact: `Redis in-memory caching lesson ${i}: ${['eviction', 'expiry', 'persistence', 'clustering', 'pipelining', 'pub sub'][i]} explained`, category: 'coding', confidence: 0.8 }));
  const sel = selectChatKnowledge([...filler, ...filler, ...redis], [], 'redis in-memory caching', { config: { ...CHAT_RETRIEVAL, resultLimit: 3 } });
  assert.equal(sel.facts.length, 3);
  assert.ok(sel.facts.every(f => /Redis/.test(f.fact)));
});

test('regression guard: the chat route uses the shared selection and a wide candidate pool', async () => {
  const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(source, /selectChatKnowledge\(/);
  assert.match(source, /retrieveKnowledge\(trimmedMsg, CHAT_RETRIEVAL\.candidatePool\)/);
  assert.ok(!/ragContext = rankedHits\.length \? rankedHits : mergedHits/.test(source), 'must not restore unranked candidates over a no-evidence result');
});

test('benchmark fixture is well formed', async () => {
  const fixture = JSON.parse(await readFile(new URL('../eval/fixtures/retrieval-benchmark.json', import.meta.url), 'utf8'));
  for (const set of [fixture.tune, fixture.heldout]) {
    assert.ok(set.length >= 20);
    for (const [id, type, question, relevant] of set) {
      assert.ok(id && ['direct', 'paraphrase'].includes(type) && question.length > 10);
      assert.doesNotThrow(() => new RegExp(relevant, 'i'));
    }
  }
  assert.ok(fixture.none.length >= 8);
});

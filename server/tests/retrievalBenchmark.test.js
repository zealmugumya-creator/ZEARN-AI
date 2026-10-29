/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { CORPUS, CASES } from '../eval/retrievalCases.js';
import { tokenize, rankKnowledge } from '../retrievalRank.js';
import { evaluateRanker } from '../eval/retrievalEval.js';

test('tokenizer lowercases and removes question stopwords', () => {
  assert.deepEqual(tokenize('How does the Python GIL work?'), ['python', 'gil', 'work']);
});

test('no-evidence queries return nothing instead of a weak guess', () => {
  const noEvidence = CASES.filter(c => c.noEvidence);
  for (const c of noEvidence) {
    assert.deepEqual(rankKnowledge(CORPUS, c.query, { limit: 6 }), [], c.query);
  }
});

test('an empty query or pool ranks nothing', () => {
  assert.deepEqual(rankKnowledge(CORPUS, 'what is the'), []);
  assert.deepEqual(rankKnowledge([], 'rust borrowing'), []);
});

test('exact phrase match outranks scattered term matches', () => {
  const rows = [
    { id: 'scattered', fact: 'Rust tools help prevent races in data when borrowing is followed carefully', confidence: 0.9 },
    { id: 'phrase', fact: 'Rust borrowing rules prevent data races at compile time', confidence: 0.9 },
  ];
  const ranked = rankKnowledge(rows, 'prevent data races', { limit: 2 });
  assert.equal(ranked[0].id, 'phrase');
});

test('confidence breaks a tie between equally relevant facts', () => {
  const rows = [
    { id: 'low', fact: 'JWT tokens are short-lived', confidence: 0.4 },
    { id: 'high', fact: 'JWT tokens are short-lived', confidence: 0.9 },
  ];
  assert.equal(rankKnowledge(rows, 'JWT tokens', { limit: 2 })[0].id, 'high');
});

test('benchmark targets hold: recall@6 >= 0.9, MRR >= 0.9, false returns <= 25%', () => {
  const metrics = evaluateRanker(rankKnowledge, CORPUS, CASES, { k: 6 });
  assert.ok(metrics.recallAtK >= 0.9, `recall@6 ${metrics.recallAtK}`);
  assert.ok(metrics.mrr >= 0.9, `MRR ${metrics.mrr}`);
  assert.ok(metrics.falseReturnRate <= 0.25, `false return ${metrics.falseReturnRate}`);
});

test('paraphrased queries still surface their fact in the top 6', () => {
  const paraphrases = CASES.filter(c => c.paraphrase);
  assert.ok(paraphrases.length >= 4);
  for (const c of paraphrases) {
    const ids = rankKnowledge(CORPUS, c.query, { limit: 6 }).map(r => r.id);
    assert.ok(ids.includes(c.expected[0]), `${c.query} → ${ids.join(', ')}`);
  }
});

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { groundingScore, splitSentences } from '../grounding.js';

const EVIDENCE = [
  'PostgreSQL MVCC keeps multiple row versions so readers do not block writers.',
  'Autovacuum reclaims dead tuple versions left behind by MVCC updates.',
];

test('an answer that restates the evidence is fully grounded', () => {
  const answer = 'PostgreSQL MVCC keeps multiple row versions, so readers do not block writers. '
    + 'Autovacuum reclaims those dead row versions afterwards.';
  const score = groundingScore(answer, EVIDENCE);
  assert.equal(score.sentences, 2);
  assert.equal(score.supported, 2);
  assert.equal(score.supportRate, 1);
});

test('an answer about an unrelated subject is ungrounded', () => {
  const answer = 'Sourdough needs a hydrated starter and a long cold ferment. '
    + 'Bake it in a Dutch oven for a crisp crust.';
  const score = groundingScore(answer, EVIDENCE);
  assert.equal(score.supported, 0);
  assert.equal(score.ungrounded, 2);
  assert.equal(score.supportRate, 0);
});

test('hedged refusals do not count as grounding failures', () => {
  const answer = "I don't have evidence about that in the provided knowledge. "
    + 'You could check the vendor documentation.';
  const score = groundingScore(answer, EVIDENCE);
  assert.equal(score.hedged, 1);
  assert.equal(score.sentences, 2);
  assert.equal(score.supportRate, 0);
});

test('a pure refusal has no denominator instead of a fake zero', () => {
  const score = groundingScore("I don't have enough evidence to answer that.", EVIDENCE);
  assert.equal(score.sentences, 1);
  assert.equal(score.ungrounded, 0);
  assert.equal(score.supportRate, null);
});

test('code blocks are artifacts, not claims', () => {
  const answer = 'Here is the query:\n\n```sql\nSELECT id FROM knowledge WHERE verified IS NOT FALSE;\n```\n'
    + 'PostgreSQL MVCC keeps multiple row versions for readers.';
  const sentences = splitSentences(answer);
  assert.equal(sentences.length, 2);
  assert.ok(!sentences.some(s => s.includes('SELECT')), sentences.join(' | '));
  const score = groundingScore(answer, EVIDENCE);
  assert.equal(score.supported, 1);
  assert.equal(score.ungrounded, 1);
});

test('no evidence at all scores zero rather than throwing', () => {
  const score = groundingScore('The deployment finished successfully at noon.', []);
  assert.equal(score.evidenceTerms, 0);
  assert.equal(score.supportRate, 0);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(score)));
});

test('empty input is safe', () => {
  assert.deepEqual(splitSentences('   '), []);
  assert.equal(groundingScore('', EVIDENCE).supportRate, null);
  assert.equal(groundingScore(undefined, undefined).sentences, 0);
});

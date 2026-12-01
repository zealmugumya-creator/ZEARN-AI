/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWorkspace, addClaim, contest, supersede, admit, summariseWorkspace, claimsToFacts, admissionDetail,
} from '../workspace.js';
import { rankKnowledge } from '../retrievalRank.js';
import { CORPUS } from '../eval/retrievalCases.js';

test('a duplicate raises confidence but never raises status', () => {
  const ws = createWorkspace({ taskId: 't1' });
  addClaim(ws, { text: 'Rust borrowing prevents data races', status: 'hypothesis', confidence: 0.4 });
  const second = addClaim(ws, { text: 'rust borrowing prevents data races!', status: 'verified', confidence: 0.9 });
  assert.equal(ws.claims.length, 1);
  assert.equal(second.status, 'hypothesis');
  assert.equal(second.confidence, 0.9);
});

test('empty claims are rejected', () => {
  const ws = createWorkspace();
  assert.equal(addClaim(ws, { text: '   ' }), null);
  assert.equal(addClaim(ws, null), null);
  assert.equal(ws.claims.length, 0);
});

test('token admission keeps higher ranked facts and reports low-rank drops', () => {
  const ws = createWorkspace();
  addClaim(ws, { text: 'low priority fact '.repeat(12), rank: 1, status: 'observed', confidence: 0.8 });
  addClaim(ws, { text: 'high priority fact '.repeat(12), rank: 9, status: 'observed', confidence: 0.8 });
  const out = admit(ws, { budgetTokens: 50 });
  assert.match(out.admitted[0].text, /^high priority/);
  assert.ok(out.tokens <= 50);
  assert.equal(out.dropped[0].reason, 'budget');
  assert.equal(admissionDetail(ws).tokens, out.tokens);
});

test('conflicting claims become a contradiction node and leave admission', () => {
  const ws = createWorkspace();
  const a = addClaim(ws, { text: 'The meeting is on Tuesday', confidence: 0.8 });
  const b = addClaim(ws, { text: 'The meeting is on Thursday', confidence: 0.7 });
  const node = contest(ws, a.id, b.id, { reason: 'calendar conflict' });
  assert.ok(node);
  assert.equal(a.status, 'disputed');
  assert.equal(b.status, 'disputed');
  assert.equal(admit(ws).admitted.length, 0);
  assert.deepEqual(admit(ws).dropped.map(d => d.reason), ['status:disputed', 'status:disputed']);
});

test('a superseded claim stays recorded but is not admitted', () => {
  const ws = createWorkspace();
  const old = addClaim(ws, { text: 'Deploy target is Railway', confidence: 0.6 });
  const next = addClaim(ws, { text: 'Deploy target is Render', confidence: 0.9 });
  supersede(ws, old.id, next.id, { reason: 'user changed target' });
  const { admitted } = admit(ws);
  assert.deepEqual(admitted.map(c => c.id), [next.id]);
  assert.equal(old.status, 'superseded');
  assert.equal(old.supersededBy, next.id);
  assert.equal(ws.claims.length, 2);
});

test('admission prefers verified evidence and drops the rest on budget with a reason', () => {
  const ws = createWorkspace();
  addClaim(ws, { text: 'h1 hypothesis', status: 'hypothesis', confidence: 0.3 });
  addClaim(ws, { text: 'v1 verified fact', status: 'verified', confidence: 0.9 });
  addClaim(ws, { text: 'o1 observed fact', status: 'observed', confidence: 0.5 });
  const { admitted, dropped, chars } = admit(ws, { budgetChars: 'v1 verified fact'.length });
  assert.deepEqual(admitted.map(c => c.text), ['v1 verified fact']);
  assert.equal(chars, 'v1 verified fact'.length);
  assert.deepEqual(dropped.map(d => d.reason).sort(), ['budget', 'budget']);
});

test('unsupported candidates are dropped only when lexical evidence exists', () => {
  const withEvidence = createWorkspace();
  addClaim(withEvidence, { text: 'lexical match about Rust', support: 'lexical', confidence: 0.8 });
  addClaim(withEvidence, { text: 'unscored candidate about boats', support: 'unscored', confidence: 0.8 });
  const dropped = admit(withEvidence).dropped;
  assert.deepEqual(dropped.map(d => d.reason), ['unsupported']);

  const withoutEvidence = createWorkspace();
  addClaim(withoutEvidence, { text: 'unscored candidate about boats', support: 'unscored', confidence: 0.8 });
  assert.equal(admit(withoutEvidence).admitted.length, 1);
});

test('low-confidence claims can be excluded explicitly', () => {
  const ws = createWorkspace();
  addClaim(ws, { text: 'weak rumour', confidence: 0.2 });
  addClaim(ws, { text: 'strong fact', confidence: 0.8 });
  const { admitted, dropped } = admit(ws, { minConfidence: 0.5 });
  assert.deepEqual(admitted.map(c => c.text), ['strong fact']);
  assert.deepEqual(dropped.map(d => d.reason), ['low-confidence']);
});

test('the summary is trace-safe and describes the drop reasons', () => {
  const ws = createWorkspace();
  const a = addClaim(ws, { text: 'fact one', confidence: 0.9 });
  const b = addClaim(ws, { text: 'fact two', confidence: 0.9 });
  contest(ws, a.id, b.id);
  admit(ws);
  const summary = summariseWorkspace(ws);
  assert.equal(summary.claims, 2);
  assert.equal(summary.contradictions, 1);
  assert.equal(summary.admitted, 0);
  assert.equal(summary.droppedByReason.status, 2);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(summary)));
});

test('admitted claims convert back to prompt rows', () => {
  const ws = createWorkspace();
  addClaim(ws, { text: 'Postgres MVCC keeps row versions', category: 'databases', confidence: 0.9, sourceId: 'knowledge:12', source: 'postgres-guide.json' });
  assert.deepEqual(claimsToFacts(admit(ws).admitted), [
    { fact: 'Postgres MVCC keeps row versions', category: 'databases', confidence: 0.9, id: 'knowledge:12', source: 'postgres-guide.json' },
  ]);
});

test('the trace detail stays flat so a turn trace can carry it', () => {
  const ws = createWorkspace();
  addClaim(ws, { text: 'fact one', confidence: 0.9 });
  addClaim(ws, { text: 'fact two', confidence: 0.9, support: 'lexical' });
  admit(ws);
  const detail = admissionDetail(ws);
  assert.equal(detail.claims, 2);
  assert.equal(detail.admitted, 1);
  assert.equal(detail.st_observed, 2);
  assert.equal(detail.drop_unsupported, 1);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(detail)));
});

test('real ranker output feeds admission without reshaping surprises', () => {
  // Mirrors the chat route: rerank, map rows to claims, admit, render facts.
  const ranked = rankKnowledge(CORPUS, 'How does PostgreSQL MVCC work?', { limit: 6 });
  assert.ok(ranked.length > 0);
  const ws = createWorkspace({ goal: 'mvcc' });
  for (const hit of ranked) {
    addClaim(ws, {
      text: hit.fact,
      category: hit.category,
      confidence: hit.confidence,
      status: hit.verified === true ? 'verified' : 'observed',
      support: Number(hit.lexical) > 0 ? 'lexical' : 'unscored',
    });
  }
  const facts = claimsToFacts(admit(ws).admitted);
  assert.equal(facts[0].fact, CORPUS.find(r => r.id === 'postgres-mvcc').fact);
  assert.ok(facts.length >= 1);
  // Zero-score filler rows from the ranker must not reach the prompt.
  assert.ok(!facts.some(f => f.fact.includes('Arctic tern')));
});

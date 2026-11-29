/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { wilson, brier, calibration } from '../cognition/stats.js';
import { createOutcomeLog } from '../cognition/outcomeLog.js';
import { buildCapabilityLedger, forecastFor } from '../cognition/capabilityLedger.js';
import { buildSelfReport, CONSCIOUSNESS_STATEMENT } from '../cognition/selfReport.js';
import { buildTrainingRows, proposeUpdate } from '../cognition/learningLoop.js';

const mk = (capability, wins, losses, extra = {}) => [
  ...Array(wins).fill(0).map(() => ({ capability, success: true, forecast: null, repairs: 0, ...extra })),
  ...Array(losses).fill(0).map(() => ({ capability, success: false, forecast: null, repairs: 1, ...extra })),
];

test('stats: Wilson interval, Brier and calibration behave on known values', () => {
  const w = wilson(8, 10);
  assert.ok(Math.abs(w.low - 0.490) < 0.01 && Math.abs(w.high - 0.943) < 0.01, JSON.stringify(w));
  assert.equal(brier([[1, 1], [0, 0]]), 0);
  assert.equal(brier([[1, 0]]), 1);
  assert.ok(Math.abs(calibration([[0.9, 1], [0.9, 1], [0.1, 0], [0.1, 0]]).ece - 0.1) < 1e-9);
});

test('outcome log: only verifier booleans and valid forecasts are accepted', () => {
  const log = createOutcomeLog();
  assert.throws(() => log.record({ capability: 'coding', success: 'yes' }), /boolean/);
  assert.throws(() => log.record({ capability: 'coding', success: true, forecast: 1.5 }), /forecast/);
  log.record({ capability: 'coding', success: true, forecast: 0.5 });
  assert.equal(log.size, 1);
});

test('ledger: small samples are "unproven", never "demonstrated" or "weak"', () => {
  const l = buildCapabilityLedger(mk('coding', 3, 0));
  assert.equal(l[0].status, 'unproven');
});

test('ledger: status needs statistical evidence', () => {
  const l = Object.fromEntries(buildCapabilityLedger([...mk('a', 30, 2), ...mk('b', 1, 14), ...mk('c', 6, 4)]).map(c => [c.capability, c.status]));
  assert.deepEqual(l, { a: 'demonstrated', b: 'weak', c: 'inconclusive' });
});

test('forecast uses only past data (no look-ahead)', () => {
  const rows = [...mk('x', 1, 0), ...mk('x', 0, 5)];
  assert.equal(forecastFor(rows, 'x', 1), 2 / 3);
  assert.equal(forecastFor(rows, 'x', 0), 0.5);
});

test('self report: grounded text, honest about unproven areas, never claims consciousness', () => {
  const r = buildSelfReport([...mk('coding', 12, 3), ...mk('math', 2, 0)]);
  assert.match(r.summary, /coding: .* 12\/15 verified/);
  assert.match(r.summary, /math: unproven/);
  assert.match(r.consciousness, /do not know whether I have experiences/);
  assert.equal(buildSelfReport([]).summary, 'No verified attempts recorded yet, so I cannot claim any measured capability.');
  assert.ok(!/\bI am conscious\b|\bI feel\b/i.test(JSON.stringify(r)));
  assert.equal(CONSCIOUSNESS_STATEMENT, r.consciousness);
});

test('self report: forecasts that track reality beat a constant guess; random ones do not', () => {
  const informative = [], noise = [];
  for (let i = 0; i < 60; i++) {
    const good = i % 2 === 0;
    informative.push({ capability: 'c', success: good, forecast: good ? 0.9 : 0.1, repairs: 0 });
    noise.push({ capability: 'c', success: good, forecast: 0.5, repairs: 0 });
  }
  assert.equal(buildSelfReport(informative).selfPrediction.verdict, 'better than a constant guess');
  assert.equal(buildSelfReport(noise).selfPrediction.verdict, 'no better than a constant guess');
  assert.match(buildSelfReport(informative.slice(0, 5)).selfPrediction.verdict, /insufficient/);
});

test('learning loop: only verified successes become training rows', () => {
  const rows = buildTrainingRows([
    { capability: 'coding', expert: 'code', task: 'fix bug', success: true },
    { capability: 'coding', expert: 'code', task: 'bad run', success: false },
    { capability: 'coding', expert: null, task: 'no expert', success: true },
    { capability: 'coding', expert: 'code', task: '', success: true },
  ]);
  assert.deepEqual(rows, [{ task: 'fix bug', expert: 'code' }]);
});

test('learning loop: refuses to retrain on too little data, and never promotes a model that does not beat baselines', () => {
  assert.equal(proposeUpdate([]).promote, false);
  // Random labels: nothing learnable, so the gate must refuse.
  const experts = ['code', 'reasoning', 'research', 'fast'];
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const outcomes = Array.from({ length: 200 }, (_, i) => ({ capability: 'x', expert: experts[Math.floor(rnd() * 4)], task: `word${Math.floor(rnd() * 50)} word${Math.floor(rnd() * 50)} item${i}`, success: true }));
  const r = proposeUpdate(outcomes);
  assert.equal(r.promote, false);
  assert.equal(r.artifact, null);
  assert.match(r.reason, /did not clear/);
});

test('learning loop: promotes when labels are genuinely learnable', () => {
  // Vocabulary deliberately outside the keyword heuristic, so only a learned model can separate the classes.
  const topics = { code: ['jsx', 'webpack', 'lambda', 'pointer', 'nginx', 'middleware'], reasoning: ['theorem', 'lemma', 'axiom', 'dilemma', 'inference', 'paradox'],
    research: ['journal', 'survey', 'literature', 'archive', 'dataset', 'interview'], fast: ['hello', 'thanks', 'joke', 'name', 'cool', 'morning'] };
  const outcomes = [];
  for (let i = 0; i < 40; i++) for (const [expert, words] of Object.entries(topics)) outcomes.push({ capability: 'x', expert, success: true, task: `${words[i % 6]} ${words[(i * 5 + 1) % 6]} case${i}` });
  const r = proposeUpdate(outcomes);
  assert.equal(r.promote, true, r.reason);
  assert.ok(r.artifact.model);
});

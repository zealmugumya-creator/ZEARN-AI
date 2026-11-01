/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MLP } from '../neural/mlp.js';
import { createHashingEncoder, cosine } from '../neural/encoder.js';
import { createNeuralRouter } from '../neural/router.js';
import { parseJsonl, trainRouter, stratifiedSplit } from '../neural/train.js';

test('MLP: analytic gradients match numerical gradients (backprop is correct)', () => {
  const m = new MLP({ inputDim: 5, hiddenDim: 4, outputDim: 3, seed: 3 });
  const X = [Float64Array.from([0.3, -0.2, 0.5, 0.1, 0.9]), Float64Array.from([-0.4, 0.8, 0.0, 0.6, -0.1])];
  const y = [2, 0];
  const { grads } = m.gradients(X, y);
  const lossAt = () => m.gradients(X, y).loss;
  for (const key of ['W1', 'b1', 'W2', 'b2']) {
    for (const i of [0, Math.floor(m[key].length / 2), m[key].length - 1]) {
      const orig = m[key][i], eps = 1e-5;
      m[key][i] = orig + eps; const hi = lossAt();
      m[key][i] = orig - eps; const lo = lossAt();
      m[key][i] = orig;
      const numeric = (hi - lo) / (2 * eps);
      assert.ok(Math.abs(numeric - grads[key][i]) < 1e-5, `${key}[${i}] analytic ${grads[key][i]} vs numeric ${numeric}`);
    }
  }
});

test('MLP: learns a non-linear (XOR) problem, and serialisation round-trips', () => {
  const m = new MLP({ inputDim: 2, hiddenDim: 8, outputDim: 2, seed: 5 });
  const X = [[0, 0], [0, 1], [1, 0], [1, 1]].map(a => Float64Array.from(a)), y = [0, 1, 1, 0];
  m.fit(X, y, { epochs: 400, batchSize: 4, lr: 0.05, weightDecay: 0, patience: 1000 });
  assert.equal(m.accuracy(X, y), 1);
  const copy = MLP.fromJSON(JSON.parse(JSON.stringify(m.toJSON())));
  assert.deepEqual(Array.from(copy.predict(X[1])), Array.from(m.predict(X[1])));
  assert.throws(() => MLP.fromJSON({ inputDim: 2, hiddenDim: 2, outputDim: 2, W1: [1], W2: [1] }), /Invalid model/);
});

test('encoder: deterministic, normalised, similar texts are closer than unrelated ones', () => {
  const e = createHashingEncoder({ dim: 256 });
  const a = e.encode('fix the failing react test'), b = e.encode('fix a failing react test'), c = e.encode('weather in kampala tomorrow');
  assert.deepEqual(Array.from(a), Array.from(e.encode('fix the failing react test')));
  assert.ok(Math.abs(Math.sqrt(a.reduce((s, v) => s + v * v, 0)) - 1) < 1e-9);
  assert.ok(cosine(a, b) > cosine(a, c));
});

test('training: seed dataset trains, beats majority class, reports honest baselines', () => {
  const rows = parseJsonl(readFileSync(new URL('../neural/data/router-seed.jsonl', import.meta.url), 'utf8'));
  const { metrics, artifact } = trainRouter(rows);
  assert.ok(metrics.valAccuracy > metrics.baselines.majorityClass + 0.2, JSON.stringify(metrics));
  assert.ok(metrics.baselines.keywordHeuristic !== undefined);
  assert.equal(artifact.experts.length, 4);
  const { train, val } = stratifiedSplit(rows);
  assert.ok(!val.some(v => train.includes(v)), 'no train/validation leakage');
});

test('training: rejects unknown experts and too-small datasets', () => {
  assert.throws(() => trainRouter([{ task: 'a', expert: 'nope' }]), /unknown experts/);
  assert.throws(() => trainRouter([{ task: 'a', expert: 'code' }]), /Too few/);
  assert.throws(() => parseJsonl('{"task":"x"}'), /needs string/);
});

test('router: without a model it reports an explicit fallback instead of pretending', () => {
  const r = createNeuralRouter({});
  const out = r.route('build an app');
  assert.equal(out.fallback, true);
  assert.match(out.reason, /no trained router/);
});

test('router: masks unavailable experts, renormalises, and flags low confidence', () => {
  const rows = parseJsonl(readFileSync(new URL('../neural/data/router-seed.jsonl', import.meta.url), 'utf8'));
  const { model } = trainRouter(rows);
  const r = createNeuralRouter({ model });
  const all = r.route('Fix the bug in my express api and write tests');
  assert.equal(all.fallback, false);
  const masked = r.route('Fix the bug in my express api and write tests', { available: ['reasoning', 'fast'] });
  assert.ok(['reasoning', 'fast'].includes(masked.selected));
  assert.equal(r.route('x', { available: [] }).selected, null);
  const strict = createNeuralRouter({ model, minConfidence: 0.9999 });
  const low = strict.route('hmm maybe');
  assert.equal(low.fallback, true);
  assert.match(low.reason, /below/);
});

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { ENCODER_DIM, createEncoder, encodeText, encoderInfo } from '../neuralEncoder.js';
import { createMoEGate, normaliseExamples, validateCheckpoint } from '../neuralGate.js';
import { createWorkingMemory } from '../neuralMemory.js';
import { createNeuralRouter, buildExpertRoster } from '../neuralRouter.js';
import {
  buildTrainingSet, neuralLearningEnabled, recordNeuralOutcome, trainGateFromOutcomes,
} from '../neuralOutcomes.js';

const EXPERTS = [{ name: 'fast' }, { name: 'smart' }];

function separable(count = 20) {
  const examples = [];
  for (let i = 0; i < count; i++) {
    examples.push({ vector: encodeText(`build a react dashboard ${i}`), label: 0 });
    examples.push({ vector: encodeText(`prove the integral of x squared ${i}`), label: 1 });
  }
  return examples;
}

test('the encoder is deterministic, unit-length and declares what it is', () => {
  const first = encodeText('build a login form');
  const second = encodeText('build a login form');
  assert.equal(first.length, ENCODER_DIM);
  assert.deepEqual(Array.from(first), Array.from(second));
  assert.equal(Math.hypot(...first).toFixed(6), '1.000000');
  assert.notDeepEqual(Array.from(first), Array.from(encodeText('prove the integral')));
  assert.deepEqual(encoderInfo({}), { name: 'hashing-v1', dim: ENCODER_DIM, deterministic: true, weightsDownloaded: false });
});

test('an external encoder failure is reported as degraded, never silently swapped', async () => {
  const broken = createEncoder({ delegate: async () => { throw new Error('endpoint down'); } });
  const result = await broken.encode('hello');
  assert.equal(result.degraded, true);
  assert.match(result.reason, /endpoint down/);
  assert.equal(result.encoder, 'hashing');

  const wrongShape = createEncoder({ delegate: async () => [1, 2, 3] });
  const shapeResult = await wrongShape.encode('hello');
  assert.equal(shapeResult.degraded, true);
  assert.match(shapeResult.reason, /expected 256/);

  const good = createEncoder({ dim: 3, delegate: async () => [1, 0, 0] });
  assert.equal((await good.encode('hello')).encoder, 'external');
});

test('an untrained gate defers to the caller order and claims no confidence', () => {
  const gate = createMoEGate({ inputDim: ENCODER_DIM, experts: EXPERTS });
  const decision = gate.route(encodeText('anything'), { fallbackOrder: ['smart', 'fast'] });
  assert.equal(decision.ok, true);
  assert.equal(decision.policy, 'not-learned');
  assert.equal(decision.confidence, 0);
  assert.equal(decision.selected.source, 'caller-order');
  assert.equal(decision.selected.name, 'smart');
  assert.match(decision.reason, /has not been trained/);
});

test('the gate learns a separable routing task and reports real metrics', () => {
  const gate = createMoEGate({ inputDim: ENCODER_DIM, experts: EXPERTS, hiddenDim: 32, seed: 5 });
  const result = gate.train(separable(), { epochs: 20, lr: 0.05, batchSize: 8, holdout: separable(4) });
  assert.equal(result.ok, true);
  assert.ok(result.metrics.accuracy > 0.9, `accuracy was ${result.metrics.accuracy}`);
  assert.ok(result.history.at(-1).loss < result.history[0].loss);
  assert.equal(gate.state().learned, true);
  assert.equal(gate.route(encodeText('build a react dashboard 99')).selected.name, 'fast');
  assert.equal(gate.route(encodeText('prove the integral of x squared 99')).selected.name, 'smart');
});

test('the gate only routes to experts the caller marks available', () => {
  const gate = createMoEGate({ inputDim: ENCODER_DIM, experts: EXPERTS, hiddenDim: 32, seed: 5 });
  gate.train(separable(), { epochs: 20, lr: 0.05 });
  const blocked = gate.route(encodeText('build a react dashboard'), { availability: { fast: false, smart: true } });
  assert.equal(blocked.selected.name, 'smart');
  assert.equal(blocked.excludedUnavailable, 1);
  assert.equal(blocked.renormalised, true);
  const none = gate.route(encodeText('build a react dashboard'), { availability: [] });
  assert.equal(none.ok, false);
  assert.match(none.reason, /No expert is currently available/);
});

test('the gate refuses unusable data and checkpoints instead of guessing', () => {
  const gate = createMoEGate({ inputDim: 16, experts: EXPERTS, hiddenDim: 8 });
  assert.throws(() => normaliseExamples([{ vector: [1, 2], label: 0 }], { inputDim: 16, expertCount: 2 }), /expected 16/);
  assert.throws(() => normaliseExamples([{ vector: new Array(16).fill(1), label: 7 }], { inputDim: 16, expertCount: 2 }), /outside the expert roster/);
  assert.equal(gate.train([{ vector: new Array(16).fill(1), label: 0 }], {}).ok, false);
  assert.throws(() => validateCheckpoint({ version: 'other' }, { inputDim: 16, hiddenDim: 8, expertCount: 2 }), /version/);
  assert.throws(() => createMoEGate({ inputDim: 16, experts: [{ name: 'solo' }] }), /at least two experts/);
});

test('a saved checkpoint restores identical predictions', () => {
  const gate = createMoEGate({ inputDim: ENCODER_DIM, experts: EXPERTS, hiddenDim: 32, seed: 11 });
  const trained = gate.train(separable(8), { epochs: 10, lr: 0.05 });
  const serialized = JSON.parse(JSON.stringify(trained.checkpoint));
  const restored = createMoEGate({ inputDim: ENCODER_DIM, experts: EXPERTS, hiddenDim: 32, checkpoint: serialized });
  for (const text of ['build a react dashboard 3', 'prove the integral of x squared 4']) {
    assert.deepEqual(restored.route(encodeText(text)).probability, gate.route(encodeText(text)).probability);
  }
  assert.equal(restored.state().trainedSteps, gate.state().trainedSteps);
});

test('working memory is deterministic, order-sensitive and bounded', () => {
  const memory = createWorkingMemory({ inputDim: ENCODER_DIM });
  const sequence = [encodeText('step one'), encodeText('step two'), encodeText('step three')];
  assert.deepEqual(Array.from(memory.compress(sequence).vector), Array.from(memory.compress(sequence).vector));
  assert.notDeepEqual(Array.from(memory.compress(sequence).vector), Array.from(memory.compress([...sequence].reverse()).vector));
  const long = memory.compress(Array.from({ length: 400 }, () => encodeText('noise')));
  assert.equal(long.steps, 256);
  assert.equal(long.saw, 400);
  assert.equal(long.truncated, true);
  assert.equal(memory.describe().trained, false);
  assert.throws(() => memory.compress([[1, 2, 3]]), /rejected the sequence/);
});

test('the neural router excludes unconfigured and unhealthy providers', () => {
  const router = createNeuralRouter({
    providerStatus: [{ id: 'groq', configured: true, status: 'configured' }, { id: 'gemini', configured: true, status: 'cooldown' }],
    env: {},
  });
  const decision = router.select({ goal: 'build a login form with tests' });
  assert.equal(decision.policy, 'not-learned');
  assert.match(decision.model, /^groq\//);
  assert.ok(decision.exclusions.some(entry => entry.name.startsWith('gemini/')));
  assert.equal(router.describe().advisoryOnly, true);
  assert.equal(router.describe().gate.trainedSteps, 0);
  assert.ok(buildExpertRoster().length >= 2);
});

test('outcome recording is opt-in and validates before it stores', async () => {
  assert.equal(neuralLearningEnabled({}), false);
  assert.equal(neuralLearningEnabled({ ZEARN_NEURAL_LEARNING_ENABLED: 'true' }), true);
  assert.equal((await recordNeuralOutcome({ query: () => { throw new Error('must not run'); }, ownerKey: '', goal: 'x', expert: 'fast', outcome: 'verified' })).ok, false);
  assert.match((await recordNeuralOutcome({ query: () => { throw new Error('must not run'); }, ownerKey: 'me', goal: 'x', expert: 'fast', outcome: 'guessed' })).error, /must be one of/);

  const calls = [];
  const query = async (sql, params) => { calls.push({ sql, params }); return { rowCount: 1, rows: [] }; };
  const stored = await recordNeuralOutcome({
    query, ownerKey: 'me', id: 'row-1', goal: 'use api_key: super-secret-value to build a form', expert: 'fast', outcome: 'verified', exitCode: 0,
  });
  assert.equal(stored.ok, true);
  assert.ok(!JSON.stringify(calls).includes('super-secret-value'), 'the secret must be redacted before storage');
});

test('training rebuilds features from stored goals and refuses a thin dataset', async () => {
  const rows = [
    ...Array.from({ length: 8 }, (_, i) => ({ goal: `build a dashboard ${i}`, task_type: 'coding', expert: 'fast', outcome: 'verified' })),
    ...Array.from({ length: 8 }, (_, i) => ({ goal: `prove a theorem ${i}`, task_type: 'reasoning', expert: 'smart', outcome: 'failed' })),
    { goal: 'a run that never happened', task_type: 'coding', expert: 'fast', outcome: 'unverified' },
    { goal: 'an unknown expert', task_type: 'coding', expert: 'mystery', outcome: 'verified' },
  ];
  const query = async () => ({ rows, rowCount: rows.length });
  const dataset = await buildTrainingSet({ query, ownerKey: 'me', experts: EXPERTS });
  assert.equal(dataset.skipped.unverified, 1);
  assert.equal(dataset.skipped.unknownExpert, 1);
  assert.equal(dataset.training.length + dataset.holdout.length, 16);
  assert.ok(dataset.holdout.length >= 2);

  const thin = await trainGateFromOutcomes({
    query: async () => ({ rows: rows.slice(0, 3), rowCount: 3 }), ownerKey: 'me', experts: EXPERTS, inputDim: ENCODER_DIM, minExamples: 12,
  });
  assert.equal(thin.ok, false);
  assert.match(thin.reason, /Nothing was fitted/);

  const saved = [];
  const trained = await trainGateFromOutcomes({
    query: async (sql, params) => (String(sql).startsWith('INSERT') ? (saved.push(params), { rowCount: 1, rows: [{ trained_steps: 8 }] }) : { rows, rowCount: rows.length }),
    ownerKey: 'me', experts: EXPERTS, inputDim: ENCODER_DIM, epochs: 6, minExamples: 10,
  });
  // Three held-out rows cannot clear a bar of 0.667 (two of them carry the same label), so the fit is real
  // but not promotable: the checkpoint must not be written and the stored gate must stay as it was.
  assert.equal(trained.ok, false);
  assert.equal(trained.promoted, false);
  assert.equal(trained.saved, false);
  assert.equal(saved.length, 0, 'a gate that did not beat its bar must not overwrite the stored checkpoint');
  assert.match(trained.reason, /does not clear the bar/);
  assert.ok(trained.metrics.examples >= 10);
  assert.equal(trained.checkpoint, undefined);
});

test('a fitted gate is stored only when held-out accuracy beats chance and the majority label', async () => {
  const rows = [];
  for (let i = 0; i < 25; i++) {
    rows.push({ goal: `build a dashboard ${i}`, task_type: 'coding', expert: 'fast', outcome: 'verified' });
    rows.push({ goal: `prove a theorem ${i}`, task_type: 'reasoning', expert: 'smart', outcome: 'verified' });
  }
  const inserts = [];
  const trained = await trainGateFromOutcomes({
    query: async (sql, params) => (String(sql).startsWith('INSERT') ? (inserts.push(params), { rowCount: 1, rows: [{ trained_steps: 40 }] }) : { rows, rowCount: rows.length }),
    ownerKey: 'me', experts: EXPERTS, inputDim: ENCODER_DIM, epochs: 40, minExamples: 10,
  });
  assert.equal(trained.dataset.holdout, 10, 'every fifth row is held out, interleaved across both experts');
  assert.equal(trained.bar.majority, '0.500');
  assert.equal(trained.bar.chance, '0.500');
  assert.equal(trained.ok, true, trained.reason);
  assert.equal(trained.promoted, true);
  assert.equal(trained.saved, true);
  assert.equal(trained.metrics.holdout.count, 10);
  assert.ok(Number(trained.bar.lowerBound) > 0.5, `95% lower bound ${trained.bar.lowerBound} must clear the 0.500 bar`);
  assert.equal(inserts.length, 1);
  assert.equal(inserts[0][3].includes('"version":"moe-gate-v1"'), true);
  assert.ok(!JSON.stringify(inserts).includes('build a dashboard'), 'stored checkpoint must not contain goal text');
});

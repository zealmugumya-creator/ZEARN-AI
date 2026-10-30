/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSelfModel, SELF_MODEL_TARGETS } from '../selfModel.js';

const readyProviders = [
  { name: 'Groq', configured: true, status: 'ready' },
  { name: 'Gemini', configured: true, status: 'ready' },
  { name: 'OpenAI', configured: false, status: 'not configured' },
];

const models = [
  { id: 'a', available: true, capabilities: ['general', 'code', 'reasoning'] },
  { id: 'b', available: true, capabilities: ['general', 'vision'] },
  { id: 'c', available: false, capabilities: ['general', 'code'] },
];

const passingBenchmark = {
  k: 6,
  recallAtK: 1,
  precisionAtK: 0.17,
  mrr: 0.97,
  falseReturnRate: 0,
};

test('a healthy self-model reports capabilities from available models', () => {
  const model = buildSelfModel({
    providers: readyProviders,
    models,
    knowledge: { total: 100, verified: 96, quarantined: 4 },
    benchmark: passingBenchmark,
    uptimeSeconds: 61.4,
    now: '2026-10-29T12:00:00Z',
  });

  assert.equal(model.healthy, true);
  assert.equal(model.providers.ready, 2);
  assert.equal(model.models.available, 2);
  assert.deepEqual(model.models.capabilities, { general: 2, code: 1, reasoning: 1, vision: 1 });
  assert.equal(model.knowledge.verified, 96);
  assert.equal(model.retrieval.passesTargets, true);
  assert.equal(model.uptimeSeconds, 61);
  assert.equal(model.generatedAt, '2026-10-29T12:00:00.000Z');
  assert.ok(model.limitations.some(l => l.code === 'unconfigured-providers'));
  assert.ok(model.limitations.some(l => l.code === 'knowledge-quarantine'));
});

test('no ready provider is a critical limitation', () => {
  const model = buildSelfModel({
    providers: [{ name: 'Groq', configured: true, status: 'cooldown' }],
    models,
    knowledge: {},
    benchmark: passingBenchmark,
  });
  assert.equal(model.healthy, false);
  assert.ok(model.limitations.some(l => l.code === 'no-ready-provider' && l.severity === 'critical'));
  assert.ok(model.limitations.some(l => l.code === 'providers-cooling'));
});

test('a retrieval result below either target is flagged', () => {
  const model = buildSelfModel({
    providers: readyProviders,
    models,
    knowledge: {},
    benchmark: { ...passingBenchmark, recallAtK: SELF_MODEL_TARGETS.recallAtK - 0.1 },
  });
  assert.equal(model.retrieval.passesTargets, false);
  assert.ok(model.limitations.some(l => l.code === 'retrieval-below-target'));

  const falseReturns = buildSelfModel({
    providers: readyProviders,
    models,
    knowledge: {},
    benchmark: { ...passingBenchmark, falseReturnRate: SELF_MODEL_TARGETS.falseReturnRate + 0.01 },
  });
  assert.equal(falseReturns.retrieval.passesTargets, false);
});

test('a missing benchmark is reported instead of assumed', () => {
  const model = buildSelfModel({ providers: readyProviders, models, knowledge: {} });
  assert.equal(model.retrieval, null);
  assert.ok(model.limitations.some(l => l.code === 'retrieval-unmeasured'));
});

test('missing vision capability is a warning', () => {
  const model = buildSelfModel({
    providers: readyProviders,
    models: [{ id: 'x', available: true, capabilities: ['general'] }],
    knowledge: {},
    benchmark: passingBenchmark,
  });
  assert.ok(model.limitations.some(l => l.code === 'no-vision-model' && l.severity === 'warning'));
});

test('the self-model is serialisable and tolerates empty input', () => {
  const model = buildSelfModel();
  assert.equal(model.healthy, false);
  assert.equal(model.providers.total, 0);
  assert.equal(model.knowledge.quarantined, 0);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(model)));
});

test('the frozen holdout is reported separately from the development benchmark', () => {
  const model = buildSelfModel({
    providers: readyProviders,
    models,
    knowledge: {},
    benchmark: passingBenchmark,
    holdout: { ...passingBenchmark, recallAtK: 0.5 },
  });
  // Passing the development set must not imply passing the gate.
  assert.equal(model.retrieval.passesTargets, true);
  assert.equal(model.holdout.passesTargets, false);
  assert.ok(model.limitations.some(l => l.code === 'holdout-below-target'));
});

test('an unscored holdout is reported instead of assumed passed', () => {
  const model = buildSelfModel({
    providers: readyProviders,
    models,
    knowledge: {},
    benchmark: passingBenchmark,
  });
  assert.equal(model.holdout, null);
  assert.ok(model.limitations.some(l => l.code === 'holdout-unmeasured' && l.severity === 'info'));
});

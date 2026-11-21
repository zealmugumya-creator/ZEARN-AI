/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { registerSimulationRoutes, runMarketplaceExperiment, validateMarketplaceExperiment } from '../simulationEngine.js';

const input = {
  title: 'Marketplace comparison', seed: 481516, trials: 100, horizonDays: 14, demandOrdersPerDay: 12,
  scenarios: [
    { id: 'baseline', name: 'Baseline' },
    { id: 'stress', name: 'Stress', demandMultiplier: 1.5, cancellationMultiplier: 1.3, collectionFailureMultiplier: 2, paymentDelayMultiplier: 1.5 },
  ],
  alternatives: [
    { id: 'central', name: 'Central marketplace', managedLogistics: false, cancellationProbability: 0.08, collectionFailureProbability: 0.12, paymentDelayProbability: 0.1, operatingCostPerOrder: 1200 },
    { id: 'managed', name: 'Managed logistics', managedLogistics: true, dailyLogisticsCapacity: 18, cancellationProbability: 0.06, collectionFailureProbability: 0.04, paymentDelayProbability: 0.08, operatingCostPerOrder: 1500, logisticsCostPerOrder: 900 },
  ],
};

test('seeded marketplace runs reproduce their result hash and metrics', async () => {
  const first = await runMarketplaceExperiment(input);
  const second = await runMarketplaceExperiment(input);
  assert.equal(first.resultHash, second.resultHash);
  assert.deepEqual(first.result, second.result);
  assert.equal(first.result.results.length, 2);
  assert.equal(first.result.results[0].scenarios.length, 2);
});

test('all alternatives use baseline and stress scenarios with bounded percentile metrics', async () => {
  const run = await runMarketplaceExperiment(input);
  const [baseline, stress] = run.result.results[0].scenarios;
  assert.ok(stress.metrics.orders.mean > baseline.metrics.orders.mean);
  for (const option of run.result.results) {
    for (const scenario of option.scenarios) {
      for (const metric of Object.values(scenario.metrics)) {
        assert.ok(Number.isFinite(metric.mean));
        assert.ok(metric.p05 <= metric.p95);
      }
    }
  }
});

test('input validation enforces trial, scenario, probability, and work-unit budgets', () => {
  assert.throws(() => validateMarketplaceExperiment({ ...input, trials: 5001 }), /Trials/);
  assert.throws(() => validateMarketplaceExperiment({ ...input, scenarios: Array(9).fill(input.scenarios[0]) }), /1–8 scenarios/);
  assert.throws(() => validateMarketplaceExperiment({ ...input, alternatives: input.alternatives.map((a, i) => i ? a : { ...a, cancellationProbability: 1.1 }) }), /cancellation probability/);
  assert.throws(() => validateMarketplaceExperiment({ ...input, trials: 5000, horizonDays: 365, demandOrdersPerDay: 100 }), /work-unit budget/);
});

function responseRecorder() {
  return {
    code: 200, body: null,
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('simulation routes persist and retrieve records within owner scope', async () => {
  const routes = new Map();
  const app = { post(path, ...handlers) { routes.set(`POST ${path}`, handlers); }, get(path, ...handlers) { routes.set(`GET ${path}`, handlers); } };
  const queries = [];
  const query = async (sql, values) => {
    queries.push({ sql, values });
    if (sql.includes('INSERT INTO zearn_simulations')) return { rowCount: 1, rows: [{ id: values[0], title: values[2], seed: values[5], result: JSON.parse(values[7]), result_hash: values[8] }] };
    if (sql.includes('WHERE owner_key=$1 ORDER BY')) return { rowCount: 1, rows: [{ id: 'sim-1', title: 'Mine' }] };
    if (sql.includes('WHERE id=$1 AND owner_key=$2')) return values[1] === 'owner-a'
      ? { rowCount: 1, rows: [{ id: values[0], owner_key: values[1] }] }
      : { rowCount: 0, rows: [] };
    throw new Error('Unexpected query');
  };
  const identity = (_req, _res, next) => next();
  registerSimulationRoutes(app, { query, resolveIdentity: identity, logger: { error() {} } });
  const post = routes.get('POST /api/simulations/marketplace')[1];
  const postRes = responseRecorder();
  await post({ conversationOwnerKey: 'owner-a', body: input }, postRes);
  assert.equal(postRes.code, 201);
  assert.equal(queries[0].values[1], 'owner-a');

  const get = routes.get('GET /api/simulations/:id')[1];
  const ownerRes = responseRecorder();
  await get({ conversationOwnerKey: 'owner-a', params: { id: 'sim-1' } }, ownerRes);
  assert.equal(ownerRes.code, 200);
  const otherRes = responseRecorder();
  await get({ conversationOwnerKey: 'owner-b', params: { id: 'sim-1' } }, otherRes);
  assert.equal(otherRes.code, 404);
});

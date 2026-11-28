/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { planMarketplaceScenarios, registerSimulationRoutes, runMarketplaceExperiment, validateMarketplaceExperiment, verifyMarketplaceResult } from '../simulationEngine.js';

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

function reorderKeys(value) {
  if (Array.isArray(value)) return value.map(reorderKeys);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, reorderKeys(value[key])]));
  return value;
}

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

function resultHash(experiment, result) {
  return createHash('sha256').update(stableStringify({ experiment, result })).digest('hex');
}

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
  assert.equal(run.result.scenarioSensitivity.baselineScenarioId, 'baseline');
  assert.equal(run.result.scenarioSensitivity.comparisons.length, 2);
  assert.equal(run.result.designEvaluation.ranking.length, 2);
  assert.equal(run.result.designEvaluation.recommendedAlternativeId, run.result.designEvaluation.ranking[0].alternativeId);
  assert.ok(run.result.designEvaluation.ranking.every(row => Number.isFinite(row.overallScore)));
});

test('resilience planner produces a bounded baseline, demand boundaries, and event stresses', () => {
  const planned = planMarketplaceScenarios(input);
  assert.equal(planned.planner, 'marketplace-resilience-v1');
  assert.equal(planned.scenarios.length, 7);
  assert.equal(planned.scenarios[0].id, 'baseline');
  assert.ok(planned.scenarios.some(scenario => scenario.id === 'low-demand'));
  assert.ok(planned.scenarios.some(scenario => scenario.id === 'combined-stress'));
  assert.ok(planned.estimatedWorkUnits < 5_000_000);
  assert.doesNotThrow(() => validateMarketplaceExperiment({ ...input, scenarios: planned.scenarios }));
  const budgeted = planMarketplaceScenarios({ ...input, trials: 500, horizonDays: 30 });
  assert.ok(budgeted.omittedScenarios.length > 0);
  assert.ok(budgeted.estimatedWorkUnits <= 4_000_000);
});

test('input validation enforces trial, scenario, probability, and work-unit budgets', () => {
  assert.throws(() => validateMarketplaceExperiment({ ...input, trials: 5001 }), /Trials/);
  assert.throws(() => validateMarketplaceExperiment({ ...input, scenarios: Array(9).fill(input.scenarios[0]) }), /1–8 scenarios/);
  assert.throws(() => validateMarketplaceExperiment({ ...input, alternatives: input.alternatives.map((a, i) => i ? a : { ...a, cancellationProbability: 1.1 }) }), /cancellation probability/);
  assert.throws(() => validateMarketplaceExperiment({ ...input, criteria: { unknownMetric: 1 } }), /unsupported metric/);
  assert.throws(() => validateMarketplaceExperiment({ ...input, criteria: { fulfillmentRate: 0, estimatedOperatingCost: 0, endingBacklog: 0, delayedPayments: 0 } }), /greater than zero/);
  assert.throws(() => validateMarketplaceExperiment({ ...input, trials: 5000, horizonDays: 365, demandOrdersPerDay: 100 }), /work-unit budget/);
});

test('result verifier checks hash and metric structure without claiming model validity', async () => {
  const run = await runMarketplaceExperiment(input);
  assert.deepEqual(verifyMarketplaceResult(run.experiment, run.result, run.resultHash), {
    verified: true, scope: 'hash-report-shape-and-derived-score-checks', errors: [],
  });
  assert.equal(verifyMarketplaceResult(reorderKeys(run.experiment), reorderKeys(run.result), run.resultHash).verified, true);
  const tampered = structuredClone(run.result);
  tampered.results[0].scenarios[0].metrics.orders.mean += 1;
  const invalid = verifyMarketplaceResult(run.experiment, tampered, run.resultHash);
  assert.equal(invalid.verified, false);
  assert.ok(invalid.errors.some(error => error.includes('hash')));
  const badRanking = structuredClone(run.result);
  badRanking.designEvaluation.ranking[0].overallScore = 0;
  const derivedFailure = verifyMarketplaceResult(run.experiment, badRanking, resultHash(run.experiment, badRanking));
  assert.ok(derivedFailure.errors.some(error => error.includes('Derived design ranking')));
  assert.ok(verifyMarketplaceResult(run.experiment, { ...run.result, assumptions: [] }, run.resultHash).errors.includes('Model assumptions are missing.'));
});

test('marketplace runner yields cooperatively and observes cancellation signals', async () => {
  const controller = new AbortController();
  const run = runMarketplaceExperiment({ ...input, trials: 3000, horizonDays: 30, demandOrdersPerDay: 0.1, scenarios: [{ id: 'baseline', name: 'Baseline' }] }, { signal: controller.signal });
  setImmediate(() => controller.abort());
  await assert.rejects(run, error => error.name === 'AbortError');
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
  let persisted;
  const runId = '11111111-1111-4111-8111-111111111111';
  const query = async (sql, values) => {
    queries.push({ sql, values });
    if (sql.includes('INSERT INTO zearn_simulations')) {
      persisted = { status: 'running', experiment: JSON.parse(values[7]), result: null, result_hash: null };
      return { rowCount: 1, rows: [] };
    }
    if (sql.includes('SELECT cancel_requested_at')) return { rowCount: 1, rows: [{ cancel_requested_at: null }] };
    if (sql.includes("SET status='completed'")) {
      persisted = { ...persisted, status: 'completed', result: JSON.parse(values[2]), result_hash: values[3] };
      return { rowCount: 1, rows: [{ id: values[0], project_id: null, status: 'completed', result: persisted.result, result_hash: persisted.result_hash }] };
    }
    if (sql.includes('SELECT status, experiment, result, result_hash')) return values[1] === 'owner-a'
      ? { rowCount: 1, rows: [persisted] }
      : { rowCount: 0, rows: [] };
    if (sql.includes('WHERE owner_key=$1 AND ($3::text IS NULL OR project_id=$3)')) return { rowCount: 1, rows: [{ id: 'sim-1', title: 'Mine' }] };
    if (sql.includes('WHERE id=$1 AND owner_key=$2')) return values[1] === 'owner-a'
      ? { rowCount: 1, rows: [{ ...persisted, id: values[0], owner_key: values[1] }] }
      : { rowCount: 0, rows: [] };
    throw new Error('Unexpected query');
  };
  const identity = (_req, _res, next) => next();
  registerSimulationRoutes(app, { query, resolveIdentity: identity, logger: { error() {} } });
  const models = routes.get('GET /api/simulations/models')[1];
  const modelsRes = responseRecorder();
  models({}, modelsRes);
  assert.equal(modelsRes.body.models[0].id, 'marketplace-operations');
  const plan = routes.get('POST /api/simulations/marketplace/plan')[1];
  const planRes = responseRecorder();
  plan({ body: input }, planRes);
  assert.equal(planRes.body.scenarios.length, 7);
  const post = routes.get('POST /api/simulations/marketplace')[1];
  const postRes = responseRecorder();
  await post({ conversationOwnerKey: 'owner-a', body: { ...input, runId } }, postRes);
  assert.equal(postRes.code, 201);
  assert.equal(queries[0].values[1], 'owner-a');
  assert.equal(queries[0].values[2], null);

  const projectRunRes = responseRecorder();
  const projectRunQueryStart = queries.length;
  const projectQuery = async (sql, values) => {
    if (sql.includes('FROM zearn_projects')) return values[1] === 'owner-a' ? { rowCount: 1, rows: [{ id: 'project-a' }] } : { rowCount: 0, rows: [] };
    return query(sql, values);
  };
  // Use a second route registration to isolate the project lookup from the run persistence mock.
  const projectRoutes = new Map();
  registerSimulationRoutes({ post(path, ...handlers) { projectRoutes.set(`POST ${path}`, handlers); }, get(path, ...handlers) { projectRoutes.set(`GET ${path}`, handlers); } }, { query: projectQuery, resolveIdentity: identity, logger: { error() {} } });
  await projectRoutes.get('POST /api/simulations/marketplace')[1]({ conversationOwnerKey: 'owner-a', body: { ...input, runId: '22222222-2222-4222-8222-222222222222', projectId: 'project-a' } }, projectRunRes);
  assert.equal(projectRunRes.code, 201);
  assert.equal(queries[projectRunQueryStart].values[2], 'project-a');

  const verify = routes.get('GET /api/simulations/:id/verify')[1];
  const verifyRes = responseRecorder();
  await verify({ conversationOwnerKey: 'owner-a', params: { id: runId } }, verifyRes);
  assert.equal(verifyRes.body.verified, true);
  assert.equal(verifyRes.body.scope, 'hash-report-shape-and-derived-score-checks');
  const otherVerifyRes = responseRecorder();
  await verify({ conversationOwnerKey: 'owner-b', params: { id: runId } }, otherVerifyRes);
  assert.equal(otherVerifyRes.code, 404);

  const get = routes.get('GET /api/simulations/:id')[1];
  const ownerRes = responseRecorder();
  await get({ conversationOwnerKey: 'owner-a', params: { id: runId } }, ownerRes);
  assert.equal(ownerRes.code, 200);
  const otherRes = responseRecorder();
  await get({ conversationOwnerKey: 'owner-b', params: { id: runId } }, otherRes);
  assert.equal(otherRes.code, 404);
});

test('reviewed findings require acknowledgement and stay owner and project scoped', async () => {
  const routes = new Map();
  const app = { post(path, ...handlers) { routes.set(`POST ${path}`, handlers); }, get(path, ...handlers) { routes.set(`GET ${path}`, handlers); } };
  const run = await runMarketplaceExperiment(input);
  const queries = [];
  const query = async (sql, values) => {
    queries.push({ sql, values });
    if (sql.includes('FROM zearn_simulations WHERE id=$1 AND owner_key=$2')) {
      return values[1] === 'owner-a' ? { rowCount: 1, rows: [{ status: 'completed', model_id: 'marketplace-operations', model_version: '1.1.0', experiment: run.experiment, result: run.result, result_hash: run.resultHash }] } : { rowCount: 0, rows: [] };
    }
    if (sql.includes('INSERT INTO zearn_simulation_findings')) return { rowCount: 1, rows: [{ id: values[0], project_id: values[2], summary: values[7], expires_at: values[9] }] };
    if (sql.includes('SELECT id FROM zearn_projects')) return values[1] === 'owner-a' ? { rowCount: 1, rows: [{ id: values[0] }] } : { rowCount: 0, rows: [] };
    if (sql.includes('FROM zearn_simulation_findings')) return { rowCount: 1, rows: [{ summary: 'Reviewed, conditional finding.' }] };
    throw new Error('Unexpected query');
  };
  registerSimulationRoutes(app, { query, resolveIdentity: (_req, _res, next) => next(), logger: { error() {} } });
  const save = routes.get('POST /api/simulations/:id/findings')[1];
  const base = { conversationOwnerKey: 'owner-a', params: { id: 'sim-a' }, body: { projectId: 'project-a', summary: 'Managed logistics lowers modeled backlog under stress.', acknowledgeConditionalModel: true } };
  const unacknowledged = responseRecorder();
  await save({ ...base, body: { ...base.body, acknowledgeConditionalModel: false } }, unacknowledged);
  assert.equal(unacknowledged.code, 400);
  assert.equal(queries.length, 0);
  const saved = responseRecorder();
  await save(base, saved);
  assert.equal(saved.code, 201);
  assert.match(queries.find(entry => entry.sql.includes('INSERT INTO zearn_simulation_findings')).sql, /zearn_projects WHERE id=\$3 AND owner_key=\$2/);
  const list = routes.get('GET /api/projects/:projectId/simulation-findings')[1];
  const otherOwner = responseRecorder();
  await list({ conversationOwnerKey: 'owner-b', params: { projectId: 'project-a' } }, otherOwner);
  assert.equal(otherOwner.code, 404);
  const owner = responseRecorder();
  await list({ conversationOwnerKey: 'owner-a', params: { projectId: 'project-a' } }, owner);
  assert.equal(owner.body.findings[0].summary, 'Reviewed, conditional finding.');
  const listSql = queries.find(entry => entry.sql.includes('FROM zearn_simulation_findings')).sql;
  assert.match(listSql, /owner_key=\$1 AND project_id=\$2 AND expires_at > NOW\(\)/);
});

test('an owner can cancel a running simulation and the run is persisted as cancelled', async () => {
  const routes = new Map();
  const app = { post(path, ...handlers) { routes.set(`POST ${path}`, handlers); }, get(path, ...handlers) { routes.set(`GET ${path}`, handlers); } };
  const runId = '33333333-3333-4333-8333-333333333333';
  let state = { status: 'running', cancel_requested_at: null };
  let insertedResolve;
  const inserted = new Promise(resolve => { insertedResolve = resolve; });
  const query = async (sql, values) => {
    if (sql.includes('INSERT INTO zearn_simulations')) { insertedResolve(); return { rowCount: 1, rows: [] }; }
    if (sql.includes("SET status='cancelling'")) {
      if (values[1] !== 'owner-a' || state.status !== 'running') return { rowCount: 0, rows: [] };
      state = { status: 'cancelling', cancel_requested_at: new Date().toISOString() };
      return { rowCount: 1, rows: [{ id: values[0], status: state.status }] };
    }
    if (sql.includes('SELECT cancel_requested_at')) return { rowCount: 1, rows: [state] };
    if (sql.includes("SET status='cancelled'")) { state.status = 'cancelled'; return { rowCount: 1, rows: [] }; }
    throw new Error(`Unexpected query: ${sql}`);
  };
  const identity = (_req, _res, next) => next();
  registerSimulationRoutes(app, { query, resolveIdentity: identity, logger: { error() {}, warn() {} } });
  const runRes = responseRecorder();
  const runPromise = routes.get('POST /api/simulations/marketplace')[1]({ conversationOwnerKey: 'owner-a', body: { ...input, trials: 3000, horizonDays: 30, demandOrdersPerDay: 0.1, scenarios: [{ id: 'baseline', name: 'Baseline' }], runId } }, runRes);
  await inserted;
  await new Promise(resolve => setImmediate(resolve));
  const cancelRes = responseRecorder();
  await routes.get('POST /api/simulations/:id/cancel')[1]({ conversationOwnerKey: 'owner-a', params: { id: runId } }, cancelRes);
  assert.equal(cancelRes.code, 202);
  await runPromise;
  assert.equal(state.status, 'cancelled');
  assert.equal(runRes.code, 409);
});

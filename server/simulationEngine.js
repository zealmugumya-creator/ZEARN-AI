/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Small, deterministic simulation foundations. Models are conditional on inputs.
 */
import { createHash } from 'node:crypto';
import { randomUUID } from 'node:crypto';

export const SIMULATION_MODEL = 'marketplace-operations';
export const SIMULATION_MODEL_VERSION = '1.1.0';
const MAX_TRIALS = 5000;
const MAX_HORIZON_DAYS = 365;
const MAX_WORK_UNITS = 5_000_000;
const MAX_RUNTIME_MS = 15_000;
const YIELD_EVERY_TRIALS = 25;
const DEFAULT_CRITERIA = Object.freeze({ fulfillmentRate: 0.55, estimatedOperatingCost: 0.2, endingBacklog: 0.15, delayedPayments: 0.1 });

export const SIMULATION_MODEL_REGISTRY = Object.freeze([
  Object.freeze({
    id: SIMULATION_MODEL, version: SIMULATION_MODEL_VERSION, status: 'available',
    execution: 'bounded-local-monte-carlo', externalCalls: false,
    summary: 'Compare explicitly parameterized marketplace workflows under seeded demand and failure scenarios.',
    limits: Object.freeze({ minAlternatives: 2, maxAlternatives: 4, maxScenarios: 8, maxTrials: MAX_TRIALS, maxHorizonDays: MAX_HORIZON_DAYS, maxWorkUnits: MAX_WORK_UNITS, maxRuntimeMs: MAX_RUNTIME_MS }),
    metrics: Object.freeze(['orders', 'fulfilled', 'cancellations', 'collectionFailures', 'delayedPayments', 'endingBacklog', 'estimatedOperatingCost', 'fulfillmentRate']),
  }),
]);

function finiteNumber(value, label, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) throw new TypeError(`${label} must be between ${min} and ${max}.`);
  return n;
}

function probability(value, label) {
  return finiteNumber(value, label, 0, 1);
}

export function validateMarketplaceExperiment(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('Experiment must be an object.');
  const title = String(input.title ?? '').trim();
  if (!title || title.length > 120) throw new TypeError('Title must contain 1–120 characters.');
  const seed = Number(input.seed);
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > 2_147_483_646) throw new TypeError('Seed must be an integer from 1 to 2147483646.');
  const trials = finiteNumber(input.trials, 'Trials', 1, MAX_TRIALS);
  const horizonDays = finiteNumber(input.horizonDays, 'Horizon days', 1, MAX_HORIZON_DAYS);
  if (!Number.isInteger(trials) || !Number.isInteger(horizonDays)) throw new TypeError('Trials and horizon days must be whole numbers.');
  const demandOrdersPerDay = finiteNumber(input.demandOrdersPerDay, 'Demand orders per day', 0, 100);
  if (!Array.isArray(input.alternatives) || input.alternatives.length < 2 || input.alternatives.length > 4) {
    throw new TypeError('Provide 2–4 alternatives to compare.');
  }
  const scenariosInput = input.scenarios ?? [{ id: 'baseline', name: 'Baseline' }];
  if (!Array.isArray(scenariosInput) || scenariosInput.length < 1 || scenariosInput.length > 8) {
    throw new TypeError('Provide 1–8 scenarios.');
  }
  const scenarioIds = new Set();
  const scenarios = scenariosInput.map((scenario, index) => {
    if (!scenario || typeof scenario !== 'object' || Array.isArray(scenario)) throw new TypeError(`Scenario ${index + 1} must be an object.`);
    const id = String(scenario.id ?? `scenario-${index + 1}`).trim();
    const name = String(scenario.name ?? '').trim();
    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(id) || scenarioIds.has(id)) throw new TypeError(`Scenario ${index + 1} has an invalid or duplicate id.`);
    if (!name || name.length > 80) throw new TypeError(`Scenario ${index + 1} name must contain 1–80 characters.`);
    scenarioIds.add(id);
    return {
      id, name,
      demandMultiplier: finiteNumber(scenario.demandMultiplier ?? 1, `${name} demand multiplier`, 0, 10),
      cancellationMultiplier: finiteNumber(scenario.cancellationMultiplier ?? 1, `${name} cancellation multiplier`, 0, 10),
      collectionFailureMultiplier: finiteNumber(scenario.collectionFailureMultiplier ?? 1, `${name} collection-failure multiplier`, 0, 10),
      paymentDelayMultiplier: finiteNumber(scenario.paymentDelayMultiplier ?? 1, `${name} payment-delay multiplier`, 0, 10),
    };
  });
  const peakDemand = Math.max(...scenarios.map(s => demandOrdersPerDay * s.demandMultiplier));
  if (trials * horizonDays * Math.max(1, peakDemand) * input.alternatives.length * scenarios.length > MAX_WORK_UNITS) {
    throw new TypeError('Requested experiment exceeds the 5,000,000 work-unit budget. Reduce trials, horizon, or demand.');
  }
  const ids = new Set();
  const alternatives = input.alternatives.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new TypeError(`Alternative ${index + 1} must be an object.`);
    const id = String(item.id ?? `option-${index + 1}`).trim();
    const name = String(item.name ?? '').trim();
    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(id) || ids.has(id)) throw new TypeError(`Alternative ${index + 1} has an invalid or duplicate id.`);
    if (!name || name.length > 80) throw new TypeError(`Alternative ${index + 1} name must contain 1–80 characters.`);
    ids.add(id);
    return {
      id, name,
      managedLogistics: item.managedLogistics === true,
      dailyLogisticsCapacity: finiteNumber(item.dailyLogisticsCapacity ?? 0, `${name} daily logistics capacity`, 0, 1000),
      cancellationProbability: probability(item.cancellationProbability ?? 0, `${name} cancellation probability`),
      collectionFailureProbability: probability(item.collectionFailureProbability ?? 0, `${name} collection failure probability`),
      paymentDelayProbability: probability(item.paymentDelayProbability ?? 0, `${name} payment delay probability`),
      operatingCostPerOrder: finiteNumber(item.operatingCostPerOrder ?? 0, `${name} operating cost per order`, 0, 1_000_000),
      logisticsCostPerOrder: finiteNumber(item.logisticsCostPerOrder ?? 0, `${name} logistics cost per order`, 0, 1_000_000),
    };
  });
  if (alternatives.some(a => a.managedLogistics && a.dailyLogisticsCapacity < 1)) {
    throw new TypeError('Managed-logistics alternatives need capacity of at least 1 order per day.');
  }
  let criteria = { ...DEFAULT_CRITERIA };
  if (input.criteria !== undefined) {
    if (!input.criteria || typeof input.criteria !== 'object' || Array.isArray(input.criteria)) throw new TypeError('Criteria must be an object of nonnegative weights.');
    const keys = Object.keys(input.criteria);
    if (keys.some(key => !Object.hasOwn(DEFAULT_CRITERIA, key))) throw new TypeError('Criteria contains an unsupported metric.');
    criteria = { ...DEFAULT_CRITERIA };
    for (const key of keys) criteria[key] = finiteNumber(input.criteria[key], `${key} criterion weight`, 0, 1);
    const weightSum = Object.values(criteria).reduce((sum, weight) => sum + weight, 0);
    if (weightSum <= 0) throw new TypeError('At least one criterion weight must be greater than zero.');
    criteria = Object.fromEntries(Object.entries(criteria).map(([key, weight]) => [key, weight / weightSum]));
  }
  return { title, seed, trials, horizonDays, demandOrdersPerDay, scenarios, alternatives, criteria };
}

export function planMarketplaceScenarios(rawInput) {
  const baseInput = { ...rawInput, scenarios: [rawInput?.scenarios?.[0] ?? { id: 'baseline', name: 'Baseline' }] };
  const experiment = validateMarketplaceExperiment(baseInput);
  const base = experiment.scenarios[0];
  const make = (id, name, multipliers = {}) => ({
    id, name,
    demandMultiplier: Math.min(10, base.demandMultiplier * (multipliers.demandMultiplier ?? 1)),
    cancellationMultiplier: Math.min(10, base.cancellationMultiplier * (multipliers.cancellationMultiplier ?? 1)),
    collectionFailureMultiplier: Math.min(10, base.collectionFailureMultiplier * (multipliers.collectionFailureMultiplier ?? 1)),
    paymentDelayMultiplier: Math.min(10, base.paymentDelayMultiplier * (multipliers.paymentDelayMultiplier ?? 1)),
  });
  const candidates = [base];
  candidates.push(make('low-demand', 'Low demand boundary', { demandMultiplier: 0.5 }));
  candidates.push(make('peak-demand', 'Peak demand boundary', { demandMultiplier: 1.5 }));
  const active = key => experiment.alternatives.some(option => option[key] > 0);
  if (active('cancellationProbability')) candidates.push(make('cancellation-stress', 'Cancellation stress', { cancellationMultiplier: 2 }));
  if (active('collectionFailureProbability')) candidates.push(make('collection-stress', 'Collection failure stress', { collectionFailureMultiplier: 2 }));
  if (active('paymentDelayProbability')) candidates.push(make('payment-stress', 'Payment delay stress', { paymentDelayMultiplier: 2 }));
  if (candidates.length < 8 && (active('cancellationProbability') || active('collectionFailureProbability') || active('paymentDelayProbability'))) {
    candidates.push(make('combined-stress', 'Peak demand and combined failures', {
      demandMultiplier: 1.5,
      cancellationMultiplier: active('cancellationProbability') ? 2 : 1,
      collectionFailureMultiplier: active('collectionFailureProbability') ? 2 : 1,
      paymentDelayMultiplier: active('paymentDelayProbability') ? 2 : 1,
    }));
  }
  const scenarios = [];
  const omittedScenarios = [];
  let estimatedWorkUnits = 0;
  const workPerScenarioMultiplier = 1 + 2 * experiment.alternatives.length;
  for (const scenario of candidates) {
    const scenarioWork = experiment.trials * experiment.horizonDays * workPerScenarioMultiplier * (1 + experiment.demandOrdersPerDay * scenario.demandMultiplier);
    if (scenarios.length >= 8 || estimatedWorkUnits + scenarioWork > MAX_WORK_UNITS * 0.8) omittedScenarios.push(scenario.name);
    else { scenarios.push(scenario); estimatedWorkUnits += scenarioWork; }
  }
  return {
    planner: 'marketplace-resilience-v1', scenarios, omittedScenarios, estimatedWorkUnits: Math.ceil(estimatedWorkUnits),
    assumptions: ['Generated multipliers are illustrative boundary cases, not observed probabilities.', 'The planner keeps an estimated 20% work-budget margin; random arrivals can still exhaust the hard run budget.', 'Edit or remove generated cases to reflect user-prioritized scenarios.'],
  };
}

function randomGenerator(seed) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

function poisson(mean, random) {
  if (mean === 0) return 0;
  const threshold = Math.exp(-mean);
  let product = 1;
  let count = 0;
  do { count++; product *= random(); } while (product > threshold);
  return count - 1;
}

function percentile(sorted, p) {
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))];
}

function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((sum, n) => sum + n, 0) / values.length;
  return { mean: round(mean), p05: round(percentile(sorted, 0.05)), p95: round(percentile(sorted, 0.95)) };
}

function round(value) { return Math.round(value * 1000) / 1000; }

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

const METRIC_NAMES = ['orders', 'fulfilled', 'cancellations', 'collectionFailures', 'delayedPayments', 'endingBacklog', 'estimatedOperatingCost', 'fulfillmentRate'];

/**
 * Verify persisted result integrity and report shape. This does not rerun the
 * stochastic model or validate its scientific assumptions.
 */
export function verifyMarketplaceResult(experiment, result, resultHash) {
  const errors = [];
  if (!experiment || typeof experiment !== 'object' || !result || typeof result !== 'object') {
    return { verified: false, scope: 'integrity-and-shape', errors: ['Experiment or result is missing.'] };
  }
  const expectedHash = createHash('sha256').update(stableStringify({ experiment, result })).digest('hex');
  if (typeof resultHash !== 'string' || expectedHash !== resultHash) errors.push('Stored result hash does not match the experiment and result.');
  if (result.model !== SIMULATION_MODEL || result.modelVersion !== SIMULATION_MODEL_VERSION || result.status !== 'completed') {
    errors.push('Model identity, version, or completion status is invalid.');
  }
  const expectedScenarioIds = Array.isArray(experiment.scenarios) ? experiment.scenarios.map(s => s.id) : [];
  const expectedAlternativeIds = Array.isArray(experiment.alternatives) ? experiment.alternatives.map(a => a.id) : [];
  if (!expectedScenarioIds.length || !expectedAlternativeIds.length || !Array.isArray(result.results) || result.results.length !== expectedAlternativeIds.length) {
    errors.push('Alternative or scenario structure does not match the experiment.');
  } else {
    for (const alternative of result.results) {
      if (!expectedAlternativeIds.includes(alternative.alternativeId) || !Array.isArray(alternative.scenarios) || alternative.scenarios.length !== expectedScenarioIds.length) {
        errors.push('An alternative or its scenarios do not match the experiment.');
        continue;
      }
      for (const scenario of alternative.scenarios) {
        if (!expectedScenarioIds.includes(scenario.scenarioId) || !scenario.metrics || typeof scenario.metrics !== 'object') {
          errors.push('A scenario or its metrics do not match the experiment.');
          continue;
        }
        for (const metricName of METRIC_NAMES) {
          const metric = scenario.metrics[metricName];
          if (!metric || !['mean', 'p05', 'p95'].every(key => Number.isFinite(metric[key])) || metric.p05 > metric.p95) {
            errors.push(`Metric ${metricName} is missing or malformed.`);
            break;
          }
          if (metricName === 'fulfillmentRate' && (metric.p05 < 0 || metric.p95 > 1)) {
            errors.push('Fulfillment rate is outside the 0–1 range.');
            break;
          }
          if (metricName !== 'fulfillmentRate' && metricName !== 'estimatedOperatingCost' && metric.p05 < 0) {
            errors.push(`Metric ${metricName} cannot be negative.`);
            break;
          }
        }
      }
    }
  }
  if (!Array.isArray(result.assumptions) || result.assumptions.length === 0) errors.push('Model assumptions are missing.');
  const evaluation = result.designEvaluation;
  const rankedIds = Array.isArray(evaluation?.ranking) ? evaluation.ranking.map(row => row.alternativeId) : [];
  if (!evaluation || rankedIds.length !== expectedAlternativeIds.length
    || new Set(rankedIds).size !== rankedIds.length
    || expectedAlternativeIds.some(id => !rankedIds.includes(id))
    || evaluation.recommendedAlternativeId !== rankedIds[0]) {
    errors.push('Design ranking does not match the submitted alternatives.');
  } else if (evaluation.ranking.some(row => !Number.isFinite(row.overallScore) || row.overallScore < 0 || row.overallScore > 100
    || !Array.isArray(row.scenarioScores) || row.scenarioScores.length !== expectedScenarioIds.length
    || row.scenarioScores.some(scenario => !Number.isFinite(scenario.score) || scenario.score < 0 || scenario.score > 100))) {
    errors.push('Design score or scenario score is malformed.');
  }
  try {
    const validatedExperiment = validateMarketplaceExperiment(experiment);
    if (result.results && Array.isArray(result.results)) {
      if (stableStringify(result.designEvaluation) !== stableStringify(evaluateDesigns(result.results, validatedExperiment.criteria))) {
        errors.push('Derived design ranking does not match the recorded metric summaries.');
      }
      if (stableStringify(result.scenarioSensitivity) !== stableStringify(scenarioSensitivity(result.results))) {
        errors.push('Derived scenario sensitivity does not match the recorded metric summaries.');
      }
    }
  } catch {
    errors.push('Stored experiment parameters are invalid for report verification.');
  }
  return { verified: errors.length === 0, scope: 'hash-report-shape-and-derived-score-checks', errors };
}

function scenarioSensitivity(results) {
  const scenarioIds = results[0]?.scenarios?.map(scenario => scenario.scenarioId) ?? [];
  const baselineId = scenarioIds[0];
  const comparisons = [];
  for (const alternative of results) {
    const baseline = alternative.scenarios.find(scenario => scenario.scenarioId === baselineId);
    for (const scenario of alternative.scenarios) {
      if (scenario.scenarioId === baselineId) continue;
      const metrics = {};
      for (const [name, value] of Object.entries(scenario.metrics)) {
        const baselineMean = baseline.metrics[name].mean;
        const delta = round(value.mean - baselineMean);
        metrics[name] = { baselineMean, scenarioMean: value.mean, delta, relativeChangePct: baselineMean === 0 ? null : round(delta / Math.abs(baselineMean) * 100) };
      }
      comparisons.push({ alternativeId: alternative.alternativeId, scenarioId: scenario.scenarioId, metrics });
    }
  }
  return { baselineScenarioId: baselineId, comparisons };
}

function evaluateDesigns(results, criteria) {
  const maximize = new Set(['fulfillmentRate']);
  const scenarioIds = results[0]?.scenarios?.map(scenario => scenario.scenarioId) ?? [];
  const scores = new Map(results.map(alternative => [alternative.alternativeId, { alternativeId: alternative.alternativeId, name: alternative.name, scenarioScores: [], overallScore: 0 }]));
  for (const scenarioId of scenarioIds) {
    const rows = results.map(alternative => ({ alternative, scenario: alternative.scenarios.find(item => item.scenarioId === scenarioId) }));
    const weighted = new Map(rows.map(row => [row.alternative.alternativeId, 0]));
    const contributions = new Map(rows.map(row => [row.alternative.alternativeId, {}]));
    for (const [metric, weight] of Object.entries(criteria)) {
      if (weight === 0) continue;
      const values = rows.map(row => row.scenario.metrics[metric].mean);
      const minimum = Math.min(...values), maximum = Math.max(...values), span = maximum - minimum;
      for (const { alternative, scenario } of rows) {
        const value = scenario.metrics[metric].mean;
        const fit = span === 0 ? 1 : maximize.has(metric) ? (value - minimum) / span : (maximum - value) / span;
        const points = fit * weight * 100;
        weighted.set(alternative.alternativeId, weighted.get(alternative.alternativeId) + points);
        contributions.get(alternative.alternativeId)[metric] = { normalizedFit: round(fit), weightedPoints: round(points) };
      }
    }
    for (const { alternative } of rows) scores.get(alternative.alternativeId).scenarioScores.push({
      scenarioId, score: round(weighted.get(alternative.alternativeId)), criterionScores: contributions.get(alternative.alternativeId),
    });
  }
  for (const score of scores.values()) score.overallScore = round(score.scenarioScores.reduce((sum, row) => sum + row.score, 0) / Math.max(1, score.scenarioScores.length));
  const ranking = [...scores.values()].sort((a, b) => b.overallScore - a.overallScore || a.alternativeId.localeCompare(b.alternativeId));
  return {
    criteria,
    method: 'per-scenario min-max normalization across submitted alternatives, then equal averaging across scenarios',
    interpretation: 'Scores rank only the submitted alternatives under this model and scenario set. They are not global optima or real-world predictions.',
    ranking,
    recommendedAlternativeId: ranking[0]?.alternativeId ?? null,
  };
}

function throwIfAborted(signal) {
  if (!signal?.aborted) return;
  const error = new Error('Simulation was cancelled.');
  error.name = 'AbortError';
  throw error;
}

export async function runMarketplaceExperiment(rawInput, { signal } = {}) {
  const experiment = validateMarketplaceExperiment(rawInput);
  const startedAt = Date.now();
  let workUnits = 0;
  const arrivalsByScenario = [];
  let generatedTrials = 0;
  let generatedDays = 0;
  for (const [scenarioIndex, scenario] of experiment.scenarios.entries()) {
    const scenarioSeed = (experiment.seed + (scenarioIndex + 1) * 13007) % 2_147_483_646 || 1;
    const scenarioRandom = randomGenerator(scenarioSeed);
    const scenarioArrivals = [];
    for (let trial = 0; trial < experiment.trials; trial++) {
      const days = [];
      for (let day = 0; day < experiment.horizonDays; day++) {
        throwIfAborted(signal);
        const arrivals = poisson(experiment.demandOrdersPerDay * scenario.demandMultiplier, scenarioRandom);
        workUnits += (1 + 2 * experiment.alternatives.length) * (1 + arrivals);
        if (workUnits > MAX_WORK_UNITS) {
          throw new TypeError('Generated demand exceeds the 5,000,000 work-unit budget. Reduce trials, horizon, demand, or scenario stress.');
        }
        days.push(arrivals);
        if (++generatedDays % 1000 === 0) {
          if (Date.now() - startedAt > MAX_RUNTIME_MS) throw new TypeError('Simulation exceeded the 15-second runtime budget. Reduce trials, horizon, alternatives, scenarios, or demand.');
          await new Promise(resolve => setImmediate(resolve));
          throwIfAborted(signal);
        }
      }
      scenarioArrivals.push(days);
      if (++generatedTrials % YIELD_EVERY_TRIALS === 0) await new Promise(resolve => setImmediate(resolve));
    }
    arrivalsByScenario.push(scenarioArrivals);
  }
  const results = [];
  for (const [optionIndex, option] of experiment.alternatives.entries()) {
    const scenarioResults = [];
    for (const [scenarioIndex, scenario] of experiment.scenarios.entries()) {
      const optionSeed = (experiment.seed + (scenarioIndex + 1) * 13007 + (optionIndex + 1) * 104729) % 2_147_483_646 || 1;
      const random = randomGenerator(optionSeed);
      const metrics = { orders: [], fulfilled: [], cancellations: [], collectionFailures: [], delayedPayments: [], endingBacklog: [], estimatedOperatingCost: [], fulfillmentRate: [] };
      for (let trial = 0; trial < experiment.trials; trial++) {
        throwIfAborted(signal);
        if (trial > 0 && trial % YIELD_EVERY_TRIALS === 0) await new Promise(resolve => setImmediate(resolve));
        if (Date.now() - startedAt > MAX_RUNTIME_MS) {
          throw new TypeError('Simulation exceeded the 15-second runtime budget. Reduce trials, horizon, alternatives, scenarios, or demand.');
        }
        let orders = 0, fulfilled = 0, cancellations = 0, collectionFailures = 0, delayedPayments = 0;
        let backlog = 0, estimatedOperatingCost = 0;
        for (let day = 0; day < experiment.horizonDays; day++) {
          const arrivals = arrivalsByScenario[scenarioIndex][trial][day];
          orders += arrivals;
          let active = 0;
          const cancellationProbability = Math.min(1, option.cancellationProbability * scenario.cancellationMultiplier);
          for (let i = 0; i < arrivals; i++) {
            if (random() < cancellationProbability) cancellations++;
            else active++;
          }
          if (option.managedLogistics) {
            const ready = backlog + active;
            const processed = Math.min(ready, option.dailyLogisticsCapacity);
            backlog = ready - processed;
            for (let i = 0; i < processed; i++) {
              estimatedOperatingCost += option.operatingCostPerOrder + option.logisticsCostPerOrder;
              if (random() < Math.min(1, option.collectionFailureProbability * scenario.collectionFailureMultiplier)) collectionFailures++;
              else {
                fulfilled++;
                if (random() < Math.min(1, option.paymentDelayProbability * scenario.paymentDelayMultiplier)) delayedPayments++;
              }
            }
          } else {
            for (let i = 0; i < active; i++) {
              estimatedOperatingCost += option.operatingCostPerOrder;
              if (random() < Math.min(1, option.collectionFailureProbability * scenario.collectionFailureMultiplier)) collectionFailures++;
              else {
                fulfilled++;
                if (random() < Math.min(1, option.paymentDelayProbability * scenario.paymentDelayMultiplier)) delayedPayments++;
              }
            }
          }
        }
        metrics.orders.push(orders);
        metrics.fulfilled.push(fulfilled);
        metrics.cancellations.push(cancellations);
        metrics.collectionFailures.push(collectionFailures);
        metrics.delayedPayments.push(delayedPayments);
        metrics.endingBacklog.push(backlog);
        metrics.estimatedOperatingCost.push(estimatedOperatingCost);
        metrics.fulfillmentRate.push(orders ? fulfilled / orders : 0);
      }
      scenarioResults.push({
        scenarioId: scenario.id, scenarioName: scenario.name,
        metrics: Object.fromEntries(Object.entries(metrics).map(([key, values]) => [key, summarize(values)])),
      });
    }
    results.push({
      alternativeId: option.id, name: option.name,
      scenarios: scenarioResults,
    });
  }
  const result = {
    model: SIMULATION_MODEL, modelVersion: SIMULATION_MODEL_VERSION,
    status: 'completed', seed: experiment.seed, trials: experiment.trials, horizonDays: experiment.horizonDays,
    assumptions: [
      'Order arrivals follow a seeded Poisson process; every alternative within a scenario uses the same generated arrival stream.',
      'Scenario multipliers scale demand and event probabilities; scaled probabilities are capped at 1.',
      'Cancellation, collection failure and payment delay are independent Bernoulli events using the supplied probabilities.',
      'One simulation day is one capacity window; unpaid delayed payments do not reduce modeled capacity.',
      'Cost values are supplied estimates in the submitter’s chosen currency; no currency conversion is applied.',
      'This is an illustrative model, not a validated forecast or real-world measurement.',
    ],
    designEvaluation: evaluateDesigns(results, experiment.criteria),
    scenarioSensitivity: scenarioSensitivity(results),
    results,
  };
  const canonical = stableStringify({ experiment, result });
  return { id: randomUUID(), experiment, result, resultHash: createHash('sha256').update(canonical).digest('hex') };
}

export function registerSimulationRoutes(app, { query, resolveIdentity, logger = console }) {
  const activeRuns = new Map();
  app.get('/api/simulations/models', resolveIdentity, (_req, res) => res.json({ models: SIMULATION_MODEL_REGISTRY }));
  app.post('/api/simulations/marketplace/plan', resolveIdentity, (req, res) => {
    try { return res.json(planMarketplaceScenarios(req.body)); }
    catch (error) { return res.status(400).json({ error: error.message }); }
  });
  app.post('/api/simulations/marketplace', resolveIdentity, async (req, res) => {
    const ownerKey = req.conversationOwnerKey;
    const projectId = typeof req.body?.projectId === 'string' && req.body.projectId.trim() ? req.body.projectId.trim() : null;
    let experiment;
    try {
      experiment = validateMarketplaceExperiment(req.body);
      if (projectId) {
        const project = await query('SELECT id FROM zearn_projects WHERE id=$1 AND owner_key=$2', [projectId, ownerKey]);
        if (!project.rowCount) return res.status(404).json({ error: 'Project not found.' });
      }
      const simulationId = req.body?.runId;
      if (typeof simulationId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(simulationId)) {
        return res.status(400).json({ error: 'A client-generated UUID runId is required.' });
      }
      await query(
        `INSERT INTO zearn_simulations (id, owner_key, project_id, status, title, model_id, model_version, seed, experiment, result, result_hash)
         VALUES ($1,$2,$3,'running',$4,$5,$6,$7,$8::jsonb,NULL,NULL)`,
        [simulationId, ownerKey, projectId, experiment.title, SIMULATION_MODEL, SIMULATION_MODEL_VERSION,
          experiment.seed, JSON.stringify(experiment)]
      );
      const controller = new AbortController();
      activeRuns.set(simulationId, controller);
      let polling = false;
      const cancelPoll = setInterval(async () => {
        if (polling || controller.signal.aborted) return;
        polling = true;
        try {
          const state = await query('SELECT cancel_requested_at FROM zearn_simulations WHERE id=$1 AND owner_key=$2', [simulationId, ownerKey]);
          if (state.rows[0]?.cancel_requested_at) controller.abort();
        } catch (error) { logger.warn?.('[Simulation] cancellation poll failed:', error.message); }
        finally { polling = false; }
      }, 500);
      cancelPoll.unref?.();
      try {
        const simulation = await runMarketplaceExperiment(experiment, { signal: controller.signal });
        throwIfAborted(controller.signal);
        const saved = await query(
          `UPDATE zearn_simulations SET status='completed', result=$3::jsonb, result_hash=$4
           WHERE id=$1 AND owner_key=$2 AND status='running' AND cancel_requested_at IS NULL
           RETURNING id, project_id, title, model_id, model_version, seed, status, result, result_hash, created_at`,
          [simulationId, ownerKey, JSON.stringify(simulation.result), simulation.resultHash]
        );
        if (!saved.rowCount) {
          await query("UPDATE zearn_simulations SET status='cancelled' WHERE id=$1 AND owner_key=$2 AND status='cancelling'", [simulationId, ownerKey]);
          return res.status(409).json({ id: simulationId, status: 'cancelled', error: 'Simulation was cancelled.' });
        }
        return res.status(201).json(saved.rows[0]);
      } catch (error) {
        if (error.name === 'AbortError') {
          await query("UPDATE zearn_simulations SET status='cancelled' WHERE id=$1 AND owner_key=$2 AND status IN ('running','cancelling')", [simulationId, ownerKey]);
          return res.status(409).json({ id: simulationId, status: 'cancelled', error: 'Simulation was cancelled.' });
        }
        await query("UPDATE zearn_simulations SET status='failed' WHERE id=$1 AND owner_key=$2 AND status IN ('running','cancelling')", [simulationId, ownerKey]);
        if (error instanceof TypeError) return res.status(400).json({ id: simulationId, status: 'failed', error: error.message });
        throw error;
      } finally {
        clearInterval(cancelPoll);
        activeRuns.delete(simulationId);
      }
    } catch (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'That simulation run ID has already been used.' });
      if (error instanceof TypeError) return res.status(400).json({ error: error.message });
      logger.error('[Simulation] run failed:', error.message);
      return res.status(500).json({ error: 'Could not run simulation.' });
    }
  });

  app.post('/api/simulations/:id/cancel', resolveIdentity, async (req, res) => {
    try {
      const cancelled = await query(
        `UPDATE zearn_simulations SET status='cancelling', cancel_requested_at=NOW()
         WHERE id=$1 AND owner_key=$2 AND status='running'
         RETURNING id, status`,
        [req.params.id, req.conversationOwnerKey]
      );
      if (!cancelled.rowCount) return res.status(409).json({ error: 'Simulation is not running or is not owned by this caller.' });
      activeRuns.get(req.params.id)?.abort();
      return res.status(202).json({ simulation: cancelled.rows[0] });
    } catch (error) {
      logger.error('[Simulation] cancellation failed:', error.message);
      return res.status(500).json({ error: 'Could not cancel simulation.' });
    }
  });

  app.get('/api/simulations', resolveIdentity, async (req, res) => {
    try {
      const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
      const projectId = typeof req.query.projectId === 'string' && req.query.projectId.trim() ? req.query.projectId.trim() : null;
      if (projectId) {
        const project = await query('SELECT id FROM zearn_projects WHERE id=$1 AND owner_key=$2', [projectId, req.conversationOwnerKey]);
        if (!project.rowCount) return res.status(404).json({ error: 'Project not found.' });
      }
      const rows = await query(
        `SELECT id, project_id, status, title, model_id, model_version, seed, result_hash, created_at
         FROM zearn_simulations WHERE owner_key=$1 AND ($3::text IS NULL OR project_id=$3) ORDER BY created_at DESC LIMIT $2`,
        [req.conversationOwnerKey, limit, projectId]
      );
      return res.json({ simulations: rows.rows });
    } catch (error) {
      logger.error('[Simulation] list failed:', error.message);
      return res.status(500).json({ error: 'Could not load simulations.' });
    }
  });

  app.get('/api/simulations/:id', resolveIdentity, async (req, res) => {
    try {
      const rows = await query(
        `SELECT id, project_id, status, title, model_id, model_version, seed, experiment, result, result_hash, created_at
         FROM zearn_simulations WHERE id=$1 AND owner_key=$2`,
        [req.params.id, req.conversationOwnerKey]
      );
      if (!rows.rowCount) return res.status(404).json({ error: 'Simulation not found.' });
      return res.json(rows.rows[0]);
    } catch (error) {
      logger.error('[Simulation] get failed:', error.message);
      return res.status(500).json({ error: 'Could not load simulation.' });
    }
  });

  app.get('/api/simulations/:id/verify', resolveIdentity, async (req, res) => {
    try {
      const rows = await query(
        `SELECT status, experiment, result, result_hash FROM zearn_simulations WHERE id=$1 AND owner_key=$2`,
        [req.params.id, req.conversationOwnerKey]
      );
      if (!rows.rowCount) return res.status(404).json({ error: 'Simulation not found.' });
      if (rows.rows[0].status !== 'completed' || !rows.rows[0].result) return res.status(409).json({ error: `Simulation is ${rows.rows[0].status}; only completed runs can be verified.` });
      return res.json(verifyMarketplaceResult(rows.rows[0].experiment, rows.rows[0].result, rows.rows[0].result_hash));
    } catch (error) {
      logger.error('[Simulation] verify failed:', error.message);
      return res.status(500).json({ error: 'Could not verify simulation.' });
    }
  });

  app.post('/api/simulations/:id/findings', resolveIdentity, async (req, res) => {
    const ownerKey = req.conversationOwnerKey;
    const { projectId, summary } = req.body || {};
    if (req.body?.acknowledgeConditionalModel !== true) {
      return res.status(400).json({ error: 'Explicitly acknowledge that the finding is conditional on a simulation model.' });
    }
    if (typeof projectId !== 'string' || !projectId.trim()) return res.status(400).json({ error: 'A project ID is required for scoped memory.' });
    if (typeof summary !== 'string' || summary.trim().length < 20 || summary.trim().length > 1000) {
      return res.status(400).json({ error: 'Finding summary must contain 20–1,000 characters.' });
    }
    try {
      const simulationRows = await query(
        `SELECT status, model_id, model_version, experiment, result, result_hash FROM zearn_simulations WHERE id=$1 AND owner_key=$2`,
        [req.params.id, ownerKey]
      );
      if (!simulationRows.rowCount) return res.status(404).json({ error: 'Simulation not found.' });
      const simulation = simulationRows.rows[0];
      if (simulation.status !== 'completed' || !simulation.result) return res.status(409).json({ error: 'Only completed simulations can be reviewed.' });
      const verification = verifyMarketplaceResult(simulation.experiment, simulation.result, simulation.result_hash);
      if (!verification.verified) return res.status(409).json({ error: 'The simulation must pass integrity and derived-report verification before review.' });
      const evidence = {
        modelId: simulation.model_id, modelVersion: simulation.model_version, resultHash: simulation.result_hash,
        seed: simulation.experiment.seed, trials: simulation.experiment.trials, horizonDays: simulation.experiment.horizonDays,
        assumptions: simulation.result.assumptions,
        ranking: simulation.result.designEvaluation.ranking.map(row => ({ alternativeId: row.alternativeId, name: row.name, score: row.overallScore })),
      };
      const findingId = randomUUID();
      const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
      const saved = await query(
        `INSERT INTO zearn_simulation_findings (id, owner_key, project_id, simulation_id, model_id, model_version, result_hash, summary, evidence, expires_at)
         SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10
         WHERE EXISTS (SELECT 1 FROM zearn_projects WHERE id=$3 AND owner_key=$2)
           AND EXISTS (SELECT 1 FROM zearn_simulations WHERE id=$4 AND owner_key=$2 AND result_hash=$7)
         RETURNING id, project_id, simulation_id, model_id, model_version, result_hash, summary, evidence, expires_at, created_at`,
        [findingId, ownerKey, projectId.trim(), req.params.id, simulation.model_id, simulation.model_version,
          simulation.result_hash, summary.trim(), JSON.stringify(evidence), expiresAt]
      );
      if (!saved.rowCount) return res.status(404).json({ error: 'Project not found.' });
      return res.status(201).json({ finding: saved.rows[0] });
    } catch (error) {
      logger.error('[Simulation] finding review failed:', error.message);
      return res.status(500).json({ error: 'Could not save reviewed finding.' });
    }
  });

  app.get('/api/projects/:projectId/simulation-findings', resolveIdentity, async (req, res) => {
    try {
      const project = await query('SELECT id FROM zearn_projects WHERE id=$1 AND owner_key=$2', [req.params.projectId, req.conversationOwnerKey]);
      if (!project.rowCount) return res.status(404).json({ error: 'Project not found.' });
      const rows = await query(
        `SELECT id, simulation_id, model_id, model_version, result_hash, summary, evidence, expires_at, created_at
         FROM zearn_simulation_findings WHERE owner_key=$1 AND project_id=$2 AND expires_at > NOW()
         ORDER BY created_at DESC LIMIT 30`,
        [req.conversationOwnerKey, req.params.projectId]
      );
      return res.json({ findings: rows.rows });
    } catch (error) {
      logger.error('[Simulation] finding list failed:', error.message);
      return res.status(500).json({ error: 'Could not load reviewed findings.' });
    }
  });
}

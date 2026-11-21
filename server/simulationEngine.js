/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Small, deterministic simulation foundations. Models are conditional on inputs.
 */
import { createHash } from 'node:crypto';
import { randomUUID } from 'node:crypto';

export const SIMULATION_MODEL = 'marketplace-operations';
export const SIMULATION_MODEL_VERSION = '1.0.0';
const MAX_TRIALS = 5000;
const MAX_HORIZON_DAYS = 365;
const MAX_WORK_UNITS = 5_000_000;
const MAX_RUNTIME_MS = 15_000;
const YIELD_EVERY_TRIALS = 25;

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
  return { title, seed, trials, horizonDays, demandOrdersPerDay, scenarios, alternatives };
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
  return { verified: errors.length === 0, scope: 'integrity-and-shape', errors };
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

export async function runMarketplaceExperiment(rawInput) {
  const experiment = validateMarketplaceExperiment(rawInput);
  const startedAt = Date.now();
  let workUnits = 0;
  const arrivalsByScenario = experiment.scenarios.map((scenario, scenarioIndex) => {
    const scenarioSeed = (experiment.seed + (scenarioIndex + 1) * 13007) % 2_147_483_646 || 1;
    const scenarioRandom = randomGenerator(scenarioSeed);
    return Array.from({ length: experiment.trials }, () =>
      Array.from({ length: experiment.horizonDays }, () => {
        const arrivals = poisson(experiment.demandOrdersPerDay * scenario.demandMultiplier, scenarioRandom);
        workUnits += (1 + 2 * experiment.alternatives.length) * (1 + arrivals);
        if (workUnits > MAX_WORK_UNITS) {
          throw new TypeError('Generated demand exceeds the 5,000,000 work-unit budget. Reduce trials, horizon, demand, or scenario stress.');
        }
        return arrivals;
      })
    );
  });
  const results = [];
  for (const [optionIndex, option] of experiment.alternatives.entries()) {
    const scenarioResults = [];
    for (const [scenarioIndex, scenario] of experiment.scenarios.entries()) {
      const optionSeed = (experiment.seed + (scenarioIndex + 1) * 13007 + (optionIndex + 1) * 104729) % 2_147_483_646 || 1;
      const random = randomGenerator(optionSeed);
      const metrics = { orders: [], fulfilled: [], cancellations: [], collectionFailures: [], delayedPayments: [], endingBacklog: [], estimatedOperatingCost: [], fulfillmentRate: [] };
      for (let trial = 0; trial < experiment.trials; trial++) {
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
    scenarioSensitivity: scenarioSensitivity(results),
    results,
  };
  const canonical = stableStringify({ experiment, result });
  return { id: randomUUID(), experiment, result, resultHash: createHash('sha256').update(canonical).digest('hex') };
}

export function registerSimulationRoutes(app, { query, resolveIdentity, logger = console }) {
  app.post('/api/simulations/marketplace/plan', resolveIdentity, (req, res) => {
    try { return res.json(planMarketplaceScenarios(req.body)); }
    catch (error) { return res.status(400).json({ error: error.message }); }
  });
  app.post('/api/simulations/marketplace', resolveIdentity, async (req, res) => {
    try {
      const simulation = await runMarketplaceExperiment(req.body);
      const saved = await query(
        `INSERT INTO zearn_simulations (id, owner_key, title, model_id, model_version, seed, experiment, result, result_hash)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9) RETURNING id, title, model_id, model_version, seed, result, result_hash, created_at`,
        [simulation.id, req.conversationOwnerKey, simulation.experiment.title, SIMULATION_MODEL, SIMULATION_MODEL_VERSION,
          simulation.experiment.seed, JSON.stringify(simulation.experiment), JSON.stringify(simulation.result), simulation.resultHash]
      );
      return res.status(201).json(saved.rows[0]);
    } catch (error) {
      if (error instanceof TypeError) return res.status(400).json({ error: error.message });
      logger.error('[Simulation] run failed:', error.message);
      return res.status(500).json({ error: 'Could not run simulation.' });
    }
  });

  app.get('/api/simulations', resolveIdentity, async (req, res) => {
    try {
      const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
      const rows = await query(
        `SELECT id, title, model_id, model_version, seed, result_hash, created_at
         FROM zearn_simulations WHERE owner_key=$1 ORDER BY created_at DESC LIMIT $2`,
        [req.conversationOwnerKey, limit]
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
        `SELECT id, title, model_id, model_version, seed, experiment, result, result_hash, created_at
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
        `SELECT experiment, result, result_hash FROM zearn_simulations WHERE id=$1 AND owner_key=$2`,
        [req.params.id, req.conversationOwnerKey]
      );
      if (!rows.rowCount) return res.status(404).json({ error: 'Simulation not found.' });
      return res.json(verifyMarketplaceResult(rows.rows[0].experiment, rows.rows[0].result, rows.rows[0].result_hash));
    } catch (error) {
      logger.error('[Simulation] verify failed:', error.message);
      return res.status(500).json({ error: 'Could not verify simulation.' });
    }
  });
}

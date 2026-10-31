/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * The dataset the routing gate learns from: what was asked, which model was
 * chosen, and what the sandbox actually said.
 *
 * Recording is opt-in (`ZEARN_NEURAL_LEARNING_ENABLED=true`) because these rows
 * hold the owner's goal text. Goals are redacted with the same pass the project
 * run store uses, so a pasted key never becomes training data. Vectors are not
 * stored — the encoder is deterministic, so the same goal text reproduces the
 * same features at training time, which keeps the table small and auditable.
 */

import { redactProjectRunText } from './projectRunStore.js';
import { ENCODER_NAME, encodeText } from './neuralEncoder.js';
import { GATE_VERSION, createMoEGate } from './neuralGate.js';
import { wilson } from './cognition/stats.js';

const MAX_GOAL_CHARS = 8000;
const MAX_EXPERT_CHARS = 200;
const OUTCOME_VALUES = new Set(['verified', 'failed', 'unverified']);
const MAX_TRAINING_ROWS = 4000;
const HOLDOUT_EVERY = 5;

export function neuralLearningEnabled(env = process.env) {
  return env.ZEARN_NEURAL_LEARNING_ENABLED === 'true';
}

export async function ensureNeuralTables(query) {
  await query(`CREATE TABLE IF NOT EXISTS zearn_neural_outcomes (
    id TEXT PRIMARY KEY,
    owner_key TEXT NOT NULL,
    run_id TEXT,
    project_id TEXT,
    goal TEXT NOT NULL CHECK (char_length(goal) BETWEEN 1 AND ${MAX_GOAL_CHARS}),
    task_type TEXT NOT NULL DEFAULT 'general' CHECK (char_length(task_type) BETWEEN 1 AND 40),
    expert TEXT NOT NULL CHECK (char_length(expert) BETWEEN 1 AND ${MAX_EXPERT_CHARS}),
    outcome TEXT NOT NULL CHECK (outcome IN ('verified','failed','unverified')),
    exit_code INTEGER,
    latency_ms INTEGER CHECK (latency_ms IS NULL OR (latency_ms >= 0 AND latency_ms <= 3600000)),
    encoder TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await query(`CREATE INDEX IF NOT EXISTS idx_zearn_neural_outcomes_owner_created
    ON zearn_neural_outcomes(owner_key, created_at DESC)`);
  await query(`CREATE TABLE IF NOT EXISTS zearn_neural_gates (
    owner_key TEXT NOT NULL,
    gate_version TEXT NOT NULL,
    encoder TEXT NOT NULL,
    checkpoint JSONB NOT NULL CHECK (jsonb_typeof(checkpoint)='object' AND pg_column_size(checkpoint) <= 1048576),
    trained_steps INTEGER NOT NULL DEFAULT 0 CHECK (trained_steps >= 0),
    metrics JSONB,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (owner_key, gate_version, encoder)
  )`);
}

function cleanOutcome(input) {
  const goal = redactProjectRunText(String(input?.goal ?? '')).slice(0, MAX_GOAL_CHARS).trim();
  const expert = String(input?.expert ?? input?.model ?? '').trim().slice(0, MAX_EXPERT_CHARS);
  const outcome = OUTCOME_VALUES.has(input?.outcome) ? input.outcome : null;
  if (!goal) return { ok: false, error: 'An outcome needs the goal text it was earned from.' };
  if (!expert) return { ok: false, error: 'An outcome needs the expert (model) that was used.' };
  if (!outcome) return { ok: false, error: `Outcome must be one of ${[...OUTCOME_VALUES].join(', ')}.` };
  const latency = Number(input?.latencyMs);
  return {
    ok: true,
    goal,
    taskType: String(input?.taskType ?? 'general').trim().slice(0, 40) || 'general',
    expert,
    outcome,
    exitCode: Number.isInteger(input?.exitCode) ? input.exitCode : null,
    latencyMs: Number.isFinite(latency) && latency >= 0 && latency <= 3_600_000 ? Math.trunc(latency) : null,
    encoder: String(input?.encoder ?? ENCODER_NAME).slice(0, 60),
  };
}

export async function recordNeuralOutcome({ query, ownerKey, id, runId = null, projectId = null, ...input }) {
  if (typeof ownerKey !== 'string' || !ownerKey.trim()) return { ok: false, error: 'A verified owner is required to record an outcome.' };
  const cleaned = cleanOutcome(input);
  if (!cleaned.ok) return cleaned;
  const result = await query(
    `INSERT INTO zearn_neural_outcomes
       (id, owner_key, run_id, project_id, goal, task_type, expert, outcome, exit_code, latency_ms, encoder)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (id) DO NOTHING`,
    [String(id || crypto.randomUUID()), ownerKey, runId, projectId,
      cleaned.goal, cleaned.taskType, cleaned.expert, cleaned.outcome, cleaned.exitCode, cleaned.latencyMs, cleaned.encoder]
  );
  return { ok: true, recorded: result.rowCount === 1, encoder: cleaned.encoder };
}

export async function listNeuralOutcomes({ query, ownerKey, limit = 50 }) {
  const bounded = Math.max(1, Math.min(Number.isInteger(limit) ? limit : 50, 500));
  const result = await query(
    `SELECT id, run_id, project_id, goal, task_type, expert, outcome, exit_code, latency_ms, encoder, created_at
     FROM zearn_neural_outcomes WHERE owner_key=$1 ORDER BY created_at DESC LIMIT $2`,
    [ownerKey, bounded]
  );
  return result.rows;
}

export async function summariseNeuralOutcomes({ query, ownerKey }) {
  const result = await query(
    `SELECT expert, outcome, count(*)::int AS count, round(avg(latency_ms))::int AS avg_latency_ms
     FROM zearn_neural_outcomes WHERE owner_key=$1
     GROUP BY expert, outcome ORDER BY expert, outcome`,
    [ownerKey]
  );
  const total = await query(
    `SELECT count(*)::int AS rows, max(created_at) AS latest
     FROM zearn_neural_outcomes WHERE owner_key=$1`,
    [ownerKey]
  );
  return { rows: total.rows[0]?.rows ?? 0, latest: total.rows[0]?.latest ?? null, byExpert: result.rows };
}

/**
 * Rebuild labelled features from stored goals. Rows are split by insert order so
 * the holdout is stable and cannot be nudged by adding examples.
 */
export async function buildTrainingSet({ query, ownerKey, experts, encoder = ENCODER_NAME, limit = MAX_TRAINING_ROWS }) {
  const roster = experts.map(expert => expert.name ?? expert);
  const result = await query(
    `SELECT goal, task_type, expert, outcome, created_at FROM zearn_neural_outcomes
     WHERE owner_key=$1 AND encoder=$2 ORDER BY created_at ASC LIMIT $3`,
    [ownerKey, encoder, Math.max(1, Math.min(limit, MAX_TRAINING_ROWS))]
  );
  const training = [];
  const holdout = [];
  const skipped = { unknownExpert: 0, unverified: 0, tooNew: 0 };
  result.rows.forEach((row, position) => {
    const label = roster.indexOf(row.expert);
    if (label < 0) { skipped.unknownExpert += 1; return; }
    if (row.outcome === 'unverified') { skipped.unverified += 1; return; }
    const example = { vector: encodeText(`${row.task_type} ${row.goal}`), label, outcome: row.outcome };
    if ((position + 1) % HOLDOUT_EVERY === 0) holdout.push(example);
    else training.push(example);
  });
  return { training, holdout, available: result.rows.length, skipped, roster };
}

export async function loadGateCheckpoint({ query, ownerKey }) {
  const result = await query(
    'SELECT checkpoint, trained_steps, metrics, updated_at FROM zearn_neural_gates WHERE owner_key=$1 AND gate_version=$2 AND encoder=$3',
    [ownerKey, GATE_VERSION, ENCODER_NAME]
  );
  const row = result.rows[0];
  if (!row) return null;
  return { checkpoint: row.checkpoint, trainedSteps: row.trained_steps, metrics: row.metrics, updatedAt: row.updated_at };
}

export async function saveGateCheckpoint({ query, ownerKey, checkpoint }) {
  if (!checkpoint || checkpoint.version !== GATE_VERSION) return { ok: false, error: 'Only the current gate version is stored.' };
  const result = await query(
    `INSERT INTO zearn_neural_gates (owner_key, gate_version, encoder, checkpoint, trained_steps, metrics, updated_at)
     VALUES ($1,$2,$3,$4::jsonb,$5,$6::jsonb,NOW())
     ON CONFLICT (owner_key, gate_version, encoder) DO UPDATE
       SET checkpoint=EXCLUDED.checkpoint, trained_steps=EXCLUDED.trained_steps, metrics=EXCLUDED.metrics, updated_at=NOW()
     RETURNING trained_steps`,
    [ownerKey, GATE_VERSION, ENCODER_NAME, JSON.stringify(checkpoint), checkpoint.trainedSteps, JSON.stringify(checkpoint.metrics ?? {})]
  );
  return { ok: result.rowCount === 1, trainedSteps: result.rows[0]?.trained_steps ?? null };
}

/**
 * Train from recorded outcomes and store the checkpoint. Unverified runs are
 * excluded: a check that never ran carries no information about which model was
 * better, and treating it as a failure would teach the gate a lie.
 */
export async function trainGateFromOutcomes({
  query, ownerKey, experts, inputDim, hiddenDim = 64, epochs = 40, lr = 0.02, checkpoint = null, minExamples = 12,
}) {
  const roster = experts.map(expert => (typeof expert === 'string' ? { name: expert } : expert));
  const dataset = await buildTrainingSet({ query, ownerKey, experts: roster });
  if (dataset.training.length < minExamples) {
    return {
      ok: false,
      reason: `${dataset.training.length} usable outcome row(s) recorded; ${minExamples} are needed before training. Nothing was fitted to a handful of examples.`,
      dataset: { available: dataset.available, training: dataset.training.length, holdout: dataset.holdout.length, skipped: dataset.skipped },
    };
  }
  const gate = createMoEGate({ inputDim, hiddenDim, experts: roster, checkpoint });
  const result = gate.train(dataset.training, { epochs, lr, holdout: dataset.holdout });
  if (!result.ok) return { ok: false, reason: result.reason };

  // Promotion gate. A fitted gate is installed only when its held-out accuracy clears the better of chance,
  // the majority label and the gate already in force — measured on rows it never trained on. Training that can
  // silently swap in a worse router is not training, so anything else leaves the stored checkpoint alone.
  const three = (value) => (Number.isFinite(value) ? Number(value).toFixed(3) : 'n/a');
  const holdout = result.metrics.holdout;
  const chance = 1 / roster.length;
  const tally = new Map();
  dataset.holdout.forEach(example => tally.set(example.label, (tally.get(example.label) ?? 0) + 1));
  const majority = dataset.holdout.length ? Math.max(...tally.values()) / dataset.holdout.length : 0;
  const prior = Number(checkpoint?.metrics?.holdout?.accuracy);
  const bar = Math.max(chance, majority, Number.isFinite(prior) ? prior : 0);
  const interval = holdout && holdout.count ? wilson(Math.round(holdout.accuracy * holdout.count), holdout.count) : null;
  const datasetShape = { available: dataset.available, training: dataset.training.length, holdout: dataset.holdout.length, skipped: dataset.skipped };

  if (!interval) {
    return {
      ok: false, promoted: false, saved: false,
      reason: `The fit finished but ${dataset.holdout.length} held-out row(s) were available, so there is no measurement to promote it on. The stored gate is unchanged.`,
      metrics: result.metrics, dataset: datasetShape, bar: { chance: three(chance), majority: three(majority), prior: Number.isFinite(prior) ? three(prior) : null },
    };
  }
  if (!(interval.low > bar)) {
    return {
      ok: false, promoted: false, saved: false,
      reason: `Held-out accuracy ${three(holdout.accuracy)} over ${holdout.count} row(s) has a 95% lower bound of ${three(interval.low)}, which does not clear the bar of ${three(bar)} (chance ${three(chance)}, majority ${three(majority)}${Number.isFinite(prior) ? `, gate in force ${three(prior)}` : ''}). The stored gate is unchanged.`,
      metrics: result.metrics, dataset: datasetShape, bar: { chance: three(chance), majority: three(majority), prior: Number.isFinite(prior) ? three(prior) : null, needs: three(bar), lowerBound: three(interval.low) },
    };
  }

  const saved = await saveGateCheckpoint({ query, ownerKey, checkpoint: result.checkpoint });
  return {
    ok: true,
    promoted: true,
    saved: saved.ok,
    saveError: saved.error ?? null,
    metrics: result.metrics,
    dataset: datasetShape,
    bar: { chance: three(chance), majority: three(majority), prior: Number.isFinite(prior) ? three(prior) : null, lowerBound: three(interval.low) },
  };
}

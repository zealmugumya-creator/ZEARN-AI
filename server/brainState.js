/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Bookkeeping for one autonomous brain run. Nothing here calls a model, a
 * sandbox or the database; it only records what happened, so the orchestrator
 * is testable and its evidence stream is auditable after the fact.
 */

export const BRAIN_PHASES = Object.freeze([
  'intake', 'routing', 'planning', 'generating', 'checking', 'verifying', 'repairing',
  'completed', 'failed', 'cancelled', 'blocked',
]);

export const BRAIN_LIMITS = Object.freeze({
  maxPlanSteps: 12,
  maxRepairRounds: 2,
  maxEvidenceRecords: 60,
  maxWallClockMs: 15 * 60 * 1000,
});

const TERMINAL = new Set(['completed', 'failed', 'cancelled', 'blocked']);

function bounded(list, limit) {
  if (list.length <= limit) return { list, dropped: 0 };
  return { list: list.slice(list.length - limit), dropped: list.length - limit };
}

export function createBrainRun({ id, goal, projectId = null, limits = {} } = {}) {
  if (typeof goal !== 'string' || !goal.trim()) throw new TypeError('A brain run needs a non-empty goal.');
  const bounds = { ...BRAIN_LIMITS, ...limits };
  return {
    id: String(id || crypto.randomUUID()),
    projectId,
    goal: goal.trim().slice(0, 8000),
    phase: 'intake',
    status: 'running',
    startedAt: Date.now(),
    finishedAt: null,
    planSteps: 0,
    repairRounds: 0,
    checks: [],
    evidence: [],
    droppedEvidence: 0,
    limits: bounds,
    failureReason: null,
  };
}

export function enterPhase(run, phase, detail = {}) {
  if (!BRAIN_PHASES.includes(phase)) throw new RangeError(`Unknown brain phase: ${String(phase)}`);
  run.phase = phase;
  if (TERMINAL.has(phase)) {
    run.status = phase;
    run.finishedAt = Date.now();
    if (detail.reason) run.failureReason = String(detail.reason).slice(0, 1000);
  }
  return addEvent(run, { type: 'phase', phase, ...detail });
}

export function addEvidence(run, evidence) {
  const record = {
    id: run.evidence.length + run.droppedEvidence + 1,
    kind: String(evidence.kind || 'note'),
    phase: run.phase,
    at: new Date().toISOString(),
    detail: evidence.detail ?? null,
  };
  const combined = bounded([...run.evidence, record], run.limits.maxEvidenceRecords);
  run.evidence = combined.list;
  run.droppedEvidence += combined.dropped;
  return record;
}

export function recordCheck(run, check) {
  const entry = {
    command: String(check.command || ''),
    provider: check.provider ?? null,
    status: String(check.status || 'unknown'),
    exitCode: Number.isInteger(check.exitCode) ? check.exitCode : null,
    verdict: String(check.verdict || 'unverified'),
    reason: typeof check.reason === 'string' ? check.reason.slice(0, 1000) : null,
    caveats: Array.isArray(check.caveats) ? check.caveats.slice(0, 5).map(text => String(text).slice(0, 400)) : [],
    repairRound: run.repairRounds,
    at: new Date().toISOString(),
  };
  run.checks = [...run.checks.slice(-19), entry];
  addEvidence(run, { kind: 'check', detail: { command: entry.command, verdict: entry.verdict, provider: entry.provider, caveats: entry.caveats } });
  return entry;
}

export function noteRepair(run) {
  run.repairRounds += 1;
  return run.repairRounds;
}

export function elapsedMs(run) {
  return (run.finishedAt ?? Date.now()) - run.startedAt;
}

export function addEvent(run, event) {
  return { ...event, runId: run.id, phase: run.phase, elapsedMs: elapsedMs(run) };
}

export function isExpired(run) {
  return elapsedMs(run) > run.limits.maxWallClockMs;
}

/** The shape returned to the client; verified evidence, not adjectives. */
export function summariseBrainRun(run) {
  const verified = run.checks.filter(check => check.verdict === 'verified');
  return {
    id: run.id,
    projectId: run.projectId,
    goal: run.goal,
    status: run.status,
    phase: run.phase,
    planSteps: run.planSteps,
    repairRounds: run.repairRounds,
    checksRun: run.checks.length,
    checksVerified: verified.length,
    lastCheck: run.checks.at(-1) ?? null,
    elapsedMs: elapsedMs(run),
    evidence: run.evidence,
    droppedEvidence: run.droppedEvidence,
    failureReason: run.failureReason,
    claim: verified.length
      ? `Verified by ${verified.length} passing check(s): ${verified.map(check => check.command).join(', ')}.`
      : 'No check produced verified evidence, so this run makes no success claim.',
  };
}

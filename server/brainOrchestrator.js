/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN's brain loop: route, plan, generate, check in the existing sandbox,
 * verify the real exit code, then repair from the actual output — a bounded
 * number of times, with events as it goes.
 *
 * The loop has one non-negotiable property: it reports `completed` only when a
 * check really ran and really exited 0. A blocked sandbox, a refused write or
 * an unusable plan ends the run with the reason attached, never as a success.
 */

import {
  addEvent, createBrainRun, elapsedMs, enterPhase, isExpired, noteRepair, recordCheck, summariseBrainRun,
} from './brainState.js';
import { toFileMap, toFileList } from './brainExecutor.js';
import { verifyBrainCheck } from './brainVerifier.js';

function safeLogger(logger) {
  const report = (...args) => { try { logger?.warn?.(...args); } catch { /* reporting must never break a run */ } };
  return { warn: report, error: report };
}

export function createBrainOrchestrator({
  planner, executor, runtime, router = null, onOutcome = null, limits = {}, logger = console,
} = {}) {
  if (!planner || typeof planner.plan !== 'function') throw new TypeError('The brain needs a planner.');
  if (!executor || typeof executor.applyStep !== 'function') throw new TypeError('The brain needs an executor.');
  if (!runtime || typeof runtime.check !== 'function') throw new TypeError('The brain needs the sandbox runtime.');
  const log = safeLogger(logger);

  async function reportOutcome(payload) {
    if (typeof onOutcome !== 'function') return { ok: false, skipped: true };
    try {
      return { ok: true, value: await onOutcome(payload) };
    } catch (error) {
      log.warn('[Brain] outcome logging failed:', String(error?.message || error).slice(0, 200));
      return { ok: false, error: String(error?.message || error).slice(0, 300) };
    }
  }

  async function* run({
    goal, projectId = null, files: seedFiles = [], requestedProvider = 'auto', requirements = {}, signal = null,
  } = {}) {
    const state = createBrainRun({ goal, projectId, limits });
    let files = toFileMap(seedFiles);
    yield addEvent(state, { type: 'intake', goal: state.goal, filesAtStart: toFileList(files).length });

    if (router) {
      const routing = await router.select({ goal, files: toFileList(files), runId: state.id });
      state.routing = routing;
      yield addEvent(state, {
        type: 'routing',
        policy: routing?.policy ?? 'not-configured',
        model: routing?.model ?? routing?.selected?.name ?? null,
        confidence: Number.isFinite(routing?.confidence) ? routing.confidence : null,
        reason: routing?.reason ?? 'No learned router is attached; the existing model order decided.',
      });
    }

    const planned = await planner.plan({ goal: state.goal, files: toFileList(files), signal });
    if (!planned.ok) {
      yield enterPhase(state, 'blocked', { reason: planned.reason });
      yield addEvent(state, { type: 'plan-rejected', reason: planned.reason, attempts: planned.attempts ?? [] });
      yield addEvent(state, { type: 'summary', summary: summariseBrainRun(state) });
      return summariseBrainRun(state);
    }
    yield enterPhase(state, 'planning', {
      type: 'plan',
      title: planned.plan.title,
      steps: planned.plan.steps.length,
      source: planned.source,
      rationale: planned.plan.rationale,
    });
    state.planSteps = planned.plan.steps.length;

    let verified = null;
    for (const step of planned.plan.steps) {
      if (signal?.aborted) {
        yield enterPhase(state, 'cancelled', { reason: 'The request was cancelled before the plan finished.' });
        yield addEvent(state, { type: 'summary', summary: summariseBrainRun(state) });
        return summariseBrainRun(state);
      }
      if (isExpired(state)) {
        yield enterPhase(state, 'failed', { reason: `The run exceeded its ${Math.round(state.limits.maxWallClockMs / 60000)} minute budget after ${elapsedMs(state)} ms.` });
        yield addEvent(state, { type: 'summary', summary: summariseBrainRun(state) });
        return summariseBrainRun(state);
      }

      yield addEvent(state, { type: 'step', id: step.id, action: step.action, intent: step.intent });

      if (step.action === 'check') {
        const outcome = yield* runCheck({ state, step, files, planned, requestedProvider, requirements, signal });
        files = outcome.files;
        if (outcome.verdict === 'verified') verified = outcome.check;
        else if (outcome.verdict === 'unverified') {
          yield enterPhase(state, 'blocked', { reason: outcome.reason });
          yield addEvent(state, { type: 'summary', summary: summariseBrainRun(state) });
          return summariseBrainRun(state);
        } else {
          yield enterPhase(state, 'failed', { reason: outcome.reason });
          yield addEvent(state, { type: 'summary', summary: summariseBrainRun(state) });
          return summariseBrainRun(state);
        }
        continue;
      }

      if (step.action === 'inspect') {
        const result = await executor.applyStep({ step, files });
        yield addEvent(state, { type: 'inspect', id: step.id, findings: result.findings, missing: result.unexpectedPaths });
        continue;
      }

      yield enterPhase(state, 'generating');
      const written = await executor.applyStep({ goal: state.goal, plan: planned.plan, step, files, signal });
      if (!written.ok) {
        yield enterPhase(state, 'failed', { reason: `Step "${step.id}" could not write files: ${written.reason}` });
        yield addEvent(state, { type: 'write-rejected', id: step.id, reason: written.reason });
        yield addEvent(state, { type: 'summary', summary: summariseBrainRun(state) });
        return summariseBrainRun(state);
      }
      files = written.files;
      yield addEvent(state, { type: 'written', id: step.id, changed: written.changed, unexpected: written.unexpectedPaths, notes: written.notes });
    }

    yield enterPhase(state, verified ? 'completed' : 'failed', verified ? {} : { reason: 'The plan finished without a check that produced verified evidence.' });
    yield addEvent(state, { type: 'summary', summary: summariseBrainRun(state) });
    return summariseBrainRun(state);
  }

  async function* runCheck({ state, step, files, planned, requestedProvider, requirements, signal }) {
    let current = files;
    for (;;) {
      yield enterPhase(state, 'checking');
      const started = Date.now();
      const result = await runtime.check({
        files: toFileList(current), command: step.check, requestedProvider, requirements, signal,
      });
      const verdict = verifyBrainCheck({ step, result, files: toFileList(current) });
      const reason = verdict.reasons.join(' ');
      const check = recordCheck(state, {
        command: verdict.command,
        provider: verdict.provider,
        status: verdict.status,
        exitCode: Number.isInteger(result?.exitCode) ? result.exitCode : null,
        verdict: verdict.verdict,
        reason,
        caveats: verdict.caveats ?? [],
      });
      yield addEvent(state, {
        type: 'check',
        id: step.id,
        command: step.check,
        provider: verdict.provider,
        verdict: verdict.verdict,
        exitCode: check.exitCode,
        reasons: verdict.reasons,
        caveats: verdict.caveats ?? [],
        signals: verdict.signals,
        latencyMs: Date.now() - started,
      });

      await reportOutcome({
        run: state,
        goal: state.goal,
        step,
        verdict: verdict.verdict,
        exitCode: check.exitCode,
        provider: verdict.provider,
        model: state.routing?.model ?? null,
        latencyMs: Date.now() - started,
      });

      if (verdict.verdict === 'verified') return { files: current, check, verdict: 'verified', reason: null };
      if (verdict.verdict === 'unverified') return { files: current, check, verdict: 'unverified', reason };
      if (state.repairRounds >= state.limits.maxRepairRounds || isExpired(state)) {
        return { files: current, check, verdict: 'failed', reason: `Repair budget exhausted after ${state.repairRounds} round(s): ${reason}` };
      }

      noteRepair(state);
      yield enterPhase(state, 'repairing');
      const repaired = await executor.writeFiles({
        goal: state.goal,
        step: {
          id: `${step.id}-repair-${state.repairRounds}`,
          action: 'modify',
          intent: `Repair the failure reported by ${step.check}`,
          paths: step.paths,
        },
        files: current,
        evidence: verdict.repairHint || verdict.outputTail || reason,
        signal,
        extra: `Plan context: ${planned.plan.title} — ${planned.plan.rationale}`.slice(0, 800),
      });
      if (!repaired.ok) {
        return { files: current, check, verdict: 'failed', reason: `Repair for step "${step.id}" could not be written: ${repaired.reason}` };
      }
      current = repaired.files;
      yield addEvent(state, { type: 'repair', id: step.id, round: state.repairRounds, changed: repaired.changed, unexpected: repaired.unexpectedPaths });
    }
  }

  return Object.freeze({ run });
}

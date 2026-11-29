/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN brain: shared run state. Plain data + tiny helpers so every node reads/writes one object
 * and a run can be serialised, logged and replayed.
 */
import { randomUUID } from 'node:crypto';

export const Phase = Object.freeze({
  UNDERSTAND: 'understand', PLAN: 'plan', EXECUTE: 'execute', VERIFY: 'verify', DEBUG: 'debug',
  WAITING_FOR_APPROVAL: 'waiting_for_approval', DONE: 'done', FAILED: 'failed', CANCELLED: 'cancelled',
});

export const DEFAULT_LIMITS = Object.freeze({
  maxRepairAttempts: 3,
  maxTotalSteps: 60,
  maxPlanSteps: 20,
  deadlineMs: 15 * 60 * 1000,
  commandTimeoutS: 120,
  outputTailChars: 4000,
});

export function createState({ task, limits = {}, runId = randomUUID() } = {}) {
  if (typeof task !== 'string' || !task.trim()) throw new TypeError('A non-empty task is required.');
  return {
    runId,
    task: task.trim(),
    phase: Phase.UNDERSTAND,
    limits: { ...DEFAULT_LIMITS, ...limits },
    startedAt: Date.now(),
    seq: 0,                 // monotonically increasing counter used to order writes vs. checks
    plan: [],
    stepsExecuted: 0,
    written: new Map(),     // path -> { content, seq }  (what ZEARN actually wrote)
    read: new Map(),        // path -> { content, seq }
    commands: [],           // { command, kind, exitCode, timedOut, stdout, stderr, seq }
    repairAttempts: 0,
    errors: [],
    evidence: null,
    routing: null,          // { expert, provider, model, confidence, fallback, reason }
    llmCalls: [],           // { purpose, provider } actually used — fallback is reported, never hidden
    memoryHints: [],
    report: null,
  };
}

export function nextSeq(state) {
  state.seq += 1;
  return state.seq;
}

export function lastWriteSeq(state) {
  let max = 0;
  for (const v of state.written.values()) max = Math.max(max, v.seq);
  return max;
}

export function changedFiles(state) {
  return [...state.written.keys()];
}

export function tail(text, n) {
  const s = String(text ?? '');
  return s.length > n ? `…${s.slice(-n)}` : s;
}

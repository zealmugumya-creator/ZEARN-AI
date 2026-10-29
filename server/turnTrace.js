/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — turn tracing.
 * Records what the brain did and how long each stage took, without storing the
 * user's message or model output. Only counts, names and primitives are kept,
 * so a trace can be logged or echoed to the client safely.
 */

import { randomUUID } from 'node:crypto';

const MAX_DETAIL_STRING = 120;
const MAX_ERROR_STRING = 200;

function cleanValue(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.slice(0, MAX_DETAIL_STRING);
  return undefined;
}

function cleanDetail(detail) {
  if (!detail || typeof detail !== 'object') return {};
  const out = {};
  for (const [key, value] of Object.entries(detail)) {
    const cleaned = cleanValue(value);
    if (cleaned !== undefined) out[key.slice(0, 40)] = cleaned;
  }
  return out;
}

export function startTurn(query, { now = Date.now, id = randomUUID() } = {}) {
  return {
    id,
    queryChars: String(query ?? '').length,
    startedAt: now(),
    steps: [],
    failures: [],
  };
}

export function addStep(trace, name, ms, detail = {}) {
  if (!trace) return trace;
  trace.steps.push({
    name: String(name).slice(0, 40),
    ms: Math.max(0, Math.round(Number(ms) || 0)),
    ...cleanDetail(detail),
  });
  return trace;
}

export function addFailure(trace, name, error) {
  if (!trace) return trace;
  const message = typeof error === 'string' ? error : error?.message;
  trace.failures.push({
    name: String(name).slice(0, 40),
    error: String(message || 'unknown').slice(0, MAX_ERROR_STRING),
  });
  return trace;
}

export function finishTurn(trace, {
  provider = 'unknown',
  responseChars = 0,
  now = Date.now,
} = {}) {
  if (!trace) return null;
  return {
    id: trace.id,
    queryChars: trace.queryChars,
    provider: String(provider).slice(0, 40),
    responseChars: Math.max(0, Math.round(Number(responseChars) || 0)),
    totalMs: Math.max(0, now() - trace.startedAt),
    steps: trace.steps,
    failures: trace.failures,
  };
}

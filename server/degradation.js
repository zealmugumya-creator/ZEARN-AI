/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — degradation tracker.
 * Chat keeps working when an optional layer (retrieval, profile lookup, self-audit)
 * fails, but a swallowed error used to look identical to "nothing relevant found".
 * Each fallback now calls recordDegradation(); /health reports the counts.
 * Only the component name, a count, a time and an error class are kept — never the
 * message, the user's text or connection strings.
 */

const state = new Map();

function errorClass(error) {
  const raw = error && (error.code || error.name);
  return typeof raw === 'string' ? raw.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 40) || 'Error' : 'Error';
}

export function recordDegradation(component, error, { log = console.warn } = {}) {
  const name = String(component || 'unknown').slice(0, 40);
  const entry = state.get(name) || { component: name, count: 0, lastAt: null, lastError: null };
  entry.count += 1;
  entry.lastAt = new Date().toISOString();
  entry.lastError = errorClass(error);
  state.set(name, entry);
  // Log the class only: error messages can embed connection strings.
  if (typeof log === 'function') log(`[degraded] ${name} fell back (${entry.lastError}), count=${entry.count}`);
}

export function getDegradation() {
  return [...state.values()].map(e => ({ ...e }));
}

export function resetDegradation() {
  state.clear();
}

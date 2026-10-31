/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Measured capability record. A capability is only "demonstrated" with enough verified attempts and a
 * confidence interval whose lower bound clears the bar; otherwise it is "unproven" (not "unable").
 */
import { wilson, laplace } from './stats.js';

export function buildCapabilityLedger(outcomes, { minAttempts = 5, demonstratedLow = 0.6, weakHigh = 0.5 } = {}) {
  const by = new Map();
  for (const o of outcomes) {
    const e = by.get(o.capability) || { capability: o.capability, attempts: 0, successes: 0, repairs: 0 };
    e.attempts++; e.successes += o.success ? 1 : 0; e.repairs += o.repairs || 0; by.set(o.capability, e);
  }
  return [...by.values()].map(e => {
    const w = wilson(e.successes, e.attempts);
    const status = e.attempts < minAttempts ? 'unproven'
      : w.low >= demonstratedLow ? 'demonstrated'
      : w.high < weakHigh ? 'weak' : 'inconclusive';
    return { ...e, successRate: w.mean, ci95: [w.low, w.high], status, forecast: laplace(e.successes, e.attempts), meanRepairs: e.repairs / e.attempts };
  }).sort((a, b) => a.capability.localeCompare(b.capability));
}

/** Forecast for a capability using only data that existed BEFORE `beforeIndex` (no look-ahead). */
export function forecastFor(outcomes, capability, beforeIndex = outcomes.length) {
  let s = 0, n = 0;
  for (let i = 0; i < beforeIndex; i++) if (outcomes[i].capability === capability) { n++; s += outcomes[i].success ? 1 : 0; }
  return laplace(s, n);
}

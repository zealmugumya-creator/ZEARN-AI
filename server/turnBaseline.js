/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — rolling performance baseline (roadmap P1-06).
 * Consumes finished turn traces (which hold no user text) and reports
 * latency percentiles per stage, provider mix and failure rate, so later
 * changes can be compared with real numbers instead of impressions.
 * In memory and per instance: it resets on restart and is not a billing record.
 */

export function percentile(sorted, p) {
  if (!sorted.length) return null;
  const rank = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.min(sorted.length - 1, Math.max(0, rank))];
}

export function createBaseline({ maxTurns = 500, now = Date.now } = {}) {
  const turns = [];
  const startedAt = now();

  function record(trace) {
    if (!trace || typeof trace !== 'object') return;
    turns.push({
      totalMs: Number(trace.totalMs) || 0,
      provider: String(trace.provider || 'unknown'),
      failed: Array.isArray(trace.failures) && trace.failures.length > 0,
      steps: (Array.isArray(trace.steps) ? trace.steps : []).map(s => ({ name: s.name, ms: Number(s.ms) || 0, chars: Number(s.chars) || 0, tokens: Number(s.tokens) || 0 })),
    });
    if (turns.length > maxTurns) turns.shift();
  }

  function summary() {
    const sortedMs = values => [...values].sort((a, b) => a - b);
    const total = sortedMs(turns.map(t => t.totalMs));
    const stageNames = [...new Set(turns.flatMap(t => t.steps.map(s => s.name)))];
    const stages = {};
    for (const name of stageNames) {
      const ms = sortedMs(turns.flatMap(t => t.steps.filter(s => s.name === name).map(s => s.ms)));
      stages[name] = { count: ms.length, p50: percentile(ms, 50), p95: percentile(ms, 95) };
    }
    const providers = {};
    for (const t of turns) providers[t.provider] = (providers[t.provider] || 0) + 1;
    const prompt = sortedMs(turns.flatMap(t => t.steps.filter(s => s.name === 'compose').map(s => s.tokens)));
    return {
      turns: turns.length,
      windowMax: maxTurns,
      sinceMs: now() - startedAt,
      failureRate: turns.length ? Number((turns.filter(t => t.failed).length / turns.length).toFixed(4)) : null,
      totalMs: { p50: percentile(total, 50), p95: percentile(total, 95) },
      promptTokens: { p50: percentile(prompt, 50), p95: percentile(prompt, 95) },
      stages,
      providers,
      note: 'In-memory, per instance; resets on restart. No user text is stored.',
    };
  }

  return { record, summary };
}

export const turnBaseline = createBaseline();

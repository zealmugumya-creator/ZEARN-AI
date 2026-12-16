/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Stage 2 gateway summary. Pure: it reads the request traces ZEARN already records in memory and the
 * current cooldowns, and explains who answered, who failed and why. It invents nothing: tokens and cost
 * are not recorded per attempt today, so they are reported as "not recorded".
 */

const median = values => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};

export function summarizeGateway(traces = [], cooldowns = {}) {
  const providers = new Map();
  const fallbacks = [];
  let answered = 0;
  let failedRequests = 0;
  const slot = name => {
    if (!providers.has(name)) providers.set(name, { provider: name, attempts: 0, succeeded: 0, failed: 0, latencies: [], lastFailure: null });
    return providers.get(name);
  };
  for (const trace of Array.isArray(traces) ? traces : []) {
    if (trace?.outcome === 'error') failedRequests++; else answered++;
    const finished = (trace?.attempts || []).filter(a => a.outcome === 'succeeded' || a.outcome === 'failed');
    for (const attempt of finished) {
      const entry = slot(attempt.provider || 'unknown');
      entry.attempts++;
      if (attempt.outcome === 'succeeded') {
        entry.succeeded++;
        if (Number.isFinite(attempt.latencyMs)) entry.latencies.push(attempt.latencyMs);
      } else {
        entry.failed++;
        entry.lastFailure = { category: attempt.category || 'unknown', at: trace.recordedAt || null };
      }
    }
    const skipped = finished.filter(a => a.outcome === 'failed').map(a => ({ provider: a.provider || 'unknown', category: a.category || 'unknown' }));
    if (skipped.length) {
      fallbacks.push({
        requestId: trace.requestId,
        at: trace.recordedAt || null,
        taskType: trace.taskType || 'general',
        result: trace.outcome === 'error' ? 'no provider answered' : `answered by ${trace.finalProvider || 'another provider'}`,
        failedBefore: skipped,
      });
    }
  }
  const rows = [...providers.values()].map(({ latencies, ...p }) => ({
    ...p,
    successRate: p.attempts ? Math.round((p.succeeded / p.attempts) * 100) : null,
    medianLatencyMs: median(latencies),
    cooldownSeconds: Math.max(0, Math.round(Number(cooldowns[p.provider.toLowerCase()] ?? 0))),
  })).sort((a, b) => b.attempts - a.attempts);
  return {
    requests: answered + failedRequests,
    answered,
    failedRequests,
    providers: rows,
    fallbacks: fallbacks.slice(-20).reverse(),
    cooldowns: Object.fromEntries(Object.entries(cooldowns).filter(([, s]) => s > 0)),
    note: 'Built from the last requests kept in memory since the server started. Tokens and cost are not recorded per attempt yet.',
  };
}

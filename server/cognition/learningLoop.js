/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Learning loop: turns verified outcomes into router training data and decides — with a gate — whether a
 * retrained model may replace the current one. A candidate is promoted only if, on held-out data, it beats
 * BOTH the keyword baseline and the currently deployed model. Otherwise nothing changes and the reason is
 * returned. Learning that can silently make the system worse is not learning.
 */
import { trainRouter, keywordBaseline } from '../neural/train.js';
import { wilson } from './stats.js';

const EXPERT_FOR = { coding: 'code', math: 'reasoning', reasoning: 'reasoning', planning: 'reasoning', research: 'research', general: 'fast', creative: 'fast' };
export const expertForCapability = c => EXPERT_FOR[c] || null;

/** Only verified successes teach "this expert is right for this task". Failures are not used as labels. */
export function buildTrainingRows(outcomes) {
  return outcomes.filter(o => o.success && o.expert && o.task).map(o => ({ task: o.task, expert: o.expert }));
}

export function proposeUpdate(outcomes, { currentAccuracy = null, minRows = 100, minPerExpert = 8 } = {}) {
  const rows = buildTrainingRows(outcomes);
  const counts = {}; for (const r of rows) counts[r.expert] = (counts[r.expert] || 0) + 1;
  const experts = Object.keys(counts);
  if (rows.length < minRows) return { promote: false, reason: `only ${rows.length} verified rows (need ${minRows})` };
  if (experts.some(e => counts[e] < minPerExpert)) return { promote: false, reason: `an expert has fewer than ${minPerExpert} verified rows`, counts };
  const { metrics, artifact } = trainRouter(rows, { testFraction: 0.25 });
  // Gate on the UNTOUCHED test set: the 95% lower bound of accuracy must beat every baseline and the current model.
  const t = metrics.test, w = wilson(t.correct, t.size);
  const bar = Math.max(t.keywordHeuristic ?? 0, t.majorityClass ?? 0, currentAccuracy ?? 0);
  const promote = w.low > bar;
  return { promote, reason: promote ? 'test-set lower bound beats keyword, majority and current model' : `test accuracy ${t.accuracy.toFixed(2)} (95% lower bound ${w.low.toFixed(2)}) did not clear ${bar.toFixed(2)}`, metrics, artifact: promote ? artifact : null };
}
export { keywordBaseline };

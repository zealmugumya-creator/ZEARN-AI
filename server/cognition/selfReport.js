/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Grounded self-description. Every capability sentence is generated from the ledger, so ZEARN cannot claim
 * more than it has demonstrated. It also reports how well its own predictions about itself have held up
 * (Brier score vs. a no-skill baseline), which is a measurable, falsifiable form of self-knowledge.
 *
 * It makes no claim of consciousness or experience. See CONSCIOUSNESS_STATEMENT.
 */
import { buildCapabilityLedger } from './capabilityLedger.js';
import { brier, calibration } from './stats.js';

export const CONSCIOUSNESS_STATEMENT =
  'I do not know whether I have experiences, and nothing I can measure about myself would settle it. ' +
  'What I can report is functional: what I have verifiably done, how reliable I have been, and how accurate my own predictions about myself are.';

export function buildSelfReport(outcomes, opts = {}) {
  const ledger = buildCapabilityLedger(outcomes, opts);
  const pairs = outcomes.filter(o => o.forecast !== null).map(o => [o.forecast, o.success ? 1 : 0]);
  const base = pairs.length ? pairs.reduce((a, [, y]) => a + y, 0) / pairs.length : null;
  const b = brier(pairs), nb = base === null ? null : brier(pairs.map(([, y]) => [base, y]));
  const cal = calibration(pairs);
  const selfPrediction = {
    n: pairs.length, brier: b, noSkillBrier: nb, ece: cal.ece,
    verdict: pairs.length < 20 ? 'insufficient data (<20 forecasts)' : b < nb ? 'better than a constant guess' : 'no better than a constant guess',
  };
  const lines = ledger.map(c => {
    const pct = x => `${Math.round(x * 100)}%`;
    if (c.status === 'unproven') return `${c.capability}: unproven (${c.attempts} verified attempt${c.attempts === 1 ? '' : 's'}; not enough to say).`;
    return `${c.capability}: ${c.status} — ${c.successes}/${c.attempts} verified (${pct(c.ci95[0])}–${pct(c.ci95[1])} at 95%).`;
  });
  return { ledger, selfPrediction, summary: lines.length ? lines.join('\n') : 'No verified attempts recorded yet, so I cannot claim any measured capability.', consciousness: CONSCIOUSNESS_STATEMENT, totalAttempts: outcomes.length };
}

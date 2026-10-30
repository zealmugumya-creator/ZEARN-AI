/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — promotion gate for machine-derived knowledge.
 *
 * A fact that arrived from crawling or curiosity is stored with
 * `verified = false` and excluded from retrieval. It becomes retrievable only
 * through this gate, which requires a reviewer, a written reason and recorded
 * evidence. The gate returns a verdict rather than a boolean so callers can
 * report exactly which requirement failed.
 */

export const MIN_REASON_LENGTH = 8;

export function evaluatePromotion({ fact, reason, evidence, actor } = {}) {
  const errors = [];
  if (!String(fact ?? '').trim()) errors.push({ field: 'fact', code: 'missing', detail: 'No fact to promote.' });
  if (String(reason ?? '').trim().length < MIN_REASON_LENGTH) {
    errors.push({ field: 'reason', code: 'too-short', detail: `Reason must be at least ${MIN_REASON_LENGTH} characters.` });
  }
  if (!String(evidence ?? '').trim()) {
    errors.push({ field: 'evidence', code: 'missing', detail: 'Record the evidence that supports this fact.' });
  }
  if (!String(actor ?? '').trim()) errors.push({ field: 'actor', code: 'missing', detail: 'Promotion requires an identified reviewer.' });

  return {
    verdict: errors.length === 0 ? 'allow' : 'block',
    ok: errors.length === 0,
    errors,
  };
}

/** Copyright (C) 2026 Mugumya Zeal. All rights reserved. */

const ACTIONS = new Set(['acknowledge', 'correction', 'urgency', 'suppress_humor', 'neutral']);
const CATEGORIES = new Set(['self_report', 'correction', 'urgency', 'serious_context', 'ordinary']);

/**
 * Summarize an explicitly supplied, already-reviewed evaluation set into bounded
 * human-review proposals. Never accepts conversation text or changes runtime policy.
 */
export function proposeReflectionReview(rows, { minCases = 5, mismatchRate = 0.2, maxProposals = 5 } = {}) {
  if (!Array.isArray(rows)) throw new TypeError('evaluation rows must be an array.');
  if (!Number.isInteger(minCases) || minCases < 1) throw new RangeError('minCases must be a positive integer.');
  if (!(mismatchRate >= 0 && mismatchRate <= 1)) throw new RangeError('mismatchRate must be in [0,1].');
  if (!Number.isInteger(maxProposals) || maxProposals < 0 || maxProposals > 20) throw new RangeError('maxProposals must be an integer from 0 to 20.');

  const grouped = new Map();
  for (const row of rows) {
    if (!row || !CATEGORIES.has(row.category) || !ACTIONS.has(row.expectedAction) || !ACTIONS.has(row.actualAction)) continue;
    const group = grouped.get(row.category) || { category: row.category, cases: 0, mismatches: 0 };
    group.cases++;
    if (row.expectedAction !== row.actualAction) group.mismatches++;
    grouped.set(row.category, group);
  }

  const proposals = [...grouped.values()]
    .filter(group => group.cases >= minCases && group.mismatches / group.cases >= mismatchRate)
    .sort((a, b) => (b.mismatches / b.cases) - (a.mismatches / a.cases) || a.category.localeCompare(b.category))
    .slice(0, maxProposals)
    .map(group => ({
      category: group.category,
      cases: group.cases,
      mismatches: group.mismatches,
      mismatchRate: Number((group.mismatches / group.cases).toFixed(3)),
      action: 'human_review_required',
    }));

  return {
    schemaVersion: 'zearn.reflection-review.v1',
    evaluatedRows: rows.length,
    validRows: [...grouped.values()].reduce((sum, group) => sum + group.cases, 0),
    proposals,
    runtimeChanges: 0,
    note: 'Aggregate counts only. Review proposals manually; no code, policy, memory, or personality was changed.',
  };
}

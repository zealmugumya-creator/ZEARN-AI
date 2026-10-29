/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — retrieval evaluation.
 * Metrics from the research blueprint: recall@k, precision@k, MRR and the
 * no-evidence false-return rate. Kept provider- and database-free so the same
 * benchmark can later run against a live retrieval path.
 */

export function evaluateRanker(rankFn, corpus, cases, { k = 6 } = {}) {
  let evidenceCases = 0;
  let hits = 0;
  let reciprocalRank = 0;
  let retrievedTotal = 0;
  let relevantTotal = 0;
  let noEvidenceCases = 0;
  let falseReturns = 0;

  for (const c of cases) {
    const ranked = rankFn(corpus, c.query, { limit: k }) || [];
    if (c.noEvidence) {
      noEvidenceCases += 1;
      if (ranked.length > 0) falseReturns += 1;
      continue;
    }

    evidenceCases += 1;
    const expected = new Set(c.expected || []);
    const ids = ranked.map(r => r.id);
    const firstHit = ids.findIndex(id => expected.has(id));
    if (firstHit >= 0) {
      hits += 1;
      reciprocalRank += 1 / (firstHit + 1);
    }
    retrievedTotal += ids.length;
    relevantTotal += ids.filter(id => expected.has(id)).length;
  }

  return {
    k,
    cases: cases.length,
    evidenceCases,
    recallAtK: evidenceCases ? hits / evidenceCases : 0,
    precisionAtK: retrievedTotal ? relevantTotal / retrievedTotal : 0,
    mrr: evidenceCases ? reciprocalRank / evidenceCases : 0,
    noEvidenceCases,
    falseReturnRate: noEvidenceCases ? falseReturns / noEvidenceCases : 0,
  };
}

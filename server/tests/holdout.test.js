/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { CORPUS, CASES } from '../eval/retrievalCases.js';
import { HOLDOUT_CORPUS, HOLDOUT_CASES, HOLDOUT_VERSION, evaluateHoldout } from '../eval/holdout.js';
import { rankKnowledge } from '../retrievalRank.js';
import { factKey } from '../retrieval.js';

const normalise = text => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

test('the holdout is a disjoint set, not a renamed copy of the development benchmark', () => {
  const devQueries = new Set(CASES.map(c => normalise(c.query)));
  for (const c of HOLDOUT_CASES) {
    assert.ok(!devQueries.has(normalise(c.query)), `holdout query duplicates dev case: ${c.query}`);
  }
  const devFacts = new Set(CORPUS.map(r => factKey(r)));
  for (const r of HOLDOUT_CORPUS) {
    assert.ok(!devFacts.has(factKey(r)), `holdout fact duplicates dev fact: ${r.id}`);
  }
});

test('every expected holdout id exists in the holdout corpus', () => {
  const ids = new Set(HOLDOUT_CORPUS.map(r => r.id));
  const seen = new Set();
  for (const r of HOLDOUT_CORPUS) {
    assert.ok(!seen.has(r.id), `duplicate corpus id: ${r.id}`);
    seen.add(r.id);
  }
  for (const c of HOLDOUT_CASES) {
    for (const id of c.expected || []) {
      assert.ok(ids.has(id), `case "${c.query}" expects missing id ${id}`);
    }
  }
});

test('the frozen holdout scores within the documented ceiling', () => {
  // Baseline recorded 2026-10-30 (holdout 2026-10-30.1): recall@6 0.96,
  // MRR 0.94, false-return 0.25. The one false return is "replace a bicycle
  // chain" matching "certificate chain" — a lexical system cannot tell a
  // compound noun from a shared word. That is a known limitation for the
  // embedding/cross-encoder stage, not something to tune against here.
  const metrics = evaluateHoldout(rankKnowledge, { k: 6 });
  assert.ok(metrics.recallAtK >= 0.9, `holdout recall@6 ${metrics.recallAtK}`);
  assert.ok(metrics.falseReturnRate <= 0.25, `holdout false return ${metrics.falseReturnRate}`);
});

test('the holdout is scored over every case and reports a version', () => {
  const metrics = evaluateHoldout(rankKnowledge, { k: 6 });
  assert.equal(metrics.cases, HOLDOUT_CASES.length);
  assert.ok(metrics.evidenceCases > 0);
  assert.ok(metrics.noEvidenceCases > 0);
  assert.match(HOLDOUT_VERSION, /^\d{4}-\d{2}-\d{2}\.\d+$/);
});

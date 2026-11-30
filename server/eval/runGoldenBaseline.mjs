/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { rankKnowledge } from '../retrievalRank.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const cases = JSON.parse(fs.readFileSync(path.join(here, 'goldenKnowledgeCases.json'), 'utf8')).cases;
const corpus = [];
function normalizeFacts(parsed, filename) {
  const values = Array.isArray(parsed) ? parsed : ['facts', 'knowledge', 'entries', 'items', 'data']
    .map(key => parsed?.[key]).find(Array.isArray) || (typeof parsed?.fact === 'string' ? [parsed] : []);
  const fallback = path.basename(filename, '.json').replace(/^\d+[_-]?/, '').replace(/[_-]+/g, ' ').slice(0, 80) || 'general';
  const seen = new Set();
  return values.map(row => {
    const fact = typeof row === 'string' ? row : row?.fact ?? row?.content ?? row?.text ?? row?.statement;
    if (typeof fact !== 'string') return null;
    const clean = fact.replace(/\s+/g, ' ').trim();
    if (clean.length < 20 || clean.length > 2000 || seen.has(clean.toLocaleLowerCase())) return null;
    seen.add(clean.toLocaleLowerCase());
    const confidence = Number(row?.confidence);
    return { fact: clean, category: typeof row?.category === 'string' && row.category.trim() ? row.category.trim().slice(0, 80) : fallback,
      confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0.75 };
  }).filter(Boolean);
}
for (const filename of fs.readdirSync(path.join(root, 'knowledge')).filter(n => n.endsWith('.json')).sort()) {
  let parsed;
  try { parsed = JSON.parse(fs.readFileSync(path.join(root, 'knowledge', filename), 'utf8')); }
  catch { continue; } // Match today's loader behavior; failures are listed by the fixture builder.
  normalizeFacts(parsed, filename).forEach((row, index) => corpus.push({
    id: `${filename}#${index}`, sourceFile: filename, section: row.category,
    fact: row.fact, confidence: row.confidence,
  }));
}

const times = [];
let answerable = 0, relevantExpectedTotal = 0, relevantRetrieved = 0, totalRetrieved = 0;
let correctSourceCases = 0, noAnswerCases = 0, refused = 0;
const perCase = [];
for (const c of cases) {
  const start = performance.now();
  const ranked = rankKnowledge(corpus, c.query, { limit: 6 });
  times.push(performance.now() - start);
  const expected = c.expectedSources || [];
  const relevant = row => expected.some(s => s.file === row.sourceFile && s.section === row.section);
  if (c.noEvidence) {
    noAnswerCases++;
    if (!ranked.length) refused++;
  } else {
    answerable++;
    const foundCount = expected.filter(source => ranked.some(row => source.file === row.sourceFile && source.section === row.section)).length;
    relevantExpectedTotal += expected.length;
    if (foundCount === expected.length) correctSourceCases++;
    relevantRetrieved += foundCount;
    totalRetrieved += ranked.length;
  }
  perCase.push({ id: c.id, returned: ranked.length, expectedSources: expected.length,
    matchingSourceCount: ranked.filter(relevant).length });
}
const percentile = p => {
  const sorted = [...times].sort((a, b) => a - b);
  return Number((sorted[Math.ceil(p * sorted.length) - 1] || 0).toFixed(3));
};
const report = {
  measuredAt: new Date().toISOString(), corpusFacts: corpus.length, cases: cases.length, k: 6,
  recallAtK: relevantExpectedTotal ? relevantRetrieved / relevantExpectedTotal : 0,
  precisionAtK: totalRetrieved ? relevantRetrieved / totalRetrieved : 0,
  noAnswerRetrievalRefusalRate: noAnswerCases ? refused / noAnswerCases : 0,
  noAnswerRetrievalEmptyRate: noAnswerCases ? refused / noAnswerCases : 0,
  correctSourceRetrievalRate: answerable ? correctSourceCases / answerable : 0,
  latencyMs: { scope: 'in-process lexical ranker only; excludes database, prompt assembly, and model', p50: percentile(.5), p95: percentile(.95) },
  limitations: ['Source-match proxy is not answerer citation/use correctness.', 'No-answer metric measures empty retrieval, not a model refusal.', 'Generated question forms require human review before treating scores as release gates.'],
  perCase,
};
const output = path.join(here, 'goldenBaseline.json');
fs.writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { rankKnowledge, tokenize } from '../retrievalRank.js';
import { extractKnowledgeRecords, buildKnowledgeChunks, expandKnowledgeQuery } from '../knowledgeChunks.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const cases = JSON.parse(fs.readFileSync(path.join(here, 'goldenKnowledgeCases.json'), 'utf8')).cases;
const corpus = [];
const directory = path.join(root, 'knowledge');
const files = fs.readdirSync(directory).filter(name => name.endsWith('.json') && name !== 'package.json').sort();
const failures = [];
const schemaWarnings = [];
const repairedFiles = [];
for (const filename of files) {
  const raw = fs.readFileSync(path.join(directory, filename), 'utf8');
  try {
    let parsed;
    try { parsed = JSON.parse(raw); } catch (firstError) {
      const fixed = raw.replace(/\\(?!["\\/bfnrtu])/g, '\\\\').replace(/,\s*}/g, '}').replace(/,\s*]/g, ']');
      try { parsed = JSON.parse(fixed); repairedFiles.push(filename); } catch { throw firstError; }
    }
    const { records, issues } = extractKnowledgeRecords(parsed, filename);
    if (!records.length) { failures.push({ file: filename, issues }); continue; }
    if (issues.length) schemaWarnings.push({ file: filename, issues });
    const sourceHash = 'eval';
    corpus.push(...buildKnowledgeChunks(records, { sourceFile: filename, sourceHash }));
  } catch (error) { failures.push({ file: filename, error: error.message }); }
}

const postings = new Map();
let tokenCount = 0;
const tokenizedCorpus = corpus.map((row, index) => {
  const terms = tokenize(row.fact);
  const tf = new Map();
  for (const term of terms) tf.set(term, (tf.get(term) || 0) + 1);
  tokenCount += terms.length;
  for (const term of tf.keys()) {
    if (!postings.has(term)) postings.set(term, new Map());
    postings.get(term).set(index, tf.get(term));
  }
  return { row, terms, tf, categoryTerms: new Set(tokenize(row.category)) };
});
const averageLength = Math.max(1, tokenCount / Math.max(1, corpus.length));
function fastBM25(query, limit) {
  const terms = [...new Set(tokenize(query))];
  if (!terms.length) return [];
  const scores = new Map();
  for (const term of terms) {
    const docs = postings.get(term);
    if (!docs) continue;
    const idf = Math.log(1 + (corpus.length - docs.size + 0.5) / (docs.size + 0.5));
    for (const [index, frequency] of docs) {
      const row = tokenizedCorpus[index];
      const dl = row.terms.length || 1;
      const lexical = idf * ((frequency * 2.2) / (frequency + 1.2 * (1 - 0.75 + 0.75 * (dl / averageLength))));
      const item = scores.get(index) || { lexical: 0, matched: 0 };
      item.lexical += lexical; item.matched++;
      scores.set(index, item);
    }
  }
  const queryPhrase = ` ${terms.join(' ')} `;
  return [...scores.entries()].map(([index, result]) => {
    const row = tokenizedCorpus[index];
    let lexical = result.lexical + (terms.length > 1 && ` ${row.terms.join(' ')} `.includes(queryPhrase) ? 2.5 : 0);
    lexical += terms.filter(term => row.categoryTerms.has(term)).length * 0.8;
    return { ...row.row, score: lexical + row.row.confidence * 0.6 + result.matched / terms.length, matched: result.matched };
  }).filter(row => row.matched > 0).sort((a,b) => b.score-a.score || b.confidence-a.confidence).slice(0, limit);
}

function evaluate(name, retrieve, { minScore = 0 } = {}) {
  const times = [];
  let expected = 0, found = 0, casesCorrect = 0, refused = 0, noAnswer = 0, returned = 0;
  for (const item of cases) {
    const start = performance.now();
    const rows = retrieve(item.query, 6).filter(row => Number(row.score) >= minScore);
    times.push(performance.now() - start);
    if (item.noEvidence) { noAnswer++; if (!rows.length) refused++; continue; }
    const sources = item.expectedSources || [];
    expected += sources.length;
    returned += rows.length;
    const matched = sources.filter(source => rows.some(row => row.sourceFile === source.file && row.category === source.section));
    found += matched.length;
    if (matched.length === sources.length) casesCorrect++;
  }
  const sorted = [...times].sort((a, b) => a - b);
  return { name, recallAt6: expected ? found / expected : 0, precisionAt6: returned ? found / returned : 0, correctSourceRate: (cases.length - noAnswer) ? casesCorrect / (cases.length - noAnswer) : 0,
    noAnswerEmptyRate: noAnswer ? refused / noAnswer : null, latencyMs: { p50: sorted[Math.floor(sorted.length * .5)] || 0, p95: sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * .95) - 1)] || 0 } };
}

const baseline = evaluate('legacy BM25 lexical', fastBM25);
const expanded = evaluate('structure and identifier lexical', (query, limit) => {
  const terms = new Set(expandKnowledgeQuery(query).map(token => token.toLowerCase()));
  return corpus.map(row => {
    const content = `${row.title} ${row.sourceFile} ${row.sectionPath} ${row.fact}`.toLowerCase();
    const matched = [...terms].filter(term => content.includes(term)).length;
    return { ...row, score: matched, matched };
  }).filter(row => row.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
});
const hybrid = evaluate('RRF merge of BM25 and structure-aware lexical', (query, limit) => {
  const legacy = fastBM25(query, Math.max(60, limit));
  const terms = new Set(expandKnowledgeQuery(query).map(token => token.toLowerCase()));
  const structured = corpus.map(row => {
    const content = `${row.title} ${row.sourceFile} ${row.sectionPath} ${row.fact}`.toLowerCase();
    const score = [...terms].filter(term => content.includes(term)).length;
    return { ...row, score };
  }).filter(row => row.score > 0).sort((a, b) => b.score - a.score).slice(0, Math.max(60, limit));
  const merged = new Map();
  for (const [list, weight] of [[legacy, .9], [structured, .1]]) list.forEach((row, i) => {
    const key = row.chunkId;
    merged.set(key, { ...row, score: (merged.get(key)?.score || 0) + weight / (60 + i + 1) });
  });
  // Match the production chat path: fuse candidate generators, then rerank
  // the combined candidate pool with ZEARN's calibrated lexical ranker.
  return rankKnowledge([...merged.values()], query, { limit, minMatched: 1 });
});
const thresholds = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30, 50, 75, 100].map(minScore => ({ minScore, ...evaluate(`BM25 score >= ${minScore}`, fastBM25, { minScore }) }));
const report = { measuredAt: new Date().toISOString(), sourceFiles: files.length, repairedFiles, failedFiles: failures, schemaWarningFiles: schemaWarnings, chunks: corpus.length, cases: cases.length, k: 6, components: [baseline, expanded, hybrid], relevanceThresholdSweep: thresholds, limitations: ['The structure-aware component is simulated with local substring matching; production PostgreSQL FTS, pgvector, provider generation, and answer citations are not measured.', 'Golden cases include generated query forms and need human review before release gating.'] };
const output = path.join(here, 'phase3RetrievalEval.json');
fs.writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/** Phase 4 release gate against the recorded Phase 1 retrieval baseline. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const reportPath = path.join(here, 'phase3RetrievalEval.json');
if (!fs.existsSync(reportPath)) {
  console.error('Retrieval report is missing. Run phase3RetrievalEval.mjs first.');
  process.exit(1);
}

const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
const gate = report.components?.find(component => component.name === 'RRF merge of BM25 and structure-aware lexical');
// Exact baseline fractions from 45/46 expected sources, 15/86 returned rows,
// and 42/43 answerable cases; exact fractions avoid rounding the gate upward.
const limits = { recallAt6: 45 / 46, precisionAt6: 15 / 86, correctSourceRate: 42 / 43 };
const problems = [];
if (!gate) problems.push('hybrid retrieval metrics are missing');
else for (const [metric, minimum] of Object.entries(limits)) {
  if (!Number.isFinite(gate[metric]) || gate[metric] + 1e-9 < minimum) {
    problems.push(`${metric} ${gate[metric]} is below required ${minimum.toFixed(6)}`);
  }
}
if (report.failedFiles?.length) problems.push(`${report.failedFiles.length} knowledge files failed extraction`);
if (report.schemaWarningFiles?.length) problems.push(`${report.schemaWarningFiles.length} knowledge files have schema warnings`);

if (problems.length) {
  console.error(`Retrieval quality gate failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Retrieval quality gate passed (${report.cases} cases, ${report.chunks} chunks).`);
console.log(`Recall@6 ${gate.recallAt6.toFixed(4)}; precision@6 ${gate.precisionAt6.toFixed(4)}; correct-source ${gate.correctSourceRate.toFixed(4)}.`);

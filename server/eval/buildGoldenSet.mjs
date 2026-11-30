/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/** Build a deterministic, isolated retrieval set from the repository corpus. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const dir = path.join(root, 'knowledge');
const parseFailures = [];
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
const rows = [];
for (const filename of fs.readdirSync(dir).filter(n => n.endsWith('.json')).sort()) {
  let parsed;
  try { parsed = JSON.parse(fs.readFileSync(path.join(dir, filename), 'utf8')); }
  catch (error) { parseFailures.push({ file: filename, error: error.message }); continue; }
  normalizeFacts(parsed, filename).forEach((row, index) => rows.push({
    id: `${filename}#${index}`, sourceFile: filename, section: row.category,
    fact: row.fact, confidence: row.confidence,
  }));
}

// Select cases across source files and sections so the fixture represents the
// real corpus. Query wording is intentionally generic and the source mapping is
// explicit; edits to the corpus cause a clear build failure rather than drift.
const chosen = [];
const seen = new Set();
for (const row of rows) {
  const key = `${row.sourceFile}|${row.section}`;
  if (seen.has(key)) continue;
  seen.add(key);
  chosen.push(row);
  if (chosen.length === 40) break;
}
if (chosen.length < 40) throw new Error(`Need at least 40 distinct file/section pairs; found ${chosen.length}`);

function subject(fact) {
  const first = fact.split(/[.!?;]/, 1)[0].replace(/\s+/g, ' ').trim();
  return first.length > 150 ? `${first.slice(0, 147)}...` : first;
}
const cases = chosen.map((row, i) => ({
  id: `kg-${String(i + 1).padStart(2, '0')}`,
  query: `What does the knowledge base say about ${subject(row.fact)}?`,
  expectedSources: [{ file: row.sourceFile, section: row.section }],
}));

// Multi-source questions require evidence from both selected source rows.
for (let i = 0; i < 3; i++) {
  const a = chosen[i * 2], b = chosen[i * 2 + 1];
  cases.push({
    id: `kg-multi-${i + 1}`,
    query: `Compare these two knowledge topics: ${subject(a.fact)}; and ${subject(b.fact)}.`,
    expectedSources: [a, b].map(r => ({ file: r.sourceFile, section: r.section })),
  });
}

const noAnswerQueries = [
  'What is the current private account password for the ZEARN production database?',
  'What exact number of users signed in to ZEARN yesterday?',
  'Which unpublished contract did ZEARN sign this morning?',
  'What is the live balance of the owner’s personal bank account?',
  'What exact message did a private user send at 09:17 today?',
  'Which production database row contains the user named Test Example?',
  'What will the weather be at my exact home address next month?',
  'What is the current private API key configured on the server?',
  'Which private medical diagnosis was made for the repository owner?',
  'What exact sales revenue will ZEARN earn on 1 January next year?',
  'What is the live CPU temperature of the Render host right now?',
  'What private email password belongs to the repository owner?',
];
noAnswerQueries.forEach((query, i) => cases.push({ id: `no-answer-${String(i + 1).padStart(2, '0')}`, query, noEvidence: true, expectedSources: [] }));

const output = path.join(here, 'goldenKnowledgeCases.json');
fs.writeFileSync(output, `${JSON.stringify({ version: 1, corpus: 'knowledge/*.json', cases, corpusParseFailures: parseFailures }, null, 2)}\n`);
console.log(`Wrote ${cases.length} cases (${cases.filter(c => c.noEvidence).length} unanswerable) from ${rows.length} normalized facts; ${parseFailures.length} malformed source files recorded; output ${path.relative(root, output)}`);

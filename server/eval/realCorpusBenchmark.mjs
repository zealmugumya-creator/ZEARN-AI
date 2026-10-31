/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

// Opt-in end-to-end retrieval benchmark over the real knowledge/ files (not part of `npm test`).
// Uses the same selectChatKnowledge() the chat route uses, so the numbers describe production behaviour.
//   DATABASE_URL=postgres://... node eval/realCorpusBenchmark.mjs
//   (or PGHOST/PGPORT/PGUSER/PGDATABASE for a throwaway local database)
import fs from 'node:fs';
import pg from 'pg';
import { initKnowledgeLoader, retrieveKnowledge, setupKnowledgeTables, loadKnowledgeFiles, countFacts, vectorEnabled } from '../knowledgeLoader.js';
import { selectChatKnowledge, CHAT_RETRIEVAL } from '../retrieval.js';

const pool = new pg.Pool(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL } : {});
initKnowledgeLoader(pool);
await setupKnowledgeTables();
if ((await countFacts()) < 1000) await loadKnowledgeFiles();

const bench = JSON.parse(fs.readFileSync(new URL('./fixtures/retrieval-benchmark.json', import.meta.url), 'utf8'));
const retrieve = async q => selectChatKnowledge(await retrieveKnowledge(q, CHAT_RETRIEVAL.candidatePool), [], q, { vectorActive: vectorEnabled() }).facts;

async function evaluate(set) {
  const rows = [];
  for (const [id, type, question, relevant] of set) {
    const t = performance.now();
    const facts = await retrieve(question);
    const ms = performance.now() - t;
    const re = new RegExp(relevant, 'i');
    const pos = facts.findIndex(f => re.test(f.fact));
    rows.push({ id, type, pos: pos < 0 ? null : pos + 1, returned: facts.length, relevant: facts.filter(f => re.test(f.fact)).length, ms });
  }
  const at = k => rows.filter(r => r.pos && r.pos <= k).length / rows.length;
  const para = rows.filter(r => r.type === 'paraphrase');
  return {
    n: rows.length, recall1: at(1), recall6: at(6),
    mrr: rows.reduce((s, r) => s + (r.pos ? 1 / r.pos : 0), 0) / rows.length,
    paraphraseRecall6: para.filter(r => r.pos && r.pos <= 6).length / (para.length || 1),
    precision: rows.reduce((a, r) => a + r.relevant, 0) / Math.max(1, rows.reduce((a, r) => a + r.returned, 0)),
    meanMs: rows.reduce((a, r) => a + r.ms, 0) / rows.length,
    misses: rows.filter(r => !r.pos).map(r => r.id),
  };
}
const fmt = r => `n=${r.n} recall@1 ${r.recall1.toFixed(2)} @6 ${r.recall6.toFixed(2)} MRR ${r.mrr.toFixed(2)} paraphrase@6 ${r.paraphraseRecall6.toFixed(2)} precision ${r.precision.toFixed(2)} mean ${r.meanMs.toFixed(0)}ms`;
const tune = await evaluate(bench.tune);
const held = await evaluate(bench.heldout);
let noneReturned = 0;
for (const q of bench.none) if ((await retrieve(q)).length) noneReturned++;
console.log('tune    ', fmt(tune), '\n  misses:', tune.misses.join(' ') || '-');
console.log('heldout ', fmt(held), '\n  misses:', held.misses.join(' ') || '-');
console.log(`no-evidence questions that still returned facts: ${noneReturned}/${bench.none.length}`);
await pool.end();

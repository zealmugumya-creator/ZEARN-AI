/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

// Read-only report: which server/*.html pages differ from their client/ copy, and which a deploy would shrink.
// Usage: npm run pages:check            (always exits 0)
//        npm run pages:check -- --strict (exit 1 if any pair differs; for the owner, once pairs are reconciled)
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { comparePair, summarize } from '../pagePairs.js';

const server = join(dirname(fileURLToPath(import.meta.url)), '..');
const client = join(server, '..', 'client');
const names = [...new Set([...readdirSync(server), ...readdirSync(client)].filter(f => f.endsWith('.html')))].sort();
const read = p => (existsSync(p) ? readFileSync(p) : null);
const results = Object.fromEntries(names.map(n => [n, comparePair(read(join(server, n)), read(join(client, n)))]));

const kb = n => (n / 1024).toFixed(1).padStart(7) + ' KB';
console.log('page'.padEnd(22), 'state'.padEnd(15), 'server'.padStart(10), 'client'.padStart(10), 'risk');
for (const [n, r] of Object.entries(results)) console.log(n.padEnd(22), r.state.padEnd(15), kb(r.serverBytes), kb(r.clientBytes), r.risk === 'none' ? '' : r.risk.toUpperCase());
const s = summarize(results);
console.log(`\n${s.same.length} identical, ${s.differs.length} differ, ${s.highRisk.length} would lose content if fix.cjs overwrites client/ with server/.`);
if (s.highRisk.length) console.log('High risk (client copy is much larger):', s.highRisk.join(', '));
console.log('Note: only pages fix.cjs copies are overwritten on deploy (see its file list).');
if (process.argv.includes('--strict') && s.differs.length) process.exit(1);

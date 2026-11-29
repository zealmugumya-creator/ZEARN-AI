/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Migration runner for services/database/migrations/*.sql.
 *
 * Before this module the only way schema changes reached the database was a
 * human reading a "run manually" header and pasting into psql, and CI applied
 * services/database/schema.sql wholesale — which is how F-15 drift happened.
 * The application still self-provisions its own tables at boot, so this runner
 * adds only what a migration file changes and never re-applies a full schema.
 *
 * Safety posture, in order of importance:
 *   - destructive statements (DROP/TRUNCATE/DELETE/UPDATE ... SET) are refused
 *     unless the caller passes allowDestructive;
 *   - only files named <8 digits>_<3 digits>_<slug>.sql are considered, so a
 *     schema.sql dropped into the folder is not silently executed;
 *   - every applied file is recorded with a checksum; editing a file after it
 *     was applied is reported as modified, not re-run;
 *   - nothing is written in plan mode.
 */

import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

export const LEDGER_TABLE = 'zearn_schema_migrations';

const FILENAME = /^(\d{8})_(\d{3})_([a-z0-9_]+)\.sql$/;

const DESTRUCTIVE_PATTERNS = [
  ['drop table', /\bdrop\s+table\b/i],
  ['drop column', /\bdrop\s+column\b/i],
  ['drop index', /\bdrop\s+index\b/i],
  ['drop constraint', /\bdrop\s+constraint\b/i],
  ['truncate', /\btruncate\b/i],
  ['delete', /\bdelete\s+from\b/i],
];

// Not data loss, but it rewrites rows that already exist, so it cannot be
// approved by the same reasoning as ADD COLUMN IF NOT EXISTS. 20261013_003 is
// one of these: a bounded lease backfill. It stays blocked by default so the
// operator reads the predicate instead of trusting a filename.
const MUTATING_PATTERNS = [
  ['update', /\bupdate\s+[^\s;]+\s+set\b/i],
];

// Statements that fail on a second run. A migration is expected to be
// re-runnable because "was it applied?" cannot be proven for the files that
// predate this runner.
const NON_IDEMPOTENT_PATTERNS = [
  ['create table without IF NOT EXISTS', /\bcreate\s+table\s+(?!if\s+not\s+exists)\S/i],
  ['create index without IF NOT EXISTS', /\bcreate\s+(unique\s+)?index\s+(?!if\s+not\s+exists)\S/i],
  ['add column without IF NOT EXISTS', /\badd\s+column\s+(?!if\s+not\s+exists)\S/i],
];

function stripSqlComments(sql) {
  return sql.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

export function checksum(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/**
 * Every existing file opens and closes its own transaction. Left in place, the
 * inner COMMIT would end the runner's transaction early and the runner's own
 * COMMIT would be a no-op, so a file could half-apply without the runner
 * knowing. The runner owns the boundary; the file supplies the statements.
 */
export function transactionalBody(sql) {
  const lines = sql.split('\n');
  while (lines.length && (/^\s*$/.test(lines[0]) || /^--/.test(lines[0]))) lines.shift();
  if (lines.length && /^\s*BEGIN\s*;/i.test(lines[0])) lines.shift();
  while (lines.length && /^\s*$/.test(lines[lines.length - 1])) lines.pop();
  if (lines.length && /^\s*COMMIT\s*;/i.test(lines[lines.length - 1])) lines.pop();
  return lines.join('\n').trim();
}

function describe(body, patterns) {
  const found = [];
  for (const [label, re] of patterns) {
    const scanner = new RegExp(re.source, `${re.flags}g`);
    let match;
    while ((match = scanner.exec(body)) && found.length < 5) {
      const tail = body.slice(match.index, match.index + 200).split(/;/)[0].replace(/\s+/g, ' ').trim();
      found.push({ label, statement: tail.length > 180 ? `${tail.slice(0, 180)}…` : tail });
      if (scanner.lastIndex === match.index) scanner.lastIndex += 1;
    }
  }
  return found;
}

export function inspectMigration(name, sql) {
  const body = stripSqlComments(sql);
  const destructive = describe(body, DESTRUCTIVE_PATTERNS);
  const mutating = describe(body, MUTATING_PATTERNS);
  const nonIdempotent = describe(body, NON_IDEMPOTENT_PATTERNS).map((entry) => entry.label);
  return {
    name,
    checksum: checksum(sql),
    destructive,
    mutating,
    nonIdempotent,
    additive: destructive.length === 0 && mutating.length === 0,
  };
}

export async function discoverMigrations(dir) {
  const entries = await readdir(dir).catch(() => []);
  const names = entries.filter((name) => FILENAME.test(name)).sort();
  const rejected = entries.filter((name) => name.endsWith('.sql') && !FILENAME.test(name));
  const files = [];
  for (const name of names) {
    const sql = await readFile(path.join(dir, name), 'utf8');
    files.push({ ...inspectMigration(name, sql), filePath: path.join(dir, name), sql });
  }
  return { files, ignored: rejected };
}

export function buildPlan({ files, ledgerRows, allowDestructive = false }) {
  const recorded = new Map(ledgerRows.map((row) => [row.name, row]));
  const pending = [];
  const blocked = [];
  const applied = [];
  const modified = [];
  const orphans = [];

  for (const file of files) {
    const prior = recorded.get(file.name);
    if (prior) {
      recorded.delete(file.name);
      if (prior.checksum === file.checksum) applied.push(file.name);
      else modified.push({ name: file.name, ledgerChecksum: prior.checksum, fileChecksum: file.checksum });
      continue;
    }
    const risky = [...file.destructive, ...file.mutating];
    if (risky.length && !allowDestructive) {
      blocked.push({ name: file.name, reasons: risky });
      continue;
    }
    pending.push(file);
  }
  for (const [name, row] of recorded) orphans.push({ name, appliedAt: row.applied_at });

  return { pending, blocked, applied, modified, orphans };
}

export async function ensureLedger(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${LEDGER_TABLE} (
      name TEXT PRIMARY KEY,
      checksum TEXT NOT NULL,
      mode TEXT NOT NULL CHECK (mode IN ('applied', 'adopted')),
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}

export async function readLedger(pool) {
  const { rows } = await pool.query(
    `SELECT name, checksum, mode, applied_at FROM ${LEDGER_TABLE} ORDER BY name`,
  );
  return rows;
}

async function record(pool, name, digest, mode) {
  await pool.query(
    `INSERT INTO ${LEDGER_TABLE} (name, checksum, mode) VALUES ($1, $2, $3)
     ON CONFLICT (name) DO UPDATE SET checksum = EXCLUDED.checksum, mode = EXCLUDED.mode, applied_at = now()`,
    [name, digest, mode],
  );
}

export async function runMigrations({ pool, dir, mode = 'plan', allowDestructive = false, log = () => {} }) {
  const { files, ignored } = await discoverMigrations(dir);
  if (mode === 'plan') {
    let ledgerRows = [];
    try {
      ledgerRows = await readLedger(pool);
    } catch (error) {
      // 42P07 = undefined_table: the ledger has not been created yet, so every
      // file is genuinely pending. Any other failure is real and must surface.
      if (error.code !== '42P07') throw error;
    }
    return { mode, ignored, ...buildPlan({ files, ledgerRows, allowDestructive }) };
  }

  await ensureLedger(pool);
  const plan = buildPlan({ files, ledgerRows: await readLedger(pool), allowDestructive });
  const results = [];

  for (const file of plan.pending) {
    if (mode === 'adopt') {
      await record(pool, file.name, file.checksum, 'adopted');
      results.push({ name: file.name, status: 'adopted' });
      log(`adopted ${file.name} (recorded without executing)`);
      continue;
    }
    const client = await pool.connect();
    const body = transactionalBody(file.sql);
    try {
      await client.query('BEGIN');
      await client.query(body);
      await client.query('COMMIT');
      await record(pool, file.name, file.checksum, 'applied');
      results.push({ name: file.name, status: 'applied', nonIdempotent: file.nonIdempotent });
      log(`applied ${file.name}`);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      results.push({ name: file.name, status: 'failed', error: String(error.message || error) });
      log(`FAILED ${file.name}: ${String(error.message || error)}`);
      throw new Error(`${file.name} failed; migrations after it were not attempted`);
    } finally {
      client.release();
    }
  }

  return { mode, ignored, results, ...plan };
}

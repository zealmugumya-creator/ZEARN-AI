/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * CLI for the migration runner.
 *
 *   npm run db:migrate                 plan only — reads, writes nothing
 *   npm run db:migrate -- apply        needs --yes
 *   npm run db:migrate -- adopt        records already-run files without executing
 *
 * Applying against production requires ZEARN_ALLOW_PROD_MIGRATION=1 as well as
 * --yes, because a deploy push is not the same decision as a schema change.
 */

import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPool, closePool, query } from './db.js';
import { compareDatabaseSchema } from './databaseSchemaAudit.js';
import { runMigrations } from './migrations.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(here, '../services/database/migrations');

const [command = 'plan', ...flags] = process.argv.slice(2);
if (!['plan', 'apply', 'adopt'].includes(command)) {
  console.error(`unknown command "${command}" — use plan, apply or adopt`);
  process.exitCode = 2;
  process.exit();
}

const wantsWrite = command === 'apply' || command === 'adopt';
if (wantsWrite && !flags.includes('--yes')) {
  console.error(`refusing to ${command} without --yes`);
  process.exitCode = 2;
  process.exit();
}
if (wantsWrite && process.env.NODE_ENV === 'production' && process.env.ZEARN_ALLOW_PROD_MIGRATION !== '1') {
  console.error('refusing to change schema in production without ZEARN_ALLOW_PROD_MIGRATION=1');
  process.exitCode = 2;
  process.exit();
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set — no database to inspect');
  process.exitCode = 2;
  process.exit();
}

let schemaAudit = { skipped: true };
try {
  const pool = getPool();
  const [tables, columns, indexes] = await Promise.all([
    query(`SELECT table_name FROM information_schema.tables
           WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'`),
    query(`SELECT table_name, column_name FROM information_schema.columns
           WHERE table_schema = current_schema()`),
    query(`SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()`),
  ]);
  schemaAudit = compareDatabaseSchema({ tables: tables.rows, columns: columns.rows, indexes: indexes.rows });

  const result = await runMigrations({
    pool,
    dir: MIGRATIONS_DIR,
    mode: command,
    allowDestructive: flags.includes('--allow-destructive'),
    log: (line) => console.error(line),
  });
  console.log(JSON.stringify({ command, database: 'reachable', schemaAudit, ...result }, null, 2));
  if (result.blocked.length) process.exitCode = 1;
  if (!schemaAudit.ok && command === 'plan') process.exitCode = 1;
} catch (error) {
  console.error(JSON.stringify({
    command,
    database: 'unreachable',
    error: String(error.message || error),
    note: 'DATABASE_URL is intentionally not displayed.',
  }, null, 2));
  process.exitCode = 2;
} finally {
  await closePool().catch(() => {});
}

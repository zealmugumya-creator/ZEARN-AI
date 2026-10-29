/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import 'dotenv/config';
import { closePool, query } from './db.js';
import { compareDatabaseSchema } from './databaseSchemaAudit.js';

try {
  const [tables, columns, indexes] = await Promise.all([
    query(`SELECT table_name FROM information_schema.tables
           WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'`),
    query(`SELECT table_name, column_name FROM information_schema.columns
           WHERE table_schema = current_schema()`),
    query(`SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()`),
  ]);
  const result = compareDatabaseSchema({
    tables: tables.rows,
    columns: columns.rows,
    indexes: indexes.rows,
  });
  console.log(JSON.stringify({ databaseReachable: true, ...result }, null, 2));
  if (!result.ok) process.exitCode = 1;
} catch {
  console.error(JSON.stringify({
    databaseReachable: false,
    error: 'Could not inspect the configured PostgreSQL database. Confirm DATABASE_URL is set and reachable; its value is intentionally not displayed.',
  }, null, 2));
  process.exitCode = 2;
} finally {
  await closePool().catch(() => {});
}

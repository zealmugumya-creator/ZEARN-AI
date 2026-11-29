/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareDatabaseSchema, REQUIRED_DATABASE_SCHEMA } from '../databaseSchemaAudit.js';

test('reports missing conversation tables, columns, and indexes precisely', () => {
  const result = compareDatabaseSchema();
  assert.equal(result.ok, false);
  assert.deepEqual(result.missingTables, REQUIRED_DATABASE_SCHEMA.tables);
  assert.deepEqual(result.missingColumns.conversations, REQUIRED_DATABASE_SCHEMA.columns.conversations);
  assert.deepEqual(result.missingIndexes, REQUIRED_DATABASE_SCHEMA.indexes);
});

test('accepts a complete schema inventory', () => {
  const tables = REQUIRED_DATABASE_SCHEMA.tables.map((table_name) => ({ table_name }));
  const columns = Object.entries(REQUIRED_DATABASE_SCHEMA.columns).flatMap(([table_name, names]) =>
    names.map((column_name) => ({ table_name, column_name }))
  );
  const indexes = REQUIRED_DATABASE_SCHEMA.indexes.map((indexname) => ({ indexname }));

  assert.deepEqual(compareDatabaseSchema({ tables, columns, indexes }), {
    ok: true,
    missingTables: [],
    missingColumns: {},
    missingIndexes: [],
  });
});

test('does not consider columns in a different table to satisfy a requirement', () => {
  const result = compareDatabaseSchema({
    tables: [{ table_name: 'conversations' }],
    columns: [{ table_name: 'wrong_table', column_name: 'session_id' }],
  });
  assert.ok(result.missingColumns.conversations.includes('session_id'));
});

test('checked-in knowledge schemas match the loader constraint rather than the obsolete prefix index', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  for (const file of ['../../services/database/schema.sql', '../../services/database/schema_v4.sql']) {
    const sql = await readFile(path.resolve(testDir, file), 'utf8');
    assert.match(sql, /CONSTRAINT\s+knowledge_fact_unique\s+UNIQUE\s*\(fact\)/i);
    assert.doesNotMatch(sql, /CREATE\s+UNIQUE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_knowledge_fact\s+ON\s+knowledge\s*\(\s*SUBSTRING\s*\(\s*fact/i);
  }
});

test('chat-turn migration is additive and does not contain destructive cleanup', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const sql = await readFile(path.resolve(testDir, '../../services/database/migrations/20261006_001_conversation_turn_ledger.sql'), 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.chat_turns/i);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS request_id TEXT/i);
  assert.doesNotMatch(sql, /\bDELETE\s+FROM\b|\bDROP\s+(TABLE|INDEX|COLUMN)\b|\bTRUNCATE\b/i);
});

test('model provenance migration adds a defaulted JSONB column without destructive cleanup', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const sql = await readFile(path.resolve(testDir, '../../services/database/migrations/20261013_001_ai_model_provenance.sql'), 'utf8');
  assert.match(sql, /ALTER TABLE public\.chat_turns\s+ADD COLUMN IF NOT EXISTS model_calls JSONB NOT NULL DEFAULT '\[\]'::jsonb/i);
  assert.doesNotMatch(sql, /\bDELETE\s+FROM\b|\bDROP\s+(TABLE|INDEX|COLUMN)\b|\bTRUNCATE\b/i);
});

test('project migration preserves existing conversations and uses an owner-scoped project key', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const sql = await readFile(path.resolve(testDir, '../../services/database/migrations/20261007_001_projects.sql'), 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.zearn_projects/i);
  assert.match(sql, /owner_key TEXT NOT NULL/i);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS project_id TEXT/i);
  assert.match(sql, /ON DELETE SET NULL/i);
  assert.doesNotMatch(sql, /\bDELETE\s+FROM\b|\bDROP\s+(TABLE|INDEX|COLUMN)\b|\bTRUNCATE\b/i);
});

test('project-task migration is additive and constrains task state', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const sql = await readFile(path.resolve(testDir, '../../services/database/migrations/20261007_002_project_tasks.sql'), 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.zearn_tasks/i);
  assert.match(sql, /status IN \('todo', 'in_progress', 'blocked', 'done'\)/i);
  assert.match(sql, /priority IN \('low', 'normal', 'high'\)/i);
  assert.match(sql, /ON DELETE CASCADE/i);
  assert.doesNotMatch(sql, /\bDELETE\s+FROM\b|\bDROP\s+(TABLE|INDEX|COLUMN)\b|\bTRUNCATE\b/i);
});

test('project-artifact migration is additive, private-by-owner, and size-bounded', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const sql = await readFile(path.resolve(testDir, '../../services/database/migrations/20261007_003_project_artifacts.sql'), 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.zearn_artifacts/i);
  assert.match(sql, /owner_key TEXT NOT NULL/i);
  assert.match(sql, /content BYTEA NOT NULL/i);
  assert.match(sql, /size_bytes BETWEEN 1 AND 6291456/i);
  assert.match(sql, /ON DELETE SET NULL/i);
  assert.doesNotMatch(sql, /\bDELETE\s+FROM\b|\bDROP\s+(TABLE|INDEX|COLUMN)\b|\bTRUNCATE\b/i);
});

test('platform file-intelligence migration is additive, owner-linked, bounded and private', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const sql = await readFile(path.resolve(testDir, '../../services/database/migrations/20261104_001_platform_file_intelligence.sql'), 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.zearn_files/i);
  assert.match(sql, /UNIQUE \(owner_key, sha256\)/i);
  assert.match(sql, /octet_length\(content\) = size_bytes/i);
  assert.match(sql, /FOREIGN KEY \(file_id, owner_key\)/i);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/i);
  assert.match(sql, /REVOKE ALL PRIVILEGES/i);
  assert.doesNotMatch(sql, /\bDELETE\s+FROM\b|\bDROP\s+(TABLE|INDEX|COLUMN)\b|\bTRUNCATE\b/i);
});

test('project-run migration persists bounded owner-scoped lifecycle and checkpoint data additively', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const sql = await readFile(path.resolve(testDir, '../../services/database/migrations/20261013_002_project_runs.sql'), 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.zearn_project_runs/i);
  assert.match(sql, /owner_key TEXT NOT NULL/i);
  assert.match(sql, /specification JSONB NOT NULL/i);
  assert.match(sql, /runtime_profile JSONB NOT NULL/i);
  assert.match(sql, /checkpoint JSONB NOT NULL/i);
  assert.match(sql, /version INTEGER NOT NULL DEFAULT 1/i);
  assert.match(sql, /idx_zearn_project_runs_owner_project_created/i);
  assert.doesNotMatch(sql, /\bDELETE\s+FROM\b|\bDROP\s+(TABLE|INDEX|COLUMN)\b|\bTRUNCATE\b/i);
});

test('project-run lease migration adds a bounded restart-recovery index without deleting run history', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const sql = await readFile(path.resolve(testDir, '../../services/database/migrations/20261013_003_project_run_leases.sql'), 'utf8');
  assert.match(sql, /ADD COLUMN IF NOT EXISTS lease_expires_at TIMESTAMPTZ/i);
  assert.match(sql, /WHERE status = 'running' AND lease_expires_at IS NULL/i);
  assert.match(sql, /INTERVAL '10 minutes'/i);
  assert.match(sql, /idx_zearn_project_runs_lease_expiry/i);
  assert.doesNotMatch(sql, /\bDELETE\s+FROM\b|\bDROP\s+(TABLE|INDEX|COLUMN)\b|\bTRUNCATE\b/i);
});

test('runtime knowledge cleanup keeps the newest exact duplicate, not shared-prefix facts', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const source = await readFile(path.resolve(testDir, '../knowledgeLoader.js'), 'utf8');
  assert.match(source, /DELETE FROM knowledge a USING knowledge b\s+WHERE a\.id < b\.id AND a\.fact = b\.fact/is);
  assert.match(source, /do not deduplicate by a truncated prefix/i);
});

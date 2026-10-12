/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { recordCuriosityAttempt } from '../curiosityPersistence.js';

const testDir = path.dirname(fileURLToPath(import.meta.url));

test('curiosity attempts persist outcome, evidence links, and errors even when no facts were learned', async () => {
  let captured;
  await recordCuriosityAttempt(async (sql, params) => { captured = { sql, params }; }, {
    question: 'Why did learning return no facts?',
    factsLearned: 0,
    sources: [{ url: 'https://docs.example.test/evidence' }],
    status: 'model_empty',
    error: 'Research model returned no extraction.',
  });

  assert.match(captured.sql, /INSERT INTO curiosity_log .*status, error_message/s);
  assert.deepEqual(captured.params, [
    'Why did learning return no facts?', '', 0,
    'https://docs.example.test/evidence', 'model_empty', 'Research model returned no extraction.',
  ]);
});

test('operational migration repairs old curiosity and crawl-cache schemas and creates artifact storage', async () => {
  const migration = await readFile(path.resolve(testDir, '../../services/database/migrations/20261009_004_curiosity_crawl_artifact_repair.sql'), 'utf8');
  assert.match(migration, /ALTER TABLE public\.curiosity_log ADD COLUMN IF NOT EXISTS source/i);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS status/i);
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS idx_crawl_cache_url_unique/i);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.zearn_artifacts/i);
  assert.match(migration, /content BYTEA NOT NULL/i);
});

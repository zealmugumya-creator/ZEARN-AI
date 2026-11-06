/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * /api/brain/state used to return fixed claims (alive, self-aware, maximum learning drive, a stale file
 * count) and a personal phone number. It now reports counts only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('the brain state endpoint reports computed counts only, with no claims or phone numbers', async () => {
  const src = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  const start = src.indexOf("app.get('/api/brain/state'");
  const end = src.indexOf('// Agent build endpoint', start);
  assert.ok(start > 0 && end > start, 'handler found');
  const body = src.slice(start, end);
  assert.doesNotMatch(body, /ALIVE_AND_LEARNING|self_awareness|learning_drive|curiosity_level|web_roaming/);
  assert.doesNotMatch(body, /\+\d{9,}|\b\d{10,}\b/);
  assert.doesNotMatch(body, /knowledge_files:\s*\d+|avatar_atoms/);
  assert.match(body, /facts_in_memory/);
});

test('no phone number is hard-coded anywhere in the server source', async () => {
  const src = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /\+256\d{6,}/);
});

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { recordCuriosityAttempt } from '../curiosityPersistence.js';
import { collectCuriositySources, requestCuriosityRun } from '../curiosityEngine.js';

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

test('admin research request queues its topic and invokes the bounded cycle immediately', async () => {
  const callAI = async () => ({ response: '' });
  let startedWith;
  const result = requestCuriosityRun(callAI, 'ZEARN immediate trigger contract test', (provider) => {
    startedWith = provider;
  });

  assert.equal(result.accepted, true);
  assert.equal(result.started, true);
  assert.equal(result.status, 'started');
  assert.equal(result.research.queued, true);
  assert.equal(startedWith, callAI);
});

test('admin research request rejects invalid topic shapes without scheduling work', () => {
  let calls = 0;
  const startRun = () => { calls++; };
  assert.equal(requestCuriosityRun(async () => {}, 42, startRun).status, 'invalid_topic');
  assert.equal(requestCuriosityRun(async () => {}, ' x ', startRun).status, 'invalid_topic');
  assert.equal(calls, 0);
});

test('admin research can start the model-free path without a configured model function', async () => {
  let startedWith = 'not-started';
  const result = requestCuriosityRun(null, '', (provider) => { startedWith = provider; });
  assert.equal(result.accepted, true);
  assert.equal(result.started, true);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(startedWith, null);
});

test('learning workflow forwards the topic, keeps the admin token in a header, and reports measured status', async () => {
  const workflow = await readFile(path.resolve(testDir, '../../.github/workflows/zearn-learn.yml'), 'utf8');
  assert.match(workflow, /REQUESTED_TOPIC:\s*\$\{\{ github\.event\.inputs\.topic/);
  assert.match(workflow, /json\.dumps\(\{"topic": os\.environ\["TOPIC"\]\}\)/);
  assert.match(workflow, /x-admin-token: \$ZEARN_ADMIN_TOKEN/);
  assert.doesNotMatch(workflow, /json\.dumps\(\{[^\n]*ADMIN_TOKEN/);
  assert.doesNotMatch(workflow, /self_sufficiency_score/);

  const index = await readFile(path.resolve(testDir, '../index.js'), 'utf8');
  assert.match(index, /knowledge: \{ fact_count: facts, score: null, score_status: 'not_measured' \}/);
  assert.match(index, /routing_domains: Object\.keys\(KNOWLEDGE_DOMAINS\)\.length/);
  assert.match(index, /reasoning_modes: Object\.keys\(REASONING_MODES\)\.length/);
  assert.doesNotMatch(index, /self_sufficiency_score: \{ score: Math\.min\(100, Math\.round\(facts \/ 200\)\)/);
});

test('curiosity falls back to cited scholarly abstracts when public search returns no evidence', async () => {
  let openAlexCalls = 0;
  const collected = await collectCuriositySources('latest AI reasoning research', {
    searchWeb: async () => ({ results: [], diagnostics: { instant_answer: 'no_answer', html_search: 'http_202_server_error' } }),
    searchWikipediaWithDiagnostics: async () => ({ result: null, diagnostics: { wikipedia_search: 'no_results' } }),
    searchOpenAlex: async () => {
      openAlexCalls++;
      return { diagnostic: 'results', results: [{
        title: 'A study of reasoning systems', publicationYear: 2025,
        url: 'https://doi.org/10.1000/reasoning', abstract: 'This abstract contains direct scholarly evidence about reasoning systems and their measured performance.',
      }] };
    },
  });
  assert.equal(openAlexCalls, 1);
  assert.equal(collected.sources.length, 1);
  assert.equal(collected.sources[0].url, 'https://doi.org/10.1000/reasoning');
  assert.match(collected.sources[0].text, /published 2025/);
  assert.equal(collected.diagnostics.openalex, 'results');
});

test('curiosity does not use scholarly fallback when web evidence is already available', async () => {
  let openAlexCalls = 0;
  const collected = await collectCuriositySources('a research question', {
    searchWeb: async () => ({ results: [{ title: 'A public source', snippet: 'Evidence snippet', url: 'https://docs.example.org/page' }] }),
    searchWikipediaWithDiagnostics: async () => ({ result: null, diagnostics: {} }),
    searchOpenAlex: async () => { openAlexCalls++; return { results: [] }; },
  });
  assert.equal(openAlexCalls, 0);
  assert.equal(collected.sources.length, 1);
  assert.equal(collected.sources[0].url, 'https://docs.example.org/page');
});

test('operational migration repairs old curiosity and crawl-cache schemas and creates artifact storage', async () => {
  const migration = await readFile(path.resolve(testDir, '../../services/database/migrations/20261009_004_curiosity_crawl_artifact_repair.sql'), 'utf8');
  assert.match(migration, /ALTER TABLE public\.curiosity_log ADD COLUMN IF NOT EXISTS source/i);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS status/i);
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS idx_crawl_cache_url_unique/i);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.zearn_artifacts/i);
  assert.match(migration, /content BYTEA NOT NULL/i);
});

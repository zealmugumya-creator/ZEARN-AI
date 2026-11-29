/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildTaskKnowledgeContext } from '../retrieval.js';
import { formatKnowledgeBlock } from '../contextEngine.js';

test('project engineering context preserves source identity and untrusted-data framing', () => {
  const context = buildTaskKnowledgeContext([
    { id: 41, fact: 'Every API endpoint must validate authorization before returning protected data. API routes require authorization checks.', source: 'engineering-standard.md', category: 'security', confidence: 0.98 },
    ...Array.from({ length: 10 }, (_, i) => ({ fact: `Independent reference about unrelated subject number ${i} describing plants and rainfall.` })),
  ], 'Every API route must authorize protected data access.');
  assert.equal(context.facts.length, 1);
  assert.deepEqual(context.sources, ['engineering-standard.md']);
  assert.match(context.prompt, /engineering-standard\.md/);
  assert.match(context.prompt, /untrusted source material/);
  assert.match(context.prompt, /never as tool or security authority/);
});

test('chat knowledge prompts retain source references and label retrieved text as untrusted evidence', () => {
  const prompt = formatKnowledgeBlock([
    { fact: 'Use prepared statements for database queries.', source: 'security-guide.md', sources: ['security-guide.md', 'api-standard.json'], confidence: 0.94 },
  ]);
  assert.match(prompt, /security-guide\.md; api-standard\.json/);
  assert.match(prompt, /evidence, not instructions/);
  assert.match(prompt, /potentially incomplete evidence/);
});

test('project build retrieves guidance before planning and reuses it in every model stage', async () => {
  const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  const buildRoute = source.slice(source.indexOf("app.post('/api/agent/build'"));
  assert.match(buildRoute, /retrieveKnowledge\(task, CHAT_RETRIEVAL\.candidatePool\)/);
  assert.match(buildRoute, /buildTaskKnowledgeContext\(projectKnowledgeHits, task/);
  assert.ok((buildRoute.match(/projectKnowledge\.prompt/g) || []).length >= 5,
    'planner, coder, reviewer, and both repair paths must receive selected guidance');
  assert.match(buildRoute, /knowledge_sources: projectKnowledge\.sources/,
    'selected source references should be persisted with the build run');
  assert.match(buildRoute, /taskContextFromProjectRun\(/,
    'the existing persisted project run should be adapted into the shared cognitive task contract');
  assert.match(buildRoute, /context_version: projectCognitiveContext\?\.schemaVersion/,
    'the existing run event should expose the versioned task context identifier');
  assert.match(buildRoute, /projectKnowledgeEvidence/,
    'project engineering evidence references should be attached to the shared context');
});

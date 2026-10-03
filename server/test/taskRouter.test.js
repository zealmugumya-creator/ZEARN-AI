/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyTask, getConfiguredModel, getPrimaryProvider, getOpenRouterPlugins, getOfficeGuidance, buildOfficeReviewPrompt } from '../taskRouter.js';
import { parseEvaluationResult } from '../contextEngine.js';

test('classifies task intents without treating generic requests as coding', () => {
  assert.equal(classifyTask('hello'), 'general');
  assert.equal(classifyTask('debug this Python stack trace'), 'coding');
  assert.equal(classifyTask('calculate the probability'), 'math');
  assert.equal(classifyTask('find recent sources about solar power'), 'research');
  assert.equal(classifyTask('what is in this screenshot'), 'vision');
  assert.equal(classifyTask('please help', { image: 'base64' }), 'vision');
  assert.equal(classifyTask('make a workbook and formulas'), 'spreadsheet');
  assert.equal(classifyTask('prepare a pitch deck'), 'presentation');
  assert.equal(classifyTask('write a formal letter'), 'document');
  assert.equal(classifyTask('build me a web app'), 'coding');
  assert.equal(classifyTask('refactor the login module'), 'coding');
  assert.equal(classifyTask('a presentation', { taskType: 'coding' }), 'coding');
});

test('selects a task-specific configured model, then provider default', () => {
  const env = { OPENROUTER_MODEL: 'provider-default', OPENROUTER_MODEL_CODING: 'coding-model' };
  assert.equal(getConfiguredModel('openrouter', 'coding', env), 'coding-model');
  assert.equal(getConfiguredModel('openrouter', 'general', env), 'provider-default');
  assert.equal(getConfiguredModel('unknown', 'general', {}), null);
  assert.equal(getConfiguredModel('openrouter', 'coding', { OPENROUTER_AUTO_ROUTING: 'true' }), 'openrouter/auto');
});

test('selects only explicitly allowed primary providers', () => {
  assert.equal(getPrimaryProvider('coding', { AI_PRIMARY_PROVIDER_CODING: 'openrouter' }), 'openrouter');
  assert.equal(getPrimaryProvider('coding', { AI_PRIMARY_PROVIDER_CODING: 'not-a-provider' }), null);
});

test('constrains OpenRouter auto-routing and validates cost tier', () => {
  const plugins = getOpenRouterPlugins('openrouter/auto', 'coding', { OPENROUTER_COST_TIER_CODING: 'unknown' });
  assert.equal(plugins[0].id, 'auto-router');
  assert.equal(plugins[0].cost_tier, 'high');
  assert.ok(plugins[0].allowed_models.some(model => model.startsWith('qwen/')));
  assert.ok(plugins[0].allowed_models.includes('moonshotai/*'));
  assert.ok(plugins[0].allowed_models.includes('google/gemma*'));
  assert.ok(!plugins[0].allowed_models.some(model => model.startsWith('anthropic/')));
  assert.deepEqual(getOpenRouterPlugins('provider/model', 'coding'), []);
});

test('formats office output guidance for workbook and slide generation', () => {
  assert.match(getOfficeGuidance('xlsx'), /Excel-compatible formulas/);
  assert.match(getOfficeGuidance('pptx'), /Speaker note/);
  assert.match(getOfficeGuidance('pdf'), /Do not fabricate/);
  assert.match(buildOfficeReviewPrompt('Revenue table', 'xlsx', 'create a sales workbook'), /USER REQUEST:[\s\S]*create a sales workbook/);
  assert.match(buildOfficeReviewPrompt('## Slide 1', 'pptx'), /coherent story/);
});

test('only treats a reviewer response beginning with APPROVED as approved', () => {
  assert.equal(parseEvaluationResult('APPROVED\n').approved, true);
  assert.equal(parseEvaluationResult('CRITIQUE: missing validation\nIMPROVED: const status = "APPROVED";').approved, false);
});

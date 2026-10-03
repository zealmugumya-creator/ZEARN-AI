/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyTask, getConfiguredModel } from '../taskRouter.js';

test('classifies task intents without treating generic requests as coding', () => {
  assert.equal(classifyTask('hello'), 'general');
  assert.equal(classifyTask('debug this Python stack trace'), 'coding');
  assert.equal(classifyTask('calculate the probability'), 'math');
  assert.equal(classifyTask('find recent sources about solar power'), 'research');
  assert.equal(classifyTask('what is in this screenshot'), 'vision');
  assert.equal(classifyTask('please help', { image: 'base64' }), 'vision');
});

test('selects a task-specific configured model, then provider default', () => {
  const env = { OPENROUTER_MODEL: 'provider-default', OPENROUTER_MODEL_CODING: 'coding-model' };
  assert.equal(getConfiguredModel('openrouter', 'coding', env), 'coding-model');
  assert.equal(getConfiguredModel('openrouter', 'general', env), 'provider-default');
  assert.equal(getConfiguredModel('unknown', 'general', {}), null);
});

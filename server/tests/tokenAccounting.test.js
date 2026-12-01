/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearTokenCountCache, countTokens, estimateLocalTokens, getModelTokenConfig,
  registerTokenCounter,
} from '../tokenAccounting.js';
import { callAI } from '../aiProviders.js';

test('fallback token estimate handles empty, prose, code, and unicode', () => {
  assert.equal(estimateLocalTokens(''), 0);
  assert.ok(estimateLocalTokens('Short English words.') > 0);
  assert.ok(estimateLocalTokens('const value = foo_bar(123);') >= 8);
  assert.ok(estimateLocalTokens('こんにちは世界') > 1);
});

test('model configuration provides conservative fallback and specific limits', () => {
  const fallback = getModelTokenConfig('unknown/vendor-model');
  const mistral = getModelTokenConfig('mistral/mistral-small-latest');
  assert.equal(fallback.contextWindow, 32768);
  assert.ok(fallback.inputBudgetTokens + fallback.maxOutputTokens + fallback.reservedTokens <= fallback.contextWindow);
  assert.equal(mistral.contextWindow, 32000);
});

test('provider count is cached, with local fallback if provider counter fails', async () => {
  clearTokenCountCache();
  let calls = 0;
  registerTokenCounter('test-provider', async input => { calls++; return input.text.length + 3; });
  const a = await countTokens('hello', 'model-x', { provider: 'test-provider' });
  const b = await countTokens('hello', 'model-x', { provider: 'test-provider' });
  assert.equal(a.tokens, 8);
  assert.equal(a.method, 'provider');
  assert.equal(b.cached, true);
  assert.equal(calls, 1);

  clearTokenCountCache();
  registerTokenCounter('offline-counter', async () => { throw new Error('offline'); });
  const fallback = await countTokens('hello', 'model-x', { provider: 'offline-counter' });
  assert.equal(fallback.method, 'local-estimator');
  assert.ok(fallback.tokens > 0);
});

test('oversize user message is rejected explicitly instead of silently truncated', async () => {
  let budgetLog;
  const question = 'word '.repeat(30000);
  const result = await callAI('system', question, [], { onlyProvider: 'local', onBudget: value => { budgetLog = value; } });
  assert.equal(result.provider, 'budget');
  assert.match(result.response, /too large/i);
  assert.ok(budgetLog.userTokens >= 30000);
  assert.equal(budgetLog.historyTurnsAfter, 0);
});

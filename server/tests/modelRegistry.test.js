/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODELS,
  getModelCatalog,
  isAvailable,
  normalizePolicy,
  normalizeTask,
  providerOrder,
  requiredEnvKeys,
  routeModels,
  selectModel,
} from '../modelRegistry.js';

const ALL = {
  GROQ_API_KEY: 'k',
  GEMINI_API_KEY: 'k',
  TOGETHER_API_KEY: 'k',
  MISTRAL_API_KEY: 'k',
  COHERE_API_KEY: 'k',
  OPENROUTER_API_KEY: 'k',
  OPENAI_API_KEY: 'k',
};

const providers = (env, options = {}) =>
  routeModels({ env, ...options }).map((m) => m.provider);

test('every model entry is complete and unique', () => {
  const ids = new Set();
  for (const m of MODELS) {
    assert.ok(m.id && m.provider && m.model && m.requiredEnv);
    assert.ok(Array.isArray(m.capabilities) && m.capabilities.length > 0);
    assert.ok(['free', 'low', 'medium', 'high'].includes(m.cost));
    assert.ok(m.quality >= 1 && m.quality <= 5);
    assert.ok(m.latency >= 1 && m.latency <= 5);
    assert.ok(!ids.has(m.id), `duplicate id ${m.id}`);
    ids.add(m.id);
  }
});

test('availability follows the required env key', () => {
  assert.equal(isAvailable(MODELS[0], {}), false);
  assert.equal(isAvailable(MODELS[0], { GROQ_API_KEY: 'k' }), true);
});

test('numbered keys count as configured', () => {
  const groq = MODELS.find((m) => m.provider === 'Groq');
  const gemini = MODELS.find((m) => m.provider === 'Gemini');

  assert.ok(requiredEnvKeys(groq).includes('GROQ_API_KEY_2'));
  assert.equal(isAvailable(groq, { GROQ_API_KEY_2: 'k' }), true);
  assert.equal(isAvailable(gemini, { GEMINI_API_KEY_1: 'k' }), true);
  assert.deepEqual(
    routeModels({ env: { GROQ_API_KEY_4: 'k' } }).map((m) => m.provider),
    ['Groq']
  );
});

test('unknown task and policy fall back instead of throwing', () => {
  assert.equal(normalizeTask('nonsense'), 'general');
  assert.equal(normalizePolicy('nonsense'), 'balanced');
  assert.deepEqual(
    providers({ GROQ_API_KEY: 'k' }, { task: 'nonsense', policy: 'nonsense' }),
    ['Groq']
  );
});

test('only configured providers are returned', () => {
  assert.deepEqual(providers({ GROQ_API_KEY: 'k', COHERE_API_KEY: 'k' }), ['Groq', 'Cohere']);
  assert.deepEqual(providers({}), []);
});

test('code task prefers code-capable models', () => {
  const order = providers(ALL, { task: 'code' });
  assert.equal(order[0], 'Groq');
  // Cohere advertises no code capability, so it must sort behind every
  // code-capable provider even though it is cheap-ish.
  assert.ok(order.indexOf('Cohere') > order.indexOf('Mistral'));
  assert.ok(order.indexOf('OpenRouter') > order.indexOf('Mistral'));
});

test('vision task selects Gemini first', () => {
  assert.equal(providers(ALL, { task: 'vision' })[0], 'Gemini');
  assert.equal(selectModel({ env: ALL, task: 'vision' }).provider, 'Gemini');
});

test('cheap policy puts free providers ahead of paid ones', () => {
  const order = providers(ALL, { policy: 'cheap' });
  const firstPaid = order.findIndex((p) => ['Mistral', 'Cohere', 'OpenAI'].includes(p));
  const lastFree = Math.max(...['Groq', 'Gemini', 'Together', 'OpenRouter'].map((p) => order.indexOf(p)));
  assert.ok(firstPaid > lastFree, `expected free tier first, got ${order.join(',')}`);
});

test('fast policy puts the lowest-latency provider first', () => {
  const order = providers(ALL, { policy: 'fast' });
  assert.equal(order[0], 'Groq');
  assert.equal(order.at(-1), 'Cohere');
});

test('best policy puts top quality first', () => {
  const order = providers(ALL, { policy: 'best' });
  assert.ok(['Groq', 'Gemini', 'OpenAI'].includes(order[0]));
  assert.equal(order.at(-1), 'OpenRouter');
});

test('exclude accepts provider names and model ids', () => {
  const withoutGroq = routeModels({ env: ALL, exclude: ['Groq'] });
  assert.ok(withoutGroq.every((m) => m.provider !== 'Groq'));

  const id = 'google/gemini-2.0-flash';
  const withoutGemini = routeModels({ env: ALL, exclude: [id] });
  assert.ok(withoutGemini.every((m) => m.id !== id));
});

test('providerOrder deduplicates provider names', () => {
  const order = providerOrder({ env: ALL });
  assert.equal(new Set(order).size, order.length);
  assert.equal(order.length, MODELS.length);
});

test('catalogue reports availability without leaking keys', () => {
  const catalog = getModelCatalog({ GROQ_API_KEY: 'k' });
  const groq = catalog.find((m) => m.provider === 'Groq');
  assert.equal(groq.available, true);
  assert.equal(catalog.find((m) => m.provider === 'Gemini').available, false);
  assert.ok(!JSON.stringify(catalog).includes('"k"'));
});

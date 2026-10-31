/** Copyright (C) 2026 Mugumya Zeal. All rights reserved. */

/** @test-environment node */
import test from 'node:test';
import assert from 'node:assert/strict';
import { callAI, getProviderStatus, getProviderConfigurationError, getUnsupportedCredentials } from '../aiProviders.js';

const providerEnvNames = [
  'LOCAL_LLM_URL', 'LOCAL_LLM_MODEL', 'LOCAL_LLM_KEY', 'LOCAL_VISION_MODEL',
  'CUSTOM_LLM_BASE_URL', 'CUSTOM_LLM_KEY', 'CUSTOM_LLM_MODEL', 'CUSTOM_LLM_MODEL_VISION',
  'OPENROUTER_API_KEY', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'GROK_API_KEY', 'XAI_API_KEY',
  'MISTRAL_API_KEY', 'TOGETHER_API_KEY', 'COHERE_API_KEY', 'GROQ_API_KEY',
  'GEMINI_API_KEY', 'AI_ROUTING_STRATEGY', 'CURSOR_API_KEY',
  ...Array.from({ length: 4 }, (_, i) => `GROQ_API_KEY_${i + 1}`),
  ...Array.from({ length: 7 }, (_, i) => `GEMINI_API_KEY_${i + 1}`),
];

async function withProviderEnv(values, run) {
  const previous = new Map(providerEnvNames.map(name => [name, process.env[name]]));
  for (const name of providerEnvNames) delete process.env[name];
  Object.assign(process.env, values);
  try { return await run(); }
  finally {
    for (const name of providerEnvNames) {
      if (previous.get(name) === undefined) delete process.env[name];
      else process.env[name] = previous.get(name);
    }
  }
}

test('missing model configuration is reported as setup guidance, not a generic builder failure', async () => {
  await withProviderEnv({}, async () => {
    const result = await callAI('System', 'A harmless connectivity check', [], { taskType: 'general' });
    assert.equal(result.provider, 'offline');
    assert.match(result.response, /none configured/i);
    assert.match(result.response, /No inference provider is configured on this backend/i);
    assert.match(result.response, /OPENROUTER_API_KEY/);
    assert.match(result.response, /localhost on Render is not your PC/i);

    const providers = getProviderStatus();
    assert.ok(providers.find(provider => provider.id === 'local' && !provider.configured));
    assert.ok(providers.find(provider => provider.id === 'openrouter' && !provider.configured));
    assert.ok(providers.find(provider => provider.id === 'groq' && !provider.configured && provider.requiredEnv.some(name => name.includes('GROQ_API_KEY'))));
  });
});

test('whitespace-only provider secrets are treated as absent', async () => {
  await withProviderEnv({ OPENROUTER_API_KEY: '   ', GROQ_API_KEY_1: '\t' }, async () => {
    const providers = getProviderStatus();
    assert.equal(providers.find(provider => provider.id === 'openrouter')?.configured, false);
    assert.equal(providers.find(provider => provider.id === 'groq')?.configured, false);
    const result = await callAI('System', 'A harmless connectivity check', [], { taskType: 'general' });
    assert.equal(result.provider, 'offline');
    assert.match(result.response, /No inference provider is configured/);
  });
});

test('configured provider diagnostics show required variable names but never values', async () => {
  const sentinel = 'test-secret-must-not-be-returned';
  await withProviderEnv({ OPENROUTER_API_KEY: sentinel }, async () => {
    const provider = getProviderStatus().find(item => item.id === 'openrouter');
    assert.equal(provider.configured, true);
    assert.deepEqual(provider.requiredEnv, ['OPENROUTER_API_KEY']);
    assert.equal(JSON.stringify(provider).includes(sentinel), false);
  });
});

test('provider diagnostics distinguish malformed endpoint and task-specific vision configuration', () => {
  assert.equal(getProviderConfigurationError('custom_llm', 'general', {
    CUSTOM_LLM_BASE_URL: 'not a url', CUSTOM_LLM_KEY: 'hidden',
  }), 'Endpoint URL is invalid.');
  assert.equal(getProviderConfigurationError('custom_llm', 'general', {
    CUSTOM_LLM_BASE_URL: 'https://user:password@example.test/v1',
  }), 'Endpoint must use HTTP(S) and must not contain credentials, query parameters, or a fragment.');
  assert.equal(getProviderConfigurationError('local', 'vision', {
    LOCAL_LLM_URL: 'http://127.0.0.1:11434/v1', NODE_ENV: 'test',
  }), null, 'the local vision adapter has an explicit moondream default');
  assert.equal(getProviderConfigurationError('groq', 'vision', {
    GROQ_API_KEY: 'hidden',
  }), 'Set GROQ_MODEL_VISION to a model that supports image input before testing vision.');
  assert.equal(getProviderConfigurationError('openrouter', 'general', {
    OPENROUTER_MODEL_GENERAL: 'safe/model:free',
  }), null);
});

test('provider defaults use the current Gemini Flash endpoint without calling a provider', async () => {
  await withProviderEnv({ GEMINI_API_KEY: 'synthetic-test-key' }, async () => {
    const provider = getProviderStatus().find(item => item.id === 'gemini');
    assert.equal(provider?.configured, true);
    assert.equal(provider?.model, 'gemini-3.6-flash');
  });
});

test('the xAI credential is accepted under either documented variable name', async () => {
  const sentinel = 'xai-secret-must-not-be-returned';
  for (const env of [{ XAI_API_KEY: sentinel }, { GROK_API_KEY: sentinel }]) {
    await withProviderEnv(env, async () => {
      const provider = getProviderStatus().find(item => item.id === 'grok');
      assert.equal(provider?.configured, true);
      assert.ok(provider.requiredEnv.includes('XAI_API_KEY'));
      assert.equal(JSON.stringify(provider).includes(sentinel), false);
    });
  }
});

test('a Cursor key is reported as detected but never routed as a chat provider', async () => {
  await withProviderEnv({}, async () => {
    assert.deepEqual(getUnsupportedCredentials(), []);
    assert.equal(getProviderStatus().some(item => item.id === 'cursor'), false);
  });
  const sentinel = 'cursor-secret-must-not-be-returned';
  await withProviderEnv({ CURSOR_API_KEY: sentinel }, async () => {
    const notes = getUnsupportedCredentials();
    assert.equal(notes.length, 1);
    assert.equal(notes[0].env, 'CURSOR_API_KEY');
    assert.equal(notes[0].configured, true);
    assert.equal(notes[0].usableForChat, false);
    assert.match(notes[0].reason, /not a standalone model-inference or chat-completions API/i);
    assert.equal(JSON.stringify(notes).includes(sentinel), false);
    assert.equal(getProviderStatus().some(item => item.id === 'cursor'), false);
  });
});

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { buildLocalModelHeaders, callAI, getSelectedModelForProvider } from '../aiProviders.js';

test('builds the required Cloudflare Access service-token headers for HTTPS only', () => {
  const headers = buildLocalModelHeaders({
    baseUrl: 'https://inference.example.com/v1',
    accessClientId: 'test-client-id',
    accessClientSecret: 'test-client-secret',
  });
  assert.equal(headers['CF-Access-Client-Id'], 'test-client-id');
  assert.equal(headers['CF-Access-Client-Secret'], 'test-client-secret');
  assert.equal(headers.Authorization, undefined);
  assert.throws(() => buildLocalModelHeaders({
    baseUrl: 'http://inference.example.com/v1',
    accessClientId: 'test-client-id',
    accessClientSecret: 'test-client-secret',
  }), /require an HTTPS LOCAL_LLM_URL/);
});

test('refuses incomplete Access credentials but keeps ordinary local Ollama auth compatible', () => {
  assert.throws(() => buildLocalModelHeaders({
    baseUrl: 'https://inference.example.com/v1',
    accessClientId: 'test-client-id',
  }), /requires both client ID and client secret/);
  assert.deepEqual(buildLocalModelHeaders({
    baseUrl: 'http://localhost:11434/v1',
    apiKey: 'local-key',
  }), { 'Content-Type': 'application/json', Authorization: 'Bearer local-key' });
});

test('records the model reported by a successful local OpenAI-compatible response', async () => {
  let submittedModel = null;
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      submittedModel = JSON.parse(body).model;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ model: 'resolved-local-model', choices: [{ message: { content: 'local answer' } }] }));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const envKeys = ['LOCAL_LLM_URL', 'LOCAL_LLM_MODEL', 'LOCAL_LLM_KEY', 'LOCAL_LLM_CF_ACCESS_CLIENT_ID', 'LOCAL_LLM_CF_ACCESS_CLIENT_SECRET'];
  const previous = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
  try {
    process.env.LOCAL_LLM_URL = `http://127.0.0.1:${server.address().port}/v1`;
    process.env.LOCAL_LLM_MODEL = 'requested-local-model';
    delete process.env.LOCAL_LLM_KEY;
    delete process.env.LOCAL_LLM_CF_ACCESS_CLIENT_ID;
    delete process.env.LOCAL_LLM_CF_ACCESS_CLIENT_SECRET;
    let actualModel = null;
    const result = await callAI('system', 'hello', [], {
      onlyProvider: 'local', taskType: 'general',
      onModelResolved: (model) => { actualModel = typeof model === 'string' ? model : null; },
    });
    assert.equal(result.response, 'local answer');
    assert.equal(submittedModel, 'requested-local-model');
    assert.equal(actualModel, 'resolved-local-model');
    assert.equal(getSelectedModelForProvider(result.provider), 'requested-local-model');
    assert.equal(getSelectedModelForProvider('offline'), null);
  } finally {
    for (const key of envKeys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test('aborting a local model request stops the request instead of falling through to cloud providers', async () => {
  let received;
  const receivedRequest = new Promise(resolve => { received = resolve; });
  const server = createServer((req, res) => {
    req.resume();
    req.on('end', () => received());
    res.on('close', () => {});
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const envKeys = ['LOCAL_LLM_URL', 'LOCAL_LLM_MODEL', 'LOCAL_LLM_KEY', 'LOCAL_LLM_CF_ACCESS_CLIENT_ID', 'LOCAL_LLM_CF_ACCESS_CLIENT_SECRET'];
  const previous = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
  const controller = new AbortController();
  try {
    process.env.LOCAL_LLM_URL = `http://127.0.0.1:${server.address().port}/v1`;
    process.env.LOCAL_LLM_MODEL = 'slow-local-model';
    delete process.env.LOCAL_LLM_KEY;
    delete process.env.LOCAL_LLM_CF_ACCESS_CLIENT_ID;
    delete process.env.LOCAL_LLM_CF_ACCESS_CLIENT_SECRET;
    const pending = callAI('system', 'hello', [], { onlyProvider: 'local', signal: controller.signal });
    await Promise.race([
      receivedRequest,
      new Promise((_, reject) => setTimeout(() => reject(new Error('Local mock server did not receive the model request')), 3000)),
    ]);
    controller.abort(new DOMException('cancel test', 'AbortError'));
    await assert.rejects(pending, error => error.name === 'AbortError');
  } finally {
    for (const key of envKeys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
    server.closeAllConnections?.();
    await new Promise(resolve => server.close(resolve));
  }
});

test('AI_LOCAL_ONLY blocks hosted text and vision inference when local inference is unavailable', async () => {
  const envKeys = [
    'AI_LOCAL_ONLY', 'LOCAL_LLM_URL', 'LOCAL_LLM_MODEL', 'LOCAL_LLM_KEY', 'LOCAL_VISION_MODEL',
    'LOCAL_LLM_CF_ACCESS_CLIENT_ID', 'LOCAL_LLM_CF_ACCESS_CLIENT_SECRET',
    'OPENAI_API_KEY', 'GEMINI_API_KEY', 'GROQ_API_KEY', 'GROQ_API_KEY_1', 'OPENROUTER_API_KEY',
    'TOGETHER_API_KEY', 'GROK_API_KEY', 'XAI_API_KEY', 'ANTHROPIC_API_KEY', 'MISTRAL_API_KEY', 'COHERE_API_KEY',
    'CUSTOM_LLM_BASE_URL', 'CUSTOM_LLM_KEY', 'CUSTOM_LLM_MODEL', 'CUSTOM_LLM_MODEL_VISION',
  ];
  const previous = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
  try {
    process.env.AI_LOCAL_ONLY = 'true';
    for (const key of envKeys.filter(key => key !== 'AI_LOCAL_ONLY')) delete process.env[key];
    process.env.OPENAI_API_KEY = 'test-key-that-must-not-be-used';

    const text = await callAI('system', 'private text');
    assert.equal(text.provider, 'offline');
    assert.match(text.response, /did not send this request to a hosted provider/);

    const vision = await callAI('system', 'describe this private image', [], {
      image: Buffer.from('synthetic-test-image').toString('base64'), imageMime: 'image/png',
    });
    assert.equal(vision.provider, 'offline');
    assert.match(vision.response, /image was not sent to a hosted provider/i);
  } finally {
    for (const key of envKeys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});

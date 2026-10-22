/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/** @test-environment node */
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createLocalModelGatewayServer } from '../localModelGateway.js';

const key = 'test-only-local-model-gateway-key-32bytes';

async function startServer(options) {
  const server = createLocalModelGatewayServer(options);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { server, url: `http://127.0.0.1:${server.address().port}` };
}

test('local model gateway requires a strong key and loopback-only Ollama URL', () => {
  assert.throws(() => createLocalModelGatewayServer({ key: 'short', upstreamUrl: 'http://127.0.0.1:11434/v1' }), /at least 32 bytes/);
  assert.throws(() => createLocalModelGatewayServer({ key, upstreamUrl: 'http://127.0.0.1:11434/v1', allowedModels: [] }), /non-empty comma-separated list/);
  for (const upstreamUrl of ['https://example.com/v1', 'http://192.168.1.10:11434/v1', 'http://user:pass@localhost:11434/v1']) {
    assert.throws(() => createLocalModelGatewayServer({ key, upstreamUrl }), /only to localhost or a loopback IP/);
  }
});

test('only the authenticated chat endpoint reaches Ollama and returns a bounded OpenAI-compatible answer', async t => {
  let forwarded;
  const { server, url } = await startServer({
    key,
    upstreamUrl: 'http://localhost:11434/v1',
    allowedModels: ['qwen2.5:7b'],
    fetchImpl: async (target, options) => {
      forwarded = { target, options, body: JSON.parse(options.body) };
      return new Response(JSON.stringify({ model: 'qwen-local', choices: [{ message: { role: 'assistant', content: 'A local answer' } }] }), { status: 200 });
    },
  });
  t.after(async () => { server.closeAllConnections?.(); await new Promise(resolve => server.close(resolve)); });

  const unauthorized = await fetch(`${url}/v1/chat/completions`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: 'qwen2.5:7b', messages: [{ role: 'user', content: 'private' }] }),
  });
  assert.equal(unauthorized.status, 401);
  const notFound = await fetch(`${url}/api/tags`, { headers: { authorization: `Bearer ${key}` } });
  assert.equal(notFound.status, 404);
  assert.equal(forwarded, undefined);

  const response = await fetch(`${url}/v1/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', origin: 'https://attacker.example' },
    body: JSON.stringify({
      model: 'qwen2.5:7b', temperature: 0.4, max_tokens: 99_999,
      messages: [{ role: 'system', content: 'system instruction' }, { role: 'user', content: 'hello' }],
    }),
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  assert.deepEqual(await response.json(), { model: 'qwen-local', choices: [{ message: { role: 'assistant', content: 'A local answer' } }] });
  assert.equal(forwarded.target, 'http://localhost:11434/v1/chat/completions');
  assert.deepEqual(forwarded.body, {
    model: 'qwen2.5:7b', messages: [{ role: 'system', content: 'system instruction' }, { role: 'user', content: 'hello' }],
    temperature: 0.4, max_tokens: 16_000, stream: false,
  });
  assert.equal(forwarded.options.redirect, 'error');
  assert.equal(forwarded.options.headers.Authorization, undefined);
});

test('rejects tools, remote image URLs, malformed JSON, and discloses no upstream errors', async t => {
  let calls = 0;
  const { server, url } = await startServer({
    key, upstreamUrl: 'http://127.0.0.1:11434/v1', allowedModels: ['m'],
    fetchImpl: async () => { calls++; throw new Error('secret upstream detail'); },
  });
  t.after(async () => { server.closeAllConnections?.(); await new Promise(resolve => server.close(resolve)); });
  const send = body => fetch(`${url}/v1/chat/completions`, {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body,
  });
  const unsafe = await send(JSON.stringify({ model: 'm', tools: [], messages: [{ role: 'user', content: 'x' }] }));
  assert.equal(unsafe.status, 400);
  const remoteImage = await send(JSON.stringify({ model: 'm', messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: 'https://example.com/image.png' } }] }] }));
  assert.equal(remoteImage.status, 400);
  const malformed = await send('{');
  assert.equal(malformed.status, 400);
  assert.equal(calls, 0);

  const valid = await send(JSON.stringify({ model: 'm', messages: [{ role: 'user', content: 'x' }] }));
  assert.equal(valid.status, 502);
  assert.equal((await valid.text()).includes('secret upstream detail'), false);
});

test('accepts inline images only and forwards them to the loopback model', async t => {
  let forwarded;
  const { server, url } = await startServer({
    key, upstreamUrl: 'http://127.0.0.1:11434/v1', allowedModels: ['llava'],
    fetchImpl: async (_target, options) => {
      forwarded = JSON.parse(options.body);
      return new Response(JSON.stringify({ choices: [{ message: { content: 'image understood' } }] }), { status: 200 });
    },
  });
  t.after(async () => { server.closeAllConnections?.(); await new Promise(resolve => server.close(resolve)); });
  const response = await fetch(`${url}/v1/chat/completions`, {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'llava', messages: [{ role: 'user', content: [
      { type: 'text', text: 'Describe this' }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,YWJj' } },
    ] }] }),
  });
  assert.equal(response.status, 200);
  assert.equal(forwarded.messages[0].content[1].image_url.url, 'data:image/jpeg;base64,YWJj');
});

test('default model allowlist includes the supported Qwen3-VL local vision model', async t => {
  let forwarded;
  const { server, url } = await startServer({
    key, upstreamUrl: 'http://127.0.0.1:11434/v1',
    fetchImpl: async (_target, options) => {
      forwarded = JSON.parse(options.body);
      return new Response(JSON.stringify({ choices: [{ message: { content: 'A scene with a red apple' } }] }), { status: 200 });
    },
  });
  t.after(async () => { server.closeAllConnections?.(); await new Promise(resolve => server.close(resolve)); });

  const response = await fetch(`${url}/v1/chat/completions`, {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'qwen3-vl:4b', messages: [{ role: 'user', content: 'Describe this image' }] }),
  });
  assert.equal(response.status, 200);
  assert.equal(forwarded.model, 'qwen3-vl:4b');
});

test('gateway rejects unapproved local model IDs and non-JSON requests before contacting Ollama', async t => {
  let calls = 0;
  const { server, url } = await startServer({
    key, upstreamUrl: 'http://127.0.0.1:11434/v1', allowedModels: ['qwen2.5:7b', 'llama3.2-vision'],
    fetchImpl: async () => { calls++; return new Response('{}'); },
  });
  t.after(async () => { server.closeAllConnections?.(); await new Promise(resolve => server.close(resolve)); });
  const body = JSON.stringify({ model: 'arbitrary-installed-model', messages: [{ role: 'user', content: 'x' }] });
  const blocked = await fetch(`${url}/v1/chat/completions`, {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body,
  });
  assert.equal(blocked.status, 403);
  assert.equal(calls, 0);
  const wrongType = await fetch(`${url}/v1/chat/completions`, {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'text/plain' }, body,
  });
  assert.equal(wrongType.status, 415);
  assert.equal(calls, 0);
});

test('gateway aborts timed-out upstream inference and returns no upstream error detail', async t => {
  let upstreamSignal;
  const { server, url } = await startServer({
    key,
    upstreamUrl: 'http://127.0.0.1:11434/v1',
    allowedModels: ['m'],
    requestTimeoutMs: 25,
    fetchImpl: (_target, options) => {
      upstreamSignal = options.signal;
      return new Promise((_resolve, reject) => {
        options.signal.addEventListener('abort', () => reject(new Error('private upstream timeout detail')), { once: true });
      });
    },
  });
  t.after(async () => { server.closeAllConnections?.(); await new Promise(resolve => server.close(resolve)); });

  const response = await fetch(`${url}/v1/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'm', messages: [{ role: 'user', content: 'x' }] }),
  });
  assert.equal(response.status, 502);
  assert.equal(upstreamSignal.aborted, true);
  assert.equal((await response.text()).includes('private upstream timeout detail'), false);
});

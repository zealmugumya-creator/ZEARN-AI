/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { callAI } from '../aiProviders.js';
import { normalizeVisionResponse } from '../visionResponse.js';
import { prepareVisionChat } from '../visionChat.js';

// Provider code logs progress lines ("cooldown 5min" etc.). On Node 20 the test runner's result
// messages share stdout with the test process, and a log line landing in the middle of one corrupts
// it ("Unable to deserialize cloned data" -> the whole file reported as failed). Silence app logs here.
console.log = () => {};
console.warn = () => {};

const visionEnvKeys = [
  'LOCAL_LLM_URL', 'LOCAL_VISION_MODEL', 'CUSTOM_LLM_BASE_URL',
  'CUSTOM_LLM_MODEL_VISION', 'CUSTOM_LLM_KEY', 'GEMINI_API_KEY',
  ...Array.from({ length: 7 }, (_, index) => `GEMINI_API_KEY_${index + 1}`),
  'GROQ_API_KEY', 'GROQ_API_KEY_1', 'GROQ_MODEL_VISION', 'GROK_API_KEY', 'XAI_API_KEY', 'ANTHROPIC_API_KEY',
  'OPENAI_API_KEY', 'OPENAI_MODEL_VISION', 'OPENROUTER_API_KEY', 'TOGETHER_API_KEY',
];

async function closeMockServer(server) {
  if (!server.listening) return;
  await new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
  });
}

async function withVisionEnv(overrides, run) {
  const previous = new Map(visionEnvKeys.map((key) => [key, process.env[key]]));
  for (const key of visionEnvKeys) delete process.env[key];
  Object.assign(process.env, overrides);
  try { return await run(); }
  finally {
    for (const key of visionEnvKeys) {
      const value = previous.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('real vision router sends image bytes and MIME to a compatible multimodal model', async () => {
  const image = `/9j/${'cGl4ZWwtZGF0YQ=='.repeat(12)}`;
  const mime = 'image/jpeg';
  const history = [
    { role: 'user', content: 'The person is called Zeal.' },
    { role: 'assistant', content: 'I can use that as user-provided context, not verified identity.' },
  ];
  let received;
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    received = { path: req.url, body: JSON.parse(Buffer.concat(chunks).toString('utf8')) };
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({
      scene_description: 'A red mug on a table.', confidence: 'high',
    }) } }] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();

  try {
    await withVisionEnv({
      CUSTOM_LLM_BASE_URL: `http://127.0.0.1:${port}/v1`,
      CUSTOM_LLM_MODEL_VISION: 'test/multimodal',
    }, async () => {
      const providerAttempts = [];
      const routed = await callAI('Answer about this image.', 'What is visible?', history, {
        image, imageMime: mime, taskType: 'vision', temperature: 0.2,
        onProviderAttempt: event => providerAttempts.push(event),
      });
      const result = normalizeVisionResponse(routed, 'analysis', '2026-10-12T00:00:00.000Z');
      assert.equal(result.parsed, true);
      assert.equal(result.scene_description, 'A red mug on a table.');
      assert.match(result.provider, /CompatibleLLM Vision/);
      assert.deepEqual(providerAttempts.map(event => event.outcome), ['started', 'succeeded']);
      assert.equal(providerAttempts[0].imageIncludedInAdapterRequest, true);
    });
  } finally {
    await closeMockServer(server);
  }

  assert.equal(received.path, '/v1/chat/completions');
  assert.deepEqual(received.body.messages.slice(1, -1), history);
  const userContent = received.body.messages.at(-1).content;
  assert.equal(userContent[0].text, 'What is visible?');
  assert.deepEqual(userContent[1], {
    type: 'image_url', image_url: { url: `data:${mime};base64,${image}` },
  });
});

test('Vision chat prepares recent context and direct natural-language instructions for multimodal requests', () => {
  const history = [
    { role: 'user', content: 'The man you see is called Zeal.' },
    { role: 'assistant', content: 'I can use that as context, but cannot verify identity from an image.' },
  ];
  const conversation = prepareVisionChat('Security Monitor', 'Do you recognize the man?', history);
  assert.deepEqual(conversation.history, history);
  assert.equal(conversation.question, 'Do you recognize the man?');
  assert.match(conversation.system, /Answer the latest question directly in natural language/);
  assert.match(conversation.system, /acknowledge any name the user supplied/);
  assert.doesNotMatch(conversation.system, /Return ONLY valid JSON/);
});

test('Cloudflare Workers AI vision uses its OpenAI-compatible multimodal image content format', async () => {
  const image = 'aGVsbG8taW1hZ2UtYnl0ZXM=';
  const previousFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: String(url), options, body: JSON.parse(options.body) };
    return new Response(JSON.stringify({
      model: '@cf/meta/llama-4-scout-17b-16e-instruct',
      choices: [{ message: { content: '{"scene_description":"A red circle on white."}' } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    await withVisionEnv({
      CUSTOM_LLM_BASE_URL: 'https://api.cloudflare.com/client/v4/accounts/test-account/ai/v1',
      CUSTOM_LLM_MODEL_VISION: '@cf/meta/llama-4-scout-17b-16e-instruct',
      CUSTOM_LLM_KEY: 'test-token',
    }, async () => {
      let actualModel;
      const result = await callAI('Describe the actual image.', 'What is shown?', [], {
        image, imageMime: 'image/png', taskType: 'vision',
        onModelResolved: model => { actualModel = model; },
      });
      assert.match(result.provider, /CompatibleLLM Vision/);
      assert.match(result.response, /red circle/);
      assert.equal(actualModel, '@cf/meta/llama-4-scout-17b-16e-instruct');
    });
  } finally {
    globalThis.fetch = previousFetch;
  }

  assert.equal(request.url, 'https://api.cloudflare.com/client/v4/accounts/test-account/ai/v1/chat/completions');
  assert.equal(request.options.headers.Authorization, 'Bearer test-token');
  assert.equal(request.body.model, '@cf/meta/llama-4-scout-17b-16e-instruct');
  assert.deepEqual(request.body.messages.at(-1).content, [
    { type: 'text', text: 'What is shown?' },
    { type: 'image_url', image_url: { url: `data:image/png;base64,${image}` } },
  ]);
});

test('configured OpenAI vision fallback sends the actual image and selected vision model', async () => {
  const image = 'c2FmZS1pbWFnZS1ieXRlcw==';
  const previousFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: String(url), options, body: JSON.parse(options.body) };
    return new Response(JSON.stringify({
      model: 'gpt-4o-mini-2026-01-01',
      choices: [{ message: { content: '{"scene_description":"A red circle on white."}' } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    await withVisionEnv({ OPENAI_API_KEY: 'test-openai-key', OPENAI_MODEL_VISION: 'gpt-4o-mini' }, async () => {
      let actualModel;
      const result = await callAI('Describe the actual image.', 'What is shown?', [], {
        image, imageMime: 'image/png', taskType: 'vision', onlyProvider: 'openai',
        onModelResolved: model => { actualModel = model; },
      });
      assert.match(result.provider, /OpenAI/);
      assert.match(result.response, /red circle/);
      assert.equal(actualModel, 'gpt-4o-mini-2026-01-01');
    });
  } finally {
    globalThis.fetch = previousFetch;
  }
  assert.equal(request.url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(request.options.headers.Authorization, 'Bearer test-openai-key');
  assert.equal(request.body.model, 'gpt-4o-mini');
  assert.deepEqual(request.body.messages.at(-1).content, [
    { type: 'text', text: 'What is shown?' },
    { type: 'image_url', image_url: { url: `data:image/png;base64,${image}` } },
  ]);
});

test('Groq only receives images when an explicit vision model is configured', async () => {
  const image = 'c2FmZS1pbWFnZS1ieXRlcw==';
  const previousFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: String(url), options, body: JSON.parse(options.body) };
    return new Response(JSON.stringify({
      model: 'qwen/qwen3.8-27b',
      choices: [{ message: { content: '{"scene_description":"A red circle."}' } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    await withVisionEnv({ GROQ_API_KEY_1: 'test-groq-key', GROQ_MODEL_VISION: 'qwen/qwen3.8-27b' }, async () => {
      const result = await callAI('Describe the image.', 'What is shown?', [], {
        image, imageMime: 'image/png', taskType: 'vision', onlyProvider: 'groq',
      });
      assert.match(result.provider, /Groq/);
      assert.match(result.response, /red circle/);
    });
  } finally {
    globalThis.fetch = previousFetch;
  }
  assert.equal(request.url, 'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(request.options.headers.Authorization, 'Bearer test-groq-key');
  assert.equal(request.body.model, 'qwen/qwen3.8-27b');
  assert.deepEqual(request.body.messages.at(-1).content, [
    { type: 'text', text: 'What is shown?' },
    { type: 'image_url', image_url: { url: `data:image/png;base64,${image}` } },
  ]);
});

test('vision router skips a text-only refusal and continues to the next vision provider', async () => {
  const image = `/9j/${'cGl4ZWwtZGF0YQ=='.repeat(12)}`;
  const requests = [];
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    requests.push(JSON.parse(Buffer.concat(chunks).toString('utf8')));
    const content = requests.length === 1
      ? "I don't see anything. I'm a text-based AI assistant and cannot visually observe images."
      : JSON.stringify({ scene_description: 'A blue cup on a desk.', confidence: 'high' });
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();

  try {
    await withVisionEnv({
      LOCAL_LLM_URL: `http://127.0.0.1:${port}/v1`,
      LOCAL_VISION_MODEL: 'test/local-first',
      CUSTOM_LLM_BASE_URL: `http://127.0.0.1:${port}/v1`,
      CUSTOM_LLM_MODEL_VISION: 'test/compatible-fallback',
    }, async () => {
      const routed = await callAI('Describe visible objects.', 'What is visible?', [], {
        image, imageMime: 'image/jpeg', taskType: 'vision', temperature: 0.2,
      });
      const result = normalizeVisionResponse(routed, 'analysis');
      assert.equal(requests.length, 2);
      assert.equal(result.parsed, true);
      assert.equal(result.scene_description, 'A blue cup on a desk.');
      assert.match(result.provider, /CompatibleLLM Vision/);
    });
  } finally {
    await closeMockServer(server);
  }
  for (const request of requests) {
    assert.deepEqual(request.messages.at(-1).content[1], {
      type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}` },
    });
  }
});

test('a pinned vision provider test never passes through a different fallback', async () => {
  const image = `/9j/${'cGl4ZWwtZGF0YQ=='.repeat(12)}`;
  let calls = 0;
  const server = http.createServer(async (req, res) => {
    calls++;
    for await (const _chunk of req) { /* consume local mock request */ }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: 'I cannot see images.' } }] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();

  try {
    await withVisionEnv({
      LOCAL_LLM_URL: `http://127.0.0.1:${port}/v1`,
      LOCAL_VISION_MODEL: 'test/local-fallback-that-must-not-run',
      CUSTOM_LLM_BASE_URL: `http://127.0.0.1:${port}/v1`,
      CUSTOM_LLM_MODEL_VISION: 'test/pinned-provider',
    }, async () => {
      const routed = await callAI('Describe visible objects.', 'What is visible?', [], {
        image, imageMime: 'image/jpeg', taskType: 'vision', onlyProvider: 'custom_llm_vision', temperature: 0.2,
      });
      assert.equal(calls, 1);
      assert.equal(routed.provider, 'offline');
      assert.match(routed.response, /text-only response/i);
    });
  } finally {
    await closeMockServer(server);
  }
});

test('a text-only refusal never becomes a claimed visual finding', async () => {
  const image = `/9j/${'cGl4ZWwtZGF0YQ=='.repeat(12)}`;
  const server = http.createServer(async (req, res) => {
    for await (const _chunk of req) { /* consume local mock request */ }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: "I'm a text-based AI assistant and cannot see images." } }] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();

  try {
    await withVisionEnv({
      CUSTOM_LLM_BASE_URL: `http://127.0.0.1:${port}/v1`,
      CUSTOM_LLM_MODEL_VISION: 'test/text-only-misconfigured',
    }, async () => {
      const routed = await callAI('Describe visible objects.', 'What is visible?', [], {
        image, imageMime: 'image/jpeg', taskType: 'vision', temperature: 0.2,
      });
      const result = normalizeVisionResponse(routed, 'analysis');
      assert.equal(routed.provider, 'offline');
      assert.match(routed.response, /text-only response/i);
      assert.equal(result.error, routed.response);
      assert.equal(result.description, undefined);
    });
  } finally {
    await closeMockServer(server);
  }
});

test('vision failures expose safe actionable categories without echoing provider response bodies', async () => {
  const image = `/9j/${'cGl4ZWwtZGF0YQ=='.repeat(12)}`;
  const server = http.createServer(async (req, res) => {
    for await (const _chunk of req) { /* consume local mock request */ }
    res.writeHead(401, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'invalid api key: secret-test-token' } }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();

  try {
    await withVisionEnv({
      CUSTOM_LLM_BASE_URL: `http://127.0.0.1:${port}/v1`,
      CUSTOM_LLM_MODEL_VISION: 'test/vision-model',
    }, async () => {
      const routed = await callAI('Describe visible objects.', 'What is visible?', [], {
        image, imageMime: 'image/jpeg', taskType: 'vision', temperature: 0.2,
      });
      assert.equal(routed.provider, 'offline');
      assert.match(routed.response, /authentication\/permission rejected \(HTTP 401\)/i);
      assert.match(routed.response, /API key/i);
      assert.doesNotMatch(routed.response, /secret-test-token|invalid api key/i);
    });
  } finally {
    await closeMockServer(server);
  }
});

test('offline provider diagnostics are returned as an analysis error, not visual findings', async () => {
  const diagnostic = 'No vision-capable provider succeeded.';
  const result = normalizeVisionResponse({
    response: diagnostic,
    provider: 'offline',
  }, 'analysis');
  assert.deepEqual(result, { error: diagnostic, mode: 'analysis', provider: 'offline', actualModel: null });
  assert.equal(result.parsed, undefined);
  assert.equal(result.description, undefined);
});

test('empty model output remains an explicit failure', async () => {
  const result = normalizeVisionResponse({
    response: '', provider: 'test-multimodal',
  }, 'analysis');
  assert.deepEqual(result, { error: 'Vision model returned an empty response', mode: 'analysis' });
});

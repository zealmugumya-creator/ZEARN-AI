/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Narrow, loopback-only authenticated OpenAI-compatible gateway for Ollama.
 * This process does not create a tunnel or expose its own listener publicly.
 */
import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const MAX_REQUEST_BYTES = 6 * 1024 * 1024;
const MAX_RESPONSE_BYTES = 1024 * 1024;
const MAX_MESSAGES = 20;
const MAX_OUTPUT_TOKENS = 16_000;
const MAX_ACTIVE_REQUESTS = 1;
const REQUESTS_PER_MINUTE = 12;
const REQUEST_TIMEOUT_MS = 180_000;

function parseLoopbackBaseUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('OLLAMA_BASE_URL must be a valid local URL'); }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!['127.0.0.1', '::1', 'localhost'].includes(host)
    || !['http:', 'https:'].includes(url.protocol)
    || url.username || url.password || url.search || url.hash) {
    throw new Error('OLLAMA_BASE_URL must point only to localhost or a loopback IP');
  }
  url.pathname = url.pathname.replace(/\/+$/, '');
  return url.toString().replace(/\/$/, '');
}

function tokenMatches(header, expected) {
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  const actual = Buffer.from(header.slice(7));
  const secret = Buffer.from(expected);
  return actual.length === secret.length && timingSafeEqual(actual, secret);
}

function invalidRequest(message) {
  return Object.assign(new Error(message), { statusCode: 400 });
}

function normalizeAllowedModels(value) {
  const models = Array.isArray(value) ? value : String(value || '').split(',');
  const allowed = [...new Set(models.map(model => String(model).trim()).filter(Boolean))];
  if (!allowed.length || allowed.some(model => model.length > 160 || !/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/.test(model))) {
    throw new Error('LOCAL_MODEL_GATEWAY_MODELS must be a non-empty comma-separated list of model IDs');
  }
  return new Set(allowed);
}

function normalizeMessages(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || typeof body.model !== 'string' || !body.model.trim() || body.model.length > 160
    || !Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > MAX_MESSAGES
    || body.stream === true || body.tools !== undefined || body.functions !== undefined) {
    throw invalidRequest('Request must contain a model and bounded chat messages; streaming and tools are disabled');
  }

  let contentBytes = 0;
  const messages = body.messages.map(message => {
    if (!message || !['system', 'user', 'assistant'].includes(message.role)) throw invalidRequest('Unsupported chat message role');
    let content = message.content;
    if (typeof content === 'string') {
      contentBytes += Buffer.byteLength(content);
      if (content.length > 100_000) throw invalidRequest('Chat message is too large');
    } else if (Array.isArray(content) && content.length > 0 && content.length <= 4) {
      content = content.map(part => {
        if (part?.type === 'text' && typeof part.text === 'string' && part.text.length <= 100_000) {
          contentBytes += Buffer.byteLength(part.text);
          return { type: 'text', text: part.text };
        }
        const data = part?.image_url?.url;
        if (part?.type === 'image_url' && typeof data === 'string'
          && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(data)) {
          contentBytes += Buffer.byteLength(data);
          return { type: 'image_url', image_url: { url: data } };
        }
        throw invalidRequest('Only text and bounded inline JPEG, PNG, or WebP images are supported');
      });
    } else {
      throw invalidRequest('Chat content must be text or bounded text/image parts');
    }
    if (contentBytes > MAX_REQUEST_BYTES) throw invalidRequest('Chat payload exceeds the 6 MiB limit');
    return { role: message.role, content };
  });

  const temperature = Number.isFinite(body.temperature) ? Math.min(2, Math.max(0, body.temperature)) : 0.65;
  const max_tokens = Number.isInteger(body.max_tokens) ? Math.min(MAX_OUTPUT_TOKENS, Math.max(1, body.max_tokens)) : 4096;
  return { model: body.model.trim(), messages, temperature, max_tokens, stream: false };
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_REQUEST_BYTES) throw Object.assign(new Error('Request exceeds the 6 MiB limit'), { statusCode: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw Object.assign(new Error('Request body must be valid JSON'), { statusCode: 400 }); }
}

async function readBoundedResponse(response, signal) {
  if (!response.body) throw new Error('Local Ollama returned an empty response');
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      if (signal.aborted) throw signal.reason;
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new Error('Local Ollama response exceeds the 1 MiB limit');
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function createLocalModelGatewayServer({ key, upstreamUrl, allowedModels = ['qwen2.5:7b', 'moondream:latest', 'qwen3-vl:4b', 'llama3.2-vision'], fetchImpl = fetch, now = Date.now, requestTimeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  if (typeof key !== 'string' || Buffer.byteLength(key) < 32) throw new Error('LOCAL_MODEL_GATEWAY_KEY must contain at least 32 bytes');
  if (!Number.isInteger(requestTimeoutMs) || requestTimeoutMs < 1 || requestTimeoutMs > REQUEST_TIMEOUT_MS) throw new Error('requestTimeoutMs must be between 1 and 180000');
  const upstream = parseLoopbackBaseUrl(upstreamUrl);
  const modelAllowlist = normalizeAllowedModels(allowedModels);
  const timestamps = [];
  let active = 0;

  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method !== 'POST' || req.url !== '/v1/chat/completions') {
      res.writeHead(404, { 'Content-Type': 'application/json' }).end('{"error":"Not found"}');
      return;
    }
    if (!tokenMatches(req.headers.authorization, key)) {
      req.resume();
      res.writeHead(401, { 'Content-Type': 'application/json' }).end('{"error":"Unauthorized"}');
      return;
    }
    if (req.headers['content-type']?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
      req.resume();
      res.writeHead(415, { 'Content-Type': 'application/json' }).end('{"error":"Content-Type must be application/json"}');
      return;
    }

    const current = now();
    while (timestamps.length && timestamps[0] <= current - 60_000) timestamps.shift();
    if (timestamps.length >= REQUESTS_PER_MINUTE || active >= MAX_ACTIVE_REQUESTS) {
      req.resume();
      res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '5' }).end('{"error":"Local model is busy; retry shortly"}');
      return;
    }

    active++;
    timestamps.push(current);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('Local model request timed out')), requestTimeoutMs);
    res.once('close', () => { if (!res.writableEnded) controller.abort(new Error('Client disconnected')); });
    try {
      const payload = normalizeMessages(await readJson(req));
      if (!modelAllowlist.has(payload.model)) {
        res.writeHead(403, { 'Content-Type': 'application/json' }).end('{"error":"Requested model is not enabled on this gateway"}');
        return;
      }
      const upstreamResponse = await fetchImpl(`${upstream}/chat/completions`, {
        method: 'POST', redirect: 'error', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      });
      if (!upstreamResponse.ok) throw new Error('Local Ollama request failed');
      const responseText = await readBoundedResponse(upstreamResponse, controller.signal);
      const result = JSON.parse(responseText);
      const answer = result?.choices?.[0]?.message?.content;
      if (typeof answer !== 'string' || !answer.trim()) throw new Error('Local Ollama returned an empty response');
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({
        model: typeof result.model === 'string' ? result.model.slice(0, 160) : payload.model,
        choices: [{ message: { role: 'assistant', content: answer.slice(0, MAX_RESPONSE_BYTES) } }],
      }));
    } catch (error) {
      if (res.headersSent || res.destroyed) return;
      const status = error.statusCode === 413 ? 413 : error.statusCode === 400 ? 400 : 502;
      res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: status === 400 || status === 413 ? error.message : 'Local model unavailable or returned an invalid response' }));
    } finally {
      clearTimeout(timer);
      active--;
    }
  });
}

export function startLocalModelGateway(env = process.env) {
  const server = createLocalModelGatewayServer({
    key: env.LOCAL_MODEL_GATEWAY_KEY,
    upstreamUrl: env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434/v1',
    allowedModels: env.LOCAL_MODEL_GATEWAY_MODELS || [env.LOCAL_LLM_MODEL || 'qwen2.5:7b', env.LOCAL_VISION_MODEL || 'moondream:latest', 'qwen3-vl:4b', 'llama3.2-vision'],
  });
  const port = Number(env.LOCAL_MODEL_GATEWAY_PORT || 11435);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('LOCAL_MODEL_GATEWAY_PORT must be a valid TCP port');
  server.listen(port, '127.0.0.1', () => console.log(`[LocalModelGateway] Listening on 127.0.0.1:${port}; prompt content is not logged`));
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { startLocalModelGateway(); }
  catch (error) { console.error(`[LocalModelGateway] ${error.message}`); process.exitCode = 1; }
}

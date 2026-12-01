/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { createHash } from 'node:crypto';

/** Shared token accounting and conservative model window policy. */
const CONFIG = Object.freeze({
  default: Object.freeze({ contextWindow: 32768, maxOutputTokens: 4096, reservedTokens: 4096 }),
  models: Object.freeze({
    'gemini-2.0-flash': { contextWindow: 1048576, maxOutputTokens: 8192, reservedTokens: 2048 },
    'gemini-3.6-flash': { contextWindow: 1048576, maxOutputTokens: 8192, reservedTokens: 2048 },
    'gpt-4o-mini': { contextWindow: 128000, maxOutputTokens: 4096, reservedTokens: 2048 },
    'claude-sonnet-5-5': { contextWindow: 200000, maxOutputTokens: 8192, reservedTokens: 2048 },
    'mistral-small-latest': { contextWindow: 32000, maxOutputTokens: 4096, reservedTokens: 2048 },
    'command-r': { contextWindow: 128000, maxOutputTokens: 4096, reservedTokens: 2048 },
    'command-r-08-2024': { contextWindow: 128000, maxOutputTokens: 4096, reservedTokens: 2048 },
    'llama-3.3-70b-versatile': { contextWindow: 128000, maxOutputTokens: 4096, reservedTokens: 2048 },
    'llama-3.1-8b-instant': { contextWindow: 128000, maxOutputTokens: 4096, reservedTokens: 2048 },
  }),
});

const counters = new Map();
const cache = new Map();
const CACHE_LIMIT = 2000;
const encoder = new TextEncoder();

/** Conservative local fallback. This is an estimator, not an official tokenizer. */
export function estimateLocalTokens(text) {
  const value = String(text ?? '');
  if (!value) return 0;
  const pieces = value.match(/[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) || [];
  let total = 0;
  for (const piece of pieces) {
    if (/^[\p{L}\p{N}_]+$/u.test(piece)) {
      // Account for subword splits; non-ASCII scripts and long identifiers are
      // deliberately estimated more conservatively than ordinary short words.
      const bytes = encoder.encode(piece).length;
      total += Math.max(1, Math.ceil(bytes / (/[\u0000-\u024f]/u.test(piece) ? 4 : 2)));
    } else total++;
  }
  return total;
}

export function getModelTokenConfig(model, overrides = {}) {
  const name = String(model || '').split('/').at(-1);
  const known = CONFIG.models[name] || CONFIG.default;
  let envOverrides = {};
  const raw = process.env.ZEARN_MODEL_TOKEN_LIMITS_JSON;
  if (raw) {
    try { envOverrides = JSON.parse(raw); }
    catch { throw new Error('ZEARN_MODEL_TOKEN_LIMITS_JSON must contain a valid JSON object.'); }
    if (!envOverrides || typeof envOverrides !== 'object' || Array.isArray(envOverrides)) {
      throw new Error('ZEARN_MODEL_TOKEN_LIMITS_JSON must contain a model-to-limits object.');
    }
  }
  const configured = overrides[name] || envOverrides[name] || {};
  for (const key of ['contextWindow', 'maxOutputTokens', 'reservedTokens']) {
    if (configured[key] != null && (!Number.isSafeInteger(Number(configured[key])) || Number(configured[key]) < 1 || Number(configured[key]) > 2_000_000)) {
      throw new Error(`Invalid ${key} value for model token configuration.`);
    }
  }
  const merged = { ...known, ...configured };
  const contextWindow = positiveInt(merged.contextWindow, CONFIG.default.contextWindow);
  const maxOutputTokens = positiveInt(merged.maxOutputTokens, CONFIG.default.maxOutputTokens);
  const reservedTokens = positiveInt(merged.reservedTokens, CONFIG.default.reservedTokens);
  if (maxOutputTokens + reservedTokens >= contextWindow) {
    throw new Error('Model output and reserve limits must leave room for input tokens.');
  }
  return {
    model: model || 'unknown',
    contextWindow,
    maxOutputTokens,
    reservedTokens,
    inputBudgetTokens: contextWindow - maxOutputTokens - reservedTokens,
  };
}
function positiveInt(value, fallback) {
  const n = Math.floor(Number(value));
  return Number.isSafeInteger(n) && n > 0 ? n : fallback;
}

export function registerTokenCounter(provider, counter) {
  if (!provider || typeof counter !== 'function') throw new TypeError('A provider and token counter function are required.');
  counters.set(String(provider).toLowerCase(), counter);
}

/** Use an official provider counter when one is registered, else the local fallback. */
export async function countTokens(inputValue, model, { provider = '', signal } = {}) {
  const input = typeof inputValue === 'string' ? { text: inputValue }
    : inputValue && typeof inputValue === 'object' ? inputValue : { text: '' };
  const value = typeof input.text === 'string' ? input.text
    : [input.system, ...(input.messages || []).map(message => message?.content)].filter(Boolean).join('\n');
  const digest = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const key = `${String(provider).toLowerCase()}|${String(model || '')}|${digest}`;
  if (cache.has(key)) return { ...cache.get(key), cached: true };
  let result;
  const counter = counters.get(String(provider).toLowerCase());
  if (counter) {
    try {
      const tokens = await counter(input, model, { signal });
      if (Number.isFinite(tokens) && tokens >= 0) result = { tokens: Math.ceil(tokens), method: 'provider' };
    } catch { /* a provider counter outage must not block prompt preparation */ }
  }
  result ||= { tokens: estimateLocalTokens(value), method: 'local-estimator' };
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
  cache.set(key, result);
  return { ...result, cached: false };
}

export function clearTokenCountCache() { cache.clear(); }

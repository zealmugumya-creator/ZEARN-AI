/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN AI — Model Registry
 *
 * A declarative catalogue of the chat models ZEARN can call, with the metadata
 * needed to route by task and policy instead of hard-coding a provider order.
 * Pure functions only: no network, no env writes, so it is safe to unit test.
 *
 * Model ids are deliberately limited to checkpoints already used by
 * aiProviders.js. Adding a model here without a matching adapter does nothing.
 */

export const MODELS = Object.freeze([
  {
    id: 'groq/llama-3.3-70b-versatile',
    provider: 'Groq',
    model: 'llama-3.3-70b-versatile',
    requiredEnv: [
      'GROQ_API_KEY',
      'GROQ_API_KEY_1', 'GROQ_API_KEY_2', 'GROQ_API_KEY_3', 'GROQ_API_KEY_4',
    ],
    capabilities: ['general', 'code', 'reasoning', 'long-context'],
    cost: 'free',
    quality: 4,
    latency: 1,
  },
  {
    id: 'google/gemini-2.0-flash',
    provider: 'Gemini',
    model: 'gemini-2.0-flash',
    requiredEnv: ['GEMINI_API_KEY', 'GEMINI_API_KEY_1', 'GEMINI_API_KEY_2'],
    capabilities: ['general', 'code', 'reasoning', 'long-context', 'vision'],
    cost: 'free',
    quality: 4,
    latency: 2,
  },
  {
    id: 'together/llama-3.3-70b-instruct-turbo-free',
    provider: 'Together',
    model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free',
    requiredEnv: 'TOGETHER_API_KEY',
    capabilities: ['general', 'code', 'long-context'],
    cost: 'free',
    quality: 3,
    latency: 2,
  },
  {
    id: 'mistral/mistral-small-latest',
    provider: 'Mistral',
    model: 'mistral-small-latest',
    requiredEnv: 'MISTRAL_API_KEY',
    capabilities: ['general', 'code'],
    cost: 'low',
    quality: 3,
    latency: 3,
  },
  {
    id: 'cohere/command-r',
    provider: 'Cohere',
    model: 'command-r',
    requiredEnv: 'COHERE_API_KEY',
    capabilities: ['general', 'long-context'],
    cost: 'low',
    quality: 3,
    latency: 4,
  },
  {
    id: 'openrouter/llama-3.2-3b-instruct-free',
    provider: 'OpenRouter',
    model: 'meta-llama/llama-3.2-3b-instruct:free',
    requiredEnv: 'OPENROUTER_API_KEY',
    capabilities: ['general'],
    cost: 'free',
    quality: 2,
    latency: 3,
  },
  {
    id: 'openai/gpt-4o-mini',
    provider: 'OpenAI',
    model: 'gpt-4o-mini',
    requiredEnv: 'OPENAI_API_KEY',
    capabilities: ['general', 'code', 'reasoning', 'vision'],
    cost: 'low',
    quality: 4,
    latency: 3,
  },
]);

const COST_RANK = { free: 0, low: 1, medium: 2, high: 3 };
const POLICIES = new Set(['balanced', 'cheap', 'best', 'fast']);
const TASKS = new Set(['general', 'code', 'reasoning', 'vision', 'long-context']);

export function normalizeTask(task) {
  return TASKS.has(task) ? task : 'general';
}

export function normalizePolicy(policy) {
  return POLICIES.has(policy) ? policy : 'balanced';
}

export function requiredEnvKeys(entry) {
  return Array.isArray(entry.requiredEnv) ? entry.requiredEnv : [entry.requiredEnv];
}

export function isAvailable(entry, env = process.env) {
  if (!env) return false;
  return requiredEnvKeys(entry).some((key) => Boolean(env[key]));
}

function score(entry) {
  return entry.quality * 2 + (4 - entry.latency) - COST_RANK[entry.cost];
}

function comparator(policy) {
  return (a, b) => {
    if (policy === 'best') {
      return b.quality - a.quality || a.latency - b.latency || COST_RANK[a.cost] - COST_RANK[b.cost];
    }
    if (policy === 'cheap') {
      return COST_RANK[a.cost] - COST_RANK[b.cost] || b.quality - a.quality || a.latency - b.latency;
    }
    if (policy === 'fast') {
      return a.latency - b.latency || b.quality - a.quality || COST_RANK[a.cost] - COST_RANK[b.cost];
    }
    return score(b) - score(a) || b.quality - a.quality || a.latency - b.latency;
  };
}

/**
 * Order every configured model for a task, best candidate first.
 * Models that advertise the task's capability always come before models that
 * do not, so a code request never lands on a general-only endpoint while a
 * code-capable one is available. `exclude` accepts provider names or model ids.
 */
export function routeModels({ task = 'general', policy = 'balanced', env = process.env, exclude = [] } = {}) {
  const wanted = normalizeTask(task);
  const mode = normalizePolicy(policy);
  const blocked = new Set((exclude || []).map(String));

  const available = MODELS.filter(
    (m) => isAvailable(m, env) && !blocked.has(m.provider) && !blocked.has(m.id)
  );

  const capable = available.filter((m) => m.capabilities.includes(wanted));
  const rest = available.filter((m) => !m.capabilities.includes(wanted));

  return [...capable.sort(comparator(mode)), ...rest.sort(comparator(mode))];
}

export function selectModel(options = {}) {
  return routeModels(options)[0] || null;
}

/** Unique provider names in routing order, for adapters that are provider-based. */
export function providerOrder(options = {}) {
  const seen = new Set();
  const order = [];
  for (const entry of routeModels(options)) {
    if (seen.has(entry.provider)) continue;
    seen.add(entry.provider);
    order.push(entry.provider);
  }
  return order;
}

export function getModelCatalog(env = process.env) {
  return MODELS.map((entry) => ({
    id: entry.id,
    provider: entry.provider,
    model: entry.model,
    capabilities: entry.capabilities,
    cost: entry.cost,
    quality: entry.quality,
    latency: entry.latency,
    available: isAvailable(entry, env),
  }));
}

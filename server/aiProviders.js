/**
 * ZEARN AI — AI Provider Engine v3.1 (Production Fixed)
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 *
 * FIXES APPLIED:
 * - Temperature now context-aware: code=0.2, chat=0.7, creative=0.9
 * - OpenRouter upgraded from 3B → 70B free model
 * - Mistral upgraded from small → ministral-8b (better free option)
 * - Multi-key support: GROQ_API_KEY_1..4, GEMINI_API_KEY_1..7
 * - Timeout increased 30s → 45s for long code responses
 * - Better error messages in offline fallback
 */

import https from 'https';
import { createHash } from 'crypto';
import { classifyTask, getConfiguredModel, getPrimaryProvider, getProviderOrder, getOpenRouterPlugins } from './taskRouter.js';
import { recordModelSuccess, recordModelFailure } from './modelRouter.js';
import { getLastProviderTests, reportProviderAttempt, safeProviderErrorCategory, getProviderDiagnosticState } from './aiDiagnostics.js';
import { trimHistory, estimateTokens } from './promptBudget.js';
import { countTokens, estimateLocalTokens, getModelTokenConfig, registerTokenCounter } from './tokenAccounting.js';

// Treat whitespace-only Render variables as missing; otherwise a blank secret
// accidentally saved as spaces is offered to an adapter as a real credential.
const e = k => {
  const value = process.env[k];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
};
const trim = p => String(p || '');
function outputLimit(options = {}, requested = 4096) {
  const config = options.providerModelTokenConfig || options.modelTokenConfig || getModelTokenConfig(options.model);
  const remaining = Math.max(1, config.contextWindow - (options.estimatedInputTokens || 0) - config.reservedTokens);
  return Math.max(1, Math.min(requested, config.maxOutputTokens, remaining));
}
function emitResolvedModel(options, model) {
  if (typeof model === 'string' && model.length <= 160) options?.onModelResolved?.(model);
}

async function runTrackedProvider(options, provider, run, { imageIncluded = false } = {}) {
  const startedAt = Date.now();
  const base = { stage: options?.diagnosticStage || 'answer', provider, imageIncludedInAdapterRequest: imageIncluded };
  reportProviderAttempt(options, { ...base, outcome: 'started' });
  try {
    const label = String(provider).toLowerCase();
    const providerEntry = [
      ['gemini', 'gemini', 'gemini-3.6-flash'], ['anthropic', 'anthropic', 'claude-sonnet-5-5'],
      ['groq', 'groq', 'llama-3.3-70b-versatile'], ['openai', 'openai', 'gpt-4o-mini'],
      ['mistral', 'mistral', 'mistral-small-latest'], ['cohere', 'cohere', 'command-r-08-2024'],
      ['together', 'together', 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free'],
      ['openrouter', 'openrouter', 'meta-llama/llama-3.3-70b-instruct:free'],
      ['grok', 'grok', 'grok-4.7'],
    ].find(([needle]) => label.includes(needle));
    const providerId = providerEntry?.[1] || '';
    const providerModel = options.model || (providerEntry
      ? getConfiguredModel(providerEntry[1], options.taskType) || providerEntry[2]
      : options.modelTokenConfig?.model || 'unknown');
    options.providerModelTokenConfig = getModelTokenConfig(providerModel);
    if (options?.budgetInput && !options.image) {
      const historyTurns = providerId === 'anthropic' ? 8 : 10;
      const countInput = { ...options.budgetInput,
        messages: (options.budgetInput.messages || []).slice(-(historyTurns + 1)) };
      const measured = await countTokens(countInput, providerModel, { provider: providerId, signal: options.signal });
      options.onProviderTokenCount?.({ provider: providerId || label, tokens: measured.tokens, method: measured.method });
      if (measured.method === 'provider' && measured.tokens > options.providerModelTokenConfig.inputBudgetTokens) {
        throw new Error('Provider token count exceeds the configured model input budget');
      }
    }
    const result = await run();
    reportProviderAttempt(options, { ...base, outcome: 'succeeded', latencyMs: Date.now() - startedAt });
    return result;
  } catch (error) {
    reportProviderAttempt(options, {
      ...base, outcome: 'failed', latencyMs: Date.now() - startedAt,
      category: safeProviderErrorCategory(error),
    });
    throw error;
  }
}

registerTokenCounter('gemini', async (input, model, { signal } = {}) => {
  const slot = getGeminiKey();
  if (!slot) throw new Error('Gemini token counter is not configured');
  const contents = (input.messages || []).map(message => ({
    role: message.role === 'assistant' ? 'model' : 'user', parts: [{ text: message.content }],
  }));
  const response = await post('generativelanguage.googleapis.com',
    `/v1beta/models/${encodeURIComponent(String(model).split('/').at(-1))}:countTokens`,
    { 'x-goog-api-key': slot.key }, { contents,
      ...(input.system ? { systemInstruction: { parts: [{ text: input.system }] } } : {}),
    }, signal || AbortSignal.timeout(20000));
  if (!Number.isFinite(Number(response.totalTokens))) throw new Error('Gemini countTokens returned no total');
  return Number(response.totalTokens);
});

registerTokenCounter('anthropic', async (input, model, { signal } = {}) => {
  const key = e('ANTHROPIC_API_KEY');
  if (!key) throw new Error('Anthropic token counter is not configured');
  const response = await post('api.anthropic.com', '/v1/messages/count_tokens',
    { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    { model: String(model).split('/').at(-1), system: input.system || undefined, messages: input.messages || [] },
    signal || AbortSignal.timeout(20000));
  if (!Number.isFinite(Number(response.input_tokens))) throw new Error('Anthropic count_tokens returned no input_tokens');
  return Number(response.input_tokens);
});

// ── COOLDOWNS ─────────────────────────────────────────────────
const cd = {};
const RATE_CD = 20 * 60 * 1000;   // 20 min on rate limit
const ERR_CD  =  5 * 60 * 1000;   // 5 min on other error
const SOLO_CD = 45 * 1000;        // only one provider configured: retry soon
function ready(name) {
  if (!cd[name]) return true;
  if (Date.now() > cd[name]) { delete cd[name]; return true; }
  return false;
}
/** Seconds left on each provider cooldown, for the gateway summary. */
export function getProviderCooldowns() {
  const now = Date.now();
  return Object.fromEntries(Object.entries(cd).map(([name, until]) => [name.toLowerCase(), Math.max(0, Math.round((until - now) / 1000))]).filter(([, s]) => s > 0));
}
/** ", paused: gemini_1 (240s)" for providers skipped because they are cooling down. */
const lastFailure = {};
/** Remember the safe error category of each provider's latest failure (never the raw message). */
function noteFailure(name, err) {
  try { lastFailure[String(name).toLowerCase()] = safeProviderErrorCategory(err); } catch {}
}
function pausedNote() {
  const paused = Object.entries(getProviderCooldowns()).map(([n, sec]) => `${n}: ${lastFailure[n] || 'failed'}, ${sec}s`);
  return paused.length ? `; paused: ${paused.join(', ')}` : '';
}
function cooldown(name, ms) {
  // With a single configured provider there is nothing to fall back to, so a long
  // cooldown only turns one blip into minutes of "no working model". Cap it.
  try {
    const configured = getProviderStatus().filter(p => p.configured).length;
    if (configured <= 1) ms = Math.min(ms, SOLO_CD);
  } catch {}
  cd[name] = Date.now() + ms;
  console.log(`⏸  ${name} cooldown ${ms / 60000}min`);
}

// ── PROVIDER CHAIN ────────────────────────────────────────────
// Pure orchestration of the fallback walk, separated from the network calls so
// failure behaviour can be tested without hitting a provider.
export async function runProviderChain(order = [], {
  isAvailable = () => true,
  isReady = () => true,
  run,
  markCooldown = () => {},
  log = () => {},
} = {}) {
  const tried = [];
  for (const name of order) {
    if (!isAvailable(name)) continue;
    if (!isReady(name)) { log(`⏭  Skip ${name} (cooldown)`); continue; }
    try {
      const result = await run(name);
      return { ok: true, provider: name, result, tried };
    } catch (err) {
      tried.push(name);
      markCooldown(name, err);
      log(`❌ ${name}: ${String(err?.message || '').slice(0, 100)}`);
    }
  }
  return { ok: false, tried };
}

// ── MULTI-KEY SUPPORT ─────────────────────────────────────────
// Returns first available key for providers that support multiple keys
function getGroqKey(ignoreCooldown = false) {
  for (let i = 1; i <= 4; i++) {
    const k = e(`GROQ_API_KEY_${i}`);
    if (k && (ignoreCooldown || ready(`Groq_${i}`))) return { key: k, slot: `Groq_${i}` };
  }
  // Fallback to single GROQ_API_KEY
  const k = e('GROQ_API_KEY');
  if (k && (ignoreCooldown || ready('Groq'))) return { key: k, slot: 'Groq' };
  return null;
}

function getGeminiKey(ignoreCooldown = false) {
  for (let i = 1; i <= 7; i++) {
    const k = e(`GEMINI_API_KEY_${i}`);
    if (k && (ignoreCooldown || ready(`Gemini_${i}`))) return { key: k, slot: `Gemini_${i}` };
  }
  const k = e('GEMINI_API_KEY');
  if (k && (ignoreCooldown || ready('Gemini'))) return { key: k, slot: 'Gemini' };
  return null;
}

// xAI documents the credential as XAI_API_KEY. GROK_API_KEY is the older name
// this deployment already used, so both are read and either one works alone.
function getGrokKey() {
  return e('GROK_API_KEY') || e('XAI_API_KEY') || null;
}

// ── CONTEXT-AWARE TEMPERATURE ─────────────────────────────────
function getTemperature(userMessage, systemPrompt = '') {
  const m = (userMessage + systemPrompt).toLowerCase();
  // Code tasks — low temperature for precision
  if (/write|build|create|code|function|class|implement|fix|debug|script|generate code|program/i.test(m))
    return 0.2;
  // Security audits — very precise
  if (/audit|vulnerability|security|owasp|pentest|review.*code/i.test(m))
    return 0.15;
  // Creative tasks — high temperature
  if (/story|poem|creative|imagine|write.*about|compose|narrative/i.test(m))
    return 0.9;
  // General conversation — balanced
  return 0.65;
}

// ── PROVIDER TABLE ────────────────────────────────────────────
// Multi-key providers handled specially above
const SINGLE_PROVIDERS = [
  // The local provider is tried before this fallback table.
  { name: 'CompatibleLLM', key: () => e('CUSTOM_LLM_BASE_URL') ? (e('CUSTOM_LLM_KEY') || 'configured') : null, fn: (_k, s, u, h, t, opts = {}) => compatibleLLM(s, u, h, t, opts) },
  // Remaining configured text providers, tried once each.
  { name: 'Together',   key: () => e('TOGETHER_API_KEY'),   fn: (k, s, u, h, t, opts = {}) => together(k, s, u, h, t, opts) },
  { name: 'Mistral',    key: () => e('MISTRAL_API_KEY'),    fn: (k, s, u, h, t, opts = {}) => mistral(k, s, u, h, t, opts) },
  { name: 'Cohere',     key: () => e('COHERE_API_KEY'),     fn: (k, s, u, h, t, opts = {}) => cohere(k, s, u, h, t, opts) },
  { name: 'OpenRouter', key: () => e('OPENROUTER_API_KEY'), fn: (k, s, u, h, t, opts = {}) => {
    const task = opts.taskType || classifyTask(u);
    return openrouter(k, s, u, h, t, getConfiguredModel('openrouter', task), task, opts.sessionId, opts);
  } },
  { name: 'OpenAI',     key: () => e('OPENAI_API_KEY'),     fn: (k, s, u, h, t, opts = {}) => openai(k, s, u, h, t, opts) },
  { name: 'Grok',       key: () => getGrokKey(),             fn: (k, s, u, h, t, opts = {}) => grok(k, s, u, h, t, opts.taskType || classifyTask(u), opts.image, opts.imageMime, opts) },
  { name: 'Anthropic',  key: () => e('ANTHROPIC_API_KEY'),  fn: (k, s, u, h, t, opts = {}) => anthropic(k, s, u, h, t, opts.taskType || classifyTask(u), opts.image, opts.imageMime, opts) },
];

const providerCursors = new Map();

// ── MAIN EXPORT ───────────────────────────────────────────────
export async function callAI(systemPrompt, userMessage, history = [], options = {}) {
  // ── Intelligent task analysis and model selection ─────────────
  const taskType = classifyTask(userMessage, options);
  console.log(`[ModelRouter] Task: ${taskType}; using configured provider fallback chain`);
  const sys  = trim(systemPrompt);
  const primary = getPrimaryProvider(taskType);
  const modelHint = options.model || (primary ? getConfiguredModel(primary, taskType) : null);
  // Unknown/fallback routing uses the conservative default window. Explicit
  // single-model callers can supply `options.model` for a model-specific limit.
  const modelTokenConfig = getModelTokenConfig(options.model);
  const systemTokens = estimateLocalTokens(sys);
  const userTokens = estimateLocalTokens(userMessage);
  const historyTokensBefore = estimateLocalTokens((Array.isArray(history) ? history : []).map(item => item?.content || '').join('\n'));
  const historyBudget = Math.max(0, Math.min(8192, modelTokenConfig.inputBudgetTokens - systemTokens - userTokens));
  const originalHistoryCount = Array.isArray(history) ? history.length : 0;
  history = trimHistory(history, { maxTurns: 10, maxTokens: historyBudget, maxTurnTokens: Math.min(2048, historyBudget) });
  const historyTokens = estimateTokens(history.map(item => item.content).join('\n'));
  const estimatedInputTokens = systemTokens + historyTokens + userTokens;
  options = { ...options, taskType, modelTokenConfig, estimatedInputTokens,
    budgetInput: { system: sys, messages: [...history, { role: 'user', content: String(userMessage || '') }] } };
  options.onBudget?.({ model: modelHint || 'provider-fallback', contextWindow: modelTokenConfig.contextWindow,
    inputBudgetTokens: modelTokenConfig.inputBudgetTokens, systemTokens, historyTokens, userTokens,
    estimatedInputTokens, historyTurnsBefore: originalHistoryCount, historyTurnsAfter: history.length,
    historyDropped: originalHistoryCount - history.length, historyTokensDropped: Math.max(0, historyTokensBefore - historyTokens),
    reservedTokens: modelTokenConfig.reservedTokens, maxOutputTokens: modelTokenConfig.maxOutputTokens,
    method: 'local-estimator' });
  if (estimatedInputTokens > modelTokenConfig.inputBudgetTokens) {
    return { response: 'This message is too large for the configured model context. Please shorten it and try again.', provider: 'budget' };
  }
  const temp = options.temperature ?? getTemperature(userMessage, systemPrompt);
  const tried = [];
  const localOnly = options.localOnly === true || /^(?:true|1|yes)$/i.test(e('AI_LOCAL_ONLY') || '');

  // ── Image attached: vision requires a vision-capable provider ──
  // Previously this whole options object (image, imageMime, temperature)
  // was silently dropped because callAI() only accepted 3 parameters —
  // the image was never sent to any provider, which is why ZEARN would
  // claim "I don't see an image attached" even with one attached.
  // Vision calls use only configured vision-capable providers. Some provider
  // endpoints still return a normal HTTP response while ignoring image input;
  // reject explicit text-only refusals below and continue through this chain.
  if (options.image) {
    const mime = options.imageMime || 'image/jpeg';
    const visionTried = [];

    // Every CONFIGURED vision provider, regardless of cooldown. Unlike text
    // chat (which has 7 interchangeable providers), an attached image has no
    // fallback path — so if every vision provider is cooling down we still
    // attempt them rather than refuse, trying ready ones first.
    const firstGeminiKey = () => {
      for (let i = 1; i <= 7; i++) { const k = e(`GEMINI_API_KEY_${i}`); if (k) return { k, slot: `Gemini_${i}` }; }
      const k = e('GEMINI_API_KEY'); return k ? { k, slot: 'Gemini' } : null;
    };
    const gem = firstGeminiKey();
    const orKey = e('OPENROUTER_API_KEY');
    const togKey = e('TOGETHER_API_KEY');
    const grokKey = getGrokKey();
    const anthropicKey = e('ANTHROPIC_API_KEY');
    const openaiKey = e('OPENAI_API_KEY');

    const providers = [];
    // Only attempt local vision when explicitly configured; a text-only local
    // model URL must not incur a long timeout trying an uninstalled vision model.
    if (e('LOCAL_LLM_URL') && e('LOCAL_VISION_MODEL')) providers.push({ id: 'local', name: `Local (${e('LOCAL_VISION_MODEL')})`, slot: 'LocalVision',
      run: () => localVision(sys, userMessage, history, temp, options.image, mime, options) });
    if (e('CUSTOM_LLM_BASE_URL') && e('CUSTOM_LLM_MODEL_VISION')) providers.push({ id: 'custom_llm_vision',
      name: `CompatibleLLM Vision (${e('CUSTOM_LLM_MODEL_VISION')})`, slot: 'CompatibleLLMVision',
      run: () => isCloudflareWorkersAI(e('CUSTOM_LLM_BASE_URL'), e('CUSTOM_LLM_MODEL_VISION'))
        ? cloudflareWorkersAIVision(sys, userMessage, history, temp, options.image, mime, e('CUSTOM_LLM_MODEL_VISION'), options)
        : compatibleLLM(sys, userMessage, history, temp, {
          ...options, image: options.image, imageMime: mime, taskType: 'vision', model: e('CUSTOM_LLM_MODEL_VISION'),
        }),
    });
    // Groq's OpenAI-compatible vision path is enabled only with an explicit
    // vision model override so a text-only default is never sent an image.
    const groqVisionKey = getGroqKey(true);
    if (groqVisionKey && getConfiguredModel('groq', 'vision')) providers.push({
      id: 'groq', name: `Groq (${groqVisionKey.slot}, vision)`, slot: groqVisionKey.slot,
      run: () => groq(groqVisionKey.key, sys, userMessage, history, temp,
        getConfiguredModel('groq', 'vision'), { ...options, image: options.image, imageMime: mime }),
    });
    if (gem) providers.push({ id: 'gemini', name: `Gemini (${gem.slot}, vision)`, slot: gem.slot,
      run: () => geminiVision(gem.k, sys, userMessage, history, temp, options.image, mime, getConfiguredModel('gemini', 'vision'), options) });
    if (grokKey) providers.push({ id: 'grok', name: 'Grok (vision)', slot: 'Grok',
      run: () => grok(grokKey, sys, userMessage, history, temp, 'vision', options.image, mime, options) });
    if (anthropicKey) providers.push({ id: 'anthropic', name: 'Anthropic (vision)', slot: 'Anthropic',
      run: () => anthropic(anthropicKey, sys, userMessage, history, temp, 'vision', options.image, mime, options) });
    // OpenAI chat-completions accepts image_url parts when the selected model
    // supports vision; keep it in the fallback chain when its key is present.
    if (openaiKey) providers.push({ id: 'openai', name: 'OpenAI (vision)', slot: 'OpenAI',
      run: () => openai(openaiKey, sys, userMessage, history, temp, {
        ...options, taskType: 'vision', image: options.image, imageMime: mime,
      }) });
    if (orKey) providers.push({ id: 'openrouter', name: 'OpenRouter (Llama-3.2-Vision)', slot: 'OpenRouterVision',
      run: () => openrouterVision(orKey, sys, userMessage, history, temp, options.image, mime, getConfiguredModel('openrouter', 'vision'), options) });
    if (togKey) providers.push({ id: 'together', name: 'Together (vision)', slot: 'TogetherVision',
      run: () => togetherVision(togKey, sys, userMessage, history, temp, options.image, mime, options) });

    // A local-only privacy policy must apply to image requests too; never silently
    // pass image data to a hosted provider when local inference is unavailable.
    if (localOnly) providers.splice(0, providers.length, ...providers.filter(provider => provider.id === 'local'));

    if (localOnly && providers.length === 0) {
      return { response: 'Local-only mode is enabled and no local vision model is configured. This image was not sent to a hosted provider.', provider: 'offline' };
    }

    if (providers.length === 0) {
      return {
        response: '⚠️ I received the image, but no vision model is configured. Add CUSTOM_LLM_MODEL_VISION with a vision-capable model, or configure a working OpenAI, Gemini, Grok, Anthropic, OpenRouter, Together, or local vision provider.',
        provider: 'offline',
      };
    }

    if (options.onlyProvider) {
      const selected = providers.find(provider => provider.id === options.onlyProvider);
      if (!selected) return { response: `Provider ${options.onlyProvider} is not configured for vision testing.`, provider: 'offline' };
      providers.splice(0, providers.length, selected);
    }

    // Ready providers first, then cooled-down ones as a last resort.
    providers.sort((a, b) => (ready(b.slot) ? 1 : 0) - (ready(a.slot) ? 1 : 0));

    for (const a of providers) {
      try {
        options.onModelResolved?.(null);
        console.log(`🤖 Trying ${a.name} (vision, temp=${temp})...`);
        const text = await runTrackedProvider(options, a.name, a.run, { imageIncluded: true });
        if (isVisionCapabilityRefusal(text)) {
          reportProviderAttempt(options, { stage: options.diagnosticStage || 'answer', provider: a.name, outcome: 'rejected', imageIncludedInAdapterRequest: true, category: 'text-only response' });
          visionTried.push(`${a.name} (text-only response)`);
          console.warn(`[Vision] ${a.name} returned a text-only refusal; trying the next vision provider`);
          continue;
        }
        console.log(`✅ ${a.name} OK`);
        return { response: text, provider: a.name };
      } catch (err) {
        throwIfAborted(options);
        visionTried.push(`${a.name} (${safeProviderErrorCategory(err)})`);
        const isRate = /429|quota|rate.?limit|too.?many|exhausted/i.test(err.message);
        noteFailure(a.slot, err);
        cooldown(a.slot, isRate ? RATE_CD : ERR_CD);
        console.error(`❌ ${a.name}: ${safeProviderErrorCategory(err)}`);
      }
    }

    return {
      response: `⚠️ I received the image but could not analyze it. Provider diagnostics: ${visionTried.join('; ') || 'no configured providers'}. Check the corresponding API key, quota, and vision-model setting in the backend environment.`,
      provider: 'offline',
    };
  }

  // Explicit administrator probes pin one provider so another fallback
  // cannot make a broken credential look healthy.
  if (localOnly && options.onlyProvider && options.onlyProvider !== 'local') {
    return { response: 'Local-only mode is enabled; hosted-provider probes are blocked.', provider: 'offline' };
  }
  if (options.onlyProvider === 'local') {
    if (!e('LOCAL_LLM_URL')) return { response: 'Local model is not configured.', provider: 'offline' };
    try {
      options.onModelResolved?.(null);
      const response = await runTrackedProvider(options, `Local (${e('LOCAL_LLM_MODEL') || 'qwen2.5:7b'})`, () => localLLM(sys, userMessage, history, temp, options));
      return { response, provider: `Local (${e('LOCAL_LLM_MODEL') || 'qwen2.5:7b'})` };
    } catch (error) {
      throwIfAborted(options);
      return { response: `Local: ${safeProviderErrorCategory(error)}`, provider: 'offline' };
    }
  }
  if (options.onlyProvider) {
    const selected = await tryPrimaryProvider(taskType, sys, userMessage, history, temp, options, tried, options.onlyProvider);
    return selected || { response: `Provider ${options.onlyProvider} is not configured or did not respond.`, provider: 'offline' };
  }

  // Prefer the local/self-hosted model before any paid or hosted API.
  if (e('LOCAL_LLM_URL')) {
    const t0 = Date.now();
    try {
      console.log(`🤖 Trying local model (${e('LOCAL_LLM_MODEL') || 'qwen2.5:7b'})...`);
      options.onModelResolved?.(null);
      const text = await runTrackedProvider(options, `Local (${e('LOCAL_LLM_MODEL') || 'qwen2.5:7b'})`, () => localLLM(sys, userMessage, history, temp, options));
      console.log('✅ Local LLM OK');
      recordModelSuccess('LocalLLM', Date.now() - t0);
      return { response: text, provider: `Local (${e('LOCAL_LLM_MODEL') || 'qwen2.5:7b'})` };
    } catch (err) {
      throwIfAborted(options);
      recordModelFailure('LocalLLM');
      console.error(`❌ Local LLM: ${safeProviderErrorCategory(err)} — falling back to cloud`);
    }
  }

  if (localOnly) {
    return {
      response: 'Local-only mode is enabled and local inference is unavailable. Configure and start the local model endpoint; ZEARN did not send this request to a hosted provider.',
      provider: 'offline',
    };
  }

  // Optional balanced mode spreads successful requests over configured providers.
  // It is explicit because enabling it can send traffic to billable APIs.
  if (['round_robin', 'balanced'].includes(String(e('AI_ROUTING_STRATEGY') || '').toLowerCase())) {
    return await runBalancedProviderChain(taskType, sys, userMessage, history, temp, options);
  }

  // Use a configured preferred provider only after local inference had a chance.
  const preferred = await tryPrimaryProvider(taskType, sys, userMessage, history, temp, options, tried);
  if (preferred) return preferred;

  // ── Try Groq (multi-key) ──────────────────────────────────
  const groqSlot = getGroqKey();
  if (groqSlot) {
    const t0 = Date.now();
    try {
      console.log(`🤖 Trying ${groqSlot.slot} (temp=${temp})...`);
      options.onModelResolved?.(null);
      const text = await runTrackedProvider(options, groqSlot.slot, () => groq(groqSlot.key, sys, userMessage, history, temp, getConfiguredModel('groq', taskType), options));
      console.log(`✅ ${groqSlot.slot} OK`);
      recordModelSuccess(groqSlot.slot, Date.now() - t0);
      return { response: text, provider: `Groq (${groqSlot.slot})` };
    } catch (err) {
      throwIfAborted(options);
      tried.push(groqSlot.slot);
      recordModelFailure(groqSlot.slot);
      const isRate = /429|quota|rate.?limit|too.?many|exhausted|exceeded/i.test(err.message);
      noteFailure(groqSlot.slot, err);
      cooldown(groqSlot.slot, isRate ? RATE_CD : ERR_CD);
      console.error(`❌ ${groqSlot.slot}: ${safeProviderErrorCategory(err)}`);
    }
  }

  // ── Try Gemini (multi-key) ────────────────────────────────
  const geminiSlot = getGeminiKey();
  if (geminiSlot) {
    const t0 = Date.now();
    try {
      console.log(`🤖 Trying ${geminiSlot.slot} (temp=${temp})...`);
      options.onModelResolved?.(null);
      const text = await runTrackedProvider(options, geminiSlot.slot, () => gemini(geminiSlot.key, sys, userMessage, history, temp, getConfiguredModel('gemini', taskType), options));
      console.log(`✅ ${geminiSlot.slot} OK`);
      recordModelSuccess(geminiSlot.slot, Date.now() - t0);
      return { response: text, provider: `Gemini (${geminiSlot.slot})` };
    } catch (err) {
      throwIfAborted(options);
      tried.push(geminiSlot.slot);
      recordModelFailure(geminiSlot.slot);
      const isRate = /429|quota|rate.?limit|too.?many|exhausted/i.test(err.message);
      noteFailure(geminiSlot.slot, err);
      cooldown(geminiSlot.slot, isRate ? RATE_CD : ERR_CD);
      console.error(`❌ ${geminiSlot.slot}: ${safeProviderErrorCategory(err)}`);
    }
  }

  // ── Try single-key providers ──────────────────────────────
  const singleByName = new Map(SINGLE_PROVIDERS.map(p => [p.name, p]));
  const singleOutcome = await runProviderChain(SINGLE_PROVIDERS.map(p => p.name), {
    isAvailable: name => Boolean(singleByName.get(name)?.key()),
    isReady: name => ready(name),
    run: async name => {
      const p = singleByName.get(name);
      const t0 = Date.now();
      console.log(`🤖 Trying ${name} (temp=${temp})...`);
      options.onModelResolved?.(null);
      const text = await runTrackedProvider(options, name, () => p.fn(p.key(), sys, userMessage, history, temp, { ...options, taskType }));
      console.log(`✅ ${name} OK`);
      recordModelSuccess(name, Date.now() - t0);
      return text;
    },
    markCooldown: (name, err) => {
      throwIfAborted(options);
      tried.push(name);
      recordModelFailure(name);
      const isRate = /429|quota|rate.?limit|too.?many|exhausted/i.test(err.message);
      noteFailure(name, err);
      cooldown(name, isRate ? RATE_CD : ERR_CD);
      console.error(`❌ ${name}: ${safeProviderErrorCategory(err)}`);
    },
    log: message => console.log(message),
  });
  if (singleOutcome.ok) return { response: singleOutcome.result, provider: singleOutcome.provider };

  const configuredProviders = getProviderStatus().filter(provider => provider.configured);
  const diagnosis = configuredProviders.length === 0
    ? 'No inference provider is configured on this backend. In Render, open the zearn-backend service → Environment and add a valid server-side key such as OPENROUTER_API_KEY, GEMINI_API_KEY, or GROQ_API_KEY. For private local inference, configure LOCAL_LLM_URL and LOCAL_LLM_MODEL on the backend host or connect it through the authenticated local-model gateway; localhost on Render is not your PC.'
    : `Configured providers were unavailable${tried.length ? ` (${tried.join(', ')})` : ' or are in cooldown'}. Open ZEARN Admin → AI diagnostics and run a provider-pinned test to see the safe error category.`;
  return {
    response: `⚠️ ZEARN has no working language model right now (tried: ${tried.join(', ') || 'none configured'}${pausedNote()}).\n\n${diagnosis}\n\nNever expose an unauthenticated Ollama port to the internet.`,
    provider: 'offline'
  };
}

// Give users actionable provider diagnostics without echoing raw upstream
// response bodies, which can contain account metadata or other sensitive data.
function summarizeVisionProviderError(error) {
  const message = String(error?.message || error || '');
  const status = Number(message.match(/\bHTTP\s+(\d{3})\b/i)?.[1]);
  if (status === 401 || status === 403) return `authentication/permission rejected (HTTP ${status})`;
  if (status === 404) return 'model or endpoint not found (HTTP 404)';
  if (status === 429) return 'provider quota or rate limit reached (HTTP 429)';
  if (status === 400) return 'request rejected; check vision model and image support (HTTP 400)';
  if (status >= 500) return `provider service error (HTTP ${status})`;
  if (/timeout|timed out/i.test(message)) return 'provider timed out';
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET/i.test(message)) return 'provider network connection failed';
  if (/empty response/i.test(message)) return 'provider returned an empty response';
  return 'provider request failed; inspect backend logs';
}

function isVisionCapabilityRefusal(text) {
  const output = typeof text === 'string' ? text.slice(0, 6000) : '';
  return /\btext[- ]based\s+(?:AI\s+)?(?:assistant|model)\b|\b(?:can't|cannot|do not|don't)\s+(?:see|view|access|analyze)\s+(?:the\s+)?(?:images?|photos?|pictures?)\b|\b(?:no|not have)\s+(?:the\s+)?capability\s+to\s+(?:visually|view|analyze)\b|\bonly respond based on (?:the )?text input\b/i.test(output);
}

export function getProviderStatus() {
  const rows = [];
  const state = (id, slot, configured) => {
    if (!configured) return 'not configured';
    const test = getLastProviderTests()[id];
    if (test) return test.success ? 'tested-ok' : 'test-failed';
    return ready(slot) ? 'configured' : 'cooldown';
  };
  const localConfigured = !!e('LOCAL_LLM_URL');
  rows.push({ id: 'local', name: `Local (${e('LOCAL_LLM_MODEL') || 'qwen2.5:7b'})`, configured: localConfigured, status: state('local', 'LocalLLM', localConfigured), model: e('LOCAL_LLM_MODEL') || 'qwen2.5:7b', requiredEnv: ['LOCAL_LLM_URL'], setupHint: 'Must be reachable from the backend host; Render localhost is not the owner PC.' });
  for (let i = 1; i <= 4; i++) {
    const k = e(`GROQ_API_KEY_${i}`);
    if (k) rows.push({ id: 'groq', name: `Groq_${i}`, configured: true, status: state('groq', `Groq_${i}`, true), model: getConfiguredModel('groq', 'general') || 'llama-3.3-70b-versatile', requiredEnv: ['GROQ_API_KEY', 'GROQ_API_KEY_1 … GROQ_API_KEY_4'] });
  }
  if (e('GROQ_API_KEY')) rows.push({ id: 'groq', name: 'Groq', configured: true, status: state('groq', 'Groq', true), model: getConfiguredModel('groq', 'general') || 'llama-3.3-70b-versatile', requiredEnv: ['GROQ_API_KEY'] });
  if (!rows.some(row => row.id === 'groq')) rows.push({ id: 'groq', name: 'Groq', configured: false, status: 'not configured', model: getConfiguredModel('groq', 'general') || 'llama-3.3-70b-versatile', requiredEnv: ['GROQ_API_KEY or GROQ_API_KEY_1 … GROQ_API_KEY_4'] });

  for (let i = 1; i <= 7; i++) {
    const k = e(`GEMINI_API_KEY_${i}`);
    if (k) rows.push({ id: 'gemini', name: `Gemini_${i}`, configured: true, status: state('gemini', `Gemini_${i}`, true), model: getConfiguredModel('gemini', 'general') || 'gemini-3.6-flash', requiredEnv: ['GEMINI_API_KEY', 'GEMINI_API_KEY_1 … GEMINI_API_KEY_7'] });
  }
  if (e('GEMINI_API_KEY')) rows.push({ id: 'gemini', name: 'Gemini', configured: true, status: state('gemini', 'Gemini', true), model: getConfiguredModel('gemini', 'general') || 'gemini-3.6-flash', requiredEnv: ['GEMINI_API_KEY'] });
  if (!rows.some(row => row.id === 'gemini')) rows.push({ id: 'gemini', name: 'Gemini', configured: false, status: 'not configured', model: getConfiguredModel('gemini', 'general') || 'gemini-3.6-flash', requiredEnv: ['GEMINI_API_KEY or GEMINI_API_KEY_1 … GEMINI_API_KEY_7'] });

  for (const p of SINGLE_PROVIDERS) {
    const id = ({ CompatibleLLM: 'custom_llm', Together: 'together', Mistral: 'mistral', Cohere: 'cohere', OpenRouter: 'openrouter', OpenAI: 'openai', Grok: 'grok', Anthropic: 'anthropic' })[p.name];
    const models = { custom_llm: getConfiguredModel('custom_llm', 'general') || e('CUSTOM_LLM_MODEL') || 'provider default', together: getConfiguredModel('together', 'general') || 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free', mistral: getConfiguredModel('mistral', 'general') || 'mistral-small-latest', cohere: getConfiguredModel('cohere', 'general') || 'command-r-08-2024', openrouter: getConfiguredModel('openrouter', 'general') || 'meta-llama/llama-3.3-70b-instruct:free', openai: getConfiguredModel('openai', 'general') || 'gpt-4o-mini', grok: getConfiguredModel('grok', 'general') || 'grok-4.7', anthropic: getConfiguredModel('anthropic', 'general') || 'claude-sonnet-5-5' };
    const isConfigured = !!p.key();
    const requiredEnv = ({
      CompatibleLLM: ['CUSTOM_LLM_BASE_URL'], Together: ['TOGETHER_API_KEY'], Mistral: ['MISTRAL_API_KEY'],
      Cohere: ['COHERE_API_KEY'], OpenRouter: ['OPENROUTER_API_KEY'], OpenAI: ['OPENAI_API_KEY'],
      Grok: ['GROK_API_KEY', 'XAI_API_KEY'], Anthropic: ['ANTHROPIC_API_KEY'],
    })[p.name];
    const hint = p.name === 'Grok'
      ? { setupHint: 'xAI documents this credential as XAI_API_KEY; GROK_API_KEY is also accepted.' }
      : {};
    rows.push({ id, name: p.name, configured: isConfigured, status: state(id, p.name, isConfigured), model: models[id], requiredEnv, ...hint });
  }
  const visionConfigured = !!(e('CUSTOM_LLM_BASE_URL') && e('CUSTOM_LLM_MODEL_VISION'));
  rows.push({ id: 'custom_llm_vision', name: 'CompatibleLLM Vision', configured: visionConfigured, status: state('custom_llm_vision', 'CompatibleLLMVision', visionConfigured), model: e('CUSTOM_LLM_MODEL_VISION') || null, requiredEnv: ['CUSTOM_LLM_BASE_URL', 'CUSTOM_LLM_MODEL_VISION'] });
  return rows.map(row => {
    const configurationError = getProviderConfigurationError(row.id, 'general');
    const lastTest = getLastProviderTests()[row.id] || null;
    return {
      ...row,
      configurationError,
      diagnosticState: getProviderDiagnosticState({
        configured: row.configured,
        configurationError,
        lastTest,
      }),
      lastTest,
    };
  });
}

// Credentials ZEARN detects but deliberately does not route chat to. Cursor's
// public APIs cover team/admin, analytics, Bugbot and Cloud Agents; Cursor's
// docs state they are not a standalone model-inference or chat-completions API.
// Adding an adapter would mean inventing an endpoint, so this only reports.
const UNSUPPORTED_CREDENTIALS = [
  {
    env: 'CURSOR_API_KEY',
    name: 'Cursor',
    reason: "Cursor's public APIs are team/admin, analytics, Bugbot and Cloud Agents APIs; Cursor documents that they are not a standalone model-inference or chat-completions API. ZEARN does not route chat to Cursor and does not invent an endpoint.",
    docs: 'https://cursor.com/docs/api',
  },
];

export function getUnsupportedCredentials() {
  return UNSUPPORTED_CREDENTIALS.filter(item => Boolean(e(item.env)))
    .map(({ env, name, reason, docs }) => ({ env, name, configured: true, usableForChat: false, reason, docs }));
}

function validateEndpoint(value, { production = process.env.NODE_ENV === 'production' } = {}) {
  if (typeof value !== 'string' || !value.trim()) return 'Endpoint URL is missing.';
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    const loopback = ['localhost', '127.0.0.1', '::1'].includes(host);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
      return 'Endpoint must use HTTP(S) and must not contain credentials, query parameters, or a fragment.';
    }
    if (production && url.protocol !== 'https:' && !loopback) return 'Remote provider endpoints must use HTTPS in production.';
    return null;
  } catch {
    return 'Endpoint URL is invalid.';
  }
}

function validateModelId(value) {
  if (typeof value !== 'string' || !value.trim()) return 'Model identifier is missing.';
  if (value.length > 160 || /[\u0000-\u001f\u007f]/.test(value)) return 'Model identifier is invalid.';
  return null;
}

/** Validate only shape and required task capability; this does not test reachability or model existence. */
export function getProviderConfigurationError(providerId, taskType = 'general', env = process.env) {
  const task = String(taskType || 'general').toLowerCase();
  if (providerId === 'local') {
    const endpointError = validateEndpoint(env.LOCAL_LLM_URL, { production: env.NODE_ENV === 'production' });
    if (endpointError) return endpointError;
    const model = task === 'vision' ? env.LOCAL_VISION_MODEL || 'moondream:latest' : env.LOCAL_LLM_MODEL || 'qwen2.5:7b';
    return task === 'vision' && !model ? 'A local vision model identifier is required for image probes.' : validateModelId(model);
  }
  if (providerId === 'custom_llm' || providerId === 'custom_llm_vision') {
    const endpointError = validateEndpoint(env.CUSTOM_LLM_BASE_URL, { production: env.NODE_ENV === 'production' });
    if (endpointError) return endpointError;
    const model = providerId === 'custom_llm_vision' || task === 'vision'
      ? env.CUSTOM_LLM_MODEL_VISION
      : getConfiguredModel('custom_llm', task, env) || env.CUSTOM_LLM_MODEL || 'provider default';
    return (providerId === 'custom_llm_vision' || task === 'vision') && !model
      ? 'A vision-capable model identifier is required for image probes.'
      : validateModelId(model);
  }
  if (task === 'vision' && providerId === 'groq' && !getConfiguredModel('groq', 'vision', env)) {
    return 'Set GROQ_MODEL_VISION to a model that supports image input before testing vision.';
  }
  const model = getConfiguredModel(providerId, task, env);
  return model ? validateModelId(model) : null;
}

export function getSelectedModelForProvider(providerName, taskType = 'general', hasImage = false) {
  const provider = String(providerName || '').toLowerCase();
  const task = hasImage ? 'vision' : taskType;
  if (provider === 'offline' || !provider) return null;
  if (provider.startsWith('local')) return hasImage ? e('LOCAL_VISION_MODEL') || 'moondream:latest' : e('LOCAL_LLM_MODEL') || 'qwen2.5:7b';
  if (provider.includes('compatiblellm vision')) return e('CUSTOM_LLM_MODEL_VISION') || null;
  if (provider.includes('compatiblellm')) return hasImage
    ? e('CUSTOM_LLM_MODEL_VISION') || getConfiguredModel('custom_llm', task) || e('CUSTOM_LLM_MODEL') || 'default'
    : getConfiguredModel('custom_llm', task) || e('CUSTOM_LLM_MODEL') || 'default';
  if (provider.startsWith('groq')) return getConfiguredModel('groq', task) || 'llama-3.3-70b-versatile';
  if (provider.startsWith('gemini')) return getConfiguredModel('gemini', task) || 'gemini-3.6-flash';
  if (provider.includes('openrouter')) return getConfiguredModel('openrouter', task)
    || (hasImage ? 'meta-llama/llama-3.2-11b-vision-instruct:free' : 'meta-llama/llama-3.3-70b-instruct:free');
  if (provider.startsWith('grok')) return getConfiguredModel('grok', task) || 'grok-4.7';
  if (provider.startsWith('anthropic')) return getConfiguredModel('anthropic', task) || 'claude-sonnet-5-5';
  if (provider.startsWith('together')) return getConfiguredModel('together', task) || (hasImage ? 'meta-llama/Llama-3.2-11B-Vision-Instruct-Turbo' : 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free');
  if (provider.startsWith('mistral')) return getConfiguredModel('mistral', task) || 'mistral-small-latest';
  if (provider.startsWith('cohere')) return getConfiguredModel('cohere', task) || 'command-r-08-2024';
  if (provider.startsWith('openai')) return getConfiguredModel('openai', task) || 'gpt-4o-mini';
  return null;
}

// ── HELPERS ───────────────────────────────────────────────────
function msgs(sys, user, hist, max) {
  const r = [];
  if (sys) r.push({ role: 'system', content: sys });
  for (const h of hist.slice(-max)) r.push({ role: h.role === 'assistant' ? 'assistant' : 'user', content: h.content });
  r.push({ role: 'user', content: user });
  return r;
}

function requestSignal(options = {}, timeoutMs = 120000) {
  const timeout = AbortSignal.timeout(timeoutMs);
  return options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
}

function throwIfAborted(options = {}) {
  if (options.signal?.aborted) throw options.signal.reason || new Error('Request cancelled');
}

function post(host, path, headers, body, signal) {
  return new Promise((resolve, reject) => {
    const b = JSON.stringify(body);
    const req = https.request(
      {
        hostname: host, path, method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(b) }
      },
      res => {
        let d = '';
        res.on('data', c => d += c);
        res.on('end', () => {
          if (res.statusCode >= 400) reject(new Error(`HTTP ${res.statusCode}: ${d.slice(0, 400)}`));
          else {
            try { resolve(JSON.parse(d)); }
            catch (e) { reject(new Error(`JSON parse error: ${d.slice(0, 200)}`)); }
          }
        });
      }
    );
    req.on('error', reject);
    const abortRequest = () => req.destroy(signal.reason || new Error('Request cancelled'));
    if (signal?.aborted) abortRequest();
    else signal?.addEventListener('abort', abortRequest, { once: true });
    req.on('close', () => signal?.removeEventListener('abort', abortRequest));
    req.setTimeout(45000, () => req.destroy(new Error('Timeout after 45s')));
    req.write(b);
    req.end();
  });
}

// ── LOCAL / SELF-HOSTED MODEL (zero API keys) ─────────────────
// Works with any OpenAI-compatible local server: Ollama, LM Studio,
// llama.cpp, vLLM, text-generation-webui. Set LOCAL_LLM_URL (e.g.
// http://localhost:11434/v1 for Ollama) and LOCAL_LLM_MODEL. Uses Node's
// built-in fetch. This is the answer to "tired of API keys" — run your
// own model and ZEARN never touches a cloud provider.
async function localLLM(sys, user, hist, temp = 0.5, options = {}) {
  const base = e('LOCAL_LLM_URL').replace(/\/+$/, '');
  const model = e('LOCAL_LLM_MODEL') || 'qwen2.5:7b';
  const headers = buildLocalModelHeaders({
    baseUrl: base,
    apiKey: e('LOCAL_LLM_KEY'),
    accessClientId: e('LOCAL_LLM_CF_ACCESS_CLIENT_ID'),
    accessClientSecret: e('LOCAL_LLM_CF_ACCESS_CLIENT_SECRET'),
  });
  const resp = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers,
    redirect: 'error',
    body: JSON.stringify({ model, messages: msgs(sys, user, hist, 8), temperature: temp, max_tokens: outputLimit(options, 16000), stream: false }),
    signal: requestSignal(options),
  });
  if (!resp.ok) throw new Error(`Local LLM HTTP ${resp.status}: ${(await resp.text()).slice(0, 200)}`);
  const j = await resp.json();
  emitResolvedModel(options, j.model);
  const text = j.choices?.[0]?.message?.content || j.message?.content;
  if (!text) throw new Error('Local LLM: empty response');
  return text;
}

// OpenAI-compatible inference endpoints (vLLM, llama.cpp, LM Studio,
// Ollama, or hosted open-weight model gateways) share one adapter.
export function buildCompatibleMessages(sys, user, hist = [], image = '', imageMime = 'image/jpeg') {
  const messages = msgs(sys, user, Array.isArray(hist) ? hist : [], 8);
  if (image && messages.length) {
    messages[messages.length - 1].content = [
      { type: 'text', text: user || 'Describe what you see in this image.' },
      { type: 'image_url', image_url: { url: `data:${imageMime};base64,${image}` } },
    ];
  }
  return messages;
}

export function isCloudflareWorkersAI(baseUrl, model) {
  if (!baseUrl || !model?.startsWith('@cf/')) return false;
  try {
    const url = new URL(baseUrl);
    return url.protocol === 'https:' && url.hostname === 'api.cloudflare.com'
      && /\/client\/v4\/accounts\/[^/]+\/ai\/v1\/?$/.test(url.pathname);
  } catch { return false; }
}

async function cloudflareWorkersAIVision(sys, user, hist, temp, image, imageMime, model, options = {}) {
  const base = new URL(e('CUSTOM_LLM_BASE_URL'));
  const url = new URL(`${base.pathname.replace(/\/+$/, '')}/chat/completions`, base.origin);
  const headers = { 'Content-Type': 'application/json' };
  if (e('CUSTOM_LLM_KEY')) headers.Authorization = `Bearer ${e('CUSTOM_LLM_KEY')}`;
  const messages = buildCompatibleMessages(sys, user, Array.isArray(hist) ? hist : [], image, imageMime);
  const response = await fetch(url, {
    method: 'POST', headers,
    body: JSON.stringify({ model, messages, temperature: temp, max_tokens: outputLimit(options, 4096) }),
    signal: requestSignal(options),
    redirect: 'error',
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    const detail = payload.errors?.[0]?.message || payload.error?.message || `HTTP ${response.status}`;
    throw new Error(`Cloudflare Workers AI vision: ${detail}`);
  }
  emitResolvedModel(options, payload.model);
  const content = payload.choices?.[0]?.message?.content;
  const text = typeof content === 'string' ? content
    : Array.isArray(content) ? content.filter(part => part?.type === 'text').map(part => part.text).join('\n')
      : payload.result?.response || payload.result?.text || payload.response;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Cloudflare Workers AI vision returned an empty response');
  return text;
}

async function compatibleLLM(sys, user, hist, temp = 0.65, options = {}) {
  const base = e('CUSTOM_LLM_BASE_URL')?.replace(/\/+$/, '');
  if (!base) throw new Error('CUSTOM_LLM_BASE_URL is not configured');
  const url = new URL(`${base}/chat/completions`);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Custom model endpoint must use HTTP or HTTPS');
  const headers = { 'Content-Type': 'application/json' };
  if (e('CUSTOM_LLM_KEY')) headers.Authorization = `Bearer ${e('CUSTOM_LLM_KEY')}`;
  const taskType = options.taskType || classifyTask(user);
  const response = await fetch(url, {
    method: 'POST', headers,
    body: JSON.stringify({
      model: options.model || getConfiguredModel('custom_llm', taskType) || e('CUSTOM_LLM_MODEL') || 'default',
      messages: buildCompatibleMessages(sys, user, hist, options.image, options.imageMime),
      temperature: temp, max_tokens: outputLimit(options, 8192),
    }),
    signal: requestSignal(options),
  });
  if (!response.ok) throw new Error(`Compatible model HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`);
  const payload = await response.json();
  emitResolvedModel(options, payload.model);
  const text = payload.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Compatible model returned an empty response');
  return text;
}

async function tryPrimaryProvider(taskType, sys, user, history, temp, options, tried, providerOverride = null) {
  const provider = providerOverride || getPrimaryProvider(taskType);
  if (!provider) return null;

  let candidate;
  if (provider === 'groq') {
    const slot = getGroqKey(Boolean(providerOverride));
    if (slot) candidate = { name: slot.slot, run: () => groq(slot.key, sys, user, history, temp, getConfiguredModel('groq', taskType), options) };
  } else if (provider === 'gemini') {
    const slot = getGeminiKey(Boolean(providerOverride));
    if (slot) candidate = { name: slot.slot, run: () => gemini(slot.key, sys, user, history, temp, getConfiguredModel('gemini', taskType), options) };
  } else {
    const tableName = ({ custom_llm: 'CompatibleLLM', openai: 'OpenAI' })[provider] || provider[0].toUpperCase() + provider.slice(1);
    const entry = SINGLE_PROVIDERS.find(item => item.name === tableName);
    if (entry && entry.key()) candidate = { name: entry.name, run: () => entry.fn(entry.key(), sys, user, history, temp, options) };
  }
  if (!candidate || (!providerOverride && !ready(candidate.name))) return null;

  const started = Date.now();
  try {
    console.log(`[ModelRouter] Preferred ${provider} for ${taskType}`);
    options.onModelResolved?.(null);
    const text = await runTrackedProvider(options, candidate.name, candidate.run, { imageIncluded: Boolean(options.image) });
    recordModelSuccess(candidate.name, Date.now() - started);
    return { response: text, provider: candidate.name };
  } catch (error) {
    throwIfAborted(options);
    tried.push(candidate.name);
    recordModelFailure(candidate.name);
    const isRate = /429|quota|rate.?limit|too.?many|exhausted|exceeded/i.test(error.message);
    noteFailure(candidate.name, error);
    if (!providerOverride) cooldown(candidate.name, isRate ? RATE_CD : ERR_CD);
    console.warn(`[ModelRouter] Preferred ${provider} failed; using fallback chain: ${safeProviderErrorCategory(error)}`);
    if (providerOverride) return { response: `${provider}: ${safeProviderErrorCategory(error)}`, provider: 'offline' };
    return null;
  }
}

// ── LOCAL / OLLAMA VISION (zero API keys) ─────────────────────
// Sends an image to a local vision model (Ollama llama3.2-vision / llava,
// or any OpenAI-compatible local server). Set LOCAL_LLM_URL and
// LOCAL_VISION_MODEL. This is how "my Ollama can see images" works.
async function runBalancedProviderChain(taskType, sys, user, history, temp, options) {
  const candidates = [];
  for (const provider of getProviderOrder(taskType)) {
    if (provider === 'groq') {
      const slot = getGroqKey();
      if (slot) candidates.push({ slot: slot.slot, name: `Groq (${slot.slot})`, run: () => groq(slot.key, sys, user, history, temp, getConfiguredModel('groq', taskType), options) });
    } else if (provider === 'gemini') {
      const slot = getGeminiKey();
      if (slot) candidates.push({ slot: slot.slot, name: `Gemini (${slot.slot})`, run: () => gemini(slot.key, sys, user, history, temp, getConfiguredModel('gemini', taskType), options) });
    } else {
      const tableName = ({ custom_llm: 'CompatibleLLM' })[provider] || provider[0].toUpperCase() + provider.slice(1);
      const entry = SINGLE_PROVIDERS.find(item => item.name === tableName);
      const key = entry?.key();
      if (entry && key) candidates.push({ slot: entry.name, name: entry.name,
        run: () => entry.fn(key, sys, user, history, temp, { ...options, taskType }) });
    }
  }
  const tried = [];
  if (candidates.length) {
    const start = (providerCursors.get(taskType) || 0) % candidates.length;
    for (let offset = 0; offset < candidates.length; offset++) {
      const index = (start + offset) % candidates.length;
      const candidate = candidates[index];
      if (!ready(candidate.slot)) continue;
      const started = Date.now();
      try {
        console.log(`[ModelRouter] Trying ${candidate.name} for ${taskType} (round-robin)`);
        options.onModelResolved?.(null);
        const response = await runTrackedProvider(options, candidate.name, candidate.run, { imageIncluded: Boolean(options.image) });
        recordModelSuccess(candidate.slot, Date.now() - started);
        providerCursors.set(taskType, (index + 1) % candidates.length);
        return { response, provider: candidate.name };
      } catch (error) {
        throwIfAborted(options);
        tried.push(candidate.name);
        recordModelFailure(candidate.slot);
        const isRate = /429|quota|rate.?limit|too.?many|exhausted|exceeded/i.test(error.message);
        noteFailure(candidate.slot, error);
        cooldown(candidate.slot, isRate ? RATE_CD : ERR_CD);
        console.warn(`[ModelRouter] ${candidate.name} failed; trying next configured provider: ${safeProviderErrorCategory(error)}`);
      }
    }
  }
  return {
    response: `⚠️ ZEARN has no working language model right now (tried: ${tried.join(', ') || 'none configured'}). Configure one or more provider keys on the backend, or set LOCAL_LLM_URL and LOCAL_LLM_MODEL.`,
    provider: 'offline',
  };
}

async function localVision(sys, user, hist, temp, imageBase64, imageMime, options = {}) {
  const base = e('LOCAL_LLM_URL').replace(/\/+$/, '');
  const model = e('LOCAL_VISION_MODEL') || 'moondream:latest';
  const dataUri = `data:${imageMime};base64,${imageBase64}`;
  const messages = [];
  if (sys) messages.push({ role: 'system', content: sys });
  messages.push({
    role: 'user',
    content: [
      { type: 'text', text: user || 'Describe what you see in this image in detail.' },
      { type: 'image_url', image_url: { url: dataUri } },
    ],
  });
  const headers = buildLocalModelHeaders({
    baseUrl: base,
    apiKey: e('LOCAL_LLM_KEY'),
    accessClientId: e('LOCAL_LLM_CF_ACCESS_CLIENT_ID'),
    accessClientSecret: e('LOCAL_LLM_CF_ACCESS_CLIENT_SECRET'),
  });
  const resp = await fetch(`${base}/chat/completions`, {
    method: 'POST', headers,
    redirect: 'error',
    body: JSON.stringify({ model, messages, temperature: temp, max_tokens: outputLimit(options, 4096), stream: false }),
    signal: requestSignal(options, 180000),
  });
  if (!resp.ok) throw new Error(`Local vision HTTP ${resp.status}: ${(await resp.text()).slice(0, 200)}`);
  const j = await resp.json();
  emitResolvedModel(options, j.model);
  const text = j.choices?.[0]?.message?.content || j.message?.content;
  if (!text) throw new Error('Local vision: empty response');
  return text;
}

// ── GROQ ──────────────────────────────────────────────────────
async function groq(key, sys, user, hist, temp = 0.65, configuredModel, options = {}) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: configuredModel || 'llama-3.3-70b-versatile',
      messages: options.image
        ? buildCompatibleMessages(sys, user, hist, options.image, options.imageMime || 'image/jpeg')
        : msgs(sys, user, hist, 8),
      temperature: temp,
      max_tokens: outputLimit(options, 16000),
    }),
    redirect: 'error',
    signal: requestSignal(options),
  });
  if (!response.ok) throw new Error(`Groq HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`);
  const j = await response.json();
  if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
  emitResolvedModel(options, j.model);
  const text = j.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Groq returned an empty response');
  return text;
}

// ── GEMINI ────────────────────────────────────────────────────
async function gemini(key, sys, user, hist, temp = 0.65, configuredModel, options = {}) {
  const contents = [
    ...hist.slice(-10).map(h => ({ role: h.role === 'assistant' ? 'model' : 'user', parts: [{ text: h.content }] })),
    { role: 'user', parts: [{ text: user }] },
  ];
  const body = { contents, generationConfig: { temperature: temp, maxOutputTokens: outputLimit(options, 8192) } };
  if (sys) body.systemInstruction = { parts: [{ text: sys }] };
  const j = await post(
    'generativelanguage.googleapis.com',
    `/v1beta/models/${encodeURIComponent(configuredModel || 'gemini-3.6-flash')}:generateContent?key=${key}`,
    {}, body, requestSignal(options)
  );
  if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
  emitResolvedModel(options, j.modelVersion);
  const text = j.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini: empty response');
  return text;
}

// ── GEMINI (VISION) ───────────────────────────────────────────
async function anthropic(key, sys, user, hist, temp = 0.65, taskType = 'general', imageBase64 = null, imageMime = 'image/jpeg', options = {}) {
  const messages = hist.slice(-8).map(item => ({
    role: item.role === 'assistant' ? 'assistant' : 'user',
    content: String(item.content || ''),
  })).filter(item => item.content);
  const content = imageBase64
    ? [
      { type: 'image', source: { type: 'base64', media_type: imageMime, data: imageBase64 } },
      { type: 'text', text: user || 'Describe what you see in this image.' },
    ]
    : user;
  messages.push({ role: 'user', content });
  const body = {
    model: getConfiguredModel('anthropic', taskType) || 'claude-sonnet-5-5',
    max_tokens: outputLimit(options, 8192),
    messages,
    ...(sys ? { system: sys } : {}),
    temperature: temp,
  };
  const response = await post('api.anthropic.com', '/v1/messages', {
    'x-api-key': key,
    'anthropic-version': '2023-06-01',
  }, body, requestSignal(options));
  emitResolvedModel(options, response.model);
  const text = response.content?.filter(block => block.type === 'text').map(block => block.text).join('\n').trim();
  if (!text) throw new Error('Anthropic returned an empty response');
  return text;
}

async function geminiVision(key, sys, user, hist, temp, imageBase64, imageMime, configuredModel, options = {}) {
  const contents = [
    ...hist.slice(-6).map(h => ({ role: h.role === 'assistant' ? 'model' : 'user', parts: [{ text: h.content }] })),
    {
      role: 'user',
      parts: [
        { text: user || 'Describe what you see in this image.' },
        { inline_data: { mime_type: imageMime, data: imageBase64 } },
      ],
    },
  ];
  const body = { contents, generationConfig: { temperature: temp, maxOutputTokens: outputLimit(options, 8192) } };
  if (sys) body.systemInstruction = { parts: [{ text: sys }] };
  const j = await post(
    'generativelanguage.googleapis.com',
    `/v1beta/models/${encodeURIComponent(configuredModel || 'gemini-3.6-flash')}:generateContent?key=${key}`,
    {}, body, requestSignal(options)
  );
  if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
  emitResolvedModel(options, j.modelVersion);
  const text = j.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini vision: empty response');
  return text;
}

// ── OPENROUTER (VISION) — free multimodal fallback when Gemini is out of quota ──
// OpenRouter uses the OpenAI chat-completions shape with an image_url part,
// and it wants the FULL data URI, not raw base64.
async function openrouterVision(key, sys, user, hist, temp, imageBase64, imageMime, configuredModel, options = {}) {
  const dataUri = `data:${imageMime};base64,${imageBase64}`;
  const messages = [];
  if (sys) messages.push({ role: 'system', content: sys });
  for (const h of hist.slice(-4)) messages.push({ role: h.role === 'assistant' ? 'assistant' : 'user', content: h.content });
  messages.push({
    role: 'user',
    content: [
      { type: 'text', text: user || 'Describe what you see in this image in detail.' },
      { type: 'image_url', image_url: { url: dataUri } },
    ],
  });
  const j = await post('openrouter.ai', '/api/v1/chat/completions',
    { Authorization: `Bearer ${key}`, 'HTTP-Referer': 'https://zearn-frontend.pages.dev', 'X-Title': 'ZEARN AI' },
    { model: configuredModel || 'meta-llama/llama-3.2-11b-vision-instruct:free', messages, temperature: temp, max_tokens: outputLimit(options, 4096) }, requestSignal(options));
  if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
  if (typeof options.onModelResolved === 'function' && typeof j.model === 'string') options.onModelResolved(j.model);
  const text = j.choices?.[0]?.message?.content;
  if (!text) throw new Error('OpenRouter vision: empty response');
  return text;
}

// ── TOGETHER (VISION) — second free multimodal fallback ──
async function togetherVision(key, sys, user, hist, temp, imageBase64, imageMime, options = {}) {
  const model = getConfiguredModel('together', 'vision') || 'meta-llama/Llama-3.2-11B-Vision-Instruct-Turbo';
  const dataUri = `data:${imageMime};base64,${imageBase64}`;
  const messages = [];
  if (sys) messages.push({ role: 'system', content: sys });
  messages.push({
    role: 'user',
    content: [
      { type: 'text', text: user || 'Describe what you see in this image in detail.' },
      { type: 'image_url', image_url: { url: dataUri } },
    ],
  });
  const j = await post('api.together.xyz', '/v1/chat/completions',
    { Authorization: `Bearer ${key}` },
    { model, messages, temperature: temp, max_tokens: outputLimit(options, 4096) }, requestSignal(options));
  if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
  emitResolvedModel(options, j.model);
  const text = j.choices?.[0]?.message?.content;
  if (!text) throw new Error('Together vision: empty response');
  return text;
}

// ── TOGETHER ──────────────────────────────────────────────────
async function together(key, sys, user, hist, temp = 0.65, options = {}) {
  const model = getConfiguredModel('together', options.taskType || classifyTask(user)) || 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free';
  const j = await post('api.together.xyz', '/v1/chat/completions',
    { Authorization: `Bearer ${key}` },
    { model, messages: msgs(sys, user, hist, 6), temperature: temp, max_tokens: outputLimit(options, 16000) }, requestSignal(options));
  if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
  emitResolvedModel(options, j.model);
  return j.choices[0].message.content;
}

// ── MISTRAL ───────────────────────────────────────────────────
async function mistral(key, sys, user, hist, temp = 0.65, options = {}) {
  const model = getConfiguredModel('mistral', options.taskType || classifyTask(user)) || 'mistral-small-latest';
  const j = await post('api.mistral.ai', '/v1/chat/completions',
    { Authorization: `Bearer ${key}` },
    { model, messages: msgs(sys, user, hist, 8), temperature: temp, max_tokens: outputLimit(options, 16000) }, requestSignal(options));
  if (j.error || j.message) throw new Error(j.error?.message || j.message);
  emitResolvedModel(options, j.model);
  return j.choices[0].message.content;
}

// ── COHERE ────────────────────────────────────────────────────
async function cohere(key, sys, user, hist, temp = 0.65, options = {}) {
  const model = getConfiguredModel('cohere', options.taskType || classifyTask(user)) || 'command-r-08-2024';
  const j = await post('api.cohere.com', '/v1/chat',
    { Authorization: `Bearer ${key}` },
    {
      model,
      message: user,
      preamble: sys || undefined,
      chat_history: hist.slice(-6).map(h => ({ role: h.role === 'user' ? 'USER' : 'CHATBOT', message: h.content })),
      temperature: temp,
      max_tokens: outputLimit(options, 16000),
    }, requestSignal(options));
  if (!j.text) throw new Error(j.message || 'Cohere: no text');
  emitResolvedModel(options, j.model);
  return j.text;
}

// ── OPENROUTER ────────────────────────────────────────────────
async function openrouter(key, sys, user, hist, temp = 0.65, configuredModel, taskType = 'general', sessionId, options = {}) {
  const model = configuredModel || 'meta-llama/llama-3.3-70b-instruct:free';
  const plugins = getOpenRouterPlugins(model, taskType);
  const payload = {
    model,
    messages: msgs(sys, user, hist, 6),
    temperature: temp,
    max_tokens: outputLimit(options, 16000),
    ...(plugins.length ? { plugins } : {}),
    ...(plugins.length && sessionId ? { session_id: createHash('sha256').update(String(sessionId)).digest('hex') } : {}),
  };
  const j = await post('openrouter.ai', '/api/v1/chat/completions',
    {
      Authorization: `Bearer ${key}`,
      'HTTP-Referer': 'https://zearn-frontend.pages.dev',
      'X-Title': 'ZEARN AI',
    },
    // FIX: upgraded from 3B → 70B free model (23x more capable, still free)
    payload, requestSignal(options));
  if (j.error) throw new Error(JSON.stringify(j.error));
  if (typeof options.onModelResolved === 'function' && typeof j.model === 'string') options.onModelResolved(j.model);
  const text = j.choices?.[0]?.message?.content;
  if (!text) throw new Error('OpenRouter: empty response');
  console.log(`[ModelRouter] OpenRouter resolved model=${j.model || model} task=${taskType}`);
  return text;
}

export function buildLocalModelHeaders({ baseUrl, apiKey = '', accessClientId = '', accessClientSecret = '' }) {
  const headers = { 'Content-Type': 'application/json' };
  const clientId = String(accessClientId || '').trim();
  const clientSecret = String(accessClientSecret || '').trim();
  if (Boolean(clientId) !== Boolean(clientSecret)) {
    throw new Error('Cloudflare Access requires both client ID and client secret');
  }
  if (clientId) {
    let endpoint;
    try { endpoint = new URL(baseUrl); } catch { throw new Error('LOCAL_LLM_URL must be a valid HTTPS URL when Cloudflare Access is enabled'); }
    if (endpoint.protocol !== 'https:') throw new Error('Cloudflare Access credentials require an HTTPS LOCAL_LLM_URL');
    headers['CF-Access-Client-Id'] = clientId;
    headers['CF-Access-Client-Secret'] = clientSecret;
  }
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  return headers;
}

// ── OPENAI ────────────────────────────────────────────────────
async function openai(key, sys, user, hist, temp = 0.65, options = {}) {
  const model = getConfiguredModel('openai', options.taskType || classifyTask(user)) || 'gpt-4o-mini';
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: options.image
        ? buildCompatibleMessages(sys, user, hist, options.image, options.imageMime || 'image/jpeg')
        : msgs(sys, user, hist, 8),
      temperature: temp,
      max_tokens: outputLimit(options, 16000),
    }),
    redirect: 'error',
    signal: requestSignal(options),
  });
  if (!response.ok) throw new Error(`OpenAI HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`);
  const j = await response.json();
  if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
  emitResolvedModel(options, j.model);
  const text = j.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new Error('OpenAI returned an empty response');
  return text;
}

async function grok(key, sys, user, hist, temp = 0.65, taskType = 'general', imageBase64 = null, imageMime = 'image/jpeg', options = {}) {
  const j = await post('api.x.ai', '/v1/chat/completions',
    { Authorization: `Bearer ${key}` },
    {
      model: getConfiguredModel('grok', taskType) || 'grok-4.7',
      messages: buildCompatibleMessages(sys, user, hist, imageBase64, imageMime),
      temperature: temp,
      max_tokens: outputLimit(options, 8192),
    }, requestSignal(options));
  if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
  emitResolvedModel(options, j.model);
  const text = j.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Grok returned an empty response');
  return text;
}

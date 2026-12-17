/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Bounded, in-memory diagnostics for explicit administrator-triggered model tests.
 * Never stores provider credentials, prompts, or model output.
 */

const MAX_PROVIDERS = 32;
const lastTests = new Map();
const MAX_REQUEST_TRACES = 100;
const requestTraces = [];

function boundedString(value, max = 120) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null;
}

/** Store only operational metadata; never retain user content or credentials. */
export function recordAIRequestTrace(input = {}) {
  const requestId = boundedString(input.requestId, 80);
  if (!requestId) return;
  const attempts = (Array.isArray(input.attempts) ? input.attempts : []).slice(0, 48).map(attempt => ({
    stage: boundedString(attempt?.stage, 24),
    provider: boundedString(attempt?.provider, 100),
    outcome: ['started', 'succeeded', 'failed', 'rejected'].includes(attempt?.outcome) ? attempt.outcome : 'unknown',
    latencyMs: Number.isFinite(attempt?.latencyMs) ? Math.max(0, Math.round(attempt.latencyMs)) : null,
    category: boundedString(attempt?.category, 120),
    imageIncludedInAdapterRequest: Boolean(attempt?.imageIncludedInAdapterRequest),
  }));
  const trace = {
    requestId,
    recordedAt: new Date().toISOString(),
    mode: boundedString(input.mode, 30),
    taskType: boundedString(input.taskType, 30),
    outcome: input.outcome === 'error' ? 'error' : 'completed',
    finalProvider: boundedString(input.finalProvider, 120),
    selectedModel: boundedString(input.selectedModel, 160),
    actualModel: boundedString(input.actualModel, 160),
    imageAttached: Boolean(input.imageAttached),
    imagePayloadAttempted: attempts.some(attempt => attempt.imageIncludedInAdapterRequest),
    knowledgeItems: Number.isFinite(input.knowledgeItems) ? Math.max(0, Math.min(1000, Math.round(input.knowledgeItems))) : 0,
    knowledgeUsed: Number.isFinite(input.knowledgeUsed) ? Math.max(0, Math.min(1000, Math.round(input.knowledgeUsed))) : 0,
    webSources: Number.isFinite(input.webSources) ? Math.max(0, Math.min(1000, Math.round(input.webSources))) : 0,
    latencyMs: Number.isFinite(input.latencyMs) ? Math.max(0, Math.round(input.latencyMs)) : null,
    outputChars: Number.isFinite(input.outputChars) ? Math.max(0, Math.min(2_000_000, Math.round(input.outputChars))) : 0,
    failureCategory: boundedString(input.failureCategory, 120),
    attempts,
  };
  requestTraces.push(trace);
  if (requestTraces.length > MAX_REQUEST_TRACES) requestTraces.splice(0, requestTraces.length - MAX_REQUEST_TRACES);
}

export function getRecentAIRequestTraces(limit = 50) {
  const count = Math.max(1, Math.min(100, Math.floor(Number(limit) || 50)));
  return requestTraces.slice(-count).reverse().map(trace => ({ ...trace, attempts: trace.attempts.map(attempt => ({ ...attempt })) }));
}

export function reportProviderAttempt(options, event) {
  if (typeof options?.onProviderAttempt !== 'function') return;
  const safeEvent = {
    stage: boundedString(event?.stage, 24) || 'answer',
    provider: boundedString(event?.provider, 100),
    outcome: ['started', 'succeeded', 'failed', 'rejected'].includes(event?.outcome) ? event.outcome : 'unknown',
    latencyMs: Number.isFinite(event?.latencyMs) ? Math.max(0, Math.round(event.latencyMs)) : null,
    category: boundedString(event?.category, 120),
    imageIncludedInAdapterRequest: Boolean(event?.imageIncludedInAdapterRequest),
  };
  try { options.onProviderAttempt(safeEvent); } catch {}
}

export function recordProviderTest(providerId, result) {
  if (typeof providerId !== 'string' || !providerId || providerId.length > 80) return;
  lastTests.delete(providerId);
  lastTests.set(providerId, {
    testedAt: new Date().toISOString(),
    success: Boolean(result.success),
    latencyMs: Number.isFinite(result.latencyMs) ? Math.max(0, Math.round(result.latencyMs)) : null,
    category: typeof result.category === 'string' ? result.category.slice(0, 120) : null,
    requestId: typeof result.requestId === 'string' ? result.requestId.slice(0, 80) : null,
    actualProvider: typeof result.actualProvider === 'string' ? result.actualProvider.slice(0, 120) : null,
    actualModel: typeof result.actualModel === 'string' ? result.actualModel.slice(0, 160) : null,
    selectedModel: typeof result.selectedModel === 'string' ? result.selectedModel.slice(0, 160) : null,
    fallbackUsed: Boolean(result.fallbackUsed),
  });
  while (lastTests.size > MAX_PROVIDERS) lastTests.delete(lastTests.keys().next().value);
}

export function getLastProviderTests() {
  return Object.fromEntries([...lastTests].map(([id, result]) => [id, { ...result }]));
}

export function safeProviderErrorCategory(error) {
  const message = String(error?.message || error || '');
  const status = Number(message.match(/\bHTTP\s+(\d{3})\b/i)?.[1]);
  if (status === 401 || status === 403) return `authentication/permission rejected (HTTP ${status})`;
  if (status === 404) {
    if (/model|deployment|engine/i.test(message)) return 'model unavailable (HTTP 404)';
    return 'provider endpoint not found (HTTP 404)';
  }
  if (status === 429) return 'provider quota or rate limit reached (HTTP 429)';
  if (status === 402) return 'billing or credits required (HTTP 402)';
  if (status === 408) return 'provider request timed out (HTTP 408)';
  if (status === 413) return 'request too large for this provider (HTTP 413)';
  if (status === 422) return 'request not accepted by this model (HTTP 422)';
  if (status === 400) return 'request rejected; check model and request capability (HTTP 400)';
  if (status >= 500) return `provider service error (HTTP ${status})`;
  if (/timeout|timed out/i.test(message)) return 'provider timed out';
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|EACCES/i.test(`${message} ${String(error?.cause?.code || '')}`)) return 'provider network connection failed';
  if (/text-only response/i.test(message)) return 'configured model returned a text-only refusal';
  if (/empty response/i.test(message)) return 'provider returned an empty response';
  if (/not configured/i.test(message)) return 'provider is not configured';
  return 'provider request failed; inspect sanitized backend logs';
}

/** A configuration flag is not a health check; only a pinned inference probe can succeed. */
export function getProviderDiagnosticState({ configured = false, configurationError = null, lastTest = null } = {}) {
  if (!configured) return 'not-configured';
  if (configurationError) return 'configuration-invalid';
  if (!lastTest) return 'not-tested';
  if (lastTest.success === true) return 'inference-succeeded';

  const category = String(lastTest.category || '').toLowerCase();
  if (/configuration invalid/.test(category)) return 'configuration-invalid';
  if (/authentication|permission|http 401|http 403/.test(category)) return 'authentication-failure';
  if (/model unavailable|model .*not found|http 404/.test(category)) return 'model-unavailable';
  if (/timed out|timeout/.test(category)) return 'inference-timeout';
  if (/network connection failed|endpoint not found|unreachable|econnrefused|enotfound/.test(category)) return 'provider-unreachable';
  return 'inference-failed';
}

/** Text probes require the expected sentinel; vision probes are explicit and accept non-empty model output. */
export function isValidProviderProbeResponse(response, taskType = 'general') {
  if (typeof response !== 'string' || !response.trim()) return false;
  return String(taskType).toLowerCase() === 'vision' || response.includes('ZEARN_PROVIDER_TEST_OK');
}


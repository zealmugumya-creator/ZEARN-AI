/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Bounded, in-memory diagnostics for explicit administrator-triggered model tests.
 * Never stores provider credentials, prompts, or model output.
 */

const MAX_PROVIDERS = 32;
const lastTests = new Map();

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
  if (status === 404) return 'model or endpoint not found (HTTP 404)';
  if (status === 429) return 'provider quota or rate limit reached (HTTP 429)';
  if (status === 400) return 'request rejected; check model and request capability (HTTP 400)';
  if (status >= 500) return `provider service error (HTTP ${status})`;
  if (/timeout|timed out/i.test(message)) return 'provider timed out';
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET/i.test(message)) return 'provider network connection failed';
  if (/text-only response/i.test(message)) return 'configured model returned a text-only refusal';
  if (/empty response/i.test(message)) return 'provider returned an empty response';
  if (/not configured/i.test(message)) return 'provider is not configured';
  return 'provider request failed; inspect sanitized backend logs';
}


/** Copyright (C) 2026 Mugumya Zeal. All rights reserved. */

import test from 'node:test';
import assert from 'node:assert/strict';
import { getLastProviderTests, getRecentAIRequestTraces, recordAIRequestTrace, recordProviderTest, safeProviderErrorCategory, getProviderDiagnosticState, isValidProviderProbeResponse } from '../aiDiagnostics.js';
import { getReleaseRevision } from '../releaseRevision.js';

test('health release revision accepts only a full Render Git SHA and never reflects arbitrary environment text', () => {
  assert.equal(getReleaseRevision({ RENDER_GIT_COMMIT: 'ABCDEF0123456789ABCDEF0123456789ABCDEF01' }), 'abcdef0123456789abcdef0123456789abcdef01');
  assert.equal(getReleaseRevision({ RENDER_GIT_COMMIT: 'main' }), null);
  assert.equal(getReleaseRevision({ RENDER_GIT_COMMIT: 'a'.repeat(39) }), null);
  assert.equal(getReleaseRevision({ RENDER_GIT_COMMIT: 'a'.repeat(40) + '\nSECRET=value' }), null);
  assert.equal(getReleaseRevision({}), null);
});

test('provider diagnostics retain bounded, secret-free explicit test metadata', () => {
  recordProviderTest('test-provider', {
    success: true,
    latencyMs: 34.8,
    requestId: 'request-1',
    actualProvider: 'Test Provider',
    actualModel: 'test/model',
    selectedModel: 'test/requested-model',
    response: 'must not be retained',
    secret: 'must not be retained',
  });
  const stored = getLastProviderTests()['test-provider'];
  assert.deepEqual(stored, {
    testedAt: stored.testedAt,
    success: true,
    latencyMs: 35,
    category: null,
    requestId: 'request-1',
    actualProvider: 'Test Provider',
    actualModel: 'test/model',
    selectedModel: 'test/requested-model',
    fallbackUsed: false,
  });
  assert.doesNotMatch(JSON.stringify(stored), /must not be retained/);
});

test('provider errors are categorized without echoing upstream content', () => {
  assert.equal(safeProviderErrorCategory(new Error('HTTP 401: invalid key secret-value')), 'authentication/permission rejected (HTTP 401)');
  assert.equal(safeProviderErrorCategory(new Error('HTTP 429: private quota metadata')), 'provider quota or rate limit reached (HTTP 429)');
  assert.equal(safeProviderErrorCategory(new Error('Timeout after 45s')), 'provider timed out');
  assert.equal(safeProviderErrorCategory(new Error('Configured model returned a text-only response')), 'configured model returned a text-only refusal');
  assert.equal(safeProviderErrorCategory(Object.assign(new TypeError('fetch failed'), { cause: { code: 'EACCES' } })), 'provider network connection failed');
  assert.equal(safeProviderErrorCategory(new Error('HTTP 404: model does not exist')), 'model unavailable (HTTP 404)');
  assert.equal(safeProviderErrorCategory(new Error('HTTP 404: path does not exist')), 'provider endpoint not found (HTTP 404)');
});

test('provider diagnostic state distinguishes configuration, untested, inference success, and actionable failures', () => {
  assert.equal(getProviderDiagnosticState({ configured: false }), 'not-configured');
  assert.equal(getProviderDiagnosticState({ configured: true }), 'not-tested');
  assert.equal(getProviderDiagnosticState({ configured: true, configurationError: 'invalid URL' }), 'configuration-invalid');
  assert.equal(getProviderDiagnosticState({ configured: true, lastTest: { success: true } }), 'inference-succeeded');
  assert.equal(getProviderDiagnosticState({ configured: true, lastTest: { category: 'authentication/permission rejected (HTTP 401)' } }), 'authentication-failure');
  assert.equal(getProviderDiagnosticState({ configured: true, lastTest: { category: 'model unavailable (HTTP 404)' } }), 'model-unavailable');
  assert.equal(getProviderDiagnosticState({ configured: true, lastTest: { category: 'provider timed out' } }), 'inference-timeout');
  assert.equal(getProviderDiagnosticState({ configured: true, lastTest: { category: 'provider network connection failed' } }), 'provider-unreachable');
  assert.equal(getProviderDiagnosticState({ configured: true, lastTest: { category: 'provider quota or rate limit reached' } }), 'inference-failed');
});

test('text provider probes require the expected marker and never treat empty or unrelated output as success', () => {
  assert.equal(isValidProviderProbeResponse('ZEARN_PROVIDER_TEST_OK'), true);
  assert.equal(isValidProviderProbeResponse('Here is a general answer.'), false);
  assert.equal(isValidProviderProbeResponse('  '), false);
  assert.equal(isValidProviderProbeResponse({ text: 'ZEARN_PROVIDER_TEST_OK' }), false);
  assert.equal(isValidProviderProbeResponse('I see a simple red circle.', 'vision'), true);
});

test('recent AI request traces retain bounded operational metadata only', () => {
  recordAIRequestTrace({
    requestId: 'trace-redaction-test', mode: 'vision', taskType: 'vision', finalProvider: 'Local',
    selectedModel: 'moondream', actualModel: 'moondream:latest', imageAttached: true,
    knowledgeItems: 5, knowledgeUsed: 2, webSources: 1, latencyMs: 321, outputChars: 87,
    prompt: 'private prompt', image: 'private image bytes', response: 'private response', secret: 'private key',
    attempts: [
      { stage: 'answer', provider: 'Local', outcome: 'started', imageIncludedInAdapterRequest: true },
      { stage: 'answer', provider: 'Local', outcome: 'failed', latencyMs: 31, category: 'provider timed out', imageIncludedInAdapterRequest: true, prompt: 'private prompt' },
      { stage: 'answer', provider: 'Local', outcome: 'succeeded', latencyMs: 290, imageIncludedInAdapterRequest: true },
    ],
  });
  const [trace] = getRecentAIRequestTraces(1);
  assert.equal(trace.requestId, 'trace-redaction-test');
  assert.equal(trace.imagePayloadAttempted, true);
  assert.equal(trace.knowledgeItems, 5);
  assert.equal(trace.attempts.length, 3);
  assert.doesNotMatch(JSON.stringify(trace), /private prompt|private image bytes|private response|private key/);
  for (let index = 0; index < 105; index++) recordAIRequestTrace({ requestId: `bounded-${index}` });
  const bounded = getRecentAIRequestTraces(100);
  assert.equal(bounded.length, 100);
  assert.equal(bounded[0].requestId, 'bounded-104');
  assert.equal(bounded.at(-1).requestId, 'bounded-5');
});

test('provider-attempt events are bounded and do not forward arbitrary fields', async () => {
  const { reportProviderAttempt } = await import('../aiDiagnostics.js');
  const events = [];
  reportProviderAttempt({ onProviderAttempt: event => events.push(event) }, {
    provider: 'x'.repeat(200), outcome: 'failed', category: 'safe category', prompt: 'must not escape',
    imageIncludedInAdapterRequest: true,
  });
  assert.equal(events[0].provider.length, 100);
  assert.equal(events[0].imageIncludedInAdapterRequest, true);
  assert.doesNotMatch(JSON.stringify(events), /must not escape/);
});

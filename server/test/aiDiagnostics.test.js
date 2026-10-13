/** Copyright (C) 2026 Mugumya Zeal. All rights reserved. */

import test from 'node:test';
import assert from 'node:assert/strict';
import { getLastProviderTests, recordProviderTest, safeProviderErrorCategory } from '../aiDiagnostics.js';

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
});

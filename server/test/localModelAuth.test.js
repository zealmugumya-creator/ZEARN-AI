/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLocalModelHeaders } from '../aiProviders.js';

test('builds the required Cloudflare Access service-token headers for HTTPS only', () => {
  const headers = buildLocalModelHeaders({
    baseUrl: 'https://inference.example.com/v1',
    accessClientId: 'test-client-id',
    accessClientSecret: 'test-client-secret',
  });
  assert.equal(headers['CF-Access-Client-Id'], 'test-client-id');
  assert.equal(headers['CF-Access-Client-Secret'], 'test-client-secret');
  assert.equal(headers.Authorization, undefined);
  assert.throws(() => buildLocalModelHeaders({
    baseUrl: 'http://inference.example.com/v1',
    accessClientId: 'test-client-id',
    accessClientSecret: 'test-client-secret',
  }), /require an HTTPS LOCAL_LLM_URL/);
});

test('refuses incomplete Access credentials but keeps ordinary local Ollama auth compatible', () => {
  assert.throws(() => buildLocalModelHeaders({
    baseUrl: 'https://inference.example.com/v1',
    accessClientId: 'test-client-id',
  }), /requires both client ID and client secret/);
  assert.deepEqual(buildLocalModelHeaders({
    baseUrl: 'http://localhost:11434/v1',
    apiKey: 'local-key',
  }), { 'Content-Type': 'application/json', Authorization: 'Bearer local-key' });
});

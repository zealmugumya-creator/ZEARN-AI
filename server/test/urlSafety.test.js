/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { assertPublicHttpsUrl } from '../urlSafety.js';

test('URL fetch policy allows public HTTPS and rejects unsafe URL forms', async () => {
  const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }];
  assert.equal((await assertPublicHttpsUrl('https://example.com/article', publicLookup)).hostname, 'example.com');
  for (const value of [
    'http://example.com',
    'https://localhost/',
    'https://service.local/',
    'https://user:pass@example.com/',
    'https://example.com:8443/',
    'https://127.0.0.1/',
    'https://[::1]/',
  ]) {
    await assert.rejects(assertPublicHttpsUrl(value, publicLookup), undefined, value);
  }
});

test('URL fetch policy rejects DNS results that include private or reserved addresses', async () => {
  await assert.rejects(assertPublicHttpsUrl('https://example.com', async () => [
    { address: '93.184.216.34', family: 4 },
    { address: '10.0.0.8', family: 4 },
  ]), /Private or reserved/);
  await assert.rejects(assertPublicHttpsUrl('https://example.com', async () => [
    { address: 'fd00::1', family: 6 },
  ]), /Private or reserved/);
});

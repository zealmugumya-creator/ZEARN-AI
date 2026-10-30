/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * F-07 regression: the model chooses `path`, the request carries the stored
 * auth header. Nothing in `path` may change the request's host.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHttpApiUrl, assertSafeApiPath, execHttpApi,
  MCP_SERVER_TYPES, CREDENTIAL_READ_TOOLS,
} from '../mcpGateway.js';

const BASE = 'https://api.example.com';

test('a normal path stays on the configured origin', () => {
  const url = buildHttpApiUrl(BASE, '/users/42', { page: '2' });
  assert.equal(url.origin, 'https://api.example.com');
  assert.equal(url.pathname, '/users/42');
  assert.equal(url.searchParams.get('page'), '2');
});

test('a base URL with a path prefix is preserved', () => {
  const url = buildHttpApiUrl('https://api.example.com/v1/', '/users');
  assert.equal(url.href, 'https://api.example.com/v1/users');
});

test('paths that could retarget the host are rejected', () => {
  const hostile = [
    '.evil.com/x',          // relative, would replace the host
    '@evil.com/x',          // userinfo
    '//evil.com/x',         // protocol-relative
    'https://evil.com/x',   // absolute
    '/\\evil.com/x',        // backslash
    '/users:80/x',          // port
    '/users\\..\\admin',    // windows separators
    '/a/../../b',           // traversal
    '/..',
    '/%2e%2e/admin',        // encoded traversal
    '/%2F%2Fevil.com',      // encoded slashes
    '/users x',             // whitespace
    '',
  ];
  for (const path of hostile) {
    assert.throws(() => assertSafeApiPath(path), undefined, `expected ${JSON.stringify(path)} to be rejected`);
  }
});

test('a non-http base URL is rejected', () => {
  assert.throws(() => buildHttpApiUrl('file:///etc/passwd', '/x'), /http\(s\)/);
  assert.throws(() => buildHttpApiUrl('not a url', '/x'), /valid absolute URL/);
});

test('execHttpApi never fetches an off-host URL and keeps the auth header', async () => {
  const seen = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (href, init) => {
    seen.push({ href, headers: init?.headers || {} });
    return { status: 200, text: async () => '{"ok":true}' };
  };
  try {
    const result = await execHttpApi({ baseUrl: BASE, authHeader: 'Bearer t' }, 'get', { path: '/me' });
    assert.deepEqual(result, { status: 200, data: { ok: true } });
    assert.equal(seen.length, 1);
    assert.equal(new URL(seen[0].href).origin, BASE);
    assert.equal(seen[0].headers.Authorization, 'Bearer t');

    for (const path of ['//evil.com/steal', '/@evil.com', '/a/../../b']) {
      await assert.rejects(
        () => execHttpApi({ baseUrl: BASE, authHeader: 'Bearer t' }, 'get', { path }),
        undefined,
        `${path} must throw`
      );
    }
    assert.equal(seen.length, 1, 'fetch must not run for a rejected path');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('http_api.get is not low-risk and stays escalated after untrusted web content', () => {
  assert.equal(MCP_SERVER_TYPES.http_api.tools.get.risk, 'medium');
  assert.ok(CREDENTIAL_READ_TOOLS.has('http_api.get'));
  assert.ok(CREDENTIAL_READ_TOOLS.has('postgres.query'));
});

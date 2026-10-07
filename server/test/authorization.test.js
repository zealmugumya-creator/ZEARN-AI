/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getApiCredential, getConversationOwnerKey, hasAdminCredential, isAllowedOrigin, isPublicAuthPath, parseAllowedOrigins, shouldRequireLogin } from '../authUtils.js';

test('conversation ownership accepts account IDs and only strong guest session IDs', () => {
  assert.equal(getConversationOwnerKey('account-1', 'g_' + 'a'.repeat(48)), 'user:account-1');
  assert.equal(getConversationOwnerKey(null, 'g_' + 'a'.repeat(48)), 'guest:g_' + 'a'.repeat(48));
  assert.equal(getConversationOwnerKey(null, 'anon'), null);
  assert.equal(getConversationOwnerKey(null, 'g_' + 'a'.repeat(47)), null);
});

test('production requires login by default, while local development remains guest-friendly', () => {
  assert.equal(shouldRequireLogin({ NODE_ENV: 'production' }), true);
  assert.equal(shouldRequireLogin({ NODE_ENV: 'development' }), false);
  assert.equal(shouldRequireLogin({ NODE_ENV: 'production', REQUIRE_LOGIN: 'false' }), false);
  assert.equal(shouldRequireLogin({ NODE_ENV: 'development', REQUIRE_LOGIN: 'TRUE' }), true);
});

test('only account entry and OAuth callback paths bypass the API login gate', () => {
  for (const route of ['/api/auth/register', '/api/auth/login', '/api/auth/oauth/google']) {
    assert.equal(isPublicAuthPath(route), true, route);
  }
  for (const route of ['/api/auth/logout', '/api/auth/mfa/send', '/api/auth/mfa/verify', '/api/auth/users', '/api/me', '/api/admin/dashboard', '/api/memory/other-user']) {
    assert.equal(isPublicAuthPath(route), false, route);
  }
});

test('API authentication never accepts credentials from query strings', () => {
  assert.equal(getApiCredential({ headers: {}, query: { token: 'url-secret' } }), null);
  assert.equal(getApiCredential({ headers: { authorization: 'Bearer session-secret' }, query: { token: 'other' } }), 'session-secret');
  assert.equal(getApiCredential({ headers: { 'x-admin-token': 'admin-secret' } }), 'admin-secret');
});

test('admin authorization accepts supported credential headers but never request bodies', () => {
  for (const header of ['x-admin-token', 'x-zearn-token', 'x-admin-key']) {
    assert.equal(hasAdminCredential({ headers: { [header]: 'secret' }, body: { key: 'wrong' } }, 'secret'), true);
  }
  assert.equal(hasAdminCredential({ headers: {}, body: { key: 'secret' } }, 'secret'), false);
  assert.equal(hasAdminCredential({ headers: {}, query: { token: 'secret' } }, 'secret'), false);
  assert.equal(hasAdminCredential({ headers: { 'x-admin-key': 'secret' } }, ''), false);
});

test('CORS origin policy uses exact origin matches and rejects suffix lookalikes', () => {
  const origins = parseAllowedOrigins('https://zearn.example, https://app.example');
  assert.equal(isAllowedOrigin('https://zearn.example', origins), true);
  assert.equal(isAllowedOrigin('https://zearn.example.attacker.test', origins), false);
  assert.equal(isAllowedOrigin('https://app.example.evil.test', origins), false);
  assert.equal(isAllowedOrigin(undefined, origins), true);
});

test('generated files are visible and downloadable only by their owner', async () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'zearn-auth-test-'));
  const previousWorkspace = process.env.ZEARN_WORKSPACE;
  process.env.ZEARN_WORKSPACE = workspace;
  try {
    const docAgent = await import(`../docAgent.js?authorization-test=${Date.now()}`);
    const result = await docAgent.generate({
      fmt: 'txt', title: 'Owner isolation', content: 'Private file contents.', userId: 'user:owner-a',
    });
    assert.equal(docAgent.listFiles('user:owner-a').some(file => file.filename === result.filename), true);
    assert.equal(docAgent.listFiles('user:owner-b').some(file => file.filename === result.filename), false);
    assert.ok(fs.existsSync(docAgent.getFilePath(result.filename, 'user:owner-a')));
    assert.throws(() => docAgent.getFilePath(result.filename, 'user:owner-b'), /File not found/);
    assert.throws(() => docAgent.getFilePath(result.filename), /File not found/);
    assert.throws(() => docAgent.removeFile(result.filename, 'user:owner-b'), /File not found/);
    assert.equal(docAgent.removeFile(result.filename, 'user:owner-a'), true);
    assert.equal(fs.existsSync(path.join(docAgent.DOCS_DIR, result.filename)), false);
  } finally {
    if (previousWorkspace === undefined) delete process.env.ZEARN_WORKSPACE;
    else process.env.ZEARN_WORKSPACE = previousWorkspace;
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessConversation,
  isGuestSessionId,
  requestSession,
} from '../sessionIdentity.js';

const req = (headers = {}, user = null) => ({ headers, user });

test('a verified user id wins over any browser header', () => {
  const session = requestSession(
    req({ 'x-session-id': 'g_attacker123' }, { id: 'user-uuid' })
  );
  assert.equal(session, 'user-uuid');
});

test('a guest keeps its generated id', () => {
  assert.equal(requestSession(req({ 'x-session-id': 'g_abc123def' })), 'g_abc123def');
});

test('a guest cannot claim a user-shaped id', () => {
  const uuid = '3f0c4e2a-9b1d-4c7e-8a2f-6d5e4c3b2a10';
  assert.equal(requestSession(req({ 'x-session-id': uuid })), 'anonymous');
});

test('malformed guest ids collapse to anonymous', () => {
  assert.equal(requestSession(req({ 'x-session-id': 'g_' })), 'anonymous');
  assert.equal(requestSession(req({ 'x-session-id': 'g_x' })), 'anonymous');
  assert.equal(requestSession(req({ 'x-session-id': 'g_abc 123' })), 'anonymous');
  assert.equal(requestSession(req({ 'x-session-id': '' })), 'anonymous');
  assert.equal(requestSession(req()), 'anonymous');
});

test('body identity is used only when the header is absent', () => {
  assert.equal(requestSession(req(), { sessionId: 'g_body1234' }), 'g_body1234');
  assert.equal(requestSession(req(), { session_id: 'g_body1234' }), 'g_body1234');
  assert.equal(
    requestSession(req({ 'x-session-id': 'g_header12' }), { sessionId: 'g_body1234' }),
    'g_header12'
  );
  assert.equal(requestSession(req(), { sessionId: 'not-a-guest' }), 'anonymous');
});

test('guest id format rules', () => {
  assert.equal(isGuestSessionId('g_abcdef'), true);
  assert.equal(isGuestSessionId('g_abc-123_x'), true);
  assert.equal(isGuestSessionId('abcdef'), false);
  assert.equal(isGuestSessionId(42), false);
});

test('ownership allows the owner, legacy anonymous rows, and nothing else', () => {
  assert.equal(canAccessConversation('user-a', 'user-a'), true);
  assert.equal(canAccessConversation('g_abc123', 'g_abc123'), true);
  assert.equal(canAccessConversation('user-a', 'user-b'), false);
  assert.equal(canAccessConversation('user-a', 'anonymous'), false);
  assert.equal(canAccessConversation('anonymous', 'g_abc123'), true);
  assert.equal(canAccessConversation(null, 'anonymous'), true);
});

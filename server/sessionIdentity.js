/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN AI — Session identity rules
 *
 * Pure helpers so the ownership boundary can be tested without Express or a
 * database. The browser header is a hint for guests only; a verified JWT is
 * always authoritative.
 */

const GUEST_SESSION = /^g_[A-Za-z0-9_-]{6,}$/;

export function isGuestSessionId(value) {
  return typeof value === 'string' && GUEST_SESSION.test(value);
}

export function requestSession(req = {}, body = {}) {
  if (req.user?.id) return req.user.id;
  const raw = req.headers?.['x-session-id'] || body.sessionId || body.session_id || '';
  return isGuestSessionId(raw) ? raw : 'anonymous';
}

// Rows created before ownership existed are stored as 'anonymous'. They cannot
// be attributed to a person, so they stay reachable rather than becoming
// inaccessible to their original owner.
export function canAccessConversation(owner, sessionId) {
  return !owner || owner === 'anonymous' || owner === sessionId;
}

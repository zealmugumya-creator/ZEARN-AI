/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { isIP } from 'node:net';

/** Cloudflare overwrites this header before requests reach Render. */
export function getClientIp(req) {
  const forwarded = req?.headers?.['cf-connecting-ip'];
  if (typeof forwarded === 'string' && isIP(forwarded.trim())) return forwarded.trim();
  return req?.ip || req?.socket?.remoteAddress || req?.connection?.remoteAddress || 'unknown';
}

export function normalizeUsername(value) {
  return typeof value === 'string'
    ? value.trim().toLowerCase().replace(/\s+/g, '.')
    : '';
}

export function getConversationOwnerKey(userId, sessionId) {
  if (typeof userId === 'string' && userId.length > 0) return `user:${userId}`;
  if (typeof sessionId === 'string' && /^g_[a-f0-9]{48}$/.test(sessionId)) {
    return `guest:${sessionId}`;
  }
  return null;
}

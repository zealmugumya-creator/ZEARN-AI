/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { isIP } from 'node:net';
import { createHash, timingSafeEqual } from 'node:crypto';

/** Compares two secrets in constant time (both are hashed first, so length does not leak either). */
export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  return timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
}

/** Why an admin token is too weak to protect an internet-facing server, or null when it looks fine. */
export function weakAdminTokenReason(token) {
  const t = String(token || '');
  if (t.length < 32) return 'shorter than 32 characters';
  if (new Set(t).size < 10) return 'uses fewer than 10 distinct characters';
  return null;
}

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

export function shouldRequireLogin(env = process.env) {
  if (env.REQUIRE_LOGIN == null) return env.NODE_ENV === 'production';
  return String(env.REQUIRE_LOGIN).toLowerCase() === 'true';
}

/** Keep bearer credentials out of URLs, which may be copied into logs,
 * browser history, analytics, and referrer headers. */
export function getApiCredential(req) {
  const authorization = req?.headers?.authorization;
  return (typeof authorization === 'string' && authorization.startsWith('Bearer ')
    ? authorization.slice(7)
    : null)
    || req?.headers?.['x-zearn-token']
    || req?.headers?.['x-admin-token']
    || req?.headers?.['x-admin-key']
    || null;
}

export function hasAdminCredential(req, expectedToken) {
  if (typeof expectedToken !== 'string' || expectedToken.length === 0) return false;
  const headers = req?.headers || {};
  const supplied = headers['x-admin-token'] || headers['x-zearn-token'] || headers['x-admin-key'];
  return typeof supplied === 'string' && safeEqual(supplied, expectedToken);
}

export function parseAllowedOrigins(value, fallback = 'https://zearn-frontend.pages.dev,http://localhost:3001,http://localhost:5500') {
  const source = typeof value === 'string' && value.trim() ? value : fallback;
  return new Set(source.split(',').map(origin => origin.trim()).filter(Boolean));
}

/** Origins the ZEARN desktop companion (Tauri/WebView2 on Windows) serves its UI from. Always allowed, in addition to ALLOWED_ORIGINS. */
export const DESKTOP_COMPANION_ORIGINS = Object.freeze(['http://tauri.localhost', 'https://tauri.localhost']);

export function withDesktopOrigins(allowedOrigins) {
  for (const origin of DESKTOP_COMPANION_ORIGINS) allowedOrigins.add(origin);
  return allowedOrigins;
}

export function isAllowedOrigin(origin, allowedOrigins) {
  return !origin || allowedOrigins.has(origin);
}

export function isPublicAuthPath(pathname) {
  return /^\/api\/auth\/(?:register|login)$/.test(pathname)
    || /^\/api\/auth\/oauth\/[^/]+$/.test(pathname);
}

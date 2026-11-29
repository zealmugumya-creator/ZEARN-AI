/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Device credentials.
 *
 *   pairing code    8 chars, shown once in the browser, single use, 10 min.
 *                   Only its SHA-256 is stored.
 *   refresh secret  long random value held by the companion (OS credential
 *                   store). Only its SHA-256 is stored. Revocable at any time.
 *   access token    10-minute HS256 JWT signed with ZEARN_DEVICE_TOKEN_SECRET,
 *                   which must differ from JWT_SECRET and the admin tokens so a
 *                   leak of one cannot mint the other. Every device request ALSO
 *                   reloads the device row, so revocation is immediate rather
 *                   than waiting for the token to expire.
 */

import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';

// No 0/O/1/I/L: a code read aloud or typed from a screen must not be ambiguous.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const PAIRING_CODE_LENGTH = 8;
export const ACCESS_TOKEN_TTL_SECONDS = 600;

export function sha256Hex(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

export function generatePairingCode() {
  let raw = '';
  for (let i = 0; i < PAIRING_CODE_LENGTH; i += 1) raw += ALPHABET[randomInt(ALPHABET.length)];
  return raw;
}

export function formatPairingCode(raw) {
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

/** Accepts "abcd-efgh", " ABCD EFGH " etc. Returns the 8-char code or null. */
export function normalizePairingCode(input) {
  if (typeof input !== 'string') return null;
  const cleaned = input.toUpperCase().replace(/[\s-]/g, '');
  if (cleaned.length !== PAIRING_CODE_LENGTH) return null;
  for (const ch of cleaned) if (!ALPHABET.includes(ch)) return null;
  return cleaned;
}

export function newRefreshSecret() {
  return `zdr_${randomBytes(32).toString('base64url')}`;
}

export function verifyRefreshSecret(secret, storedHash) {
  if (typeof secret !== 'string' || typeof storedHash !== 'string') return false;
  const a = Buffer.from(sha256Hex(secret), 'hex');
  const b = Buffer.from(storedHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * The device secret must be set, long, and different from every other
 * signing/admin secret in the environment.
 */
export function validateDeviceSecretConfig(env = process.env) {
  const secret = env.ZEARN_DEVICE_TOKEN_SECRET || '';
  if (!secret) return { ok: false, reason: 'ZEARN_DEVICE_TOKEN_SECRET is not set' };
  if (secret.length < 32) return { ok: false, reason: 'ZEARN_DEVICE_TOKEN_SECRET must be at least 32 characters' };
  for (const name of ['JWT_SECRET', 'ADMIN_TOKEN', 'ADMIN_KEY', 'ZEARN_SECRET_KEY']) {
    if (env[name] && env[name] === secret) {
      return { ok: false, reason: `ZEARN_DEVICE_TOKEN_SECRET must not equal ${name}` };
    }
  }
  return { ok: true, secret };
}

export function signDeviceAccessToken({ deviceId, ownerKey }, secret, ttlSeconds = ACCESS_TOKEN_TTL_SECONDS) {
  return jwt.sign({ typ: 'device', sub: deviceId, own: ownerKey }, secret, { algorithm: 'HS256', expiresIn: ttlSeconds });
}

export function verifyDeviceAccessToken(token, secret) {
  try {
    const claims = jwt.verify(token, secret, { algorithms: ['HS256'] });
    if (claims?.typ !== 'device' || typeof claims.sub !== 'string' || typeof claims.own !== 'string') return null;
    return { deviceId: claims.sub, ownerKey: claims.own };
  } catch {
    return null;
  }
}

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — encryption of stored tool credentials (roadmap SEC-008).
 *
 * Secret config fields (connection strings, API keys, auth headers) were stored
 * as plain JSON. This wraps each secret value in AES-256-GCM with a random IV:
 *   enc:v1:<base64(iv | authTag | ciphertext)>
 * GCM authenticates the data, so a tampered value or a wrong key fails loudly
 * instead of yielding garbage.
 *
 * The key comes from ZEARN_SECRET_KEY (any string of 32+ characters; a random
 * 64-hex string is best). With no key set nothing changes: values stay plain
 * and callers are told, so enabling it is a deliberate owner action. Existing
 * plaintext rows still work and can be upgraded in place.
 *
 * Limits: this protects a database dump or a leaked backup, not a compromised
 * server process (which holds the key), and it does not rotate keys.
 */

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';

const PREFIX = 'enc:v1:';
const SALT = 'zearn-tool-credentials-v1';
export const MIN_KEY_LENGTH = 32;

const keyCache = new Map();
function deriveKey(secret) {
  if (typeof secret !== 'string' || secret.length < MIN_KEY_LENGTH) {
    throw new Error(`ZEARN_SECRET_KEY must be at least ${MIN_KEY_LENGTH} characters`);
  }
  if (!keyCache.has(secret)) keyCache.set(secret, scryptSync(secret, SALT, 32));
  return keyCache.get(secret);
}

export function isEncrypted(value) {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

export function encryptValue(plain, secret) {
  const key = deriveKey(secret);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
}

export function decryptValue(value, secret) {
  if (!isEncrypted(value)) return value;
  if (!secret) throw new Error('A stored credential is encrypted but ZEARN_SECRET_KEY is not set');
  const raw = Buffer.from(value.slice(PREFIX.length), 'base64');
  if (raw.length < 12 + 16 + 1) throw new Error('Stored credential is malformed');
  try {
    const decipher = createDecipheriv('aes-256-gcm', deriveKey(secret), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
  } catch {
    throw new Error('Cannot decrypt stored credential: wrong ZEARN_SECRET_KEY or the data was altered');
  }
}

/** Encrypt the secret fields of a config object. Returns a new object; never mutates the input. */
export function protectConfig(config, secretKeys, secret) {
  if (!config || typeof config !== 'object') return config;
  if (!secret) return { ...config };
  const out = { ...config };
  for (const key of secretKeys) {
    if (typeof out[key] === 'string' && out[key] !== '' && !isEncrypted(out[key])) out[key] = encryptValue(out[key], secret);
  }
  return out;
}

/** Decrypt the secret fields of a stored config. Plaintext (legacy) values pass through. */
export function revealConfig(config, secretKeys, secret) {
  if (!config || typeof config !== 'object') return config;
  const out = { ...config };
  for (const key of secretKeys) {
    if (isEncrypted(out[key])) out[key] = decryptValue(out[key], secret);
  }
  return out;
}

/** True when some secret field is still stored as readable text. */
export function hasPlaintextSecrets(config, secretKeys) {
  if (!config || typeof config !== 'object') return false;
  return secretKeys.some(k => typeof config[k] === 'string' && config[k] !== '' && !isEncrypted(config[k]));
}

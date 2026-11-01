/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { encryptValue, decryptValue, isEncrypted, protectConfig, revealConfig, hasPlaintextSecrets, MIN_KEY_LENGTH } from '../secretBox.js';

const KEY = 'k'.repeat(40);
const OTHER = 'z'.repeat(40);
const SECRETS = ['apiKey', 'authHeader'];

test('round trip, random IV, and no plaintext in the output', () => {
  const a = encryptValue('Bearer super-secret', KEY);
  const b = encryptValue('Bearer super-secret', KEY);
  assert.ok(isEncrypted(a));
  assert.notEqual(a, b, 'each encryption uses a fresh IV');
  assert.ok(!a.includes('super-secret'));
  assert.equal(decryptValue(a, KEY), 'Bearer super-secret');
});

test('unicode and long values survive', () => {
  const v = 'pässwörd-ünïcode-🔑-' + 'x'.repeat(5000);
  assert.equal(decryptValue(encryptValue(v, KEY), KEY), v);
});

test('wrong key and tampering fail loudly', () => {
  const enc = encryptValue('secret', KEY);
  assert.throws(() => decryptValue(enc, OTHER), /wrong ZEARN_SECRET_KEY|altered/);
  const raw = Buffer.from(enc.slice('enc:v1:'.length), 'base64');
  raw[raw.length - 1] ^= 0xff;
  assert.throws(() => decryptValue('enc:v1:' + raw.toString('base64'), KEY), /altered/);
  assert.throws(() => decryptValue('enc:v1:AAAA', KEY), /malformed/);
});

test('an encrypted value without a configured key is an error, plaintext is not', () => {
  assert.throws(() => decryptValue(encryptValue('s', KEY), undefined), /not set/);
  assert.equal(decryptValue('plain-legacy', undefined), 'plain-legacy');
});

test('short keys are rejected', () => {
  assert.throws(() => encryptValue('x', 'short'), new RegExp(String(MIN_KEY_LENGTH)));
});

test('protectConfig encrypts only secret string fields and does not mutate', () => {
  const cfg = { baseUrl: 'https://api.example.com', authHeader: 'Bearer t', apiKey: '', readOnly: true };
  const out = protectConfig(cfg, SECRETS, KEY);
  assert.equal(out.baseUrl, cfg.baseUrl);
  assert.equal(out.readOnly, true);
  assert.equal(out.apiKey, '', 'empty values are left alone');
  assert.ok(isEncrypted(out.authHeader));
  assert.equal(cfg.authHeader, 'Bearer t', 'input untouched');
  assert.equal(protectConfig(out, SECRETS, KEY).authHeader, out.authHeader, 'idempotent: no double encryption');
});

test('without a key, configs are stored as before', () => {
  const cfg = { authHeader: 'Bearer t' };
  assert.deepEqual(protectConfig(cfg, SECRETS, undefined), cfg);
});

test('revealConfig restores values and passes legacy plaintext through', () => {
  const stored = protectConfig({ authHeader: 'Bearer t', apiKey: 'k1' }, SECRETS, KEY);
  assert.deepEqual(revealConfig(stored, SECRETS, KEY), { authHeader: 'Bearer t', apiKey: 'k1' });
  assert.deepEqual(revealConfig({ apiKey: 'legacy' }, SECRETS, KEY), { apiKey: 'legacy' });
});

test('hasPlaintextSecrets spots rows that still need upgrading', () => {
  assert.equal(hasPlaintextSecrets({ apiKey: 'legacy' }, SECRETS), true);
  assert.equal(hasPlaintextSecrets(protectConfig({ apiKey: 'k' }, SECRETS, KEY), SECRETS), false);
  assert.equal(hasPlaintextSecrets({ baseUrl: 'x' }, SECRETS), false);
});

test('regression guard: the gateway encrypts on write and decrypts on read', async () => {
  const src = await readFile(new URL('../mcpGateway.js', import.meta.url), 'utf8');
  assert.match(src, /protectConfig\(config, secretConfigKeys\(\), process\.env\.ZEARN_SECRET_KEY\)/);
  assert.match(src, /revealConfig\(row\.config, keys, secret\)/);
});

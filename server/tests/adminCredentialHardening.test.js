/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/** The admin token is a master key: it must be compared in constant time everywhere and weak values flagged. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { safeEqual, weakAdminTokenReason, hasAdminCredential } from '../authUtils.js';

test('safeEqual matches only identical strings and never throws on odd input', () => {
  assert.equal(safeEqual('abc', 'abc'), true);
  assert.equal(safeEqual('abc', 'abd'), false);
  assert.equal(safeEqual('abc', 'abcd'), false);
  assert.equal(safeEqual('', 'x'), false);
  for (const v of [undefined, null, 5, {}, ['a']]) { assert.equal(safeEqual(v, 'a'), false); assert.equal(safeEqual('a', v), false); }
});

test('admin header check accepts the right token from the supported headers and nothing else', () => {
  const tok = 'x'.repeat(8) + 'Yz9Q';
  for (const h of ['x-admin-token', 'x-zearn-token', 'x-admin-key']) assert.equal(hasAdminCredential({ headers: { [h]: tok } }, tok), true, h);
  assert.equal(hasAdminCredential({ headers: { 'x-admin-token': tok + '1' } }, tok), false);
  assert.equal(hasAdminCredential({ headers: { 'x-admin-token': tok } }, ''), false);
  assert.equal(hasAdminCredential({ headers: {} }, tok), false);
});

test('weak admin tokens are described and strong ones are not', () => {
  assert.match(weakAdminTokenReason('admin123'), /shorter/);
  assert.match(weakAdminTokenReason('a'.repeat(40)), /distinct/);
  assert.equal(weakAdminTokenReason('q7Kz3vP9xLm2Wd8RtYb5NcH1sJfG6aUe4oXi'), null);
});

test('no admin token comparison with === or !== remains in the request paths', async () => {
  for (const f of ['../index.js', '../devices/deviceRoutes.js', '../visionSecurity.js', '../authUtils.js']) {
    const src = await readFile(new URL(f, import.meta.url), 'utf8');
    assert.ok(!/===\s*(?:ADMIN_TOKEN|adminToken|expectedToken)\b/.test(src), `${f} compares the admin token with ===`);
    assert.ok(!/!==\s*(?:ADMIN_TOKEN|adminToken)\b/.test(src), `${f} compares the admin token with !==`);
  }
});

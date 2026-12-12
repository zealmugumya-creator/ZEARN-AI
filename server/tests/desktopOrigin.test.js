import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAllowedOrigins, isAllowedOrigin, withDesktopOrigins, DESKTOP_COMPANION_ORIGINS } from '../authUtils.js';

test('the desktop companion origins are allowed even when ALLOWED_ORIGINS is customised', () => {
  const set = withDesktopOrigins(parseAllowedOrigins('https://zearn-frontend.pages.dev'));
  for (const o of DESKTOP_COMPANION_ORIGINS) assert.equal(isAllowedOrigin(o, set), true, o);
  assert.equal(isAllowedOrigin('https://zearn-frontend.pages.dev', set), true);
});

test('other origins are still refused', () => {
  const set = withDesktopOrigins(parseAllowedOrigins(''));
  for (const o of ['https://evil.example', 'http://tauri.localhost.evil.example', 'http://localhost:9999', 'tauri://localhost']) {
    assert.equal(isAllowedOrigin(o, set), false, o);
  }
});

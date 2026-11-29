/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveHelperSettings } from '../phone/config.js';
import { buildLauncher, parseArgs, startupFolder } from '../phone/installer.js';

test('env overrides saved settings and saved token is reused', () => {
  const s = resolveHelperSettings({ serial: 'a', token: 'T', origins: ['https://x.dev'], dangerous: true, port: 9000 }, { ZEARN_PHONE_SERIAL: 'b', ZEARN_PHONE_DANGEROUS: 'false' });
  assert.equal(s.serial, 'b'); assert.equal(s.token, 'T'); assert.equal(s.dangerous, false); assert.equal(s.port, 9000); assert.deepEqual(s.origins, ['https://x.dev']);
});
test('launcher keeps a visible window and refuses unsafe paths', () => {
  const t = buildLauncher({ nodePath: 'C:\\Program Files\\nodejs\\node.exe', scriptPath: 'C:\\z\\server\\scripts\\phone-helper.mjs', workDir: 'C:\\z\\server' });
  assert.match(t, /pause/); assert.match(t, /^@echo off/);
  assert.throws(() => buildLauncher({ nodePath: 'a&calc', scriptPath: 'b', workDir: 'c' }), /Unsafe/);
});
test('args are validated and startup folder needs Windows APPDATA', () => {
  assert.deepEqual(parseArgs(['--serial', 's', '--origin', 'https://a.pages.dev', '--dangerous']).origins, ['https://a.pages.dev']);
  assert.throws(() => parseArgs(['--origin', 'http://evil']), /origin/);
  assert.throws(() => parseArgs(['--wat']), /Unknown/);
  assert.throws(() => startupFolder({}), /Windows/);
  assert.match(startupFolder({ APPDATA: 'C:\\U\\AppData\\Roaming' }), /Startup$/);
});

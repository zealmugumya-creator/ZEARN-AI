/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { greeting, orbState } from '../../client/ultron/orb.js';
import { candidateBrowsers, findBrowser, orbArgs, ORB_URL } from '../companion/orbLauncher.js';

test('orb greeting follows the time of day', () => {
  assert.equal(greeting(new Date(2026, 0, 1, 8)), 'Good morning!');
  assert.equal(greeting(new Date(2026, 0, 1, 14)), 'Good afternoon!');
  assert.equal(greeting(new Date(2026, 0, 1, 21)), 'Good evening!');
});

test('orb state: errors and approvals outrank everything, off stays off, working shows progress', () => {
  assert.equal(orbState({ voice: 'listening', approvals: 0, working: false, error: false }), 'listening');
  assert.equal(orbState({ voice: 'off', approvals: 0 }), 'off');
  assert.equal(orbState({ voice: 'speaking', approvals: 2 }), 'approval');
  assert.equal(orbState({ voice: 'listening', approvals: 2, error: true }), 'error');
  assert.equal(orbState({ voice: 'listening', working: true }), 'working');
});

test('orb page never injects HTML, shows a mic indicator, and approvals are buttons', () => {
  const html = readFileSync(new URL('../../client/orb.html', import.meta.url), 'utf8');
  const js = readFileSync(new URL('../../client/ultron/orb.js', import.meta.url), 'utf8');
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(/.test(html + js));
  assert.match(html, /id="mic-dot"/); assert.match(html, /prefers-reduced-motion/);
  assert.match(js, /pc\.approve\(t\)/);
  for (const state of ['listening', 'thinking', 'speaking', 'working', 'approval', 'error', 'off']) assert.match(html, new RegExp(`data-s=${state}`));
});

test('orb launcher finds Edge or Chrome on Windows and opens an app-style https window', () => {
  const env = { 'ProgramFiles(x86)': 'C:\\Program Files (x86)', ProgramFiles: 'C:\\Program Files', LOCALAPPDATA: 'C:\\Users\\Z\\AppData\\Local' };
  assert.ok(candidateBrowsers(env, 'win32')[0].endsWith('Microsoft\\Edge\\Application\\msedge.exe'));
  const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  assert.equal(findBrowser({ exists: (p) => p === edge, env, platform: 'win32' }), edge);
  assert.equal(findBrowser({ exists: () => false, env, platform: 'win32' }), null);
  assert.equal(orbArgs()[0], `--app=${ORB_URL}`);
  assert.throws(() => orbArgs('http://evil.example/x'), /https/);
  assert.throws(() => orbArgs('file:///c:/x'), /https/);
});

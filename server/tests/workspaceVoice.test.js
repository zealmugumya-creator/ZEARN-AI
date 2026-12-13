/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../../client/index.html', import.meta.url), 'utf8');
const composer = /<div class="input-extra">([\s\S]*?)<\/div>\s*<span class="mode-wrap">/.exec(html)?.[1] ?? '';
const topbar = /<div id="topbar">([\s\S]*?)<div id="chat">/.exec(html)?.[1] ?? '';

test('the composer keeps one TALK button, the account row opens More, and the top bar holds only Share, Progress and the panel toggle', () => {
  assert.match(composer, /id="talk-btn"/);
  assert.match(html, /id="tb-more"[^>]*aria-controls="tb-more-menu"/);
  assert.doesNotMatch(composer + topbar, /autospeak-btn|voice-sel/);
  assert.doesNotMatch(topbar, /id="talk-btn"|Build project/, 'TALK and Build project moved into the composer');
  for (const id of ['tb-share', 'tb-progress', 'pane-toggle']) assert.match(topbar, new RegExp(`id="${id}"`), id);
});

test('voice settings and the phone box live inside the TALK panel', () => {
  const panel = /<div id="avatar-panel">([\s\S]*?)<!-- MONITOR LOCK -->/.exec(html)?.[1] ?? '';
  assert.match(panel, /id="voice-sel"/);
  assert.match(panel, /id="autospeak-btn"/);
  assert.match(panel, /id="av-ptoken"[^>]*type="password"|type="password"[^>]*id="av-ptoken"/);
});

test('TALK opens straight into listening and keeps a conversation going', () => {
  assert.match(html, /function openAvatar\(\)\{[^}]*avConvOn=true/);
  assert.match(html, /avConvOn&&!avListening\)avToggleMic\(\)/);
});

test('phone commands are checked before normal chat and the helper token is not persisted to disk storage', () => {
  assert.match(html, /async function avSendMsg\(text\)\{[\s\S]{0,200}if\(await avTryPhone\(text\)\)return;/);
  assert.match(html, /sessionStorage\.setItem\(AV_PHONE_KEY/);
  assert.doesNotMatch(html, /localStorage\.setItem\(AV_PHONE_KEY/);
});

test('the two index.html copies stay identical (deploy copies client over server)', () => {
  assert.equal(html, readFileSync(new URL('../index.html', import.meta.url), 'utf8'));
});

test('More menu sits above chat bubbles, opens tools inside ZEARN, and includes the Ultron HUD', () => {
  assert.match(html, /#topbar\{position:relative;z-index:var\(--z-panel\)\}/);
  const menu = /<div id="tb-more-menu"[\s\S]*?<\/div>\s*<\/div>/.exec(html)?.[0] ?? '';
  for (const page of ['ultron', 'notebook', 'control', 'mcp-panel', 'devices']) {
    assert.match(menu, new RegExp(`openEmbedded\\('/${page}\\.html'`), page);
  }
  // The floating companion now launches the native app (zearn://); the browser page is only the fallback link.
  assert.match(menu, /openNativeCompanion\(\)/, 'the floating companion opens the native app');
  assert.doesNotMatch(menu, /openPage\('\/orb\.html'\)/);
  assert.match(html, /zearn:\/\/open/);
  assert.match(html, /href = '\/orb\.html'/, 'the browser version stays available as a fallback');
  // Dashboard, Command monitor and Command center were merged into the Control Center.
  for (const gone of ['zearn-home', 'zearn-monitor', 'command-center', 'vision-panel']) assert.doesNotMatch(menu, new RegExp(gone), gone);
  assert.match(html, /id="embed-frame"[^>]*allow="camera; microphone/);
});

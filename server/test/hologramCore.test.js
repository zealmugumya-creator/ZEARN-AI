import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  AVATAR_STATES, validateProfile, createAvatarState, createMouthSmoother,
  levelFromTimeDomain, createQualityController, computePose, blinkAmount, DEFAULT_PROFILE,
} from '../../client/hologram-core.js';

test('validateProfile rejects unsafe values and clamps height', () => {
  const p = validateProfile({ clothing: 'evil', hair: 'x', primary: 'red;alert(1)', accent: '#12abEF', height: 9, animationStyle: 'wild', voice: 'nobody' });
  assert.equal(p.clothing, DEFAULT_PROFILE.clothing);
  assert.equal(p.primary, DEFAULT_PROFILE.primary);
  assert.equal(p.accent, '#12abEF');
  assert.equal(p.height, 1.15);
  assert.equal(p.voice, 'charon');
  assert.deepEqual(validateProfile(null), validateProfile({}));
});

test('state machine blends and weights sum to 1; unknown state is refused', () => {
  const s = createAvatarState('idle');
  assert.equal(s.set('dance'), false);
  assert.equal(s.set('speaking'), true);
  for (let i = 0; i < 5; i++) s.update(0.1);
  const sum = AVATAR_STATES.reduce((a, k) => a + s.weights[k], 0);
  assert.ok(Math.abs(sum - 1) < 1e-6);
  assert.ok(s.weights.speaking > 0.5 && s.weights.idle < 0.5);
  for (let i = 0; i < 40; i++) s.update(0.1);
  assert.ok(s.weights.speaking > 0.99);
});

test('mouth follows audio level with attack faster than release; level maps silence to 0', () => {
  const m = createMouthSmoother();
  const up = m.update(1, 0.05);
  const down = up - m.update(0, 0.05);
  assert.ok(up > 0.5 && down < up);
  assert.equal(levelFromTimeDomain(new Uint8Array(64).fill(128)), 0);
  const loud = new Uint8Array(64).map((_, i) => (i % 2 ? 255 : 0));
  assert.ok(levelFromTimeDomain(loud) > 0.9);
});

test('quality controller steps down on slow frames only', () => {
  const q = createQualityController(2);
  for (let i = 0; i < 60; i++) q.sample(40);
  assert.equal(q.level.name, 'medium');
  const fast = createQualityController(2);
  for (let i = 0; i < 60; i++) fast.sample(8);
  assert.equal(fast.level.name, 'high');
});

test('pose changes by state and blink closes briefly', () => {
  const w = Object.fromEntries(AVATAR_STATES.map(k => [k, 0]));
  w.pointing = 1;
  const pointing = computePose(w, 1);
  const w2 = { ...w, pointing: 0, idle: 1 };
  assert.ok(pointing.armR.x < computePose(w2, 1).armR.x - 1);
  assert.equal(blinkAmount(0.5), 0);
  assert.ok(blinkAmount(3.3) > 0.5);
});

test('hologram page uses validated enums and never evaluates code', async () => {
  const html = await readFile(new URL('../../client/hologram.html', import.meta.url), 'utf8');
  assert.ok(!/\beval\(|new Function\(/.test(html));
  assert.ok(html.includes("ev.origin !== location.origin"));
  assert.ok(html.includes('window.ZearnHologram'));
});

test('chat client broadcasts speaking state and level to the hologram window', async () => {
  const chat = await readFile(new URL('../../client/index.html', import.meta.url), 'utf8');
  const holo = await readFile(new URL('../../client/hologram.html', import.meta.url), 'utf8');
  assert.ok(chat.includes("new BroadcastChannel('zearn-hologram')"));
  assert.ok(chat.includes("zhSend({state:'idle',level:0})"));
  assert.ok(chat.includes('zhWatchAudio(a)'));
  assert.ok(holo.includes("new BroadcastChannel('zearn-hologram')"));
  assert.equal(chat, await readFile(new URL('../index.html', import.meta.url), 'utf8'));
});

test('hologram page works as a plain static file: three is mapped to a pinned CDN URL', async () => {
  const html = await readFile(new URL('../../client/hologram.html', import.meta.url), 'utf8');
  assert.ok(html.includes('type="importmap"'));
  assert.ok(/"three":"https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.165\.0\//.test(html));
});

test('voice panel embeds the hologram and reports avatar states to it', async () => {
  const chat = await readFile(new URL('../../client/index.html', import.meta.url), 'utf8');
  assert.ok(chat.includes('id="av-holo"') && chat.includes('hologram.html?bare=1&transparent=1'));
  assert.ok(chat.includes("function setAvState(s){\n  avState=s;zhSend({state:"));
  assert.ok(chat.includes("removeAttribute('src')"));
  assert.equal(chat, await readFile(new URL('../index.html', import.meta.url), 'utf8'));
});

test('chat has a Web pane that calls the page reader and shows text only', async () => {
  const chat = await readFile(new URL('../../client/index.html', import.meta.url), 'utf8');
  assert.ok(chat.includes("id=\"pane-web\"") && chat.includes("/api/page/read") && chat.includes("const PANES=['ask','progress','files','preview','brain','web']"));
  assert.ok(chat.includes("pre.textContent=d.text"));
  assert.equal(chat, await readFile(new URL('../index.html', import.meta.url), 'utf8'));
});

test('a failed build step keeps the full error text (not cut at 120 characters)', async () => {
  const chat = await readFile(new URL('../../client/index.html', import.meta.url), 'utf8');
  assert.ok(chat.includes("closeOpen('fail',String(p.error).slice(0,900))"));
  assert.ok(!chat.includes("closeOpen('fail',String(p.error).slice(0,120))"));
  assert.ok(/\.ws-detail\{[^}]*white-space:pre-wrap/.test(chat));
});

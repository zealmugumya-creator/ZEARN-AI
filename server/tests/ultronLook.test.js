/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { classifyIntent, createVoiceSession } from '../../client/ultron/voice.js';
import { createLookClient, captureFrame, explainLookFailure, sanitizeGestureMap, actionFor, GESTURE_ACTIONS, GESTURES, DEFAULT_GESTURE_MAP, LOOK_MODES } from '../../client/ultron/look.js';

const JPEG = '/9j/'.padEnd(200, 'A');

test('voice: questions about the camera are look requests; PC requests and chat are not', () => {
  for (const t of ['what do you see', 'Look at this', 'look', 'what am I holding?', 'describe the room', 'read this', 'who is this', 'is anyone behind me']) {
    assert.equal(classifyIntent(t).intent, 'look', t);
  }
  assert.equal(classifyIntent('look at the tests').intent, 'chat');
  assert.equal(classifyIntent('run git status on my pc', { defaultFolder: 'C:\\x' }).intent, 'pc');
  assert.equal(classifyIntent('explain closures').intent, 'chat');
  assert.equal(classifyIntent('what do you see').question, 'what do you see');
});

test('look client: sends one still image with the question and mode, keeps the conversation, explains failures', async () => {
  const calls = [];
  const fetchFn = async (url, opts) => { calls.push({ url, body: JSON.parse(opts.body) }); return { ok: true, status: 200, json: async () => ({ answer: 'A desk and a lamp.', conversationId: 'c1' }) }; };
  const c = createLookClient({ base: 'http://x', fetchFn, getHeaders: () => ({ Authorization: 'Bearer t' }) });
  const r = await c.ask({ image: JPEG, question: 'what is this', mode: 'security' });
  assert.equal(r.answer, 'A desk and a lamp.');
  assert.equal(calls[0].url, 'http://x/api/vision/ask');
  assert.equal(calls[0].body.mode, 'security'); assert.equal(calls[0].body.mime, 'image/jpeg'); assert.equal(calls[0].body.source, 'ultron');
  await c.ask({ image: JPEG, question: 'again' });
  assert.equal(calls[1].body.conversationId, 'c1'); assert.equal('mode' in calls[1].body, false);
  await assert.rejects(c.ask({ image: '', question: 'x' }), /No camera picture/);
  const denied = createLookClient({ base: 'http://x', fetchFn: async () => ({ ok: false, status: 401, json: async () => ({}) }) });
  await assert.rejects(denied.ask({ image: JPEG }), /Sign in to ZEARN/);
  const offline = createLookClient({ base: 'http://x', fetchFn: async () => { throw new Error('net'); } });
  await assert.rejects(offline.ask({ image: JPEG }), /waking up/);
  assert.match(explainLookFailure(429), /Too many/);
});

test('look modes are only ones the server accepts', async () => {
  const server = await readFile(new URL('../visionSecurity.js', import.meta.url), 'utf8');
  for (const [mode] of LOOK_MODES) if (mode !== 'ask') assert.ok(server.includes(`'${mode}'`), `server rejects mode ${mode}`);
});

test('captureFrame returns JPEG base64 only when a real frame exists, and downsizes big frames', () => {
  assert.equal(captureFrame(null), null);
  assert.equal(captureFrame({ readyState: 1, videoWidth: 640, videoHeight: 480 }), null);
  let size = null;
  const createCanvas = () => ({ set width(v) { this._w = v; }, get width() { return this._w; }, set height(v) { this._h = v; }, get height() { return this._h; },
    getContext: () => ({ drawImage: (_v, _x, _y, w, h) => { size = [w, h]; } }), toDataURL: () => `data:image/jpeg;base64,${JPEG}` });
  const out = captureFrame({ readyState: 4, videoWidth: 2560, videoHeight: 1440 }, { createCanvas });
  assert.equal(out, JPEG); assert.deepEqual(size, [1280, 720]);
});

test('gestures can only trigger harmless actions, never approve or run anything', () => {
  assert.deepEqual([...GESTURE_ACTIONS].sort(), ['lock', 'look', 'none', 'stop_speaking', 'toggle_voice']);
  for (const bad of ['approve', 'confirm', 'run', 'command', 'phone', 'send']) assert.ok(!GESTURE_ACTIONS.includes(bad), bad);
  const hostile = sanitizeGestureMap({ thumbs_up: 'approve', open_palm: 'run_command', fist: 'lock', toast: 'look', peace: 42 });
  assert.equal(hostile.thumbs_up, DEFAULT_GESTURE_MAP.thumbs_up);
  assert.equal(hostile.open_palm, DEFAULT_GESTURE_MAP.open_palm);
  assert.equal(hostile.fist, 'lock');
  assert.equal(hostile.peace, DEFAULT_GESTURE_MAP.peace);
  assert.equal('toast' in hostile, false);
  assert.equal(actionFor('thumbs_up', {}), 'look');
  assert.equal(actionFor('unknown', {}), 'none');
  assert.deepEqual(Object.keys(sanitizeGestureMap(null)).sort(), [...GESTURES].sort());
});

test('voice: "what do you see" looks once, speaks the answer, and says so when the camera is unavailable', async () => {
  const spoken = [];
  const mk = (extra) => { const s = createVoiceSession({ recognition: {}, synth: { speak: (u) => spoken.push(u.text), cancel() {} }, makeUtterance: (text) => ({ text }), send: async () => 'chat', runBrain: async () => 'x', ...extra }); s.start(); return s; };
  const asked = [];
  await mk({ look: async ({ question }) => { asked.push(question); return 'I see a keyboard.'; } }).handleFinal('zearn what do you see');
  assert.deepEqual(asked, ['what do you see']); assert.ok(spoken.some((t) => /keyboard/.test(t)));
  spoken.length = 0;
  await mk({ look: async () => { throw new Error('The camera is off. Press CAMERA ON first.'); } }).handleFinal('zearn look at this');
  assert.ok(spoken.some((t) => /camera is off/.test(t)));
  spoken.length = 0;
  await mk({}).handleFinal('zearn what do you see');
  assert.ok(spoken.some((t) => /camera is not available/.test(t)));
});

test('Ultron keeps the camera and tracking live after unlock, and gestures never reach the approve path', async () => {
  const hud = await readFile(new URL('../../client/ultron/hud.js', import.meta.url), 'utf8');
  const setUnlocked = hud.slice(hud.indexOf('function setUnlocked(v)'), hud.indexOf('/* ── fallback'));
  assert.doesNotMatch(setUnlocked, /stopCamera|controller\??\.stop/, 'unlocking must not switch the camera off');
  const gesture = hud.slice(hud.indexOf('function handleGesture'), hud.indexOf("$('relock')"));
  assert.doesNotMatch(gesture, /approve|pc\.|phone\.|confirmPending/, 'a gesture must not touch approvals or PC/phone actions');
  assert.match(hud, /p\.state === 'granted'/, 'camera auto-starts only if the site was already allowed');
  const html = await readFile(new URL('../../client/ultron.html', import.meta.url), 'utf8');
  for (const id of ['camtoggle', 'look', 'lookq', 'lookmode', 'lookconsent', 'lookout', 'gestureson', 'gesturemap']) assert.ok(html.includes(`id="${id}"`), id);
  assert.doesNotMatch(html, /innerHTML/);
});

test('no garbled emoji (UTF-8 read as Windows-1252) in any page', async () => {
  const bad = /ðŸ|âš¡|â€”|â€™|Ã©|Ã¢/;
  for (const dir of ['../../client', '..']) {
    for (const f of (await readdir(new URL(`${dir}/`, import.meta.url))).filter((n) => n.endsWith('.html'))) {
      const text = await readFile(new URL(`${dir}/${f}`, import.meta.url), 'utf8');
      assert.doesNotMatch(text, bad, `${dir}/${f} contains garbled characters`);
    }
  }
});

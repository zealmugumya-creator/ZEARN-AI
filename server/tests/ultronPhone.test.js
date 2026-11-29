/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePhoneCommand, normalizeNumber, summarisePhoneResult, createPhoneClient } from '../../client/ultron/phone.js';
import { classifyIntent, createVoiceSession } from '../../client/ultron/voice.js';

test('numbers: Ugandan local and international forms normalise, junk is rejected', () => {
  assert.equal(normalizeNumber('0782 806 631'), '+256782806631');
  assert.equal(normalizeNumber('+256782806631'), '+256782806631');
  assert.equal(normalizeNumber('256782806631'), '+256782806631');
  assert.equal(normalizeNumber('12'), null);
  assert.equal(normalizeNumber('07828; reboot'), null);
});

test('phone commands parse to the right helper actions', () => {
  assert.deepEqual(parsePhoneCommand('what is my phone battery').action, 'battery');
  assert.equal(parsePhoneCommand('battery level').action, 'battery');
  assert.equal(parsePhoneCommand('take a screenshot of my phone').action, 'screenshot');
  assert.equal(parsePhoneCommand('screenshot').action, 'screenshot');
  assert.deepEqual(parsePhoneCommand('go home on my phone').params, { key: 'HOME' });
  assert.deepEqual(parsePhoneCommand('open whatsapp on my phone').params, { package: 'com.whatsapp' });
  assert.deepEqual(parsePhoneCommand('call 0782806631'), { action: 'call', params: { number: '+256782806631' }, label: 'call +256782806631' });
  const sms = parsePhoneCommand("text 0782806631 saying I'm running late, see you at 5");
  assert.equal(sms.action, 'send_sms');
  assert.equal(sms.params.text, 'Im running late, see you at 5'.toLowerCase());
  assert.equal(parsePhoneCommand('send a text to +256782806631 saying hello').params.text, 'hello');
});

test('ordinary chat and coding requests are not phone commands', () => {
  for (const s of ['what is photosynthesis', 'go back to the start of the story', 'open the window', 'call me tomorrow', 'build a react app', 'the phone market in uganda']) {
    assert.equal(parsePhoneCommand(s), null, s);
  }
  assert.equal(classifyIntent('open whatsapp on my phone').intent, 'phone');
  assert.equal(classifyIntent('build a snowman').intent, 'chat');
});

test('unknown apps and unreadable numbers give a clear error, not a guess', () => {
  assert.match(parsePhoneCommand('open fooapp on my phone').error, /don't know the app/);
  assert.equal(parsePhoneCommand('call 123'), null, 'too short to be a number: left to chat');
  assert.match(parsePhoneCommand('call 1234567').error, /phone number/);
});

function fakeFetch(routes) {
  const calls = [];
  const fn = async (url, opts) => {
    const path = new URL(url).pathname; calls.push({ path, headers: opts.headers, body: opts.body && JSON.parse(opts.body) });
    const r = routes[path]; if (!r) throw new Error('down');
    return { status: r.status ?? 200, ok: (r.status ?? 200) < 400, json: async () => r.body };
  };
  fn.calls = calls; return fn;
}

test('phone client sends the bearer token, reports 401 and unreachable helper plainly', async () => {
  const f = fakeFetch({ '/status': { body: { ok: true, serial: 's' } } });
  const c = createPhoneClient({ getToken: () => 'tok', fetchFn: f });
  assert.equal((await c.status()).serial, 's');
  assert.equal(f.calls[0].headers.Authorization, 'Bearer tok');
  await assert.rejects(createPhoneClient({ getToken: () => '' , fetchFn: f }).status(), /not connected/);
  await assert.rejects(createPhoneClient({ getToken: () => 't', fetchFn: fakeFetch({}) }).status(), /cannot reach the phone helper.*could not connect.*Local network access/s);
  // helper reachable by a no-cors probe but the real request failed => origin/CORS refusal
  const corsFetch = async (url, opts) => { if (opts?.mode === 'no-cors') return {}; throw new TypeError('Failed to fetch'); };
  await assert.rejects(createPhoneClient({ getToken: () => 't', fetchFn: corsFetch }).status(), /helper is running, but it refused this page.*--origin/s);
  await assert.rejects(createPhoneClient({ getToken: () => 't', fetchFn: fakeFetch({ '/status': { status: 401, body: {} } }) }).status(), /rejected the token/);
});

function session(routes) {
  const said = [], pending = [], images = []; const f = fakeFetch(routes);
  const synth = { speak: (u) => { said.push(u.text); u.onend?.(); }, cancel() {} };
  const s = createVoiceSession({
    recognition: {}, synth, makeUtterance: (text) => ({ text }), send: async () => 'chat reply', runBrain: async () => 'brain',
    phone: createPhoneClient({ getToken: () => 't', fetchFn: f }), onPhoneImage: (b) => images.push(b),
    onPending: (p) => pending.push(p), onTranscript: () => {},
  });
  s.start(); return { s, said, pending, images, f };
}

test('voice: read-only phone command runs at once; confirm-level waits for confirm, then approves', async () => {
  const { s, said, pending, f } = session({
    '/action': { status: 202, body: { needsApproval: true, id: 'abc', description: 'Press the HOME key', expiresInMs: 60000 } },
    '/approve': { body: { ok: true, result: { done: true } } },
  });
  await s.handleFinal('zearn go home on my phone');
  assert.ok(!f.calls.some((c) => c.path === '/approve'), 'must not approve by itself');
  assert.match(pending.at(-1), /PHONE: Press the HOME key/);
  await s.handleFinal('zearn confirm');
  assert.deepEqual(f.calls.at(-1).body, { id: 'abc' });
  assert.equal(pending.at(-1), null);
  assert.match(said.at(-1), /Done/);
});

test('voice: deny cancels a pending phone action at the helper', async () => {
  const { s, f } = session({ '/action': { status: 202, body: { needsApproval: true, id: 'z9', description: 'Press the BACK key' } }, '/deny': { body: { ok: true } } });
  await s.handleFinal('zearn go back on my phone');
  await s.handleFinal('zearn no');
  assert.equal(f.calls.at(-1).path, '/deny');
});

test('voice: battery and screenshot results are spoken honestly; screenshot goes to the screen', async () => {
  const b = session({ '/action': { body: { ok: true, result: { level: 76, charging: false } } } });
  await b.s.handleFinal('zearn what is my phone battery');
  assert.match(b.said.at(-1), /76%/);
  const sc = session({ '/action': { body: { ok: true, result: { base64: 'AAAA' } } } });
  await sc.s.handleFinal('zearn screenshot');
  assert.deepEqual(sc.images, ['AAAA']);
});

test('voice: dangerous action tells you to look at the PC console and reports a refusal', async () => {
  const { s, said } = session({ '/action': { status: 403, body: { error: 'you did not approve this on the PC console' } } });
  await s.handleFinal('zearn call 0782806631');
  assert.ok(said.some((x) => /PC console/.test(x)));
  assert.match(said.at(-1), /did not approve/);
});

test('summaries never overclaim', () => {
  assert.match(summarisePhoneResult('send_sms', { composed: true }), /Check it, then press Send/);
  assert.equal(summarisePhoneResult('battery', { level: 5, charging: true }), 'Battery is at 5% and charging.');
});

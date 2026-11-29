/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { stripWakeWord, classifyIntent, cleanForSpeech, createSseTextParser, createConfirmGate, createVoiceSession } from '../../client/ultron/voice.js';

test('wake word: detected with fillers/punctuation, absent otherwise', () => {
  assert.deepEqual(stripWakeWord('Hey Ultron, what is the weather'), { addressed: true, text: 'what is the weather' });
  assert.deepEqual(stripWakeWord('zearn: stop'), { addressed: true, text: 'stop' });
  assert.equal(stripWakeWord('the ultron movie was good').addressed, false);
  assert.equal(stripWakeWord('').addressed, false);
});

test('intents: control words are exact; coding tasks need verb + code noun; chat is the default', () => {
  assert.equal(classifyIntent('stop').intent, 'stop');
  assert.equal(classifyIntent('go ahead').intent, 'confirm');
  assert.equal(classifyIntent('no').intent, 'deny');
  assert.equal(classifyIntent('lock the system').intent, 'lock');
  assert.equal(classifyIntent('Build a React restaurant app with a cart').intent, 'brain');
  assert.equal(classifyIntent('fix the bug in my api').intent, 'brain');
  assert.equal(classifyIntent('build a snowman').intent, 'chat');
  assert.equal(classifyIntent('stop the build from failing please').intent, 'chat', 'embedded control words do not trigger');
  assert.equal(classifyIntent('what is photosynthesis').intent, 'chat');
});

test('speech cleaning: code, links and markdown are not read aloud; long text is cut at a sentence', () => {
  const s = cleanForSpeech('# Title\nHere is **code**:\n```js\nconst x=1\n```\nSee [docs](https://a.b/c) now.');
  assert.ok(!/const x|```|https|\*\*/.test(s), s);
  assert.match(s, /put the code on screen/);
  const long = cleanForSpeech('Sentence one is here. '.repeat(80), { maxChars: 100 });
  assert.ok(long.length < 160 && /rest is on screen/.test(long));
});

test('SSE parser: handles split chunks, comments, DONE and junk', () => {
  const p = createSseTextParser();
  assert.deepEqual(p.feed('data: {"text":"Hel'), []);
  assert.deepEqual(p.feed('lo"}\n\n: ping\n\ndata: not json\n\ndata: {"text":" there"}\n\n'), ['Hello', ' there']);
  assert.deepEqual(p.feed('data: [DONE]\n\n'), []);
});

test('confirm gate: confirms once, only before expiry', () => {
  const g = createConfirmGate({ ttlMs: 1000 });
  g.propose('t', 0);
  assert.equal(g.confirm(500), 't');
  assert.equal(g.confirm(600), null, 'single use');
  g.propose('t2', 0);
  assert.equal(g.confirm(1500), null, 'expired');
});

function rig(over = {}) {
  const spoken = [], log = { cancel: 0, brain: [], lock: 0, sent: [] };
  let t = 1000;
  const synth = { speak: u => { spoken.push(u.text); }, cancel: () => { log.cancel++; } };
  const s = createVoiceSession({
    recognition: {}, synth, makeUtterance: text => ({ text }),
    send: async m => { log.sent.push(m); return `reply to ${m}`; },
    runBrain: async task => { log.brain.push(task); return 'Completed. Build and tests passed.'; },
    onLock: () => { log.lock++; }, now: () => t, ...over,
  });
  s.start();
  return { s, spoken, log, tick: ms => { t += ms; } };
}

test('session: ignores speech without the wake word, answers addressed chat, allows a follow-up window', async () => {
  const { s, spoken, log, tick } = rig();
  await s.handleFinal('random room chatter');
  assert.deepEqual(log.sent, []);
  await s.handleFinal('ultron what is the capital of Uganda');
  assert.deepEqual(log.sent, ['what is the capital of Uganda']);
  tick(3000); await s.handleFinal('and of Kenya');           // follow-up without wake word
  assert.equal(log.sent.length, 2);
  tick(20000); await s.handleFinal('anything else');         // window expired
  assert.equal(log.sent.length, 2);
  assert.ok(spoken.some(x => x.includes('reply to')));
});

test('session: a spoken coding task NEVER runs without confirmation', async () => {
  const { s, log, tick } = rig();
  await s.handleFinal('ultron build a react restaurant app with a cart');
  assert.deepEqual(log.brain, []);
  assert.match(s.pendingTask, /restaurant app/);
  await s.handleFinal('ultron confirm');
  assert.equal(log.brain.length, 1);
  assert.equal(s.pendingTask, null);

  await s.handleFinal('ultron fix the bug in my api');
  tick(30000);                                               // expires
  await s.handleFinal('zearn confirm');
  assert.equal(log.brain.length, 1, 'expired proposal is not run');

  await s.handleFinal('zearn make a website for my shop');
  await s.handleFinal('zearn no');
  await s.handleFinal('zearn confirm');
  assert.equal(log.brain.length, 1, 'denied proposal is not run');
});

test('session: stop interrupts speech; interim echo does not; lock calls back; off ignores everything', async () => {
  const { s, log } = rig();
  await s.handleFinal('ultron tell me a story');
  assert.equal(s.state, 'speaking');
  s.handleInterim('once upon a time there was');             // echo of own TTS: ignored
  assert.equal(log.cancel, 0);
  s.handleInterim('ultron stop');
  assert.equal(log.cancel, 1); assert.equal(s.state, 'listening');
  await s.handleFinal('ultron lock the system');
  assert.equal(log.lock, 1);
  s.stop(); await s.handleFinal('ultron hello');
  assert.equal(log.sent.length, 1);
});

test('session: errors are spoken, not swallowed, and the session recovers', async () => {
  const { s, spoken } = rig({ send: async () => { throw new Error('Server 500'); } });
  await s.handleFinal('ultron hello there');
  assert.ok(spoken.some(x => /went wrong: Server 500/.test(x)));
  assert.notEqual(s.state, 'thinking');
});

import { summariseBrainOutcome } from '../../client/ultron/voice.js';
test('brain outcome: claims success only from a completed summary with a verified check', () => {
  const sum = (status, extra = {}) => [{ type: 'plan' }, { type: 'summary', summary: { status, checksVerified: 0, claim: 'c', failureReason: null, ...extra } }];
  assert.match(summariseBrainOutcome(sum('completed', { checksVerified: 2, claim: 'Verified by 2 passing check(s): npm test.' })), /^Completed\. Verified by 2/);
  assert.match(summariseBrainOutcome(sum('completed')), /no check was verified/);
  assert.match(summariseBrainOutcome(sum('failed', { failureReason: 'npm test exited 1' })), /failed: npm test exited 1/);
  assert.match(summariseBrainOutcome(sum('blocked', { failureReason: 'sandbox not configured' })), /blocked: sandbox not configured/);
  assert.match(summariseBrainOutcome([{ type: 'plan' }]), /cannot say it worked/);
  assert.match(summariseBrainOutcome([{ type: 'error', reason: 'boom' }]), /hit an error: boom/);
  assert.match(summariseBrainOutcome([]), /cannot say it worked/);
});

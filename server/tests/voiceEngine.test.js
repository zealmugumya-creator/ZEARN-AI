/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanSpeech, createSentenceStream, chunkForSpeech, isEchoOf, isBargeIn, createSpeechQueue, createTurnTaker, createConversation,
} from '../../client/voice/engine.js';

function clock() {
  let t = 0, id = 0; const timers = new Map();
  return {
    now: () => t,
    setTimer: (fn, ms) => { const i = ++id; timers.set(i, { at: t + ms, fn }); return i; },
    clearTimer: (i) => timers.delete(i),
    advance(ms) {
      const end = t + ms;
      for (;;) {
        const next = [...timers.entries()].filter(([, v]) => v.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        t = next[1].at; timers.delete(next[0]); next[1].fn();
      }
      t = end;
    },
  };
}

test('cleanSpeech drops markdown, code, links and emoji', () => {
  const s = cleanSpeech('## Title\n- **bold** item `x` see [docs](https://a.b) 😀 ```js\nconst a=1\n``` done');
  assert.ok(!/[#*`]|https|const|😀/.test(s), s);
  assert.match(s, /bold item x see docs/);
});

test('sentence stream: speaks sentence by sentence as tokens arrive', () => {
  const st = createSentenceStream(); const out = [];
  for (const tok of ['Hello there my friend', '. How are you ', 'doing today? I am', ' glad to help you with that.']) out.push(...st.feed(tok));
  out.push(...st.flush());
  assert.deepEqual(out, ['Hello there my friend.', 'How are you doing today?', 'I am glad to help you with that.']);
});

test('sentence stream: abbreviations and decimals do not split; short fragments wait', () => {
  const st = createSentenceStream();
  const a = [...st.feed('Dr. Okello paid 3.5 million shillings for the new office space. Next sentence follows here now.'), ...st.flush()];
  assert.equal(a[0], 'Dr. Okello paid 3.5 million shillings for the new office space.');
  assert.equal(a.length, 2);
});

test('sentence stream: code blocks are never read, with one notice, across chunk boundaries', () => {
  const st = createSentenceStream(); const out = [];
  for (const tok of ['Here is the fix for your bug today. ``', '`js\nconst secret = 1;\n', '```\nThat should work now for you. ```py\nx=2\n```']) out.push(...st.feed(tok));
  out.push(...st.flush());
  assert.ok(!out.join(' ').includes('const'), out.join('|'));
  assert.equal(out.filter((x) => /put the code on screen/.test(x)).length, 1);
  assert.ok(out.some((x) => /That should work now/.test(x)));
});

test('long sentences are chunked under the limit at natural breaks', () => {
  const long = 'This is a long clause, '.repeat(30).trim();
  const parts = chunkForSpeech(long, 120);
  assert.ok(parts.length > 3 && parts.every((p) => p.length <= 120), parts.map((p) => p.length).join(','));
  assert.equal(parts.join(' ').replace(/\s+/g, ' ').length >= long.length - 5, true);
});

test('echo guard: own speech is not an interruption, new words are', () => {
  const spoken = ['The capital of Uganda is Kampala and it sits on several hills.'];
  assert.equal(isEchoOf('capital of uganda is kampala', spoken), true);
  assert.equal(isBargeIn('capital of uganda', spoken), false);
  assert.equal(isBargeIn('wait stop that is wrong', spoken), true);
  assert.equal(isBargeIn('no', spoken), false, 'one word is not enough');
});

function fakeSynth() {
  const spoken = []; let cancelled = 0; let pending = null;
  return {
    spoken, get cancelled() { return cancelled; },
    speak(u) { spoken.push(u.text); pending = u; setTimeout(() => u.onstart?.(), 0); },
    cancel() { cancelled++; pending = null; },
    finish() { const u = pending; pending = null; u?.onend?.(); },
  };
}

test('speech queue: sequential, first-audio callback, idle callback, instant cancel', async () => {
  const synth = fakeSynth(); let first = 0, idle = 0;
  const q = createSpeechQueue({ synth, makeUtterance: (text) => ({ text }), onFirstAudio: () => first++, onIdle: () => idle++ });
  q.enqueue('One sentence here.'); q.enqueue('Two sentence here.');
  assert.deepEqual(synth.spoken, ['One sentence here.'], 'second waits for the first');
  await new Promise((r) => setTimeout(r, 5)); assert.equal(first, 1);
  synth.finish(); assert.deepEqual(synth.spoken, ['One sentence here.', 'Two sentence here.']);
  synth.finish(); assert.equal(idle, 1); assert.equal(q.speaking, false);
  q.enqueue('Three sentence here.'); q.enqueue('Four sentence here.'); q.cancel();
  assert.equal(q.speaking, false); assert.equal(synth.cancelled, 1);
  synth.finish(); assert.equal(synth.spoken.includes('Four sentence here.'), false, 'queued speech is dropped');
});

test('turn taker: short pauses extend the turn, a long pause ends it', () => {
  const c = clock(); const turns = [];
  const t = createTurnTaker({ silenceMs: 1400, setTimer: c.setTimer, clearTimer: c.clearTimer, onTurn: (x) => turns.push(x) });
  t.feedFinal('I want to ask about'); c.advance(1000);
  t.feedFinal('the school fees'); c.advance(1000); assert.deepEqual(turns, []);
  c.advance(500); assert.deepEqual(turns, ['I want to ask about the school fees']);
  t.feedInterim('then another'); c.advance(1400); assert.deepEqual(turns.at(-1), 'then another');
});

function harness({ reply = ['Sure thing, here is the first part of the answer. ', 'And here is the second part of the answer.'], allowBargeIn = true } = {}) {
  const c = clock(); const synth = fakeSynth(); const states = [], said = [], recs = [];
  const speech = createSpeechQueue({ synth, makeUtterance: (text) => ({ text }) });
  let release; const gate = new Promise((r) => { release = r; });
  const sent = [];
  const conv = createConversation({
    makeRecognition: () => { const r = { started: 0, start() { this.started++; }, stop() {} }; recs.push(r); return r; },
    speech, setTimer: c.setTimer, clearTimer: c.clearTimer, now: c.now, silenceMs: 1400, allowBargeIn,
    onState: (s) => states.push(s), onTranscript: (w, t) => said.push([w, t]),
    sendMessage: async (text, { onToken, signal }) => {
      sent.push(text);
      onToken(reply[0]);
      await Promise.race([gate, new Promise((_, rej) => signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))))]);
      onToken(reply[1]); return reply.join('');
    },
  });
  const say = (text, final = true) => recs.at(-1).onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: final })] });
  return { c, synth, states, said, recs, conv, say, release, sent, speech };
}

test('conversation: listens, waits for the pause, then speaks the first sentence before the reply finishes', async () => {
  const h = harness(); h.conv.start();
  assert.equal(h.conv.state, 'listening');
  h.say('what is the capital of uganda'); h.c.advance(1000); assert.deepEqual(h.sent, [], 'still within the pause window');
  h.c.advance(500); await Promise.resolve(); await Promise.resolve();
  assert.deepEqual(h.sent, ['what is the capital of uganda']);
  assert.equal(h.conv.state, 'speaking');
  assert.match(h.synth.spoken[0], /first part of the answer/, 'audio starts while the reply is still streaming');
  h.release(); await new Promise((r) => setTimeout(r, 5));
});

test('conversation: a real interruption stops speech at once; an echo of ZEARN does not', async () => {
  const h = harness(); h.conv.start();
  h.say('tell me something'); h.c.advance(1500); await new Promise((r) => setTimeout(r, 5));
  assert.equal(h.conv.state, 'speaking');
  h.say('sure thing here is the first part', false);
  assert.equal(h.conv.state, 'speaking', 'echo ignored'); assert.equal(h.synth.cancelled, 0);
  h.say('no wait that is not what I asked', false);
  assert.equal(h.conv.state, 'listening'); assert.ok(h.synth.cancelled >= 1);
  assert.equal(h.conv.metrics.interruptions, 1);
  h.say('no wait that is not what I asked', true); h.c.advance(1500); await new Promise((r) => setTimeout(r, 5));
  assert.equal(h.sent.at(-1), 'no wait that is not what I asked', 'the interruption becomes the next turn');
});

test('conversation: speaking while it is still thinking merges into one corrected turn', async () => {
  const h = harness({ reply: ['', ''] }); h.conv.start();
  h.say('book a table for five'); h.c.advance(1500); await Promise.resolve();
  assert.equal(h.conv.state, 'thinking');
  h.say('sorry I mean six people'); h.c.advance(1500); await new Promise((r) => setTimeout(r, 5));
  assert.equal(h.sent.at(-1), 'book a table for five sorry I mean six people');
});

test('conversation: recognition restarts itself after the browser ends it; mic permission denial is reported', () => {
  const h = harness(); h.conv.start(); const r = h.recs[0];
  r.onend(); h.c.advance(300); assert.equal(r.started, 2);
  r.onerror({ error: 'not-allowed' }); assert.equal(h.conv.state, 'denied');
  r.onend(); h.c.advance(300); assert.equal(r.started, 2, 'no restart after denial');
});

test('conversation: typing joins the same session, phone commands short-circuit chat, stop is clean', async () => {
  const h = harness(); h.conv.start(); h.release();
  await h.conv.submitText('typed question'); assert.deepEqual(h.sent, ['typed question']);
  const h2 = harness(); let phone = null; 
  const conv2 = createConversation({
    makeRecognition: () => ({ start() {}, stop() {} }), speech: createSpeechQueue({ synth: fakeSynth(), makeUtterance: (t) => ({ text: t }) }),
    sendMessage: async () => { throw new Error('chat must not be called'); }, tryPhone: async (t) => { phone = t; return true; },
    setTimer: h2.c.setTimer, clearTimer: h2.c.clearTimer, now: h2.c.now,
  });
  conv2.start(); await conv2.submitText('phone battery'); assert.equal(phone, 'phone battery'); assert.equal(conv2.state, 'listening');
  h.conv.stop(); assert.equal(h.conv.state, 'off');
});

test('conversation: returns to listening when speech ends, and records time to first audio', async () => {
  const h = harness(); h.conv.start(); h.release();
  h.say('hello there'); h.c.advance(100); h.c.advance(1500); await new Promise((r) => setTimeout(r, 10));
  assert.ok(h.conv.metrics.lastFirstAudioMs !== null, 'first-audio latency is measured');
  while (h.speech.speaking) { h.synth.finish(); await new Promise((r) => setTimeout(r, 1)); }
  assert.equal(h.conv.state, 'listening');
});

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * ZEARN conversation engine (browser). Pure logic + an orchestrator whose browser parts (speech recognition,
 * speech synthesis, network, timers) are injected, so it is unit-tested in Node. Providers sit behind small
 * adapters: today they are the browser's Web Speech API; a server speech provider can replace them later.
 *
 * What it does that a "record, send, read aloud" button does not:
 *  - Keeps listening for the whole session (continuous recognition, restarts itself after browser timeouts).
 *  - Waits for a configurable pause before treating a turn as finished, so thinking pauses do not cut you off.
 *  - Starts speaking as soon as the first sentence of the reply has streamed in, not after the whole reply.
 *  - Speaks short chunks one at a time (long single utterances get cut off by Chrome) and can stop at once.
 *  - Lets you interrupt: speech that is not an echo of ZEARN's own voice stops playback and takes over.
 *  - Treats speech during "thinking" as a correction/continuation of the same turn.
 *  - Never claims feelings; it is only a conversation transport.
 */

const ABBREV = /(?:\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|No|approx)\.)$/i;
const MIN_SENTENCE = 12;

/** Make one chunk of model text speakable. */
export function cleanSpeech(text) {
  return String(text ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, 'a link')
    .replace(/^#{1,6}\s*/gm, '').replace(/^\s*[-*+]\s+/gm, '').replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(/[*_~>|#]+/g, ' ').replace(/<[^>]*>/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s+/g, ' ').trim();
}

/**
 * Streaming sentence splitter. feed(chunk) returns the complete sentences found so far; flush() returns the rest.
 * Code blocks are skipped (never read aloud); the first one produces a one-time "code is on screen" notice.
 */
export function createSentenceStream() {
  let buf = '', inCode = false, noticed = false;
  function drain(final) {
    const out = [];
    for (;;) {
      if (inCode) {
        const end = buf.indexOf('```');
        if (end < 0) { buf = ''; break; }
        buf = buf.slice(end + 3); inCode = false;
        if (!noticed) { noticed = true; out.push("I've put the code on screen."); }
        continue;
      }
      const fence = buf.indexOf('```');
      const scan = fence >= 0 ? buf.slice(0, fence) : buf;
      let cut = -1;
      for (let i = 0; i < scan.length; i++) {
        const c = scan[i];
        const isEnd = /[.!?…]/.test(c) && (i + 1 >= scan.length ? false : /\s/.test(scan[i + 1]));
        const isBreak = c === '\n' && scan.slice(0, i).trim().length >= MIN_SENTENCE;
        if ((isEnd && !ABBREV.test(scan.slice(0, i + 1)) && !/\d\.$/.test(scan.slice(Math.max(0, i - 1), i + 1)) && scan.slice(0, i + 1).trim().length >= MIN_SENTENCE) || isBreak) { cut = i + 1; break; }
      }
      if (cut < 0) {
        if (fence >= 0) { const head = cleanSpeech(scan); if (head) out.push(head); buf = buf.slice(fence + 3); inCode = true; continue; }
        break;
      }
      const s = cleanSpeech(buf.slice(0, cut)); buf = buf.slice(cut);
      if (s) out.push(s);
    }
    if (final && !inCode) { const rest = cleanSpeech(buf); buf = ''; if (rest) out.push(rest); }
    if (final) buf = '';
    return out;
  }
  return { feed(chunk) { buf += String(chunk ?? ''); return drain(false); }, flush() { return drain(true); } };
}

/** Break an over-long sentence at commas or spaces so no single utterance exceeds maxChars. */
export function chunkForSpeech(sentence, maxChars = 180) {
  const out = []; let rest = String(sentence).trim();
  while (rest.length > maxChars) {
    const window = rest.slice(0, maxChars);
    let at = Math.max(window.lastIndexOf(', '), window.lastIndexOf('; '), window.lastIndexOf(': '));
    if (at < maxChars * 0.4) at = window.lastIndexOf(' ');
    if (at < 20) at = maxChars;
    out.push(rest.slice(0, at + 1).trim()); rest = rest.slice(at + 1).trim();
  }
  if (rest) out.push(rest);
  return out;
}

const words = (t) => String(t ?? '').toLowerCase().replace(/[^a-z0-9\s']/g, ' ').split(/\s+/).filter(Boolean);

/** True when what the microphone heard is mostly ZEARN's own recent speech coming back through the speakers. */
export function isEchoOf(heard, spokenChunks, { threshold = 0.6 } = {}) {
  const h = words(heard); if (!h.length) return true;
  const pool = new Set(spokenChunks.flatMap(words));
  const hits = h.filter((w) => pool.has(w)).length;
  return hits / h.length >= threshold;
}

/** Interruption test: enough words, and not an echo. */
export function isBargeIn(heard, spokenChunks, { minWords = 3 } = {}) {
  return words(heard).length >= minWords && !isEchoOf(heard, spokenChunks);
}

/**
 * Speech playback queue: one short utterance at a time, immediate cancel, remembers what it said (for the echo
 * guard). synth and makeUtterance are injected.
 */
export function createSpeechQueue({ synth, makeUtterance, onFirstAudio: firstCb = () => {}, onIdle: idleCb = () => {}, maxChunkChars = 180, now = () => Date.now() }) {
  let onFirstAudio = firstCb, onIdle = idleCb;
  let queue = [], current = null, active = false, spoken = [], rate = 1, voiceIndex = null, muted = false, gen = 0, announcedFirst = false;
  function pump() {
    if (current || !queue.length) { if (!current && !queue.length && active) { active = false; announcedFirst = false; onIdle(); } return; }
    const text = queue.shift(); const myGen = gen;
    const u = makeUtterance(text);
    if (u) { u.rate = rate; if (voiceIndex !== null) u.voiceIndex = voiceIndex; }
    current = u || {};
    const done = () => { if (myGen !== gen) return; spoken.push(text); if (spoken.length > 8) spoken.shift(); current = null; pump(); };
    u.onstart = () => { if (myGen === gen && !announcedFirst) { announcedFirst = true; onFirstAudio(now()); } };
    u.onend = done; u.onerror = done;
    synth.speak(u);
  }
  return {
    enqueue(sentence) {
      if (muted) return;
      for (const c of chunkForSpeech(sentence, maxChunkChars)) queue.push(c);
      active = true; pump();
    },
    /** Stop immediately and drop everything queued. Returns when the stop was requested. */
    cancel() { const t = now(); gen++; queue = []; current = null; active = false; announcedFirst = false; synth.cancel(); return t; },
    get speaking() { return active || Boolean(current); },
    get recentlySpoken() { return [...spoken, ...(current?.text ? [current.text] : [])]; },
    /** Replace the callbacks (the conversation hooks in here). */
    on(h = {}) { if (h.onFirstAudio) onFirstAudio = h.onFirstAudio; if (h.onIdle) onIdle = h.onIdle; },
    setRate(r) { rate = Math.min(2, Math.max(0.6, Number(r) || 1)); },
    setVoice(i) { voiceIndex = i; },
    setMuted(m) { muted = Boolean(m); if (muted) this.cancel(); },
  };
}

/**
 * Turn taking: collects speech until the speaker has paused for silenceMs, then reports one turn.
 * More speech before the timer fires extends the turn (so thinking pauses shorter than silenceMs are not cut).
 */
export function createTurnTaker({ silenceMs = 1400, setTimer = setTimeout, clearTimer = clearTimeout, onTurn }) {
  let finals = [], interim = '', timer = null;
  const arm = () => { clearTimer(timer); timer = setTimer(fire, silenceMs); };
  function fire() {
    timer = null;
    const text = [...finals, interim].join(' ').replace(/\s+/g, ' ').trim();
    finals = []; interim = '';
    if (text.length >= 2) onTurn(text);
  }
  return {
    feedInterim(t) { interim = String(t ?? '').trim(); if (interim) arm(); },
    feedFinal(t) { const x = String(t ?? '').trim(); interim = ''; if (x) { finals.push(x); arm(); } },
    setSilence(ms) { silenceMs = Math.max(500, Math.min(6000, Number(ms) || 1400)); },
    /** Everything heard so far in this turn (for display). */
    get partial() { return [...finals, interim].join(' ').replace(/\s+/g, ' ').trim(); },
    reset() { clearTimer(timer); timer = null; finals = []; interim = ''; },
  };
}

const RESTARTABLE = new Set(['no-speech', 'aborted', 'audio-capture', 'network']);

/**
 * The conversation orchestrator.
 * deps: makeRecognition() → { start(), stop(), onresult, onerror, onend } (Web Speech shape);
 *       speech (a speech queue); sendMessage(text, { onToken, signal }) → Promise<string>;
 *       tryPhone(text) → Promise<boolean> (optional); onState, onTranscript, onMetrics (optional).
 * States: off, listening, thinking, speaking, muted, denied, error.
 */
export function createConversation({
  makeRecognition, speech, sendMessage, tryPhone = async () => false, onState = () => {}, onTranscript = () => {},
  onMetrics = () => {}, setTimer = setTimeout, clearTimer = clearTimeout, now = () => Date.now(),
  silenceMs = 1400, allowBargeIn = true, makeAbort = () => new AbortController(), maxRestarts = 6,
}) {
  let state = 'off', rec = null, on = false, micMuted = false, abort = null, turnText = '', restarts = 0, gen = 0;
  let endOfSpeechAt = 0, interruptAt = 0, sendDone = true;
  const metrics = { turns: 0, interruptions: 0, restarts: 0, lastFirstAudioMs: null, lastInterruptStopMs: null, failedSessions: 0 };
  const setState = (s) => { if (s !== state) { state = s; onState(s); } };
  const emit = () => onMetrics({ ...metrics });

  speech.on?.({
    onFirstAudio: (t) => { if (endOfSpeechAt) { metrics.lastFirstAudioMs = t - endOfSpeechAt; emit(); } },
    onIdle: () => { if (sendDone && state === 'speaking') setState(on && !micMuted ? 'listening' : 'muted'); },
  });
  const taker = createTurnTaker({ silenceMs, setTimer, clearTimer, onTurn: (t) => handleTurn(t) });

  function stopSpeakingNow() { if (speech.speaking || !sendDone) { interruptAt = now(); speech.cancel(); metrics.lastInterruptStopMs = now() - interruptAt; } }

  async function handleTurn(text) {
    // Speech that arrives while a reply is still being produced is a correction or continuation of that turn.
    if (state === 'thinking' && abort) { abort.abort(); text = `${turnText} ${text}`.trim(); }
    turnText = text; endOfSpeechAt = now(); metrics.turns++; const myGen = ++gen;
    onTranscript('you', text); setState('thinking');
    try { if (await tryPhone(text)) { if (myGen === gen) setState(speech.speaking ? 'speaking' : on && !micMuted ? 'listening' : 'muted'); return; } } catch { /* fall through to chat */ }
    const stream = createSentenceStream(); abort = makeAbort(); sendDone = false; let full = '';
    try {
      full = await sendMessage(text, {
        signal: abort.signal,
        onToken: (tok) => { if (myGen !== gen) return; for (const s of stream.feed(tok)) { setState('speaking'); speech.enqueue(s); } },
      });
      if (myGen !== gen) return;
      for (const s of stream.flush()) { setState('speaking'); speech.enqueue(s); }
      sendDone = true; onTranscript('zearn', full);
      if (!speech.speaking) setState(on && !micMuted ? 'listening' : 'muted');
    } catch (e) {
      sendDone = true;
      if (myGen !== gen || e?.name === 'AbortError') return;       // superseded by a correction/interruption
      onTranscript('zearn', `Something went wrong: ${String(e?.message || e).slice(0, 120)}`);
      setState(on ? 'listening' : 'off');
    }
  }

  function onResult(ev) {
    for (let i = ev.resultIndex ?? 0; i < ev.results.length; i++) {
      const r = ev.results[i]; const text = r[0]?.transcript ?? '';
      if (!text.trim() || micMuted) continue;
      if (state === 'speaking' || speech.speaking) {
        if (!allowBargeIn || !isBargeIn(text, speech.recentlySpoken)) continue;   // echo or noise: ignore
        stopSpeakingNow(); metrics.interruptions++; emit(); setState('listening');
        if (abort && !sendDone) abort.abort();
      }
      if (r.isFinal) taker.feedFinal(text); else taker.feedInterim(text);
      onTranscript('partial', taker.partial);
    }
  }
  function startRecognition() {
    rec = makeRecognition();
    rec.onresult = onResult;
    rec.onerror = (e) => {
      const code = e?.error;
      if (code === 'not-allowed' || code === 'service-not-allowed') { on = false; setState('denied'); return; }
      if (!RESTARTABLE.has(code)) { metrics.failedSessions++; emit(); }
    };
    rec.onend = () => {
      if (!on || micMuted) return;
      if (restarts >= maxRestarts) { setState('error'); metrics.failedSessions++; emit(); on = false; return; }
      restarts++; metrics.restarts++;
      setTimer(() => { if (on && !micMuted) { try { rec.start(); } catch { /* already running */ } } }, 250);
    };
    try { rec.start(); } catch { /* ignore */ }
  }

  return {
    get state() { return state; },
    get metrics() { return { ...metrics }; },
    start() { if (on) return; on = true; micMuted = false; restarts = 0; setState('listening'); startRecognition(); },
    /** Text typed by the user joins the same conversation without losing context. */
    submitText(text) { taker.reset(); stopSpeakingNow(); return handleTurn(String(text)); },
    muteMic(m) { micMuted = Boolean(m); if (micMuted) { try { rec?.stop(); } catch { /* */ } taker.reset(); setState('muted'); } else if (on) { restarts = 0; setState('listening'); try { rec?.start(); } catch { /* */ } } },
    setSilence(ms) { taker.setSilence(ms); },
    setAllowBargeIn(v) { allowBargeIn = Boolean(v); },
    noteFirstAudio(t) { if (endOfSpeechAt) { metrics.lastFirstAudioMs = t - endOfSpeechAt; emit(); } },
    stop() { on = false; gen++; abort?.abort(); taker.reset(); speech.cancel(); try { rec?.stop(); } catch { /* */ } setState('off'); },
  };
}

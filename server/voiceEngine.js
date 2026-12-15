/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * ZEARN voice engine (PROJECT AETHER, Stage 4, slice 1): cloud speech behind the
 * backend. Provider-agnostic service + a Gemini TTS provider. Keys never leave the
 * server. Off unless ZEARN_CLOUD_VOICE=true, because cloud speech is a paid service.
 * Failure is always safe: the client falls back to the browser voice.
 */

import { createHash } from 'node:crypto';

export const GEMINI_VOICES = Object.freeze({
  achird: { name: 'Achird', note: 'Friendly (Google description)' },
  sulafat: { name: 'Sulafat', note: 'Warm (Google description)' },
  charon: { name: 'Charon', note: 'Informative (Google description)' },
});
export const DEFAULT_VOICE = 'charon';
export const DEFAULT_TTS_MODEL = 'gemini-3.1-flash-tts-preview';
export const MAX_SPEECH_CHARS = 1200;

/** Style instructions are plain language placed in front of the text (Gemini TTS is steerable by prompt). */
export const SPEAKING_STYLES = Object.freeze({
  casual: 'Say this in a relaxed, warm and friendly way',
  technical: 'Say this clearly and deliberately, at a steady pace',
  urgent: 'Say this directly and seriously',
  learning: 'Say this patiently and encouragingly, like a good teacher',
  story: 'Say this expressively, like telling a story',
});

/** Make chat text fit for speaking: no markdown, no code read aloud, no raw URLs. */
export function cleanTextForSpeech(input, maxChars = MAX_SPEECH_CHARS) {
  let text = String(input ?? '');
  text = text.replace(/```[\s\S]*?```/g, ' The code is on screen. ');
  text = text.replace(/`([^`]+)`/g, '$1');
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ');
  text = text.replace(/\[([^\]]+)\]\((?:https?:\/\/)[^)]*\)/g, '$1');
  text = text.replace(/https?:\/\/\S+/g, ' a link ');
  text = text.replace(/^\s{0,3}#{1,6}\s+/gm, '');
  text = text.replace(/^\s*[-*+]\s+/gm, '');
  text = text.replace(/[*_~>|]/g, '');
  text = text.replace(/\bUGX\s?([\d,]+)/gi, (_, n) => `${n.replace(/,/g, '')} Ugandan shillings`);
  text = text.replace(/\s+/g, ' ').trim();
  if (text.length <= maxChars) return text;
  const cut = text.slice(0, maxChars);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  return (end > maxChars * 0.5 ? cut.slice(0, end + 1) : cut).trim();
}

/** Gemini TTS returns raw 16-bit mono PCM at 24 kHz; browsers need a container, so add a WAV header. */
export function pcmToWav(pcm, sampleRate = 24000, channels = 1, bitsPerSample = 16) {
  const data = Buffer.isBuffer(pcm) ? pcm : Buffer.from(pcm);
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * bitsPerSample / 8;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(channels * bitsPerSample / 8, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

export function resolveVoice(requested, fallback = DEFAULT_VOICE) {
  const key = String(requested || '').toLowerCase();
  return GEMINI_VOICES[key] ? key : (GEMINI_VOICES[fallback] ? fallback : DEFAULT_VOICE);
}

export function buildGeminiTtsRequest({ text, voice, style }) {
  const voiceName = GEMINI_VOICES[resolveVoice(voice)].name;
  const instruction = SPEAKING_STYLES[style] || SPEAKING_STYLES.casual;
  return {
    contents: [{ parts: [{ text: `${instruction}: ${text}` }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
    },
  };
}

export function pickGeminiKey(env = process.env) {
  for (let i = 1; i <= 7; i += 1) if (env[`GEMINI_API_KEY_${i}`]) return env[`GEMINI_API_KEY_${i}`];
  return env.GEMINI_API_KEY || null;
}

/** Gemini TTS provider. `fetchImpl` is injectable so tests never touch the network. */
export function createGeminiTtsProvider({ env = process.env, fetchImpl = fetch } = {}) {
  const model = env.GEMINI_TTS_MODEL || DEFAULT_TTS_MODEL;
  return {
    id: 'gemini',
    model,
    configured: () => Boolean(pickGeminiKey(env)),
    async synthesize({ text, voice, style, signal }) {
      const key = pickGeminiKey(env);
      if (!key) { const err = new Error('No Gemini key is configured.'); err.code = 'not_configured'; throw err; }
      const response = await fetchImpl(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify(buildGeminiTtsRequest({ text, voice, style })),
          signal: signal || AbortSignal.timeout(30000),
        },
      );
      if (!response.ok) {
        const err = new Error(`Speech provider returned HTTP ${response.status}.`);
        err.code = response.status === 429 ? 'rate_limited' : (response.status === 404 ? 'model_not_found' : 'provider_error');
        throw err;
      }
      const payload = await response.json();
      const base64 = payload?.candidates?.[0]?.content?.parts?.find(part => part?.inlineData?.data)?.inlineData?.data;
      if (!base64) { const err = new Error('Speech provider returned no audio.'); err.code = 'empty_audio'; throw err; }
      return { wav: pcmToWav(Buffer.from(base64, 'base64')), model };
    },
  };
}

/** Provider-neutral service: cleaning, LRU cache, per-user daily usage tracking and limits. */
export function createVoiceService({ provider, env = process.env, now = () => Date.now() } = {}) {
  const enabled = () => /^(?:true|1|yes)$/i.test(env.ZEARN_CLOUD_VOICE || '') && Boolean(provider?.configured?.());
  const dailyCharLimit = () => Math.max(1000, Number(env.ZEARN_VOICE_DAILY_CHARS) || 20000);
  const cacheMax = 60;
  const cache = new Map();
  const usage = new Map();
  const dayKey = () => new Date(now()).toISOString().slice(0, 10);

  function usageFor(userId) {
    const day = dayKey();
    const row = usage.get(userId);
    if (!row || row.day !== day) { const fresh = { day, chars: 0, requests: 0, cached: 0 }; usage.set(userId, fresh); return fresh; }
    return row;
  }

  return {
    enabled,
    status(userId) {
      const row = usageFor(userId);
      return {
        enabled: enabled(), provider: provider?.id || null, model: provider?.model || null,
        voices: Object.entries(GEMINI_VOICES).map(([id, v]) => ({ id, name: v.name, note: v.note })),
        defaultVoice: resolveVoice(env.ZEARN_VOICE_DEFAULT),
        styles: Object.keys(SPEAKING_STYLES),
        usageToday: { requests: row.requests, cachedHits: row.cached, characters: row.chars, characterLimit: dailyCharLimit() },
      };
    },
    async speak({ userId, text, voice, style, signal }) {
      if (!enabled()) { const err = new Error('Cloud voice is not enabled on this server.'); err.code = 'cloud_voice_disabled'; err.statusCode = 503; throw err; }
      const clean = cleanTextForSpeech(text);
      if (!clean) { const err = new Error('There is nothing to speak.'); err.code = 'empty_text'; err.statusCode = 400; throw err; }
      const voiceId = resolveVoice(voice, env.ZEARN_VOICE_DEFAULT);
      const styleId = SPEAKING_STYLES[style] ? style : 'casual';
      const row = usageFor(userId);
      const cacheKey = createHash('sha256').update(`${provider.id}|${provider.model}|${voiceId}|${styleId}|${clean}`).digest('hex');
      if (cache.has(cacheKey)) {
        const hit = cache.get(cacheKey); cache.delete(cacheKey); cache.set(cacheKey, hit); // refresh LRU order
        row.cached += 1;
        return { wav: hit, cached: true, voice: voiceId, style: styleId };
      }
      if (row.chars + clean.length > dailyCharLimit()) {
        const err = new Error('Daily cloud voice limit reached. The browser voice is used instead.');
        err.code = 'daily_limit'; err.statusCode = 429; throw err;
      }
      const { wav } = await provider.synthesize({ text: clean, voice: voiceId, style: styleId, signal });
      row.chars += clean.length; row.requests += 1;
      cache.set(cacheKey, wav);
      if (cache.size > cacheMax) cache.delete(cache.keys().next().value);
      return { wav, cached: false, voice: voiceId, style: styleId };
    },
  };
}

export function createRequireVoiceSession(validateSession, adminToken = '', safeEqual = (a, b) => a === b) {
  return async function requireVoiceSession(req, res, next) {
    const auth = req.headers.authorization;
    const token = (auth?.startsWith('Bearer ') ? auth.slice(7) : null) || req.headers['x-zearn-token'];
    if (!token || (adminToken && safeEqual(token, adminToken))) return res.status(401).json({ error: 'Sign in to use the cloud voice.', code: 'sign_in_required' });
    try {
      const session = await validateSession(token, req);
      if (!session) return res.status(401).json({ error: 'Your session has expired. Sign in again.', code: 'sign_in_required' });
      req.userId = session.uid;
      return next();
    } catch {
      return res.status(401).json({ error: 'Unable to verify your session.', code: 'sign_in_required' });
    }
  };
}

export function registerVoiceRoutes(app, { service, requireSession, limiter }) {
  app.get('/api/voice/status', requireSession, (req, res) => res.json(service.status(req.userId)));
  app.post('/api/voice/speak', requireSession, limiter, async (req, res) => {
    try {
      const { text, voice, style } = req.body || {};
      if (typeof text !== 'string') return res.status(400).json({ error: 'Text is required.', code: 'empty_text' });
      const result = await service.speak({ userId: req.userId, text, voice, style });
      res.set({ 'Content-Type': 'audio/wav', 'Cache-Control': 'private, max-age=0', 'X-Zearn-Voice': result.voice, 'X-Zearn-Cached': String(result.cached) });
      return res.send(result.wav);
    } catch (error) {
      const status = error.statusCode || (error.code === 'rate_limited' ? 429 : 502);
      return res.status(status).json({ error: error.statusCode ? error.message : 'The cloud voice could not answer. The browser voice is used instead.', code: error.code || 'provider_error' });
    }
  });
}

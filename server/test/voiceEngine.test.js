import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGeminiTtsRequest, cleanTextForSpeech, createGeminiTtsProvider, createRequireVoiceSession,
  createVoiceService, pcmToWav, registerVoiceRoutes, resolveVoice, DEFAULT_TTS_MODEL,
} from '../voiceEngine.js';

const pcm = Buffer.alloc(4800, 1);
const okFetch = calls => async (url, init) => {
  calls.push({ url, init });
  return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;rate=24000', data: pcm.toString('base64') } }] } }] }) };
};
const env = (extra = {}) => ({ ZEARN_CLOUD_VOICE: 'true', GEMINI_API_KEY_1: 'test-key-not-real', ...extra });

test('speech text drops markdown, code and URLs and reads UGX amounts in words', () => {
  const out = cleanTextForSpeech('## Plan\n- Use **Redis** at https://x.example/a\n```js\nconst a=1\n```\nCost UGX 1,000.');
  assert.ok(!/[#*`]/.test(out));
  assert.ok(!out.includes('https://'));
  assert.ok(!out.includes('const a=1'));
  assert.match(out, /1000 Ugandan shillings/);
  assert.match(out, /The code is on screen/);
});

test('long text is cut at a sentence boundary under the limit', () => {
  const out = cleanTextForSpeech('Sentence one is here. '.repeat(200), 100);
  assert.ok(out.length <= 100);
  assert.ok(out.endsWith('.'));
});

test('WAV wrapper writes a valid 24 kHz mono 16-bit header', () => {
  const wav = pcmToWav(pcm);
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.readUInt16LE(22), 1);
  assert.equal(wav.readUInt16LE(34), 16);
  assert.equal(wav.readUInt32LE(40), pcm.length);
  assert.equal(wav.length, 44 + pcm.length);
});

test('request names the chosen prebuilt voice, asks for audio, and falls back to the default voice', () => {
  const body = buildGeminiTtsRequest({ text: 'Hello', voice: 'sulafat', style: 'urgent' });
  assert.deepEqual(body.generationConfig.responseModalities, ['AUDIO']);
  assert.equal(body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Sulafat');
  assert.match(body.contents[0].parts[0].text, /^Say this directly and seriously: Hello$/);
  assert.equal(resolveVoice('not-a-voice'), 'charon');
});

test('the provider sends the key in a header, never in the URL, and the model is configurable', async () => {
  const calls = [];
  const provider = createGeminiTtsProvider({ env: env({ GEMINI_TTS_MODEL: 'custom-tts-model' }), fetchImpl: okFetch(calls) });
  const result = await provider.synthesize({ text: 'Hi', voice: 'achird', style: 'casual' });
  assert.equal(result.wav.length, 44 + pcm.length);
  assert.ok(calls[0].url.includes('/models/custom-tts-model:generateContent'));
  assert.ok(!calls[0].url.includes('test-key-not-real'));
  assert.equal(calls[0].init.headers['x-goog-api-key'], 'test-key-not-real');
  assert.equal(createGeminiTtsProvider({ env: env(), fetchImpl: okFetch([]) }).model, DEFAULT_TTS_MODEL);
});

test('service is off unless explicitly enabled, even when a key exists', async () => {
  const provider = createGeminiTtsProvider({ env: { GEMINI_API_KEY_1: 'k' }, fetchImpl: okFetch([]) });
  const service = createVoiceService({ provider, env: { GEMINI_API_KEY_1: 'k' } });
  assert.equal(service.enabled(), false);
  await assert.rejects(() => service.speak({ userId: 'u', text: 'hi' }), { code: 'cloud_voice_disabled' });
});

test('repeat requests come from the cache, usage is tracked, and the daily limit stops cloud calls', async () => {
  const calls = [];
  const e = env({ ZEARN_VOICE_DAILY_CHARS: '1000' });
  const service = createVoiceService({ provider: createGeminiTtsProvider({ env: e, fetchImpl: okFetch(calls) }), env: e });
  const first = await service.speak({ userId: 'u', text: 'Good morning Kampala.' });
  const second = await service.speak({ userId: 'u', text: 'Good morning Kampala.' });
  assert.equal(first.cached, false);
  assert.equal(second.cached, true);
  assert.equal(calls.length, 1);
  const status = service.status('u');
  assert.equal(status.usageToday.requests, 1);
  assert.equal(status.usageToday.cachedHits, 1);
  await assert.rejects(() => service.speak({ userId: 'u', text: 'x'.repeat(1100) }), { code: 'daily_limit', statusCode: 429 });
});

test('a provider failure surfaces as an error the route turns into a safe fallback', async () => {
  const failing = async () => ({ ok: false, status: 429, json: async () => ({}) });
  const e = env();
  const service = createVoiceService({ provider: createGeminiTtsProvider({ env: e, fetchImpl: failing }), env: e });
  await assert.rejects(() => service.speak({ userId: 'u', text: 'hello there' }), { code: 'rate_limited' });
});

test('routes require sign-in, return WAV audio, and never include the key in errors', async () => {
  const routes = {};
  const app = { get: (p, ...h) => { routes['GET ' + p] = h; }, post: (p, ...h) => { routes['POST ' + p] = h; } };
  const e = env();
  const service = createVoiceService({ provider: createGeminiTtsProvider({ env: e, fetchImpl: okFetch([]) }), env: e });
  const requireSession = createRequireVoiceSession(async token => (token === 'good' ? { uid: 'u1' } : null), 'admin-secret');
  registerVoiceRoutes(app, { service, requireSession, limiter: (req, res, next) => next() });

  const makeRes = () => { const r = { headers: {}, code: 200 }; r.status = c => { r.code = c; return r; }; r.json = b => { r.body = b; return r; }; r.set = h => { Object.assign(r.headers, h); return r; }; r.send = b => { r.body = b; return r; }; return r; };
  const run = async (key, req) => {
    const res = makeRes(); const [guard, ...rest] = routes[key];
    let passed = false; await guard(req, res, () => { passed = true; });
    if (passed) { const handler = rest.at(-1); await handler(req, res); }
    return res;
  };

  assert.equal((await run('POST /api/voice/speak', { headers: {}, body: { text: 'hi' } })).code, 401);
  assert.equal((await run('POST /api/voice/speak', { headers: { authorization: 'Bearer admin-secret' }, body: { text: 'hi' } })).code, 401);
  const ok = await run('POST /api/voice/speak', { headers: { authorization: 'Bearer good' }, body: { text: 'Hello from ZEARN', voice: 'sulafat' } });
  assert.equal(ok.code, 200);
  assert.equal(ok.headers['Content-Type'], 'audio/wav');
  assert.equal(ok.body.toString('ascii', 0, 4), 'RIFF');
  const bad = await run('POST /api/voice/speak', { headers: { authorization: 'Bearer good' }, body: {} });
  assert.equal(bad.code, 400);
  const status = await run('GET /api/voice/status', { headers: { authorization: 'Bearer good' } });
  assert.equal(status.body.enabled, true);
  assert.ok(!JSON.stringify(status.body).includes('test-key-not-real'));
});

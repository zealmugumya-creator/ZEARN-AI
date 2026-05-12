/**
 * ZEARN AI — 17-PROVIDER ENGINE
 * Tries every key in order. Auto-cooldown per key. Never offline.
 *
 *  Groq    × 4  (LLaMA 3.3 70B)        → ~2,000 req/day
 *  Gemini  × 7  (Gemini 2.0 Flash)     → ~10,500 req/day
 *  Mistral × 1  (Mistral Small)        → generous free
 *  Together× 2  (Llama 3.3 70B Free)   → free tier
 *  Cohere  × 2  (Command-R)            → 1000/month each
 *  OpenRouter×1 (free models)          → unlimited (rate limited)
 *                                     ─────────────────────────
 *  TOTAL: 17 providers — ~12,500+ free requests per day
 */

import https from 'https';
import { GoogleGenerativeAI } from '@google/generative-ai';

const SYS_MAX = 3200; // trim system prompt to this length

const trim = (p) => !p || p.length <= SYS_MAX
  ? p
  : p.slice(0, SYS_MAX - 150) + '\n[...]\n' + p.slice(-150);

// ── PROVIDER TABLE ─────────────────────────────────────────────────

const PROVIDERS = [
  // Groq × 4
  { name:'Groq-1',   on:()=>!!e('GROQ_API_KEY'),     fn:(s,u,h)=>groq(e('GROQ_API_KEY'),s,u,h) },
  { name:'Groq-2',   on:()=>!!e('GROQ_API_KEY_2'),   fn:(s,u,h)=>groq(e('GROQ_API_KEY_2'),s,u,h) },
  { name:'Groq-3',   on:()=>!!e('GROQ_API_KEY_3'),   fn:(s,u,h)=>groq(e('GROQ_API_KEY_3'),s,u,h) },
  { name:'Groq-4',   on:()=>!!e('GROQ_API_KEY_4'),   fn:(s,u,h)=>groq(e('GROQ_API_KEY_4'),s,u,h) },
  // Gemini × 7
  { name:'Gemini-1', on:()=>!!e('GEMINI_API_KEY'),   fn:(s,u,h)=>gemini(e('GEMINI_API_KEY'),s,u,h) },
  { name:'Gemini-2', on:()=>!!e('GEMINI_API_KEY_2'), fn:(s,u,h)=>gemini(e('GEMINI_API_KEY_2'),s,u,h) },
  { name:'Gemini-3', on:()=>!!e('GEMINI_API_KEY_3'), fn:(s,u,h)=>gemini(e('GEMINI_API_KEY_3'),s,u,h) },
  { name:'Gemini-4', on:()=>!!e('GEMINI_API_KEY_4'), fn:(s,u,h)=>gemini(e('GEMINI_API_KEY_4'),s,u,h) },
  { name:'Gemini-5', on:()=>!!e('GEMINI_API_KEY_5'), fn:(s,u,h)=>gemini(e('GEMINI_API_KEY_5'),s,u,h) },
  { name:'Gemini-6', on:()=>!!e('GEMINI_API_KEY_6'), fn:(s,u,h)=>gemini(e('GEMINI_API_KEY_6'),s,u,h) },
  { name:'Gemini-7', on:()=>!!e('GEMINI_API_KEY_7'), fn:(s,u,h)=>gemini(e('GEMINI_API_KEY_7'),s,u,h) },
  // Mistral × 5
  { name:'Mistral-1', on:()=>!!e('MISTRAL_API_KEY'),   fn:(s,u,h)=>mistral(e('MISTRAL_API_KEY'),s,u,h) },
  { name:'Mistral-2', on:()=>!!e('MISTRAL_API_KEY_2'), fn:(s,u,h)=>mistral(e('MISTRAL_API_KEY_2'),s,u,h) },
  { name:'Mistral-3', on:()=>!!e('MISTRAL_API_KEY_3'), fn:(s,u,h)=>mistral(e('MISTRAL_API_KEY_3'),s,u,h) },
  { name:'Mistral-4', on:()=>!!e('MISTRAL_API_KEY_4'), fn:(s,u,h)=>mistral(e('MISTRAL_API_KEY_4'),s,u,h) },
  { name:'Mistral-5', on:()=>!!e('MISTRAL_API_KEY_5'), fn:(s,u,h)=>mistral(e('MISTRAL_API_KEY_5'),s,u,h) },
  // Together
  { name:'Together', on:()=>!!e('TOGETHER_API_KEY'), fn:(s,u,h)=>together(e('TOGETHER_API_KEY'),s,u,h) },
  // Cohere
  { name:'Cohere',   on:()=>!!e('COHERE_API_KEY'),   fn:(s,u,h)=>cohere(e('COHERE_API_KEY'),s,u,h) },
  // OpenRouter
  { name:'OpenRouter', on:()=>!!e('OPENROUTER_API_KEY'), fn:openrouter },
];

const e = (k) => process.env[k];

// ── COOLDOWN ───────────────────────────────────────────────────────

const cd = {};
const CD_MS = 20 * 60 * 1000;

function fail(name, msg='') {
  cd[name] = Date.now();
  console.log(`⚠️  ${name} cooldown: ${msg.slice(0,70)}`);
}

function ok(name) {
  if (!cd[name]) return true;
  if (Date.now() - cd[name] > CD_MS) { delete cd[name]; return true; }
  return false;
}

// ── MAIN ───────────────────────────────────────────────────────────

export async function callAI(systemPrompt, userMessage, history=[]) {
  const sys = trim(systemPrompt);

  for (const p of PROVIDERS) {
    if (!p.on()) continue;
    if (!ok(p.name)) { console.log(`⏭️  ${p.name}`); continue; }

    try {
      console.log(`🤖 ${p.name}`);
      const response = await p.fn(sys, userMessage, history);
      console.log(`✅ ${p.name}`);
      return { response, provider: p.name };
    } catch(err) {
      const m = err.message || '';
      if (/429|quota|rate.?limit|too.?many|exhausted|413|too.?large/i.test(m)) fail(p.name, m);
      console.error(`❌ ${p.name}: ${m.slice(0,100)}`);
    }
  }

  return { response: fallback(userMessage), provider: 'offline-mode' };
}

// ── GROQ ───────────────────────────────────────────────────────────

async function groq(key, sys, user, hist) {
  const body = JSON.stringify({
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role:'system', content: sys },
      ...hist.slice(-6).map(h=>({role:h.role, content:h.content})),
      { role:'user', content: user },
    ],
    temperature: 0.85,
    max_tokens: 4096,
  });
  const d = await req('api.groq.com', '/openai/v1/chat/completions',
    { Authorization:`Bearer ${key}`, 'Content-Type':'application/json' }, body);
  const j = JSON.parse(d);
  if (j.error) throw new Error(j.error.message||JSON.stringify(j.error));
  return j.choices[0].message.content;
}

// ── GEMINI ─────────────────────────────────────────────────────────

async function gemini(key, sys, user, hist) {
  const g = new GoogleGenerativeAI(key);
  const model = g.getGenerativeModel({
    model: 'gemini-2.0-flash',
    generationConfig: { temperature:0.85, topP:0.95, maxOutputTokens:8192 },
    systemInstruction: sys,
  });
  const chat = model.startChat({
    history: hist.slice(-10).map(h=>({
      role: h.role==='assistant'?'model':'user',
      parts:[{ text:h.content }],
    })),
  });
  const r = await chat.sendMessage(user);
  return r.response.text();
}

// ── MISTRAL ────────────────────────────────────────────────────────

async function mistral(key, sys, user, hist) {
  const body = JSON.stringify({
    model: 'mistral-small-latest',
    messages: [
      { role:'system', content: sys },
      ...hist.slice(-8).map(h=>({role:h.role, content:h.content})),
      { role:'user', content: user },
    ],
    temperature: 0.85,
    max_tokens: 4096,
  });
  const d = await req('api.mistral.ai', '/v1/chat/completions',
    { Authorization:`Bearer ${key}`, 'Content-Type':'application/json' }, body);
  const j = JSON.parse(d);
  if (j.error || j.message) throw new Error(j.error?.message||j.message||'Mistral error');
  return j.choices[0].message.content;
}

// ── TOGETHER ───────────────────────────────────────────────────────

async function together(key, sys, user, hist) {
  const body = JSON.stringify({
    model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free',
    messages: [
      { role:'system', content: sys },
      ...hist.slice(-6).map(h=>({role:h.role, content:h.content})),
      { role:'user', content: user },
    ],
    temperature: 0.85,
    max_tokens: 4096,
  });
  const d = await req('api.together.xyz', '/v1/chat/completions',
    { Authorization:`Bearer ${key}`, 'Content-Type':'application/json' }, body);
  const j = JSON.parse(d);
  if (j.error) throw new Error(j.error.message||JSON.stringify(j.error));
  return j.choices[0].message.content;
}

// ── COHERE ─────────────────────────────────────────────────────────

async function cohere(key, sys, user, hist) {
  const body = JSON.stringify({
    model: 'command-r',
    message: user,
    preamble: sys,
    chat_history: hist.slice(-6).map(h=>({
      role: h.role==='user'?'USER':'CHATBOT',
      message: h.content,
    })),
    temperature: 0.85,
    max_tokens: 4096,
  });
  const d = await req('api.cohere.com', '/v1/chat',
    { Authorization:`Bearer ${key}`, 'Content-Type':'application/json' }, body);
  const j = JSON.parse(d);
  if (!j.text) throw new Error(j.message||'Cohere: no text');
  return j.text;
}

// ── OPENROUTER ─────────────────────────────────────────────────────

async function openrouter(sys, user, hist) {
  const body = JSON.stringify({
    model: 'meta-llama/llama-3.2-3b-instruct:free',
    messages: [
      { role:'system', content: sys },
      ...hist.slice(-6).map(h=>({role:h.role, content:h.content})),
      { role:'user', content: user },
    ],
    temperature: 0.85,
    max_tokens: 2048,
  });
  const d = await req('openrouter.ai', '/api/v1/chat/completions', {
    Authorization:`Bearer ${e('OPENROUTER_API_KEY')}`,
    'Content-Type':'application/json',
    'HTTP-Referer':'https://zearn.ai',
    'X-Title':'Zearn AI',
  }, body);
  const j = JSON.parse(d);
  if (j.error) throw new Error(JSON.stringify(j.error));
  const t = j.choices?.[0]?.message?.content;
  if (!t) throw new Error('OpenRouter: empty response');
  return t;
}

// ── HTTP ───────────────────────────────────────────────────────────

function req(host, path, headers, body) {
  return new Promise((resolve, reject) => {
    const r = https.request(
      { hostname:host, path, method:'POST',
        headers:{...headers,'Content-Length':Buffer.byteLength(body)} },
      res => {
        let d='';
        res.on('data',c=>d+=c);
        res.on('end',()=>{
          if(res.statusCode>=400) reject(new Error(`HTTP ${res.statusCode}: ${d.slice(0,400)}`));
          else resolve(d);
        });
      }
    );
    r.on('error',reject);
    r.setTimeout(30000,()=>r.destroy(new Error('Timeout')));
    r.write(body);
    r.end();
  });
}

// ── FALLBACK ───────────────────────────────────────────────────────

function fallback(msg='') {
  const m = msg.toLowerCase();
  if (m.match(/^(hi|hey|hello|yo)/)) return `Hey! I'm Zearn. All 17 of my AI engines are taking a quick breather. Try again in 30 seconds!`;
  if (m.includes('who are you')) return `I'm Zearn — Superintelligent AI by Mugumya Zeal, Kampala Uganda. Temporarily resting — try again in 30 seconds.`;
  return `Zearn is momentarily resting — all 17 AI providers are at capacity. Try again in ~30 seconds. Learning continues in the background!`;
}

// ── STATUS ─────────────────────────────────────────────────────────

export function getProviderStatus() {
  return PROVIDERS.map(p => ({
    name: p.name,
    configured: p.on(),
    available: ok(p.name),
    status: !p.on() ? 'not configured' : !ok(p.name) ? 'cooldown' : 'ready',
  }));
}

/**
 * ZEARN AI — AI Provider Engine
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 * Uses ONLY Node.js built-in https — zero npm dependencies
 *
 * PRIORITY: Groq → Gemini → Together → Mistral → Cohere → OpenRouter → OpenAI
 */

import https from 'https'; // built-in, no npm install needed
import { providerOrder } from './modelRegistry.js';
import { trimHistory, truncateMiddle } from './promptBudget.js';

const e = k => process.env[k];

// Safety cap only. Real budgeting happens in promptBudget.js before assembly;
// this prevents an accidentally unbounded prompt from reaching a provider.
const SYS_MAX = 30000;
const trim = p => truncateMiddle(p || '', SYS_MAX);

// ── COOLDOWNS ─────────────────────────────────────────────────
const cd = {};
const RATE_CD = 20 * 60 * 1000;
const ERR_CD  =  5 * 60 * 1000;
function ready(name) {
  if (!cd[name]) return true;
  if (Date.now() > cd[name]) { delete cd[name]; return true; }
  return false;
}
function cooldown(name, ms) {
  cd[name] = Date.now() + ms;
  console.log(`⏸  ${name} cooldown ${ms/60000}min`);
}

// ── PROVIDER KEYS ─────────────────────────────────────────────
// Production may expose numbered keys instead of the bare name. Read them at
// call time so dotenv has already run and a restarted key list is picked up.
const keyList = (base, extra) => [
  e(base),
  ...Array.from({ length: extra }, (_, i) => e(`${base}_${i + 1}`)),
].filter(Boolean);

const groqKeys = () => keyList('GROQ_API_KEY', 4);
const geminiKeys = () => keyList('GEMINI_API_KEY', 2);

// ── PROVIDER TABLE ────────────────────────────────────────────
const PROVIDERS = [
  { name:'Groq',       on:()=>groqKeys().length > 0,     fn:(s,u,h)=>groq(groqKeys(),s,u,h) },
  { name:'Gemini',     on:()=>geminiKeys().length > 0,   fn:(s,u,h)=>gemini(geminiKeys(),s,u,h) },
  { name:'Together',   on:()=>!!e('TOGETHER_API_KEY'),   fn:(s,u,h)=>together(e('TOGETHER_API_KEY'),s,u,h) },
  { name:'Mistral',    on:()=>!!e('MISTRAL_API_KEY'),    fn:(s,u,h)=>mistral(e('MISTRAL_API_KEY'),s,u,h) },
  { name:'Cohere',     on:()=>!!e('COHERE_API_KEY'),     fn:(s,u,h)=>cohere(e('COHERE_API_KEY'),s,u,h) },
  { name:'OpenRouter', on:()=>!!e('OPENROUTER_API_KEY'), fn:(s,u,h)=>openrouter(e('OPENROUTER_API_KEY'),s,u,h) },
  { name:'OpenAI',     on:()=>!!e('OPENAI_API_KEY'),     fn:(s,u,h)=>openai(e('OPENAI_API_KEY'),s,u,h) },
];

// ── PROVIDER CHAIN ────────────────────────────────────────────
// Pure orchestration of the fallback walk, separated from the network calls so
// failure behaviour can be tested without hitting a provider.
export async function runProviderChain(order = [], {
  isAvailable = () => true,
  isReady = () => true,
  run,
  markCooldown = () => {},
  log = () => {},
} = {}) {
  const tried = [];
  for (const name of order) {
    if (!isAvailable(name)) continue;
    if (!isReady(name)) { log(`⏭  Skip ${name} (cooldown)`); continue; }
    try {
      const result = await run(name);
      return { ok: true, provider: name, result, tried };
    } catch (err) {
      tried.push(name);
      markCooldown(name, err);
      log(`❌ ${name}: ${String(err?.message || '').slice(0, 100)}`);
    }
  }
  return { ok: false, tried };
}

// ── MAIN EXPORT ───────────────────────────────────────────────
// options.task       general | code | reasoning | vision | long-context
// options.policy     balanced | cheap | best | fast
// options.exclude    provider names or model ids to skip this call
// Routing only changes the order; every configured provider stays as fallback.
export async function callAI(systemPrompt, userMessage, history=[], options={}) {
  const sys = trim(systemPrompt);
  const hist = trimHistory(history);
  const routed = providerOrder({
    task: options.task || 'general',
    policy: options.policy || 'balanced',
    exclude: options.exclude || [],
  });
  const order = [...new Set([...routed, ...PROVIDERS.map(p => p.name)])];
  const byName = new Map(PROVIDERS.map(p => [p.name, p]));

  const outcome = await runProviderChain(order, {
    isAvailable: name => !!byName.get(name)?.on(),
    isReady: name => ready(name),
    run: async name => {
      console.log(`🤖 Trying ${name} (${options.task || 'general'}/${options.policy || 'balanced'})...`);
      const text = await byName.get(name).fn(sys, userMessage, hist);
      console.log(`✅ ${name} OK`);
      return text;
    },
    markCooldown: (name, err) => {
      const m = String(err?.message || '');
      const isRate = /429|quota|rate.?limit|too.?many|exhausted|exceeded|limit.*0/i.test(m);
      cooldown(name, isRate ? RATE_CD : ERR_CD);
    },
    log: msg => console.log(msg),
  });

  if (outcome.ok) return { response: outcome.result, provider: outcome.provider };
  return {
    response: `I'm resting for a moment (tried: ${outcome.tried.join(', ')||'none'}). All providers busy — please try again in 30 seconds!`,
    provider: 'offline'
  };
}

export function getProviderStatus() {
  return PROVIDERS.map((p,i) => ({
    priority: i+1, name: p.name,
    configured: p.on(),
    status: !p.on() ? 'not configured' : !ready(p.name) ? 'cooldown' : 'ready',
  }));
}

// ── HELPERS ───────────────────────────────────────────────────
function msgs(sys, user, hist, max) {
  const r = [];
  if (sys) r.push({role:'system', content:sys});
  for (const h of hist.slice(-max)) r.push({role: h.role==='assistant'?'assistant':'user', content:h.content});
  r.push({role:'user', content:user});
  return r;
}

function post(host, path, headers, body) {
  return new Promise((resolve, reject) => {
    const b = JSON.stringify(body);
    const req = https.request(
      { hostname:host, path, method:'POST', headers:{...headers,'Content-Type':'application/json','Content-Length':Buffer.byteLength(b)} },
      res => {
        let d='';
        res.on('data', c => d+=c);
        res.on('end', () => {
          if (res.statusCode >= 400) reject(new Error(`HTTP ${res.statusCode}: ${d.slice(0,400)}`));
          else resolve(JSON.parse(d));
        });
      }
    );
    req.on('error', reject);
    req.setTimeout(30000, () => req.destroy(new Error('Timeout')));
    req.write(b);
    req.end();
  });
}

// ── GROQ ──────────────────────────────────────────────────────
async function groq(keys, sys, user, hist) {
  let lastErr;
  for (const key of keys) {
    try {
      const j = await post('api.groq.com', '/openai/v1/chat/completions',
        {Authorization:`Bearer ${key}`},
        {model:'llama-3.3-70b-versatile', messages:msgs(sys,user,hist,8), temperature:0.85, max_tokens:4096});
      if (j.error) throw new Error(j.error.message||JSON.stringify(j.error));
      return j.choices[0].message.content;
    } catch (err) { lastErr = err; }
  }
  throw lastErr || new Error('Groq: no key');
}

// ── GEMINI ────────────────────────────────────────────────────
async function gemini(keys, sys, user, hist) {
  const contents = [
    ...hist.slice(-10).map(h=>({role:h.role==='assistant'?'model':'user', parts:[{text:h.content}]})),
    {role:'user', parts:[{text:user}]},
  ];
  const body = {contents, generationConfig:{temperature:0.85, maxOutputTokens:8192}};
  if (sys) body.systemInstruction = {parts:[{text:sys}]};

  let lastErr;
  for (const key of keys) {
    try {
      const j = await post('generativelanguage.googleapis.com',
        `/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`,
        {}, body);
      if (j.error) throw new Error(j.error.message||JSON.stringify(j.error));
      const text = j.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Gemini: empty');
      return text;
    } catch (err) { lastErr = err; }
  }
  throw lastErr || new Error('Gemini: no key');
}

// ── TOGETHER ──────────────────────────────────────────────────
async function together(key, sys, user, hist) {
  const j = await post('api.together.xyz', '/v1/chat/completions',
    {Authorization:`Bearer ${key}`},
    {model:'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free', messages:msgs(sys,user,hist,6), temperature:0.85, max_tokens:4096});
  if (j.error) throw new Error(j.error.message||JSON.stringify(j.error));
  return j.choices[0].message.content;
}

// ── MISTRAL ───────────────────────────────────────────────────
async function mistral(key, sys, user, hist) {
  const j = await post('api.mistral.ai', '/v1/chat/completions',
    {Authorization:`Bearer ${key}`},
    {model:'mistral-small-latest', messages:msgs(sys,user,hist,8), temperature:0.85, max_tokens:4096});
  if (j.error||j.message) throw new Error(j.error?.message||j.message);
  return j.choices[0].message.content;
}

// ── COHERE ────────────────────────────────────────────────────
async function cohere(key, sys, user, hist) {
  const j = await post('api.cohere.com', '/v1/chat',
    {Authorization:`Bearer ${key}`},
    {model:'command-r', message:user, preamble:sys||undefined,
     chat_history:hist.slice(-6).map(h=>({role:h.role==='user'?'USER':'CHATBOT', message:h.content})),
     temperature:0.85, max_tokens:4096});
  if (!j.text) throw new Error(j.message||'Cohere: no text');
  return j.text;
}

// ── OPENROUTER ────────────────────────────────────────────────
async function openrouter(key, sys, user, hist) {
  const j = await post('openrouter.ai', '/api/v1/chat/completions',
    {Authorization:`Bearer ${key}`, 'HTTP-Referer':'https://zearn-frontend.pages.dev', 'X-Title':'ZEARN AI'},
    {model:'meta-llama/llama-3.2-3b-instruct:free', messages:msgs(sys,user,hist,6), temperature:0.85, max_tokens:2048});
  if (j.error) throw new Error(JSON.stringify(j.error));
  const text = j.choices?.[0]?.message?.content;
  if (!text) throw new Error('OpenRouter: empty');
  return text;
}

// ── OPENAI ────────────────────────────────────────────────────
async function openai(key, sys, user, hist) {
  const j = await post('api.openai.com', '/v1/chat/completions',
    {Authorization:`Bearer ${key}`},
    {model:'gpt-4o-mini', messages:msgs(sys,user,hist,8), temperature:0.85, max_tokens:4096});
  if (j.error) throw new Error(j.error.message||JSON.stringify(j.error));
  return j.choices[0].message.content;
}

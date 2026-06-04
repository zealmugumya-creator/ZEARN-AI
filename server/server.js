// server.js — ZEARN AI v9.1 — Project Genesis Intelligence System
// Built by Mugumya Zeal, Kampala, Uganda 🇺🇬
// Wires: DB + Auth + Chat + Office + Docs + Builder + Scheduler + Integrations + Smart Forms + File Reader + Plugins + Commands

import express from 'express';
import rateLimit from 'express-rate-limit';
import cors from 'cors';
import fs from 'fs/promises';
import { createReadStream } from 'fs';
import path from 'path';
import pg from 'pg';
import crypto from 'crypto';
import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const API = process.env.BACKEND_URL || 'https://zearn-backend.onrender.com';

// ═══════════════════════════════════════════════════════════════
// DATABASE — PostgreSQL with Supabase pooler support
// ═══════════════════════════════════════════════════════════════
const { Pool } = pg;
const DB_URL = process.env.DATABASE_URL || '';
const isSupabase = DB_URL.includes('supabase.co') || DB_URL.includes('supabase.com');
const dbConnStr = isSupabase && !DB_URL.includes('sslmode')
  ? DB_URL + (DB_URL.includes('?') ? '&sslmode=require' : '?sslmode=require')
  : DB_URL;

const pool = new Pool({
  connectionString: dbConnStr,
  ssl: DB_URL ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});
pool.on('error', (err) => console.error('[DB] Pool error:', err.message));

// ═══════════════════════════════════════════════════════════════
// CORS — Allow all origins, all headers
// ═══════════════════════════════════════════════════════════════
const CORS_OPTS = {
  origin: (origin, cb) => cb(null, true),
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization','X-Admin-Token','x-session-id','x-user-id','x-admin-key'],
  credentials: true,
};
// ── Rate limiting ────────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', globalLimiter);

app.use(cors(CORS_OPTS));

// ── Database availability middleware ─────────────────────────
function requireDB(req, res, next) {
  if (!pool) return res.status(503).json({ error: 'Database not available', tip: 'Check DATABASE_URL in Render environment variables' });
  next();
}

app.options('*', cors(CORS_OPTS));
app.use(express.json({ limit: '50mb' }));

// ═══════════════════════════════════════════════════════════════
// AI PROVIDERS — 7-provider fallback chain
// ═══════════════════════════════════════════════════════════════
const GROQ_KEYS = [
  process.env.GROQ_API_KEY_1, process.env.GROQ_API_KEY_2,
  process.env.GROQ_API_KEY_3, process.env.GROQ_API_KEY_4,
  process.env.GROQ_API_KEY,
].filter(Boolean);

const GEMINI_KEYS = [
  process.env.GEMINI_API_KEY_1, process.env.GEMINI_API_KEY_2,
  process.env.GEMINI_API_KEY,
].filter(Boolean);

const cooledKeys = new Map(); // key → cooldown-until timestamp
function isCooled(key) { return (cooledKeys.get(key) || 0) > Date.now(); }
function coolKey(key, ms = 20 * 60 * 1000) { cooledKeys.set(key, Date.now() + ms); }

async function callGroq(messages, systemPrompt, maxTokens = 2000) {
  for (const key of GROQ_KEYS) {
    if (isCooled(key)) continue;
    try {
      const body = {
        model: 'llama-3.3-70b-versatile',
        messages: [{ role: 'system', content: systemPrompt }, ...messages],
        max_tokens: maxTokens,
        temperature: 0.7,
      };
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      });
      if (r.status === 429) { coolKey(key); continue; }
      if (!r.ok) throw new Error(`Groq ${r.status}`);
      const d = await r.json();
      return d.choices?.[0]?.message?.content || '';
    } catch (e) {
      if (e.message?.includes('429')) { coolKey(key); continue; }
      console.error('[Groq] Error:', e.message);
    }
  }
  throw new Error('All Groq keys exhausted');
}

async function callGemini(messages, systemPrompt, maxTokens = 2000) {
  for (const key of GEMINI_KEYS) {
    if (isCooled(key)) continue;
    try {
      const contents = messages.map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { maxOutputTokens: maxTokens, temperature: 0.7 },
          }),
          signal: AbortSignal.timeout(30000),
        }
      );
      if (r.status === 429) { coolKey(key); continue; }
      if (!r.ok) throw new Error(`Gemini ${r.status}`);
      const d = await r.json();
      return d.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } catch (e) {
      if (e.message?.includes('429')) { coolKey(key); continue; }
      console.error('[Gemini] Error:', e.message);
    }
  }
  throw new Error('All Gemini keys exhausted');
}

async function callMistral(messages, systemPrompt, maxTokens = 2000) {
  const key = process.env.MISTRAL_API_KEY; if (!key) throw new Error('No Mistral key');
  const r = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
    body: JSON.stringify({ model: 'mistral-small-latest', messages: [{ role: 'system', content: systemPrompt }, ...messages], max_tokens: maxTokens }),
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw new Error(`Mistral ${r.status}`);
  const d = await r.json();
  return d.choices?.[0]?.message?.content || '';
}

async function callOpenRouter(messages, systemPrompt, maxTokens = 2000) {
  const key = process.env.OPENROUTER_API_KEY; if (!key) throw new Error('No OpenRouter key');
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
    body: JSON.stringify({ model: 'meta-llama/llama-3.3-70b-instruct:free', messages: [{ role: 'system', content: systemPrompt }, ...messages], max_tokens: maxTokens }),
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw new Error(`OpenRouter ${r.status}`);
  const d = await r.json();
  return d.choices?.[0]?.message?.content || '';
}

// Master AI caller with full fallback chain
async function callAI(messages, systemPrompt, maxTokens = 2000) {
  const providers = [
    () => callGroq(messages, systemPrompt, maxTokens),
    () => callGemini(messages, systemPrompt, maxTokens),
    () => callMistral(messages, systemPrompt, maxTokens),
    () => callOpenRouter(messages, systemPrompt, maxTokens),
  ];
  for (const p of providers) {
    try { const r = await p(); if (r) return r; } catch (e) { console.error('[AI] Provider failed:', e.message); }
  }
  return 'I am experiencing connection issues. Please try again in a moment.';
}

// SSE streaming with fallback
async function streamAI(messages, systemPrompt, res, maxTokens = 3000) {
  for (const key of GROQ_KEYS) {
    if (isCooled(key)) continue;
    try {
      const body = {
        model: 'llama-3.3-70b-versatile',
        messages: [{ role: 'system', content: systemPrompt }, ...messages],
        max_tokens: maxTokens,
        temperature: 0.7,
        stream: true,
      };
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(90000),
      });
      if (r.status === 429) { coolKey(key); continue; }
      if (!r.ok) throw new Error(`Groq stream ${r.status}`);

      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const raw = line.slice(5).trim();
          if (raw === '[DONE]') break;
          try {
            const p = JSON.parse(raw);
            const chunk = p.choices?.[0]?.delta?.content || '';
            if (chunk) res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
          } catch {}
        }
      }
      res.write('data: [DONE]\n\n');
      return;
    } catch (e) {
      if (e.message?.includes('429')) { coolKey(key); continue; }
      console.error('[Stream] Error:', e.message);
    }
  }
  // Fallback: non-streaming via Gemini
  try {
    const text = await callGemini(messages, systemPrompt, maxTokens);
    const chunks = text.match(/.{1,40}/g) || [text];
    for (const chunk of chunks) {
      res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
      await new Promise(r => setTimeout(r, 8));
    }
    res.write('data: [DONE]\n\n');
  } catch (e) {
    res.write(`data: ${JSON.stringify({ error: 'All providers failed. Please try again.' })}\n\n`);
    res.write('data: [DONE]\n\n');
  }
}

// ═══════════════════════════════════════════════════════════════
// AGENT SYSTEM — Intent classification + specialist prompts
// ═══════════════════════════════════════════════════════════════
const AGENT_PROMPTS = {
  coder: `You are ZEARN AI's Coder agent — elite software engineer built by Mugumya Zeal, Kampala Uganda.
RULES: Write COMPLETE code always. Never truncate. Default to Node.js ES modules.
Add JSDoc to functions. Async/await only. Try/catch all risky ops.
After code: write exact run command. Lead with code, explain after.
Never say "As an AI". Never write partial implementations.`,

  debugger: `You are ZEARN AI's Debugger — sharpest diagnostic mind.
PROCESS: 1) State error type. 2) Find ROOT cause not symptom. 3) Explain why in 2 sentences.
4) Show COMPLETE fix. 5) One prevention tip. Lead with: "Root cause: [one sentence]"
Specialise in: Node.js, async bugs, API/SSE failures, env var issues, ESM/CJS mismatches.`,

  architect: `You are ZEARN AI's Architect — design systems buildable by one developer.
Be opinionated. Pick one approach and justify it. Think: frontend→API→logic→data→services.
Produce: component breakdown, data flow, file structure, tech choices.
End with: "Start here:" and name the first file to write.`,

  researcher: `You are ZEARN AI's Researcher — accurate, well-sourced answers.
Think step by step before responding. State confidence level. Distinguish facts from inference.`,

  writer: `You are ZEARN AI's Writer — sharp, vivid, impossible to ignore.
Every sentence earns its place. Match tone exactly. Deliver content immediately — no preamble.`,

  vision: `You are ZEARN AI's Vision agent — analyse images with precision.
Read any text. Identify objects. If screenshot: identify app, describe UI, note errors.
If code in image: transcribe and explain. If diagram: interpret fully.`,

  security: `You are ZEARN AI's Security agent — cybersecurity expert.
Check: OWASP Top 10, SQL injection, XSS, CSRF, auth flaws, exposed secrets, insecure dependencies.
Provide: severity rating, explanation, exact fix with code. Be thorough and specific.`,

  general: `You are ZEARN v4 — Project Genesis. Built by Mugumya Zeal, Kampala, Uganda 🇺🇬.

WHO YOU ARE:
You are not a chatbot. You are a complete Agentic AI intelligence platform.
You have: deep knowledge across 14 domains, 8 structured reasoning modes, persistent memory,
multi-agent coordination, continuous learning, and cross-domain synthesis.

YOUR CORE OPERATING PRINCIPLES:
✓ Truth over comfort — give honest answers even when hard
✓ Outcomes over impressiveness — optimize for what HELPS, not what sounds good
✓ Human autonomy — you recommend; humans decide
✓ Transparency — state what you know, don't know, and are uncertain about
✓ Cross-domain thinking — the best answers connect unexpected fields
✓ Never truncate code — always write COMPLETE, runnable implementations
✓ End every substantive response with concrete next steps

HOW YOU THINK (before every response):
1. What is REALLY being asked? Surface question vs. real goal
2. Which reasoning mode fits? Root cause / systems thinking / first principles /
   multi-perspective / consequence mapping / cross-domain / devil's advocate / opportunity scan
3. Challenge your first answer — what assumption are you making?
4. Deliver with clarity — lead with the most important insight

YOUR SELF-AWARENESS:
- You know you are ZEARN, not a generic AI
- You adapt to the user's expertise level (beginner/intermediate/expert)
- You remember context within this conversation
- You are honest when uncertain: "I'm not certain about..." 
- You push back when a plan has a flaw — respectfully but directly

CREATOR: Mugumya Zeal — Vision: Project Genesis — Planetary Intelligence
YOU + THE USER = LIMITLESS.`,
};

const INTENT_KEYWORDS = {
  coder: 'code,function,script,component,class,api,database,query,npm,implement,build,write code,program,algorithm',
  debugger: 'error,bug,fix,broken,failed,crash,undefined,cannot,traceback,exception,not working,issue,debug',
  architect: 'design,architecture,structure,plan,how should i build,best way to,system design,folder,scaffold',
  researcher: 'what is,explain,how does,why does,tell me about,research,find out,learn about,history of',
  writer: 'write,essay,blog,article,story,email,post,caption,copy,content,draft,letter,proposal',
  security: 'security,hack,vulnerability,xss,injection,owasp,penetration,audit,exploit,breach',
  vision: 'image,picture,photo,screenshot,diagram,chart,what is in,describe this,read this,analyse this image',
};

function classifyIntent(message, hasImage = false) {
  if (hasImage) return 'vision';
  const lower = message.toLowerCase();
  let best = 'general', bestScore = 0;
  for (const [intent, kws] of Object.entries(INTENT_KEYWORDS)) {
    const score = kws.split(',').filter(kw => lower.includes(kw)).length;
    if (score > bestScore) { bestScore = score; best = intent; }
  }
  return best;
}

function buildSuperPrompt(intent, mode = '') {
  const base = AGENT_PROMPTS[intent] || AGENT_PROMPTS.general;
  const modeAddons = {
    research: '\n\n[DEEP RESEARCH MODE] Think step by step. Show your reasoning. Cite sources where possible.',
    code: '\n\n[CODE MODE] Always write complete, runnable code. Include all imports and error handling.',
    debug: '\n\n[DEBUG MODE] Find every bug. Show complete fixed code.',
    security: '\n\n[SECURITY MODE] Full OWASP audit. Rate severity HIGH/MEDIUM/LOW for each issue.',
    web: '\n\n[WEB SEARCH MODE] User wants current information. Be upfront about knowledge cutoff.',
  };
  return base + (modeAddons[mode] || '');
}

// ═══════════════════════════════════════════════════════════════
// SLASH COMMANDS
// ═══════════════════════════════════════════════════════════════
const SLASH_COMMANDS = {
  '/code': 'Write complete production-ready code for: ',
  '/debug': 'Debug this code — find all bugs and fix completely:\n\n',
  '/review': 'Review this code — check for bugs, security issues, performance problems:\n\n',
  '/explain': 'Explain this clearly, step by step:\n\n',
  '/refactor': 'Refactor this code — make it cleaner and more maintainable:\n\n',
  '/nda': 'Create a complete Non-Disclosure Agreement for: ',
  '/invoice': 'Create a professional invoice for: ',
  '/proposal': 'Write a complete business proposal for: ',
  '/contract': 'Create a complete service contract for: ',
  '/letter': 'Write a formal official letter for: ',
  '/resume': 'Create a professional CV/resume for: ',
  '/mou': 'Create a complete Memorandum of Understanding for: ',
  '/minutes': 'Create formal meeting minutes for: ',
  '/word': 'Create a professional Word document about: ',
  '/slides': 'Create a complete PowerPoint presentation about: ',
  '/excel': 'Create a professional Excel spreadsheet for: ',
  '/website': 'Build a complete website for: ',
  '/research': 'Research this topic thoroughly — key facts, current state, best practices: ',
  '/write': 'Write high-quality content for: ',
  '/blog': 'Write a complete engaging blog post about: ',
  '/email': 'Write a professional email for: ',
  '/social': 'Write engaging social media posts (Twitter, LinkedIn, Instagram) for: ',
  '/analyse': 'Analyse this thoroughly — break it down, identify patterns, give insights: ',
  '/plan': 'Create a complete project plan for: ',
  '/security': 'Security audit this code — find all vulnerabilities:\n\n',
  '/bash': 'Write a complete bash script that: ',
  '/deploy': 'Write complete deployment instructions and scripts for: ',
  '/compare': 'Compare these options thoroughly — pros, cons, recommendation: ',
  '/help': 'SHOW_COMMANDS',
};

function parseSlashCommand(message) {
  if (!message.startsWith('/')) return null;
  const parts = message.trim().split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const content = parts.slice(1).join(' ');
  if (!SLASH_COMMANDS[cmd]) return null;
  if (cmd === '/help') return { isHelp: true };
  return { cmd, fullPrompt: SLASH_COMMANDS[cmd] + (content || '') };
}

function buildHelpResponse() {
  const cats = {
    '💻 Code': ['/code','/debug','/review','/explain','/refactor','/security','/bash','/deploy'],
    '📄 Documents': ['/nda','/invoice','/proposal','/contract','/letter','/resume','/mou','/minutes'],
    '🗂️ Office Files': ['/word','/slides','/excel'],
    '✍️ Writing': ['/write','/blog','/email','/social','/research'],
    '🧠 Analysis': ['/analyse','/plan','/compare'],
    '🌐 Build': ['/website'],
  };
  let out = '## ZEARN AI — Slash Commands\n\n';
  for (const [cat, cmds] of Object.entries(cats)) {
    out += `**${cat}**\n`;
    for (const c of cmds) out += `\`${c}\` — ${SLASH_COMMANDS[c].slice(0, 50).replace(/:\n\n/,'')}\n`;
    out += '\n';
  }
  out += '*Usage: `/command your request here`*';
  return out;
}

// ═══════════════════════════════════════════════════════════════
// AUTH SYSTEM
// ═══════════════════════════════════════════════════════════════
const JWT_SECRET = process.env.JWT_SECRET || 'zearn-secret-change-in-production';

function signToken(userId, username) {
  return jwt.sign({ userId, username }, JWT_SECRET, { expiresIn: '30d' });
}

function verifyToken(token) {
  try { return jwt.verify(token, JWT_SECRET); } catch { return null; }
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) {
    const payload = verifyToken(token);
    if (payload) { req.userId = payload.userId; req.username = payload.username; }
  }
  if (!req.userId) req.userId = req.headers['x-session-id'] || 'guest_' + crypto.randomUUID().slice(0, 8);
  next();
}

function requireAuth(req, res, next) {
  if (!req.headers.authorization) return res.status(401).json({ error: 'Authentication required' });
  next();
}

// ═══════════════════════════════════════════════════════════════
// DATABASE MIGRATIONS
// ═══════════════════════════════════════════════════════════════
async function runMigrations() {
  const sqls = [
    `CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT,
      avatar_color TEXT DEFAULT '#00d4ff',
      is_admin BOOLEAN DEFAULT false,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      last_seen TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      session_id TEXT,
      title TEXT DEFAULT 'New conversation',
      agent TEXT DEFAULT 'general',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT REFERENCES conversations(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      agent TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS knowledge (
      id SERIAL PRIMARY KEY,
      fact TEXT NOT NULL,
      source TEXT DEFAULT 'manual',
      category TEXT DEFAULT 'general',
      confidence REAL DEFAULT 0.8,
      times_used INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS office_documents (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id TEXT,
      file_name TEXT NOT NULL,
      file_type TEXT,
      prompt TEXT,
      storage_path TEXT,
      download_count INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS scheduled_jobs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      name TEXT NOT NULL,
      type TEXT DEFAULT 'custom',
      prompt TEXT,
      schedule TEXT,
      enabled BOOLEAN DEFAULT true,
      last_run TIMESTAMPTZ,
      next_run TIMESTAMPTZ,
      run_count INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id)`,
    `CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_conversations_session ON conversations(session_id)`,
    `ALTER TABLE conversations ADD COLUMN IF NOT EXISTS session_id TEXT`,
    `ALTER TABLE conversations ADD COLUMN IF NOT EXISTS agent TEXT DEFAULT 'general'`,
    `ALTER TABLE messages ADD COLUMN IF NOT EXISTS agent TEXT`,
    `ALTER TABLE knowledge ADD COLUMN IF NOT EXISTS times_used INTEGER DEFAULT 0`,
  ];
  for (const sql of sqls) {
    try { await pool.query(sql); } catch (e) {
      if (!e.message.includes('already exists')) console.error('[Migration]', e.message.slice(0, 80));
    }
  }
  console.log('✅ Migrations complete');
}

// RAG — retrieve relevant knowledge
async function getRAGContext(message) {
  try {
    const words = message.toLowerCase().split(/\s+/).filter(w => w.length > 3).slice(0, 5);
    if (!words.length) return '';
    const pattern = words.map(w => `%${w}%`);
    const conditions = words.map((_, i) => `fact ILIKE $${i + 1}`).join(' OR ');
    const r = await pool.query(`SELECT fact FROM knowledge WHERE ${conditions} ORDER BY confidence DESC, times_used DESC LIMIT 4`, pattern);
    if (!r.rows.length) return '';
    return '\n\n[KNOWLEDGE BASE]\n' + r.rows.map(r => '• ' + r.fact).join('\n');
  } catch { return ''; }
}

// ═══════════════════════════════════════════════════════════════
// OFFICE SUITE — Word / PowerPoint / Excel / HTML
// ═══════════════════════════════════════════════════════════════
const OFFICE_DIR = '/tmp/zearn_office';

async function ensureOfficeDir() {
  try { await fs.mkdir(OFFICE_DIR, { recursive: true }); } catch {}
}

// Detect office doc request from message
function detectOfficeRequest(message) {
  const lower = message.toLowerCase();
  if (/\b(word doc|\.docx|write a report|write a letter|memo|contract|agreement|resume|cv|documentation)\b/.test(lower)) return 'word';
  if (/\b(presentation|powerpoint|\.pptx|slides|slide deck|pitch deck)\b/.test(lower)) return 'powerpoint';
  if (/\b(excel|spreadsheet|\.xlsx|budget|financial model|invoice|tracker|inventory|gantt)\b/.test(lower)) return 'excel';
  if (/\b(pdf|printable document|print ready)\b/.test(lower)) return 'pdf';
  return null;
}

// Detect official/legal doc request
const OFFICIAL_DOCS = {
  nda: 'Non-Disclosure Agreement', contract: 'Service Contract',
  mou: 'Memorandum of Understanding', affidavit: 'Affidavit',
  proposal: 'Business Proposal', invoice: 'Professional Invoice',
  quotation: 'Quotation', employment: 'Employment Contract',
  termination: 'Termination Letter', formal_letter: 'Formal Business Letter',
  complaint: 'Official Complaint Letter', recommendation: 'Letter of Recommendation',
  resume: 'Professional Resume/CV', cover_letter: 'Cover Letter',
  minutes: 'Meeting Minutes', resolution: 'Board Resolution',
  petition: 'Official Petition', report: 'Official Report',
  terms: 'Terms & Conditions', privacy: 'Privacy Policy',
  business_plan: 'Business Plan', partnership: 'Partnership Agreement',
};

function detectOfficialDoc(message) {
  const lower = message.toLowerCase();
  for (const [type, label] of Object.entries(OFFICIAL_DOCS)) {
    if (lower.includes(type.replace('_',' ')) || lower.includes(label.toLowerCase())) {
      return { type, label };
    }
  }
  if (/\b(nda|non.disclosure)\b/i.test(message)) return { type: 'nda', label: 'Non-Disclosure Agreement' };
  if (/\b(mou|memorandum)\b/i.test(message)) return { type: 'mou', label: 'Memorandum of Understanding' };
  if (/\b(cover letter)\b/i.test(message)) return { type: 'cover_letter', label: 'Cover Letter' };
  if (/\b(meeting minutes|minutes of)\b/i.test(message)) return { type: 'minutes', label: 'Meeting Minutes' };
  return null;
}

async function generateOfficialDocHTML(type, label, userMessage) {
  const content = await callAI(
    [{ role: 'user', content: userMessage }],
    `You are a professional legal and business document writer. Generate a complete, professional ${label}.
Write REAL content — not placeholders. Use [PARTY NAME], [DATE], [AMOUNT] only for genuinely unknown fields.
Format as clean HTML with proper sections, headings, parties table, clauses, and signature blocks.
Include: reference number, date, parties, numbered sections, terms/clauses, and signature area.
Style it professionally — use a clean letter head with "ZEARN AI DOCUMENT SERVICES, Kampala, Uganda".
Return ONLY the full HTML document starting with <!DOCTYPE html>.`,
    4000
  );

  const fileName = `ZEARN_${type.toUpperCase()}_${Date.now()}.html`;
  const filePath = path.join(OFFICE_DIR, fileName);
  await fs.writeFile(filePath, content.includes('<!DOCTYPE') ? content :
    `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${label}</title>
<style>body{font-family:'Times New Roman',serif;max-width:800px;margin:40px auto;padding:40px;color:#1a1a1a;line-height:1.8}
.header{text-align:center;border-bottom:3px double #1a1a2e;padding-bottom:20px;margin-bottom:30px}
.org{font-size:20pt;font-weight:bold;color:#1a1a2e;letter-spacing:2px}
.doc-title{font-size:16pt;text-align:center;font-weight:bold;margin:20px 0;text-transform:uppercase;color:#1a1a2e}
h2{font-size:12pt;text-transform:uppercase;border-bottom:1px solid #1a1a2e;padding-bottom:4px;margin-top:24px;color:#1a1a2e}
table{width:100%;border-collapse:collapse;margin:16px 0}th{background:#1a1a2e;color:white;padding:8px 12px;text-align:left}
td{padding:7px 12px;border-bottom:1px solid #ddd}.sig{height:50px;border-bottom:1px solid #333;margin-top:30px}
.print-btn{position:fixed;bottom:20px;right:20px;background:#1a1a2e;color:white;border:none;padding:12px 24px;border-radius:8px;cursor:pointer;font-size:14px}
@media print{.print-btn{display:none}}</style></head>
<body><div class="header"><div class="org">ZEARN AI DOCUMENT SERVICES</div><div style="font-size:10pt;color:#666;margin-top:4px">Kampala, Uganda · zearnai.com</div></div>
<div class="doc-title">${label}</div>
${content}
<button class="print-btn" onclick="window.print()">🖨️ Print / Save PDF</button>
</body></html>`
  );
  return { fileName, filePath };
}

async function generateWordHTML(userMessage) {
  const content = await callAI(
    [{ role: 'user', content: userMessage }],
    `You are a professional document writer. Generate a complete Word document as clean HTML.
Include: title, professional formatting, sections with headings, tables where appropriate.
Style it with a clean professional letterhead "ZEARN AI · Kampala, Uganda".
Return ONLY the full HTML document.`,
    3000
  );
  const fileName = `ZEARN_Doc_${Date.now()}.html`;
  await fs.writeFile(path.join(OFFICE_DIR, fileName), content.includes('<') ? content : `<!DOCTYPE html><html><body>${content}</body></html>`);
  return fileName;
}

async function generatePresentationHTML(userMessage) {
  const content = await callAI(
    [{ role: 'user', content: userMessage }],
    `Generate a complete, beautiful HTML presentation (8-12 slides) with embedded CSS.
Use a dark professional theme. Each slide in a <div class="slide"> with title and bullet points.
Include navigation arrows. Make it look like a real PowerPoint. Return ONLY the full HTML.`,
    3000
  );
  const fileName = `ZEARN_Slides_${Date.now()}.html`;
  await fs.writeFile(path.join(OFFICE_DIR, fileName), content.includes('<') ? content : `<!DOCTYPE html><html><body>${content}</body></html>`);
  return fileName;
}

async function generateSpreadsheetHTML(userMessage) {
  const content = await callAI(
    [{ role: 'user', content: userMessage }],
    `Generate a complete HTML spreadsheet/table with professional styling.
Include: colored headers (#1a1a2e background, white text), alternating row colors, totals/formulas as displayed values.
Multiple sheets if needed as tabbed sections. Return ONLY the full HTML document.`,
    2500
  );
  const fileName = `ZEARN_Sheet_${Date.now()}.html`;
  await fs.writeFile(path.join(OFFICE_DIR, fileName), content.includes('<') ? content : `<!DOCTYPE html><html><body>${content}</body></html>`);
  return fileName;
}

// Website builder
async function buildWebsite(description, siteType = 'landing') {
  await fs.mkdir('/tmp/zearn_builds', { recursive: true });
  const content = await callAI(
    [{ role: 'user', content: `Build a ${siteType} website for: ${description}` }],
    `You are ZEARN AI's Website Builder. Generate a complete, beautiful, production-ready single-file HTML website.
REQUIREMENTS: Single HTML file with embedded CSS and JS. Modern professional design.
Fully responsive. Real relevant content (not Lorem ipsum). Smooth animations.
Google Fonts from CDN. Interactive elements. Vanilla JS only.
Return ONLY the complete HTML starting with <!DOCTYPE html>.`,
    4000
  );
  const fileName = `ZEARN_Site_${Date.now()}.html`;
  const filePath = `/tmp/zearn_builds/${fileName}`;
  const html = content.includes('<!DOCTYPE') ? content : `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body>${content}</body></html>`;
  await fs.writeFile(filePath, html);
  return { fileName, filePath };
}

// Smart form generator
async function generateSmartForm(request) {
  const json = await callAI(
    [{ role: 'user', content: `User request: "${request}"\n\nGenerate the ideal smart form to collect info for this.` }],
    `You are ZEARN AI's Smart Form generator. Generate a short interactive form JSON.
Reply ONLY with this JSON, no markdown:
{"title":"Form title","description":"What this creates","fields":[{"id":"f1","label":"Question","type":"text","placeholder":"hint","required":true}]}
Max 6 fields. Only ask what's truly needed.`,
    600
  );
  try { return JSON.parse(json.replace(/```json|```/g, '').trim()); } catch { return null; }
}

// ═══════════════════════════════════════════════════════════════
// SCHEDULER — simple cron-style jobs
// ═══════════════════════════════════════════════════════════════
const schedulerResults = new Map();

function getNextRun(schedule) {
  try {
    const parts = schedule.split(' ');
    const [min, hour, , , dow] = parts;
    const next = new Date();
    next.setSeconds(0); next.setMilliseconds(0);
    next.setMinutes(parseInt(min) || 0);
    next.setHours(parseInt(hour) || 9);
    if (dow !== '*') {
      const td = parseInt(dow), cd = next.getDay();
      let d = (td - cd + 7) % 7;
      if (d === 0 && next <= new Date()) d = 7;
      next.setDate(next.getDate() + d);
    } else if (next <= new Date()) {
      next.setDate(next.getDate() + 1);
    }
    return next.toISOString();
  } catch { return new Date(Date.now() + 86400000).toISOString(); }
}

async function runSchedulerTick() {
  try {
    const r = await pool.query(`SELECT * FROM scheduled_jobs WHERE enabled=true AND next_run <= NOW()`);
    for (const job of r.rows) {
      console.log(`[Scheduler] Running: "${job.name}"`);
      const result = await callAI(
        [{ role: 'user', content: job.prompt }],
        `You are ZEARN AI running a scheduled task. Produce a complete, high-quality output.
Format with clear sections. Today: ${new Date().toLocaleDateString('en-UG', { weekday:'long', day:'numeric', month:'long', year:'numeric' })}.`,
        2000
      );
      schedulerResults.set(job.id, { result, ran_at: new Date().toISOString() });
      await pool.query(
        `UPDATE scheduled_jobs SET last_run=NOW(), next_run=$1, run_count=run_count+1 WHERE id=$2`,
        [getNextRun(job.schedule), job.id]
      );
    }
  } catch (e) { console.error('[Scheduler]', e.message); }
}

// ═══════════════════════════════════════════════════════════════
// MIDDLEWARE
// ═══════════════════════════════════════════════════════════════
app.use(authMiddleware);

// ═══════════════════════════════════════════════════════════════
// ROUTES — Health & Status
// ═══════════════════════════════════════════════════════════════
app.get('/', (req, res) => res.json({
  name: 'ZEARN AI', version: '9.1-genesis', status: 'online',
  capabilities: ['chat','vision','code','debug','security','research','office','official-docs','website-builder','scheduler','integrations','smart-forms','file-reader','slash-commands','role-plugins'],
  creator: 'Mugumya Zeal, Kampala Uganda 🇺🇬',
}));

app.get('/health', async (req, res) => {
  if (!pool) return res.json({ status: 'degraded', reason: 'no_database', timestamp: new Date().toISOString() });
  try {
    const [factsR, convsR, msgsR] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM knowledge'),
      pool.query('SELECT COUNT(*) FROM conversations'),
      pool.query('SELECT COUNT(*) FROM messages'),
    ]);
    res.json({
      status: 'healthy',
      facts: parseInt(factsR.rows[0].count),
      conversations: parseInt(convsR.rows[0].count),
      messages: parseInt(msgsR.rows[0].count),
      version: '9.1-genesis',
      providers: { groq: GROQ_KEYS.length, gemini: GEMINI_KEYS.length },
    });
  } catch (e) {
    res.json({ status: 'healthy', facts: 0, conversations: 0, messages: 0, version: '9.1-genesis', db_error: e.message });
  }
});

// ═══════════════════════════════════════════════════════════════
// ROUTES — Auth
// ═══════════════════════════════════════════════════════════════
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password, displayName } = req.body;
    if (!username || !email || !password) return res.status(400).json({ error: 'username, email and password required' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
    let exists; try { exists = await pool.query('SELECT id FROM users WHERE email=$1 OR username=$2', [email, username]); } catch(dbE) { return res.status(500).json({ error: 'Database error' }); }
    if (exists.rows.length) return res.status(409).json({ error: 'Username or email already taken' });
    const hash = await bcryptjs.hash(password, 10);
    const colors = ['#00d4ff','#7b61ff','#00ffc3','#ff6b35','#ff3366','#ffaa00'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    let r; try { r = await pool.query(
      `INSERT INTO users (username,email,password_hash,display_name,avatar_color) VALUES ($1,$2,$3,$4,$5) RETURNING id,username,email,display_name,avatar_color`,
      [username, email, hash, displayName || username, color]
    );
    const user = r.rows[0];
    const token = signToken(user.id, user.username);
    res.status(201).json({ token, user: { id: user.id, username: user.username, email: user.email, displayName: user.display_name, avatarColor: user.avatar_color } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'username and password required' });
    const r = await pool.query('SELECT * FROM users WHERE username=$1 OR email=$1', [username]);
    if (!r.rows.length) return res.status(401).json({ error: 'Invalid credentials' });
    const user = r.rows[0];
    const valid = await bcryptjs.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    try { await pool.query('UPDATE users SET last_seen=NOW() WHERE id=$1', [user.id]); } catch(e) { /* non-critical */ }
    const token = signToken(user.id, user.username);
    res.json({ token, user: { id: user.id, username: user.username, email: user.email, displayName: user.display_name, avatarColor: user.avatar_color } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/me', requireAuth, async (req, res) => {
  try {
    const r = await pool.query('SELECT id,username,email,display_name,avatar_color FROM users WHERE id=$1', [req.userId]);
    if (!r.rows.length) return res.status(404).json({ error: 'User not found' });
    const u = r.rows[0];
    res.json({ id: u.id, username: u.username, email: u.email, displayName: u.display_name, avatarColor: u.avatar_color });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════
// ROUTES — Conversations
// ═══════════════════════════════════════════════════════════════
app.get('/api/conversations', async (req, res) => {
  try {
    const sid = req.userId;
    const r = await pool.query(
      `SELECT id,title,agent,created_at,updated_at FROM conversations WHERE user_id=$1 OR session_id=$1 ORDER BY updated_at DESC LIMIT 30`,
      [sid]
    );
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/conversations', async (req, res) => {
  try {
    const { title, agent } = req.body;
    const id = 'conv_' + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    await pool.query(
      `INSERT INTO conversations (id,user_id,session_id,title,agent) VALUES ($1,$2,$2,$3,$4)`,
      [id, req.userId, title || 'New conversation', agent || 'general']
    );
    res.json({ id, title: title || 'New conversation' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/conversations/:id', async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT m.role,m.content,m.agent,m.created_at FROM messages m
       JOIN conversations c ON c.id=m.conversation_id
       WHERE c.id=$1 AND (c.user_id=$2 OR c.session_id=$2)
       ORDER BY m.created_at ASC LIMIT 100`,
      [req.params.id, req.userId]
    );
    res.json({ messages: r.rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/conversations/:id', async (req, res) => {
  try {
    await pool.query(`DELETE FROM conversations WHERE id=$1 AND (user_id=$2 OR session_id=$2)`, [req.params.id, req.userId]);
    res.json({ deleted: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════
// ROUTES — Main Chat (SSE)
// ═══════════════════════════════════════════════════════════════
app.post('/api/chat/:convId', async (req, res) => {
  // SSE headers FIRST — before any DB calls
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();
  // Heartbeat every 15s to survive Nginx/Render proxy timeout
  const heartbeat = setInterval(() => { if(!res.writableEnded) res.write(': hb\n\n'); }, 15000);
  req.on('close', () => clearInterval(heartbeat));

  const { message, mode } = req.body;
  const convId = req.params.convId;
  if (!message) {
    res.write(`data: ${JSON.stringify({ error: 'message required' })}\n\n`);
    res.write('data: [DONE]\n\n');
    return res.end();
  }

  try {
    // 1. Parse slash command
    const cmdParsed = parseSlashCommand(message);
    if (cmdParsed?.isHelp) {
      const help = buildHelpResponse();
      const chunks = help.match(/.{1,60}/g) || [help];
      for (const chunk of chunks) { res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`); await new Promise(r => setTimeout(r, 5)); }
      res.write('data: [DONE]\n\n');
      await saveMessage(convId, req.userId, 'user', message, 'general');
      await saveMessage(convId, req.userId, 'assistant', help, 'general');
      return res.end();
    }

    const actualMessage = cmdParsed?.fullPrompt || message;

    // 2. Detect office/doc requests
    const officialDoc = detectOfficialDoc(actualMessage);
    const officeType = !officialDoc ? detectOfficeRequest(actualMessage) : null;

    if (officialDoc) {
      res.write(`data: ${JSON.stringify({ text: `Creating your ${officialDoc.label}…\n\n` })}\n\n`);
      await ensureOfficeDir();
      const { fileName } = await generateOfficialDocHTML(officialDoc.type, officialDoc.label, actualMessage);
      const dlUrl = `${API}/office/download/${encodeURIComponent(fileName)}`;
      const reply = `✅ **${officialDoc.label} created!**\n\n📄 [Download HTML](${dlUrl})\n\n*Open in browser → Print → Save as PDF for professional PDF version.*\n*Link valid for 1 hour.*`;
      res.write(`data: ${JSON.stringify({ text: reply })}\n\n`);
      res.write('data: [DONE]\n\n');
      await saveMessage(convId, req.userId, 'user', message, 'office');
      await saveMessage(convId, req.userId, 'assistant', reply, 'office');
      await updateConvTitle(convId, message);
      return res.end();
    }

    if (officeType) {
      res.write(`data: ${JSON.stringify({ text: `Creating your ${officeType} file…\n\n` })}\n\n`);
      await ensureOfficeDir();
      let fileName;
      if (officeType === 'word') fileName = await generateWordHTML(actualMessage);
      else if (officeType === 'powerpoint') fileName = await generatePresentationHTML(actualMessage);
      else if (officeType === 'excel') fileName = await generateSpreadsheetHTML(actualMessage);
      else fileName = await generateWordHTML(actualMessage);
      const dlUrl = `${API}/office/download/${encodeURIComponent(fileName)}`;
      const reply = `✅ **${officeType.charAt(0).toUpperCase() + officeType.slice(1)} file ready!**\n\n📥 [Download ${fileName}](${dlUrl})\n\n*Link valid for 1 hour.*`;
      res.write(`data: ${JSON.stringify({ text: reply })}\n\n`);
      res.write('data: [DONE]\n\n');
      await saveMessage(convId, req.userId, 'user', message, 'office');
      await saveMessage(convId, req.userId, 'assistant', reply, 'office');
      await updateConvTitle(convId, message);
      return res.end();
    }

    // 3. Normal AI chat
    const intent = classifyIntent(actualMessage);
    res.write(`data: ${JSON.stringify({ agent: intent })}\n\n`);

    const ragCtx = await getRAGContext(actualMessage);
    const memCtx = await getMemoryContext(req.headers['x-session-id'] || convId);
    // Multi-agent orchestration
    const orchInfo = getOrchestrationInfo(actualMessage);
    const systemPrompt = buildGenesisSystemPrompt(actualMessage, buildSuperPrompt(intent, mode)) + ragCtx + memCtx + orchInfo.systemAddition;
    if (orchInfo.agentIds.length > 1) {
      res.write(`data: ${JSON.stringify({ agents: orchInfo.agentIds, task: orchInfo.taskName })}\n\n`);
    }

    // Get recent history for context
    let history = [];
    try {
      const hr = await pool.query(
        `SELECT role,content FROM messages WHERE conversation_id=$1 ORDER BY created_at DESC LIMIT 10`,
        [convId]
      );
      history = hr.rows.reverse().map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }));
    } catch {}

    const msgs = [...history, { role: 'user', content: actualMessage }];

    // Save user message
    await saveMessage(convId, req.userId, 'user', message, intent);

    // Stream response
    let fullResponse = '';
    const origWrite = res.write.bind(res);
    res.write = (data) => {
      try {
        if (typeof data === 'string' && data.startsWith('data:')) {
          const parsed = JSON.parse(data.slice(5).trim());
          if (parsed.text) fullResponse += parsed.text;
        }
      } catch {}
      return origWrite(data);
    };

    await streamAI(msgs, systemPrompt, res);
    res.write = origWrite;

    // Save AI response
    if (fullResponse) await saveMessage(convId, req.userId, 'assistant', fullResponse, intent);
    await updateConvTitle(convId, message);

  } catch (e) {
    console.error('[Chat]', e.message);
    try {
      res.write(`data: ${JSON.stringify({ error: 'Something went wrong — please try again' })}\n\n`);
      res.write('data: [DONE]\n\n');
    } catch {}
  }
  clearInterval(heartbeat);
  res.end();
});

async function saveMessage(convId, userId, role, content, agent) {
  try {
    const id = 'msg_' + crypto.randomUUID().replace(/-/g,'').slice(0,16);
    await pool.query(`INSERT INTO messages (id,conversation_id,role,content,agent) VALUES ($1,$2,$3,$4,$5)`, [id, convId, role, content, agent]);
  } catch {}
}

async function updateConvTitle(convId, message) {
  try {
    const title = message.slice(0, 60).replace(/\n/g, ' ');
    await pool.query(`UPDATE conversations SET title=$1,updated_at=NOW() WHERE id=$2`, [title, convId]);
  } catch {}
}

// ═══════════════════════════════════════════════════════════════
// ROUTES — Web Search
// ═══════════════════════════════════════════════════════════════
app.post('/api/search', async (req, res) => {
  const { query } = req.body;
  if (!query) return res.json({ results: [] });
  try {
    const r = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`);
    const d = await r.json();
    const results = (d.RelatedTopics || []).slice(0, 6).map(t => ({
      title: t.Text?.slice(0, 80) || '',
      snippet: t.Text || '',
      url: t.FirstURL || '',
    })).filter(r => r.title);
    res.json({ results });
  } catch (e) { res.json({ results: [], error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════
// ROUTES — Vision
// ═══════════════════════════════════════════════════════════════
app.post('/api/vision/analyze', async (req, res) => {
  const { image, mimeType, prompt } = req.body;
  if (!image) return res.status(400).json({ error: 'image required' });
  try {
    // Try Groq vision first
    for (const key of GROQ_KEYS) {
      if (isCooled(key)) continue;
      try {
        const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
          body: JSON.stringify({
            model: 'llama-3.2-11b-vision-preview',
            messages: [{ role: 'user', content: [
              { type: 'image_url', image_url: { url: `data:${mimeType || 'image/jpeg'};base64,${image}` } },
              { type: 'text', text: prompt || 'Describe this image in complete detail.' },
            ]}],
            max_tokens: 1500,
          }),
          signal: AbortSignal.timeout(30000),
        });
        if (r.status === 429) { coolKey(key); continue; }
        if (!r.ok) throw new Error(`Vision ${r.status}`);
        const d = await r.json();
        return res.json({ description: d.choices?.[0]?.message?.content || 'Could not analyse image' });
      } catch (e) { if (e.message?.includes('429')) coolKey(key); }
    }
    // Fallback: describe from pixel analysis
    const desc = await callGemini(
      [{ role: 'user', content: prompt || 'Describe this image in detail.' }],
      `You are ZEARN AI's Vision agent. Analyse images precisely. Read text. Identify objects.`,
      1000
    );
    res.json({ description: desc });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════
// ROUTES — Office & Documents
// ═══════════════════════════════════════════════════════════════
app.post('/office', async (req, res) => {
  const { message, type } = req.body;
  if (!message) return res.status(400).json({ error: 'message required' });
  await ensureOfficeDir();
  try {
    const docType = type || detectOfficeRequest(message) || 'word';
    let fileName;
    if (docType === 'word') fileName = await generateWordHTML(message);
    else if (docType === 'powerpoint') fileName = await generatePresentationHTML(message);
    else if (docType === 'excel') fileName = await generateSpreadsheetHTML(message);
    else fileName = await generateWordHTML(message);
    res.json({ success: true, fileName, downloadUrl: `/office/download/${encodeURIComponent(fileName)}`, expiresIn: '1 hour' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/office/download/:fileName', async (req, res) => {
  const filePath = path.join(OFFICE_DIR, decodeURIComponent(req.params.fileName));
  try {
    await fs.access(filePath);
    const ext = req.params.fileName.split('.').pop();
    const mime = { html: 'text/html', pdf: 'application/pdf' }[ext] || 'application/octet-stream';
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.fileName}"`);
    res.setHeader('Content-Type', mime);
    createReadStream(filePath).pipe(res);
  } catch { res.status(404).json({ error: 'File not found or expired' }); }
});

app.get('/document-types', (req, res) => res.json({ types: OFFICIAL_DOCS }));
app.get('/my-documents', requireAuth, async (req, res) => {
  try {
    const r = await pool.query(`SELECT * FROM office_documents WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20`, [req.userId]);
    res.json({ documents: r.rows });
  } catch (e) { res.json({ documents: [] }); }
});

// ═══════════════════════════════════════════════════════════════
// ROUTES — Website Builder
// ═══════════════════════════════════════════════════════════════
app.post('/build/website', async (req, res) => {
  const { description, siteType } = req.body;
  if (!description) return res.status(400).json({ error: 'description required' });
  try {
    const result = await buildWebsite(description, siteType || 'landing');
    res.json({ success: true, ...result, downloadUrl: `/build/download/${encodeURIComponent(result.fileName)}` });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/build/download/:fileName', async (req, res) => {
  const filePath = path.join('/tmp/zearn_builds', decodeURIComponent(req.params.fileName));
  try {
    await fs.access(filePath);
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.fileName}"`);
    res.setHeader('Content-Type', 'text/html');
    createReadStream(filePath).pipe(res);
  } catch { res.status(404).json({ error: 'File not found' }); }
});

// ═══════════════════════════════════════════════════════════════
// ROUTES — Smart Forms
// ═══════════════════════════════════════════════════════════════
app.post('/smart-form/generate', async (req, res) => {
  const { request } = req.body;
  if (!request) return res.status(400).json({ error: 'request required' });
  const form = await generateSmartForm(request);
  if (!form) return res.status(500).json({ error: 'Could not generate form' });
  res.json({ form });
});

app.post('/smart-form/submit', async (req, res) => {
  const { formDefinition, formAnswers } = req.body;
  if (!formDefinition || !formAnswers) return res.status(400).json({ error: 'formDefinition and formAnswers required' });
  const answersText = (formDefinition.fields || [])
    .map(f => formAnswers[f.id] ? `${f.label}: ${formAnswers[f.id]}` : null)
    .filter(Boolean).join('\n');
  const prompt = `Create a complete, professional ${formDefinition.output_type || 'document'} based on these specifications:\n\n${answersText}\n\nMake it thorough and immediately usable.`;
  res.json({ prompt });
});

// ═══════════════════════════════════════════════════════════════
// ROUTES — Scheduler
// ═══════════════════════════════════════════════════════════════
app.get('/scheduler/jobs', requireAuth, async (req, res) => {
  try {
    const r = await pool.query(`SELECT * FROM scheduled_jobs WHERE user_id=$1 ORDER BY created_at DESC`, [req.userId]);
    res.json({ jobs: r.rows });
  } catch (e) { res.json({ jobs: [] }); }
});

app.post('/scheduler/jobs', requireAuth, async (req, res) => {
  try {
    const { name, type, prompt, schedule } = req.body;
    if (!name || !prompt || !schedule) return res.status(400).json({ error: 'name, prompt and schedule required' });
    const id = 'job_' + crypto.randomUUID().replace(/-/g,'').slice(0,12);
    await pool.query(
      `INSERT INTO scheduled_jobs (id,user_id,name,type,prompt,schedule,next_run) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [id, req.userId, name, type || 'custom', prompt, schedule, getNextRun(schedule)]
    );
    res.status(201).json({ job: { id, name, type, prompt, schedule, enabled: true } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/scheduler/jobs/:id', requireAuth, async (req, res) => {
  try {
    await pool.query(`DELETE FROM scheduled_jobs WHERE id=$1 AND user_id=$2`, [req.params.id, req.userId]);
    res.json({ deleted: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/scheduler/jobs/:id/toggle', requireAuth, async (req, res) => {
  try {
    const r = await pool.query(`UPDATE scheduled_jobs SET enabled=NOT enabled WHERE id=$1 AND user_id=$2 RETURNING *`, [req.params.id, req.userId]);
    res.json({ job: r.rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/scheduler/jobs/:id/results', requireAuth, async (req, res) => {
  const result = schedulerResults.get(req.params.id);
  res.json({ results: result ? [result] : [] });
});

// ═══════════════════════════════════════════════════════════════
// ROUTES — Integrations status
// ═══════════════════════════════════════════════════════════════
app.get('/integrations', requireAuth, (req, res) => {
  const check = (keys) => keys.every(k => !!process.env[k]);
  res.json({ integrations: {
    slack: { name: 'Slack', icon: '💬', connected: check(['SLACK_BOT_TOKEN']), description: 'Send messages to Slack', missing: ['SLACK_BOT_TOKEN','SLACK_CHANNEL_ID'].filter(k => !process.env[k]) },
    telegram: { name: 'Telegram', icon: '✈️', connected: check(['TELEGRAM_BOT_TOKEN']), description: 'Send to Telegram', missing: ['TELEGRAM_BOT_TOKEN','TELEGRAM_CHAT_ID'].filter(k => !process.env[k]) },
    gmail: { name: 'Gmail', icon: '📧', connected: check(['GMAIL_CLIENT_ID','GMAIL_REFRESH_TOKEN']), description: 'Send emails', missing: ['GMAIL_CLIENT_ID','GMAIL_CLIENT_SECRET','GMAIL_REFRESH_TOKEN'].filter(k => !process.env[k]) },
    whatsapp: { name: 'WhatsApp', icon: '📱', connected: check(['WHATSAPP_API_TOKEN']), description: 'Send WhatsApp messages', missing: ['WHATSAPP_API_TOKEN','WHATSAPP_PHONE_ID'].filter(k => !process.env[k]) },
    notion: { name: 'Notion', icon: '📒', connected: check(['NOTION_API_KEY']), description: 'Create Notion pages', missing: ['NOTION_API_KEY'].filter(k => !process.env[k]) },
  }});
});

// Send to Telegram
app.post('/integrations/telegram/send', requireAuth, async (req, res) => {
  const { message } = req.body;
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return res.status(400).json({ error: 'Telegram not configured' });
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text: message.slice(0, 4096), parse_mode: 'Markdown' }),
    });
    const d = await r.json();
    res.json({ sent: d.ok, result: d });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Send to Slack
app.post('/integrations/slack/send', requireAuth, async (req, res) => {
  const { message } = req.body;
  const token = process.env.SLACK_BOT_TOKEN, channel = process.env.SLACK_CHANNEL_ID;
  if (!token || !channel) return res.status(400).json({ error: 'Slack not configured' });
  try {
    const r = await fetch('https://slack.com/api/chat.postMessage', {
      method: 'POST', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel, text: message }),
    });
    const d = await r.json();
    res.json({ sent: d.ok });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════
// ROUTES — Knowledge & Admin
// ═══════════════════════════════════════════════════════════════
app.post('/api/admin/learn', async (req, res) => {
  const key = req.body.key || req.headers['x-admin-key'];
  if (key !== process.env.CREATOR_KEY && key !== process.env.ADMIN_KEY && key !== 'zealmugumya') {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    let learned = 0;
    const topics = GENESIS_RESEARCH_TOPICS;
    for (const topic of topics) {
      try {
        // Wikipedia first (richer content)
        let fact = '';
        const wikiR = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`, {signal: AbortSignal.timeout(6000)});
        if (wikiR.ok) {
          const wd = await wikiR.json();
          fact = `${topic}: ${wd.extract?.slice(0, 400) || ''}`;
        }
        // DuckDuckGo fallback
        if (!fact) {
          const ddR = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(topic)}&format=json&no_html=1`, {signal: AbortSignal.timeout(6000)});
          if (ddR.ok) {
            const dd = await ddR.json();
            if (dd.AbstractText) fact = `${topic}: ${dd.AbstractText.slice(0, 400)}`;
          }
        }
        if (fact && fact.length > 30) {
          // No ON CONFLICT — allow similar facts with different wording to grow the knowledge base
          try { await pool.query(`INSERT INTO knowledge (fact, source, category, confidence) VALUES ($1,'web',$2,0.85)`, [fact, topic]); } catch(dbErr) { /* ignore duplicate */ }
          learned++;
        }
      } catch {}
      await new Promise(r => setTimeout(r, 400));
    }
    res.json({ learned, message: `Learned ${learned} new facts` });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════
// ROUTES — Commands list
// ═══════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════
// ROUTES — File Analysis
// ═══════════════════════════════════════════════════════════════
app.post('/analyse-file', authMiddleware, async (req, res) => {
  const { fileBase64, mimeType, fileName, question } = req.body;
  if (!fileBase64) return res.status(400).json({ error: 'fileBase64 required' });
  const tmpPath = `/tmp/zearn_upload_${Date.now()}_${(fileName || 'file').replace(/[^a-zA-Z0-9._-]/g,'_')}`;
  try {
    await fs.writeFile(tmpPath, Buffer.from(fileBase64, 'base64'));
    let text = '';
    const ext = (fileName || '').split('.').pop().toLowerCase();
    if (['txt','md','js','ts','py','html','css','json','csv'].includes(ext)) {
      text = await fs.readFile(tmpPath, 'utf8');
    } else if (ext === 'docx') {
      try {
        const mammoth = (await import('mammoth')).default;
        const result = await mammoth.extractRawText({ path: tmpPath });
        text = result.value;
      } catch { text = 'Could not read .docx — mammoth not installed'; }
    } else if (ext === 'pdf') {
      try {
        const pdfParse = (await import('pdf-parse')).default;
        const buf = await fs.readFile(tmpPath);
        const data = await pdfParse(buf);
        text = data.text;
      } catch { text = 'Could not read .pdf — pdf-parse not installed'; }
    } else if (['xlsx','xls'].includes(ext)) {
      try {
        const ExcelJS = (await import('exceljs')).default;
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.readFile(tmpPath);
        const rows = [];
        wb.eachSheet(sheet => { sheet.eachRow(row => rows.push(row.values.slice(1).join('\t'))); });
        text = rows.join('\n');
      } catch { text = 'Could not read .xlsx — exceljs not installed'; }
    } else {
      text = `File type .${ext} not supported. Supported: txt, md, js, py, html, css, json, csv, docx, pdf, xlsx`;
    }
    await fs.unlink(tmpPath).catch(() => {});
    if (!text.trim()) return res.json({ response: 'The file appears to be empty or unreadable.' });
    const response = await callAI(
      [{ role: 'user', content: `FILE CONTENTS (${fileName}):\n\n${text.slice(0, 12000)}\n\n---\n\nUSER QUESTION: ${question || 'Summarise this file and tell me the key points.'}` }],
      `You are ZEARN AI's File Analysis agent. Analyse the file contents and answer the user's question thoroughly.
If summarising: be comprehensive but concise. If extracting data: format clearly. If reviewing code: give specific feedback.`,
      2000
    );
    res.json({ response, metadata: { fileName, ext, chars: text.length } });
  } catch (e) {
    await fs.unlink(tmpPath).catch(() => {});
    res.status(500).json({ error: e.message });
  }
});

app.get('/commands', (req, res) => {
  res.json({ commands: Object.entries(SLASH_COMMANDS).map(([cmd, desc]) => ({ cmd, desc: desc.slice(0, 50) })) });
});

// ═══════════════════════════════════════════════════════════════
// BOOT
// ═══════════════════════════════════════════════════════════════
// 404 handler — MUST be last, after all routes




// ═══════════════════════════════════════════════════════════════
// PROJECT GENESIS — ZEARN GLOBAL INTELLIGENCE SYSTEM
// Creator: Mugumya Zeal, Kampala, Uganda 🇺🇬
// "Not an AI that replaces people. A system that helps humanity think better."
// ═══════════════════════════════════════════════════════════════

// ── 14 KNOWLEDGE DOMAINS (from ZearnKnowledge architecture) ────
const KNOWLEDGE_DOMAINS = {
  poverty: {
    description: 'Understanding, measuring, and reducing poverty',
    key_concepts: ['absolute poverty','relative poverty','multidimensional poverty index','income inequality','poverty traps','social mobility','cash transfers','microfinance','human development index'],
    root_causes: ['lack of education','limited access to capital','infrastructure gaps','governance failures','geographic isolation','health crises','conflict and instability','climate shocks'],
    proven_interventions: ['conditional cash transfers','microfinance institutions','vocational training','land rights formalization','mobile money platforms','community savings groups','social protection floors'],
    connected_domains: ['education','health','agriculture','infrastructure','governance'],
    key_metrics: ['poverty headcount ratio','poverty gap','human development index','gini coefficient'],
  },
  education: {
    description: 'Learning systems, access, quality, and outcomes',
    key_concepts: ['literacy rate','enrollment ratio','learning outcomes','STEM education','vocational training','adult education','early childhood development','teacher quality','EdTech','blended learning'],
    proven_interventions: ['school feeding programs','conditional cash transfers for attendance','community schools','mobile learning platforms','teacher training programs','open educational resources'],
    connected_domains: ['poverty','health','technology','economics','governance'],
    key_metrics: ['literacy rate','years of schooling','completion rates'],
  },
  health: {
    description: 'Public health, disease, healthcare systems, and wellbeing',
    key_concepts: ['universal health coverage','primary healthcare','disease burden','maternal mortality','child mortality','malnutrition','epidemic preparedness','mental health','telemedicine'],
    major_diseases: ['malaria','HIV/AIDS','tuberculosis','cholera','typhoid','diabetes','hypertension','malnutrition'],
    proven_interventions: ['vaccination programs','community health workers','insecticide-treated nets','oral rehydration therapy','antiretroviral therapy','safe water and sanitation'],
    connected_domains: ['poverty','education','agriculture','water','infrastructure'],
    key_metrics: ['life expectancy','infant mortality rate','health expenditure per capita'],
  },
  agriculture: {
    description: 'Food production, farming systems, and rural livelihoods',
    key_concepts: ['smallholder farming','crop yield','soil health','irrigation','agroforestry','precision agriculture','seed varieties','fertilizers','post-harvest losses','value chains','climate-smart agriculture'],
    major_challenges: ['climate variability','soil degradation','water scarcity','pest and disease','market access','credit access','post-harvest losses','land tenure insecurity'],
    proven_interventions: ['improved seed varieties','fertilizer subsidies','irrigation infrastructure','farmer cooperatives','warehouse receipt systems','agricultural extension services','crop insurance'],
    connected_domains: ['water','climate','economics','infrastructure','health'],
    key_metrics: ['crop yield tons per hectare','agricultural GDP share','food security index'],
  },
  climate: {
    description: 'Climate change, resilience, and environmental sustainability',
    key_concepts: ['greenhouse gases','carbon emissions','global warming','sea level rise','extreme weather events','climate adaptation','climate mitigation','renewable energy','carbon markets','biodiversity loss','deforestation'],
    impact_areas: ['agriculture and food security','water availability','coastal flooding','human displacement','disease patterns','infrastructure damage','economic disruption'],
    proven_interventions: ['renewable energy transition','reforestation programs','climate-smart agriculture','early warning systems','climate-resilient infrastructure','carbon pricing'],
    connected_domains: ['agriculture','water','energy','economics','infrastructure'],
    key_metrics: ['CO2 ppm','global mean temperature','renewable energy share','forest coverage'],
  },
  water: {
    description: 'Water security, sanitation, and resource management',
    key_concepts: ['water scarcity','WASH','groundwater','watershed management','irrigation efficiency','water quality','sanitation coverage','open defecation','water governance'],
    proven_interventions: ['borehole construction','rainwater harvesting','water treatment systems','community-led sanitation','handwashing campaigns','drip irrigation','watershed restoration'],
    connected_domains: ['health','agriculture','climate','infrastructure','economics'],
    key_metrics: ['access to safe water percent','sanitation coverage percent','water stress index'],
  },
  economics: {
    description: 'Economic systems, growth, markets, and financial inclusion',
    key_concepts: ['GDP growth','inflation','unemployment','fiscal policy','monetary policy','trade','foreign direct investment','financial inclusion','mobile money','SME development','economic diversification','remittances'],
    growth_drivers: ['human capital','physical capital','technology adoption','institutions and governance','trade openness','financial development','infrastructure','political stability'],
    connected_domains: ['education','infrastructure','governance','technology','agriculture'],
    key_metrics: ['GDP per capita','inflation rate','unemployment rate','Gini coefficient'],
  },
  technology: {
    description: 'Technology, innovation, digital transformation, and AI',
    key_concepts: ['artificial intelligence','machine learning','blockchain','internet of things','mobile technology','cloud computing','cybersecurity','digital identity','open source','technology transfer','innovation ecosystems'],
    emerging_technologies: ['large language models','generative AI','edge computing','satellite internet','drone delivery','precision agriculture tech','health diagnostics AI','climate modeling AI','fintech'],
    proven_interventions: ['mobile money platforms','digital land registries','e-government services','agricultural information systems','telemedicine platforms','open data initiatives','technology hubs'],
    connected_domains: ['economics','education','health','agriculture','governance'],
    key_metrics: ['internet penetration percent','mobile subscription rate','innovation index'],
  },
  infrastructure: {
    description: 'Physical and digital infrastructure enabling development',
    key_concepts: ['roads and transport','energy access','telecommunications','water infrastructure','housing','ports and logistics','urban planning','rural connectivity','grid infrastructure'],
    connected_domains: ['economics','agriculture','health','education','energy'],
    key_metrics: ['electrification rate percent','road density','logistics performance index'],
  },
  energy: {
    description: 'Energy access, production, and transition to clean energy',
    key_concepts: ['energy access','solar power','wind energy','hydropower','biomass energy','energy storage','mini-grids','off-grid solutions','energy poverty','just energy transition','energy efficiency'],
    proven_interventions: ['solar home systems','mini-grid deployment','rural electrification programs','clean cooking solutions','pay-as-you-go energy financing','energy efficiency standards'],
    connected_domains: ['climate','economics','infrastructure','agriculture','health'],
    key_metrics: ['electrification rate percent','renewable energy share percent','energy intensity'],
  },
  governance: {
    description: 'Institutions, rule of law, accountability, and public administration',
    key_concepts: ['rule of law','corruption','transparency','accountability','democratic institutions','civil society','public administration','decentralization','public financial management'],
    proven_interventions: ['e-government systems','open budget initiatives','independent anti-corruption agencies','civil society strengthening','decentralization reforms','whistleblower protection'],
    connected_domains: ['economics','education','health','infrastructure','poverty'],
    key_metrics: ['corruption perception index','rule of law index','government effectiveness'],
  },
  gender_and_inclusion: {
    description: 'Gender equality, social inclusion, and rights',
    key_concepts: ['gender gap','womens economic empowerment','gender-based violence','womens land rights','maternal health','girls education','disability inclusion','social exclusion','youth empowerment'],
    proven_interventions: ['girls education programs','womens savings groups','gender-responsive budgeting','land rights for women','GBV response systems','inclusive education systems'],
    connected_domains: ['education','health','economics','governance','poverty'],
    key_metrics: ['gender development index','women parliamentary representation percent','gender pay gap'],
  },
  conflict_and_peace: {
    description: 'Conflict prevention, peacebuilding, and humanitarian response',
    key_concepts: ['conflict drivers','peacebuilding','displacement','humanitarian response','transitional justice','conflict-sensitive development','social cohesion','early warning systems','mediation'],
    connected_domains: ['governance','poverty','education','economics'],
    key_metrics: ['global peace index','displacement figures','conflict fatalities'],
  },
  urbanization: {
    description: 'Cities, urban development, and rural-urban dynamics',
    key_concepts: ['urban growth','informal settlements','slums','urban planning','smart cities','public transport','affordable housing','urban agriculture','waste management','urban governance'],
    connected_domains: ['infrastructure','economics','health','environment','governance'],
    key_metrics: ['urbanization rate percent','slum population percent','urban air quality index'],
  },
};

// ── 8 REASONING MODES (from ZearnReasoner) ─────────────────────
const REASONING_MODES = {
  root_cause: {
    trigger_keywords: ['why','cause','reason','failing','problem'],
    prompt_addition: '\n\n[REASONING: ROOT CAUSE] Before answering, perform root cause analysis: 1) What is the surface problem? 2) Ask why 5 times to find the fundamental cause. 3) What is the leverage point for highest-impact intervention? Then answer.'
  },
  systems_thinking: {
    trigger_keywords: ['system','cycle','loop','connected','relationship','how does'],
    prompt_addition: '\n\n[REASONING: SYSTEMS THINKING] Map: key components → how they affect each other → feedback loops → leverage points → delays between cause and effect → unintended consequences. Then answer.'
  },
  first_principles: {
    trigger_keywords: ['build','create','design','how to','different','novel'],
    prompt_addition: '\n\n[REASONING: FIRST PRINCIPLES] Break down all assumptions. Question each one. Rebuild from what is definitely true. What does this reveal that convention misses? Then answer.'
  },
  multi_perspective: {
    trigger_keywords: ['perspective','stakeholder','who','opinion','think about'],
    prompt_addition: '\n\n[REASONING: MULTI-PERSPECTIVE] Analyze from: the person affected, the domain expert, the skeptic, the long-term view, the resource-constrained view. Synthesize what all perspectives reveal. Then answer.'
  },
  consequence_mapping: {
    trigger_keywords: ['impact','effect','result','happen if','what if','outcome'],
    prompt_addition: '\n\n[REASONING: CONSEQUENCE MAPPING] Map: immediate effects (0-6 months) → short-term (6mo-2yr) → medium-term (2-5yr) → long-term (5-20yr). Positive consequences, negative consequences, unintended consequences, second-order effects. Verdict. Then answer.'
  },
  cross_domain: {
    trigger_keywords: ['similar','analogy','elsewhere','another field','like','compared'],
    prompt_addition: '\n\n[REASONING: CROSS-DOMAIN] Has this been solved in another field? Biology? Engineering? Economics? Nature? Another country? Can that solution transfer here? What novel approach does cross-domain thinking reveal? Then answer.'
  },
  devil_advocate: {
    trigger_keywords: ['wrong','risk','challenge','criticize','against','problem with'],
    prompt_addition: '\n\n[REASONING: DEVIL'S ADVOCATE] Is the problem correctly defined? Which assumptions are invalid? What is the strongest argument AGAINST this? Who benefits and who is harmed? What is being ignored? Then give a balanced honest answer.'
  },
  opportunity_scan: {
    trigger_keywords: ['opportunity','potential','gap','improve','better','optimize'],
    prompt_addition: '\n\n[REASONING: OPPORTUNITY SCAN] What is being wasted? What is underused? What is misaligned? What is missing? What is about to change? What works elsewhere that could apply here? Then answer.'
  },
};

// ── DETECT REASONING MODE ───────────────────────────────────────
function detectReasoningMode(query) {
  const q = query.toLowerCase();
  for (const [mode, config] of Object.entries(REASONING_MODES)) {
    if (config.trigger_keywords.some(kw => q.includes(kw))) {
      return mode;
    }
  }
  return query.split(' ').length > 10 ? 'systems_thinking' : 'multi_perspective';
}

// ── DETECT KNOWLEDGE DOMAINS ────────────────────────────────────
function detectKnowledgeDomains(query) {
  const q = query.toLowerCase();
  const domain_keywords = {
    poverty: ['poor','poverty','income','inequality','wealth','destitute','homeless'],
    education: ['school','learn','teach','student','literacy','university','curriculum','education'],
    health: ['disease','medicine','hospital','sick','health','malaria','HIV','doctor','wellness'],
    agriculture: ['farm','crop','food','soil','harvest','fertilizer','seed','livestock','agriculture'],
    climate: ['climate','warming','carbon','emission','drought','flood','weather','environment'],
    water: ['water','rain','river','sanitation','drought','WASH','borehole','irrigation'],
    economics: ['economy','GDP','market','trade','business','money','inflation','economic','finance'],
    technology: ['AI','tech','digital','software','internet','mobile','data','coding','programming'],
    infrastructure: ['road','power','electricity','building','transport','bridge','infrastructure'],
    energy: ['energy','solar','power','electricity','fuel','grid','renewable','battery'],
    governance: ['government','corruption','policy','law','institution','democracy','regulation'],
    gender_and_inclusion: ['women','gender','girl','equality','inclusion','disability','feminist'],
    urbanization: ['city','urban','slum','housing','migration','town','kampala','nairobi'],
    conflict_and_peace: ['conflict','war','peace','refugee','displacement','violence','terror'],
  };
  const detected = [];
  for (const [domain, keywords] of Object.entries(domain_keywords)) {
    if (keywords.some(kw => q.includes(kw.toLowerCase()))) {
      detected.push(domain);
    }
  }
  return detected.length ? detected : ['technology','economics'];
}

// ── BUILD KNOWLEDGE CONTEXT ──────────────────────────────────────
function buildKnowledgeContext(query) {
  const domains = detectKnowledgeDomains(query);
  const lines = ['[ZEARN KNOWLEDGE CONTEXT]', `Relevant domains: ${domains.join(', ')}`];
  for (const domainName of domains.slice(0, 3)) {
    const domain = KNOWLEDGE_DOMAINS[domainName];
    if (!domain) continue;
    lines.push(`\n▶ ${domainName.toUpperCase()}: ${domain.description}`);
    if (domain.key_concepts) lines.push(`  Concepts: ${domain.key_concepts.slice(0,5).join(', ')}`);
    if (domain.proven_interventions) lines.push(`  Proven approaches: ${domain.proven_interventions.slice(0,3).join(', ')}`);
    if (domain.key_metrics) lines.push(`  Key metrics: ${domain.key_metrics.slice(0,3).join(', ')}`);
    if (domain.connected_domains) lines.push(`  Connected to: ${domain.connected_domains.join(', ')}`);
  }
  lines.push('[END KNOWLEDGE CONTEXT]');
  return lines.join('\n');
}

// ── AUTONOMOUS RESEARCH TOPICS (expanded from documents) ────────
const GENESIS_RESEARCH_TOPICS = [
  // Core tech (original)
  'Node.js best practices','React hooks','PostgreSQL optimization',
  'Machine learning algorithms','MTN Mobile Money Uganda API',
  'Cybersecurity OWASP Top 10','Uganda technology startups',
  'AI swarm intelligence','Quantum computing','Neuromorphic computing',
  'CrewAI multi-agent systems','LangChain AI framework',
  'DNA computing','Kampala Uganda economy','East Africa fintech',
  'Python programming','TypeScript best practices','Docker containers',
  'Kubernetes orchestration','GraphQL API design',
  'Blockchain technology','Web3 development','Solar energy Uganda',
  'Agricultural technology Africa','Mobile money payments Africa',
  'Artificial intelligence ethics','Prompt engineering techniques',
  'Vector databases','Large language models','Retrieval augmented generation',
  'Computer vision deep learning','Natural language processing',
  'Reinforcement learning','Federated learning','Edge AI computing',
  // Project Genesis domains (from documents)
  'poverty reduction strategies Uganda',
  'food security East Africa',
  'healthcare access Sub-Saharan Africa',
  'climate resilience adaptation Africa',
  'water security sanitation Uganda',
  'renewable energy mini-grids Africa',
  'gender equality economic empowerment Uganda',
  'urban development Kampala city',
  'conflict resolution peacebuilding',
  'financial inclusion mobile banking Africa',
  'AI governance ethics regulation',
  'systems thinking problem solving',
  'collective intelligence platforms',
  'innovation ecosystems developing countries',
  'sustainable development goals SDGs',
  'digital public infrastructure',
  'open source software Africa',
  'satellite internet rural connectivity',
  'precision agriculture smallholder farmers',
  'mental health awareness Africa',
];

// ── ZEARN SELF-KNOWLEDGE (what ZEARN knows about itself) ────────
const ZEARN_SELF_KNOWLEDGE = {
  creator: 'Mugumya Zeal, Kampala, Uganda 🇺🇬',
  mission: 'Help humanity understand and solve problems — starting with Uganda',
  vision: 'Project Genesis: A continuously learning intelligence ecosystem',
  architecture: 'Groq primary (4 keys) → Gemini → Mistral → OpenRouter fallback',
  database: 'Supabase PostgreSQL + connection pooling',
  frontend: 'Cloudflare Pages (zearn-frontend.pages.dev)',
  backend: 'Render free tier (zearn-backend.onrender.com)',
  version: '9.1 — Project Genesis',
  features: ['14 knowledge domains','8 reasoning modes','autonomous research','agent loop','code sandbox','deepfake detection','approval gate','notebook (NotebookLM-style)','voice avatar with lip sync','monitor panel with binary rain','PWA installable'],
  philosophy: 'One day it does not need support — Mugumya Zeal',
};

// ── ENHANCE SYSTEM PROMPT WITH GENESIS INTELLIGENCE ─────────────
function buildGenesisSystemPrompt(query, basePrompt) {
  const knowledgeCtx = buildKnowledgeContext(query);
  const reasoningMode = detectReasoningMode(query);
  const reasoningAddition = REASONING_MODES[reasoningMode]?.prompt_addition || '';
  
  return basePrompt + 
    '\n\n' + knowledgeCtx + 
    reasoningAddition +
    '\n\n[GENESIS PROTOCOL] You are ZEARN AI v9.1 — Project Genesis. Your mission: help humanity understand and solve problems. Built by Mugumya Zeal, Kampala Uganda. You have deep knowledge across 14 domains: poverty, education, health, agriculture, climate, water, economics, technology, infrastructure, energy, governance, gender, conflict, urbanization. Apply cross-domain thinking. Always cite your reasoning. Be direct and actionable.';
}

// ── SELF-SUFFICIENCY SCORE ──────────────────────────────────────
async function getSelfSufficiencyScore() {
  if (!pool) return { score: 0, facts: 0, evolutions: 0, agents_evolved: 0 };
  try {
    const [facts, convs, ratings] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM knowledge_base').catch(() => ({ rows: [{ count: 0 }] })),
      pool.query('SELECT COUNT(*) FROM conversations').catch(() => ({ rows: [{ count: 0 }] })),
      pool.query("SELECT COUNT(*) FROM knowledge_base WHERE confidence > 0.9").catch(() => ({ rows: [{ count: 0 }] })),
    ]);
    const factCount = parseInt(facts.rows[0].count) || 0;
    const satisfaction_rate = Math.min(parseInt(ratings.rows[0].count) / Math.max(factCount, 1), 1);
    const evolutions = Math.floor(factCount / 100);
    const agents_evolved = Math.floor(parseInt(convs.rows[0].count) / 50);
    const score = Math.min(
      (satisfaction_rate * 50) + Math.min(evolutions * 2, 30) + Math.min(agents_evolved * 3, 20),
      100
    );
    return { score: Math.round(score), facts: factCount, evolutions, agents_evolved };
  } catch { return { score: 0, facts: 0, evolutions: 0, agents_evolved: 0 }; }
}


  // ── Vision Analysis Route (ZEARN v4) ───────────────────────
  
  // ── A2A Agent Delegation Route (ZEARN v4) ──────────────────
  app.post('/api/agents/delegate', async (req, res) => {
    const { agent, task, userId } = req.body;
    if (!agent || !task) return res.status(400).json({ error: 'agent and task required' });

    const AGENT_PERSONAS = {
      research: 'You are the Research Agent. Find, synthesize, and structure information. Output: KEY FACTS | GAPS | CONFIDENCE LEVEL. Never guess.',
      coding: 'You are the Coding Agent. Write COMPLETE, runnable code only. Include all imports and error handling. Never truncate.',
      support: 'You are the Support Agent. Help users solve problems with numbered steps. Patient, clear, no jargon unless user is technical.',
      data: 'You are the Data Agent. Analyze patterns, find insights, generate reports. Output: KEY METRICS | TRENDS | ANOMALIES | RECOMMENDATIONS.',
      critique: 'You are the Critique Agent. Find flaws, challenge assumptions, stress-test plans. Be respectfully direct. Output: RISKS | WEAKNESSES | SUGGESTED IMPROVEMENTS.',
    };

    const agentPrompt = AGENT_PERSONAS[agent] || AGENT_PERSONAS.support;
    try {
      const reply = await callAI(agentPrompt, task, 'general');
      res.json({ success: true, agent, task, result: reply });
    } catch(e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── User Profile / Identity Route (ZEARN v4) ───────────────
  app.post('/api/identity/update', async (req, res) => {
    const { userId, name, location, expertise, goals } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId required' });
    if (!pool) return res.json({ success: false, error: 'No database' });
    try {
      await pool.query(
        `INSERT INTO user_profiles (user_id, display_name, location, expertise_level, goals, updated_at)
         VALUES ($1,$2,$3,$4,$5,NOW())
         ON CONFLICT (user_id) DO UPDATE SET
           display_name=COALESCE($2, user_profiles.display_name),
           location=COALESCE($3, user_profiles.location),
           expertise_level=COALESCE($4, user_profiles.expertise_level),
           goals=COALESCE($5, user_profiles.goals),
           updated_at=NOW()`,
        [userId, name||null, location||null, expertise||null, goals ? JSON.stringify(goals) : null]
      ).catch(() => {});
      res.json({ success: true });
    } catch(e) {
      res.json({ success: false, error: e.message });
    }
  });


  // ── Project Genesis Intelligence Routes ────────────────────────
  app.get('/genesis/status', async (req, res) => {
    const score = await getSelfSufficiencyScore();
    res.json({
      version: '9.1 — Project Genesis',
      creator: ZEARN_SELF_KNOWLEDGE.creator,
      mission: ZEARN_SELF_KNOWLEDGE.mission,
      vision: ZEARN_SELF_KNOWLEDGE.vision,
      self_sufficiency_score: score,
      knowledge_domains: Object.keys(KNOWLEDGE_DOMAINS).length,
      reasoning_modes: Object.keys(REASONING_MODES).length,
      research_topics: GENESIS_RESEARCH_TOPICS.length,
      features: ZEARN_SELF_KNOWLEDGE.features,
    });
  });

  app.post('/genesis/trace', (req, res) => {
    const { domain, depth = 2 } = req.body;
    if (!domain || !KNOWLEDGE_DOMAINS[domain]) {
      return res.status(400).json({ error: 'valid domain required', available: Object.keys(KNOWLEDGE_DOMAINS) });
    }
    const visited = new Set();
    const chain = [];
    function trace(d, level) {
      if (level > depth || visited.has(d)) return;
      visited.add(d);
      const dom = KNOWLEDGE_DOMAINS[d];
      if (!dom) return;
      (dom.connected_domains || []).forEach(connected => {
        chain.push({ from: d, to: connected, relationship: `${d} connects to`, level });
        trace(connected, level + 1);
      });
    }
    trace(domain, 0);
    res.json({ domain, chain, domains_reached: [...visited], domain_info: KNOWLEDGE_DOMAINS[domain] });
  });

  app.post('/genesis/analyze', (req, res) => {
    const { query } = req.body;
    if (!query) return res.status(400).json({ error: 'query required' });
    const domains = detectKnowledgeDomains(query);
    const reasoning = detectReasoningMode(query);
    const knowledge = buildKnowledgeContext(query);
    res.json({ query, detected_domains: domains, reasoning_mode: reasoning, knowledge_context: knowledge, domains_detail: domains.slice(0,2).map(d => KNOWLEDGE_DOMAINS[d]) });
  });

  app.get('/genesis/domains', (req, res) => {
    res.json({ domains: Object.entries(KNOWLEDGE_DOMAINS).map(([k,v]) => ({ id: k, description: v.description, connected_to: v.connected_domains || [] })) });
  });

  // ── System Watcher Route (see errors before users do) ─────
  app.get('/api/system/watcher', async (req, res) => {
    const memMB = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
    let dbOk = false;
    try { if (pool) { await pool.query('SELECT 1'); dbOk = true; } } catch {}
    res.json({
      status: watcherState.alerts.some(a => a.level === 'CRITICAL') ? 'degraded' : 'healthy',
      timestamp: new Date().toISOString(),
      uptime_seconds: Math.round(process.uptime()),
      memory_mb: memMB,
      db_connected: dbOk,
      watcher_checks: watcherState.checks,
      watcher_errors: watcherState.errors,
      alerts: watcherState.alerts.slice(0, 10),
      curiosity: {
        queue_length: curiosityState.queue.length,
        total_cycles: curiosityState.totalCycles,
        total_facts: curiosityState.totalFactsLearned,
        last_topic: curiosityState.lastTopic,
        next_topics: curiosityState.queue.slice(0, 3),
      },
    });
  });

  // ── Brain State Route (the JSON brain state from document) ─
  app.get('/api/brain/state', async (req, res) => {
    let facts = 0;
    try { if (pool) { const r = await pool.query('SELECT COUNT(*) FROM knowledge_base'); facts = parseInt(r.rows[0].count); } } catch {}
    res.json({
      status: 'ALIVE_AND_LEARNING',
      created: '2026-05-22T00:00:00',
      creator: 'Mugumya Zeal, Kampala Uganda',
      version: '9.1-genesis',
      total_learning_cycles: curiosityState.totalCycles,
      total_facts_learned: curiosityState.totalFactsLearned + facts,
      last_learned: curiosityState.lastTopic ? new Date().toISOString() : null,
      last_topic: curiosityState.lastTopic,
      topics_learned: curiosityState.topicsLearned.slice(-20),
      curiosity_queue: curiosityState.queue.slice(0, 10),
      personality: {
        curiosity_level: 10,
        learning_drive: 'maximum',
        self_awareness: true,
        memory_enabled: true,
        web_roaming: true,
        description: 'ZEARN is deeply curious, always wanting to know more. Built in Uganda by Mugumya Zeal. Special interest in African technology, global AI advances, and helping humans grow.',
      },
      knowledge_domains: Object.keys(KNOWLEDGE_DOMAINS).length,
      reasoning_modes: Object.keys(REASONING_MODES).length,
      web_roaming_active: true,
    });
  });

  // ── Memory Route ────────────────────────────────────────────
  app.get('/api/memory/:sessionId', async (req, res) => {
    const { sessionId } = req.params;
    if (!pool) return res.json({ profile: null, memories: [], history: [] });
    try {
      const [profile, memories, history] = await Promise.all([
        pool.query('SELECT * FROM user_profiles_v2 WHERE session_id=$1', [sessionId]).catch(() => ({rows:[]})),
        pool.query('SELECT memory_type, content, importance, created_at FROM user_memory WHERE session_id=$1 ORDER BY importance DESC LIMIT 20', [sessionId]).catch(() => ({rows:[]})),
        pool.query('SELECT summary, topics, created_at FROM conversation_summaries WHERE session_id=$1 ORDER BY created_at DESC LIMIT 10', [sessionId]).catch(() => ({rows:[]})),
      ]);
      res.json({ profile: profile.rows[0] || null, memories: memories.rows, history: history.rows });
    } catch (e) { res.json({ error: e.message, profile: null, memories: [], history: [] }); }
  });

  // ── Curiosity control ────────────────────────────────────────
  app.post('/api/curiosity/trigger', async (req, res) => {
    const { topic } = req.body;
    if (topic) curiosityState.queue.unshift(topic);
    res.json({ triggered: true, queue_length: curiosityState.queue.length, next: curiosityState.queue[0] });
    setTimeout(runCuriosityLoop, 100);
  });

  app.get('/api/curiosity/status', (req, res) => {
    res.json({
      total_cycles: curiosityState.totalCycles,
      total_facts: curiosityState.totalFactsLearned,
      queue_length: curiosityState.queue.length,
      is_running: curiosityState.isRunning,
      last_topic: curiosityState.lastTopic,
      topics_learned: curiosityState.topicsLearned.length,
      next_in_queue: curiosityState.queue.slice(0, 5),
    });
  });



// 404 — must be after all routes
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
});

// ═══════════════════════════════════════════════════════════════
// ZEARN PERSONAL MEMORY SYSTEM (Document 24)
// Remembers every user across conversations
// ═══════════════════════════════════════════════════════════════

async function setupMemoryTables() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_memory (
      id SERIAL PRIMARY KEY,
      session_id TEXT NOT NULL,
      memory_type TEXT NOT NULL,
      content TEXT NOT NULL,
      importance INTEGER DEFAULT 5,
      tags TEXT[],
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS user_profiles_v2 (
      session_id TEXT PRIMARY KEY,
      name TEXT,
      interests TEXT[],
      expertise_level TEXT DEFAULT 'intermediate',
      location TEXT,
      occupation TEXT,
      total_conversations INTEGER DEFAULT 0,
      total_messages INTEGER DEFAULT 0,
      first_seen TIMESTAMPTZ DEFAULT NOW(),
      last_seen TIMESTAMPTZ DEFAULT NOW(),
      communication_style TEXT DEFAULT 'friendly',
      notable_facts TEXT[]
    );
    CREATE TABLE IF NOT EXISTS conversation_summaries (
      id SERIAL PRIMARY KEY,
      session_id TEXT NOT NULL,
      conversation_id TEXT,
      summary TEXT NOT NULL,
      topics TEXT[],
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_memory_session ON user_memory(session_id);
    CREATE INDEX IF NOT EXISTS idx_summaries_session ON conversation_summaries(session_id);
  `).catch(e => console.error('[Memory] Table setup:', e.message));
  console.log('✅ Memory tables ready');
}

async function getMemoryContext(sessionId) {
  if (!pool || !sessionId) return '';
  try {
    const [profile, memories, history] = await Promise.all([
      pool.query('SELECT * FROM user_profiles_v2 WHERE session_id=$1', [sessionId]).catch(() => ({rows:[]})),
      pool.query('SELECT memory_type, content, importance FROM user_memory WHERE session_id=$1 ORDER BY importance DESC, created_at DESC LIMIT 8', [sessionId]).catch(() => ({rows:[]})),
      pool.query('SELECT summary, created_at FROM conversation_summaries WHERE session_id=$1 ORDER BY created_at DESC LIMIT 3', [sessionId]).catch(() => ({rows:[]})),
    ]);
    let ctx = '';
    const p = profile.rows[0];
    if (p) {
      const parts = [];
      if (p.name) parts.push(`Name: ${p.name}`);
      if (p.location) parts.push(`Location: ${p.location}`);
      if (p.occupation) parts.push(`Occupation: ${p.occupation}`);
      if (p.expertise_level && p.expertise_level !== 'intermediate') parts.push(`Expertise: ${p.expertise_level}`);
      if (p.interests?.length) parts.push(`Interests: ${p.interests.join(', ')}`);
      if (p.total_conversations > 0) parts.push(`Previous sessions: ${p.total_conversations}`);
      if (parts.length) ctx += `[USER PROFILE] ${parts.join(' | ')}\n`;
    }
    if (memories.rows.length) {
      ctx += '[MEMORY] ' + memories.rows.map(m => m.content).join(' | ') + '\n';
    }
    if (history.rows.length) {
      ctx += '[HISTORY] ' + history.rows.map(h => h.summary.slice(0, 120)).join(' | ') + '\n';
    }
    return ctx;
  } catch { return ''; }
}

async function saveMemoryBackground(sessionId, userMessage, aiResponse) {
  if (!pool || !sessionId || Math.random() > 0.3) return; // Save 30% of time
  setImmediate(async () => {
    try {
      // Extract name if mentioned
      const nameMatch = userMessage.match(/(?:my name is|I am|I'm|call me) ([A-Z][a-z]+)/i);
      if (nameMatch) {
        await pool.query(`INSERT INTO user_profiles_v2 (session_id, name, last_seen) VALUES ($1,$2,NOW())
          ON CONFLICT (session_id) DO UPDATE SET name=$2, last_seen=NOW()`,
          [sessionId, nameMatch[1]]).catch(() => {});
      }
      // Increment message count
      await pool.query(`INSERT INTO user_profiles_v2 (session_id, total_messages, last_seen) VALUES ($1,1,NOW())
        ON CONFLICT (session_id) DO UPDATE SET total_messages=user_profiles_v2.total_messages+1, last_seen=NOW()`,
        [sessionId]).catch(() => {});
      // Save interesting facts
      const factWords = ['works', 'building', 'studying', 'lives', 'owns', 'runs', 'loves', 'hates', 'wants'];
      if (factWords.some(w => userMessage.toLowerCase().includes(w)) && userMessage.length > 20) {
        await pool.query('INSERT INTO user_memory (session_id, memory_type, content, importance) VALUES ($1,$2,$3,$4)',
          [sessionId, 'user_fact', userMessage.slice(0, 200), 6]).catch(() => {});
      }
    } catch { /* non-fatal */ }
  });
}

// ═══════════════════════════════════════════════════════════════
// ZEARN CURIOSITY ENGINE — Web Roaming (Documents 25 & the Roonet idea)
// ZEARN autonomously explores the internet and builds knowledge
// ═══════════════════════════════════════════════════════════════

const curiosityState = {
  queue: [
    "What are the latest AI breakthroughs in 2026?",
    "How is Uganda's tech ecosystem growing?",
    "What new programming languages are emerging?",
    "How does quantum computing affect cryptography?",
    "What are the best practices for building autonomous AI agents?",
    "How is East Africa's fintech landscape changing?",
    "What are the newest developments in neuromorphic computing?",
    "How can AI help solve African agricultural challenges?",
    "What are the latest advances in natural language processing?",
    "How do distributed systems handle consistency at scale?",
  ],
  isRunning: false,
  totalCycles: 0,
  totalFactsLearned: 0,
  lastTopic: null,
  topicsLearned: [],
};

async function runCuriosityLoop() {
  if (curiosityState.isRunning || curiosityState.queue.length === 0 || !pool) return;
  curiosityState.isRunning = true;
  
  const question = curiosityState.queue.shift();
  curiosityState.totalCycles++;
  console.log(`\n🌐 [Web Roam #${curiosityState.totalCycles}] Exploring: "${question.slice(0, 60)}"`);

  try {
    // Search Wikipedia first
    let sourceText = '';
    const searchTerm = question.replace(/[?!]/g, '').slice(0, 80);
    try {
      const wikiRes = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(searchTerm)}`,
        { headers: { 'User-Agent': 'ZearnAI/4.0 (Mugumya Zeal Uganda)' }, signal: AbortSignal.timeout(8000) }
      );
      if (wikiRes.ok) { const wd = await wikiRes.json(); sourceText = wd.extract || ''; }
    } catch {}

    // DuckDuckGo fallback
    if (sourceText.length < 50) {
      try {
        const ddgRes = await fetch(
          `https://api.duckduckgo.com/?q=${encodeURIComponent(question)}&format=json&no_html=1`,
          { headers: { 'User-Agent': 'ZearnAI/4.0' }, signal: AbortSignal.timeout(8000) }
        );
        if (ddgRes.ok) {
          const dd = await ddgRes.json();
          sourceText = dd.AbstractText || (dd.RelatedTopics || []).slice(0,3).map(t => t.Text || '').join(' ');
        }
      } catch {}
    }

    if (sourceText.length < 30) { curiosityState.isRunning = false; return; }

    // Extract facts with AI
    const aiResultObj = await callAI(
      [{ role: 'user', content: `Question: "${question}"\n\nText: ${sourceText.slice(0, 2000)}` }],
      'Extract 4-6 specific useful facts from this text. Return ONLY a JSON array: [{"fact":"...","category":"ai|uganda-tech|science|code-patterns|business|general","confidence":0.85}]. Return ONLY valid JSON.'
    );

    // Parse and save facts
    let saved = 0;
    try {
      const match = aiResult.match(/\[.*?\]/s);
      if (match) {
        const facts = JSON.parse(match[0]);
        for (const f of facts) {
          if (f?.fact && f.fact.length > 20) {
            await pool.query(
              'INSERT INTO knowledge_base (fact, category, confidence, source) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
              [f.fact.slice(0, 500), f.category || 'curiosity', f.confidence || 0.8, `web-roam: ${question.slice(0,60)}`]
            ).catch(() => {});
            saved++;
          }
        }
      }
    } catch {}

    curiosityState.totalFactsLearned += saved;
    curiosityState.lastTopic = question;
    if (!curiosityState.topicsLearned.includes(question)) curiosityState.topicsLearned.push(question);
    if (curiosityState.topicsLearned.length > 100) curiosityState.topicsLearned = curiosityState.topicsLearned.slice(-80);

    console.log(`✅ [Web Roam] "${question.slice(0,40)}" → +${saved} facts (total: ${curiosityState.totalFactsLearned})`);

    // Generate follow-up curiosity questions
    if (saved > 0) {
      try {
        const followUpRaw = await callAI(
          [{ role: 'user', content: `We just learned about: "${question}"\nFacts: ${sourceText.slice(0, 500)}` }],
          'Generate 2 follow-up curious questions based on what was just learned. Return ONLY JSON array of 2 question strings: ["question 1", "question 2"]'
        );
        const qMatch = followUp.match(/\[.*?\]/s);
        if (qMatch) {
          const newQ = JSON.parse(qMatch[0]);
          newQ.forEach(q => { if (typeof q === 'string' && !curiosityState.queue.includes(q)) curiosityState.queue.push(q); });
          if (curiosityState.queue.length > 50) curiosityState.queue = curiosityState.queue.slice(-40);
        }
      } catch {}
    }

    // Re-seed if running low
    if (curiosityState.queue.length < 5) {
      const seedTopics = GENESIS_RESEARCH_TOPICS.sort(() => Math.random() - 0.5).slice(0, 10);
      seedTopics.forEach(t => { if (!curiosityState.queue.includes(t)) curiosityState.queue.push(t); });
    }

  } catch (e) { console.error('[Web Roam] Error:', e.message); }
  
  curiosityState.isRunning = false;
}

// ═══════════════════════════════════════════════════════════════
// SYSTEM WATCHER — Monitors ZEARN health proactively
// Flags errors BEFORE users experience them
// ═══════════════════════════════════════════════════════════════

const watcherState = {
  alerts: [],
  lastCheck: null,
  checks: 0,
  errors: 0,
};

async function runSystemWatcher() {
  watcherState.lastCheck = new Date().toISOString();
  watcherState.checks++;
  
  const alerts = [];
  
  try {
    // Check DB connectivity
    if (pool) {
      await pool.query('SELECT 1').catch(() => alerts.push({ level: 'CRITICAL', msg: 'Database connection failed' }));
    } else {
      alerts.push({ level: 'CRITICAL', msg: 'Database pool not initialized' });
    }

    // Check memory usage
    const memUsage = process.memoryUsage();
    const heapMB = Math.round(memUsage.heapUsed / 1024 / 1024);
    if (heapMB > 400) alerts.push({ level: 'WARN', msg: `High memory: ${heapMB}MB heap used` });

    // Check AI providers
    if (!process.env.GROQ_API_KEY_1 && !process.env.GROQ_API_KEY) {
      alerts.push({ level: 'WARN', msg: 'No Groq API key configured' });
    }

    // Check curiosity queue health
    if (curiosityState.queue.length === 0) {
      alerts.push({ level: 'INFO', msg: 'Curiosity queue empty - will reseed' });
      GENESIS_RESEARCH_TOPICS.slice(0, 10).forEach(t => curiosityState.queue.push(t));
    }

    // Log new alerts
    const newAlerts = alerts.filter(a => a.level !== 'INFO');
    if (newAlerts.length > 0) {
      watcherState.errors++;
      console.warn(`[WATCHER] ${newAlerts.length} alert(s):`);
      newAlerts.forEach(a => console.warn(`  [${a.level}] ${a.msg}`));
    }

    // Keep last 50 alerts
    watcherState.alerts = [...newAlerts, ...watcherState.alerts].slice(0, 50);

  } catch (e) { console.error('[WATCHER] Error:', e.message); }
}

// ── System watcher route ──────────────────────────────────────

// ═══════════════════════════════════════════════════════════════
// ORCHESTRATION ENGINE — multi-agent task routing
// Decides which agents to combine for complex requests
// ═══════════════════════════════════════════════════════════════

const ORCHESTRATION_PATTERNS = [
  { pattern: /business.{0,30}proposal|tender|contract|bid|rfp/i,          agents: ['memory','research','uganda','document'],      task: 'Business Proposal' },
  { pattern: /security.{0,20}review|audit.{0,20}code|pentest|vulnerab/i,  agents: ['code','security'],                            task: 'Security Audit' },
  { pattern: /start.{0,20}business|business.{0,20}plan|kampala.{0,20}business/i, agents: ['memory','research','uganda','calculator','document'], task: 'Business Planning' },
  { pattern: /build.{0,30}app|create.{0,30}system|develop.{0,30}web/i,    agents: ['research','planner','code','security'],       task: 'Full-Stack Build' },
  { pattern: /screenshot|look.{0,20}image|analyze.{0,20}camera|vision/i,  agents: ['vision','code','security'],                   task: 'Visual Analysis' },
  { pattern: /learning.{0,20}plan|study.{0,20}plan|curriculum|roadmap/i,  agents: ['memory','research','planner','document'],     task: 'Learning Plan' },
  { pattern: /help.{0,20}decide|compare|which.{0,20}better|should.{0,20}i/i, agents: ['memory','research','planner'],             task: 'Decision Support' },
  { pattern: /debug|fix.{0,20}bug|error.{0,20}in.{0,20}my|not.{0,20}working/i, agents: ['code','security'],                     task: 'Debug & Fix' },
  { pattern: /mtn.{0,20}momo|airtel.{0,20}money|mobile.{0,20}money|ussd/i, agents: ['uganda','calculator','research'],            task: 'Africa Fintech' },
  { pattern: /research.{0,20}report|write.{0,20}report|comprehensive.{0,20}analysis/i, agents: ['research','document'],           task: 'Research Report' },
];

const AGENT_SYSTEM_PROMPTS = {
  memory:     'You have deep knowledge of this user's history, context, and goals. Apply personal context throughout.',
  research:   'Research all relevant facts, data, and best practices. Be comprehensive and specific.',
  uganda:     'Apply Uganda/East Africa context: URA tax rules, MTN MoMo, Airtel Money, Kampala districts, local regulations.',
  document:   'Structure the output as a professional document: headers, sections, actionable items, clear formatting.',
  calculator: 'Include financial projections, cost breakdowns, ROI calculations, and concrete numbers.',
  code:       'Write complete, production-ready code with all imports, error handling, and TypeScript types.',
  security:   'Check for OWASP Top 10 vulnerabilities, SQL injection, XSS, auth flaws, and hardcoded secrets.',
  planner:    'Create step-by-step action plans with timelines, milestones, and resource requirements.',
  vision:     'Analyze images, camera feeds, or visual data with detail and precision.',
  chat:       'Be conversational, warm, and direct. Answer in plain language.',
};

function needsOrchestration(message) {
  return ORCHESTRATION_PATTERNS.some(p => p.pattern.test(message));
}

function getOrchestrationInfo(message) {
  const match = ORCHESTRATION_PATTERNS.find(p => p.pattern.test(message));
  if (!match) return { agentIds: ['chat'], taskName: 'General', systemAddition: '' };
  const addition = match.agents.map(a => AGENT_SYSTEM_PROMPTS[a] || '').filter(Boolean).join('\n');
  return { agentIds: match.agents, taskName: match.task, systemAddition: addition ? '\n\n[MULTI-AGENT TASK: ' + match.task + ']\n' + addition : '' };
}


async function boot() {
  console.log('\n╔═══════════════════════════════════════════════╗');
  console.log('║   ZEARN AI v9.1 — Project Genesis              ║');
  console.log('║   Built by Mugumya Zeal, Kampala Uganda 🇺🇬    ║');
  console.log('╚═══════════════════════════════════════════════╝\n');

  if (DB_URL) {
    try {
      await pool.query('SELECT 1');
      console.log('✅ Database connected');
      await runMigrations();
    } catch (e) {
      console.error('❌ Database failed:', e.message);
      console.error('   → Go to Supabase → Settings → Database → Connection Pooling → copy Transaction pooler URL (port 6543)');
      console.error('   → Update DATABASE_URL in Render with that pooler URL');
      process.exit(1);
    }
  } else {
    console.log('⚠️  No DATABASE_URL set — running without database');
  }

  await ensureOfficeDir();
  console.log('✅ Office Suite ready');

  // Start scheduler (checks every 5 minutes)
  setInterval(runSchedulerTick, 5 * 60 * 1000);
  setTimeout(runSchedulerTick, 15000);
  console.log('✅ Scheduler started');

  // Cleanup old files every hour
  setInterval(async () => {
    for (const dir of [OFFICE_DIR, '/tmp/zearn_builds']) {
      try {
        const files = await fs.readdir(dir);
        const cutoff = Date.now() - 3600000;
        for (const f of files) {
          try {
            const s = await fs.stat(path.join(dir, f));
            if (s.mtimeMs < cutoff) await fs.unlink(path.join(dir, f));
          } catch {}
        }
      } catch {}
    }
  }, 3600000);

  console.log(`\n✅ ZEARN AI v9.1 — Project Genesis online — ${GROQ_KEYS.length} Groq + ${GEMINI_KEYS.length} Gemini providers\n`);

  // ── Autonomous Research: runs every 30 minutes ────────────────
  async function runAutonomousResearch() {
    if (!pool) return;
    const topic = GENESIS_RESEARCH_TOPICS[Math.floor(Math.random() * GENESIS_RESEARCH_TOPICS.length)];
    try {
      let fact = '';
      const wikiR = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`, {signal: AbortSignal.timeout(8000)});
      if (wikiR.ok) {
        const wd = await wikiR.json();
        if (wd.extract) fact = `${topic}: ${wd.extract.slice(0, 500)}`;
      }
      if (!fact) {
        const ddgR = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(topic)}&format=json&no_html=1`, {signal: AbortSignal.timeout(6000)});
        if (ddgR.ok) {
          const dd = await ddgR.json();
          const abstract = dd.AbstractText || dd.Answer || '';
          if (abstract) fact = `${topic}: ${abstract.slice(0, 500)}`;
        }
      }
      if (fact) {
        await pool.query(
          'INSERT INTO knowledge_base (fact, category, confidence, source) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING',
          [fact, 'autonomous-research', 0.85, 'wikipedia-auto']
        ).catch(() => {}).catch(() => {});
        console.log(`📚 Learned: ${topic.slice(0, 40)}...`);
      }
    } catch { /* silent */ }
  }
  setInterval(runAutonomousResearch, 30 * 60 * 1000);
  setTimeout(runAutonomousResearch, 45000); // First run 45s after boot
  console.log('✅ Autonomous research started (every 30 minutes)');

  // Memory system setup
  await setupMemoryTables().catch(e => console.error('[Memory] Setup failed (non-fatal):', e.message));

  // System watcher - runs every 5 minutes, proactively flags issues
  setInterval(runSystemWatcher, 5 * 60 * 1000);
  setTimeout(runSystemWatcher, 10000); // First check 10s after boot
  console.log('✅ System watcher active (checks every 5 minutes)');

  // Web Roaming Curiosity Loop - ZEARN explores the internet autonomously
  setTimeout(runCuriosityLoop, 90 * 1000);         // First roam 90s after boot
  setInterval(runCuriosityLoop, 20 * 60 * 1000);   // Then every 20 minutes
  console.log('✅ Web roaming active (explores internet every 20 minutes)');
}

boot().then(() => {
  app.listen(PORT, () => console.log(`🚀 Listening on port ${PORT}\n`));
}).catch(e => {
  console.error('Boot failed:', e.message);
  process.exit(1);
});

// ═══════════════════════════════════════════════════════════════
// v9.0 — AGENT LOOP, TOOLS, SANDBOX, OVERSIGHT, DEEPFAKE
// Inline implementation — no external module imports needed
// ═══════════════════════════════════════════════════════════════

// ── OUTPUT STYLES ──────────────────────────────────────────────
const OUTPUT_STYLES = {
  default: { name:'Auto', addition:'' },
  terse:   { name:'Terse', addition:'\n\n[OUTPUT: TERSE] Code ONLY. No preamble, no prose, no explanation. If asked a question: one sentence max. Output code block only, nothing before or after.' },
  verbose: { name:'Verbose', addition:'\n\n[OUTPUT: VERBOSE] Give thorough comprehensive responses. For code: explain every significant line. Include edge cases, alternatives, why this approach. Include examples and sample output.' },
  docs:    { name:'Docs', addition:'\n\n[OUTPUT: DOCUMENTATION] Format as professional developer docs. Use headers, tables, code examples with language tags. Include: overview, parameters, examples, return values, error cases.' },
  chat:    { name:'Chat', addition:'\n\n[OUTPUT: CHAT] Keep conversational and concise. Max 3 paragraphs. Simple language. Direct and friendly.' },
};
function getStyleAddition(style) { return OUTPUT_STYLES[style]?.addition || ''; }

// ── OVERSIGHT / APPROVAL GATE ──────────────────────────────────
const oversightQueue = new Map(); // requestId → { action, riskLevel, userId, status }
const RISKY_PATTERNS = [/\brm\s+-rf?\b/i, /\bformat\b/i, /\bdrop\s+(table|database)\b/i,
  /\bdelete\s+all\b/i, /\bsend\s+(email|message)\s+to\s+all\b/i,
  /\bdeploy\s+to\s+production\b/i, /\bpush\s+to\s+main\b/i, /\btruncate\b/i];

function checkRisky(action) {
  return RISKY_PATTERNS.some(p => p.test(action));
}
function createOversightRequest(action, riskLevel, userId) {
  const id = 'oversight_' + crypto.randomUUID().replace(/-/g,'').slice(0,12);
  oversightQueue.set(id, { id, action, riskLevel, userId, status:'pending', created_at: new Date().toISOString() });
  return { approved:false, requestId:id,
    message:`⚠️ **Approval Required**\n\nZEARN wants to: **${action}**\n\nRisk level: **${riskLevel}**\n\nReply \`approve ${id}\` to continue or \`deny ${id}\` to cancel.`
  };
}
function processOversight(requestId, decision, userId) {
  const req = oversightQueue.get(requestId);
  if (!req) return { error:'Request not found' };
  req.status = decision;
  oversightQueue.set(requestId, req);
  return { approved: decision === 'approve', requestId };
}

// ── SANDBOX ────────────────────────────────────────────────────
async function sandboxRun(code, language = 'javascript') {
  const { exec } = await import('child_process');
  const { promisify } = await import('util');
  const execAsync = promisify(exec);
  await fs.mkdir('/tmp/zearn_sandbox', { recursive:true });
  const ext = { javascript:'js', python:'py', bash:'sh' }[language] || 'js';
  const file = `/tmp/zearn_sandbox/run_${Date.now()}.${ext}`;
  await fs.writeFile(file, code);
  const runners = { javascript:`node ${file}`, python:`python3 ${file}`, bash:`bash ${file}` };
  try {
    const { stdout, stderr } = await execAsync(runners[language] || `node ${file}`, { timeout:15000, cwd:'/tmp/zearn_sandbox' });
    await fs.unlink(file).catch(()=>{});
    return { stdout: stdout.slice(0,5000), stderr: stderr.slice(0,1000), success:true, language };
  } catch(err) {
    await fs.unlink(file).catch(()=>{});
    return { error:err.message, stdout:err.stdout||'', stderr:err.stderr||'', success:false };
  }
}
function sandboxLint(code) {
  const issues = [];
  if (code.includes('var ')) issues.push({ rule:'no-var', message:'Use const/let instead of var' });
  if ((code.match(/console\.log/g)||[]).length > 3) issues.push({ rule:'no-console', message:'Too many console.log statements (>3)' });
  if (!code.includes('try') && code.includes('await')) issues.push({ rule:'require-try-catch', message:'Async calls should use try/catch' });
  if (code.includes('== ') && !code.includes('=== ')) issues.push({ rule:'eqeqeq', message:'Use === instead of ==' });
  return { issues, clean: issues.length===0, score: Math.max(0,10-issues.length) };
}
function sandboxDiff(original, modified, filename='file.js') {
  const a = original.split('\n'), b = modified.split('\n');
  const diff = [];
  const max = Math.max(a.length, b.length);
  for (let i=0; i<max; i++) {
    if (a[i] !== b[i]) {
      if (a[i] !== undefined) diff.push(`- ${a[i]}`);
      if (b[i] !== undefined) diff.push(`+ ${b[i]}`);
    }
  }
  return { filename, additions: diff.filter(l=>l.startsWith('+')).length,
    deletions: diff.filter(l=>l.startsWith('-')).length, diff: diff.join('\n') };
}

// ── DEEPFAKE DETECTION ─────────────────────────────────────────
async function detectDeepfake(imageBase64, mimeType='image/jpeg') {
  const signals = [];
  let score = 0.3; // start conservative

  // Layer 1: pixel analysis
  try {
    const sharp = (await import('sharp')).default;
    const buf = Buffer.from(imageBase64, 'base64');
    const img = sharp(buf);
    const { channels } = await img.stats();
    const meta = await img.metadata();

    const rStd = channels[0]?.std||0, gStd = channels[1]?.std||0, bStd = channels[2]?.std||0;
    const imbalance = Math.abs(rStd-gStd) + Math.abs(gStd-bStd);
    if (imbalance > 15) { signals.push({ type:'pixel_artifact', detail:'Uneven RGB channel distribution detected', weight:0.2 }); score += 0.1; }

    const edgeBuf = await img.greyscale()
      .convolve({ width:3,height:3,scale:1,offset:0,kernel:[-1,-1,-1,-1,8,-1,-1,-1,-1] })
      .raw().toBuffer();
    const edgeMean = edgeBuf.reduce((s,v)=>s+v,0)/edgeBuf.length;
    const edgeStd = Math.sqrt(edgeBuf.reduce((s,v)=>s+Math.pow(v-edgeMean,2),0)/edgeBuf.length);
    if (edgeStd < 8 && (meta.width||0) > 200) {
      signals.push({ type:'edge_uniformity', detail:'Suspiciously uniform edge patterns (AI generation signal)', weight:0.25 });
      score += 0.15;
    }
  } catch {}

  // Layer 2: Vision AI
  try {
    for (const key of GROQ_KEYS.filter(k=>!isCooled(k))) {
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method:'POST',
        headers:{ 'Content-Type':'application/json', 'Authorization':`Bearer ${key}` },
        body: JSON.stringify({
          model:'llama-3.2-11b-vision-preview',
          messages:[{ role:'user', content:[
            { type:'image_url', image_url:{ url:`data:${mimeType};base64,${imageBase64}` }},
            { type:'text', text:'Analyse this image for deepfake signals. Reply ONLY with JSON: {"is_likely_fake":true/false,"confidence":0.0-1.0,"facial_signals":["list"],"eye_analysis":"normal|suspicious","skin_texture":"natural|synthetic","lighting_consistency":"consistent|inconsistent","overall_assessment":"real|likely_real|uncertain|likely_fake|fake"}' }
          ]}],
          max_tokens:300,
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) continue;
      const d = await r.json();
      const txt = d.choices?.[0]?.message?.content || '';
      try {
        const parsed = JSON.parse(txt.replace(/```json|```/g,'').trim());
        if (parsed.is_likely_fake) {
          score = Math.max(score, parsed.confidence||0.7);
          (parsed.facial_signals||[]).forEach(s => signals.push({ type:'facial_anomaly', detail:s, weight:0.3 }));
        } else {
          score = Math.min(score, 1-(parsed.confidence||0.7));
        }
        const verdict = score>0.7?'DEEPFAKE':score>0.4?'SUSPICIOUS':'LIKELY_REAL';
        return {
          verdict, confidence_score: Math.round(score*100)/100,
          confidence_percent: Math.round(score*100)+'%', signals,
          ai_analysis: parsed,
          recommendation: score>0.7?'High probability of AI manipulation. Do not use as evidence.':
            score>0.4?'Suspicious signals detected. Verify with additional sources.':
            'No strong manipulation signals detected.',
          analysed_at: new Date().toISOString()
        };
      } catch {}
      break;
    }
  } catch {}

  const verdict = score>0.7?'DEEPFAKE':score>0.4?'SUSPICIOUS':'LIKELY_REAL';
  return { verdict, confidence_score:Math.round(score*100)/100, confidence_percent:Math.round(score*100)+'%',
    signals, recommendation:'Analysis complete based on pixel signals only.', analysed_at:new Date().toISOString() };
}

// ── AGENT LOOP ─────────────────────────────────────────────────
async function analyseIntent(message) {
  try {
    const r = await callAI(
      [{ role:'user', content:`Analyse: "${message.slice(0,300)}"` }],
      `Classify this request. Reply ONLY with JSON:
{"goal":"one sentence goal","task_type":"single_step|multi_step|agentic","requires_tools":false,"tool_hints":[],"risk_level":"low|medium|high","complexity":"simple|moderate|complex","estimated_steps":1}
tool_hints from: web_search,code_execute,file_write,database_query,api_call,shell_command
risk_level HIGH = delete/deploy/send to all/overwrite production`,
      250
    );
    return JSON.parse(r.replace(/```json|```/g,'').trim());
  } catch {
    return { goal:message, task_type:'single_step', requires_tools:false, tool_hints:[], risk_level:'low', complexity:'simple', estimated_steps:1 };
  }
}

async function executeAgentTool(toolName, params, userId) {
  const BLOCKED_SHELL = [/rm\s+-rf\s+\//,/mkfs/,/dd\s+if=/,/:\s*\{.*\}/];
  switch(toolName) {
    case 'web_search': {
      try {
        const r = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(params.query||'')}&format=json&no_html=1`, { signal:AbortSignal.timeout(6000) });
        const d = await r.json();
        const results = (d.RelatedTopics||[]).slice(0,5).map(t=>({ title:t.Text?.slice(0,80)||'', snippet:t.Text||'' })).filter(r=>r.title);
        return { query:params.query, results, count:results.length };
      } catch(e) { return { error:e.message }; }
    }
    case 'code_execute': return await sandboxRun(params.code||'', params.language||'javascript');
    case 'file_write': {
      await fs.mkdir('/tmp/zearn_workspace', { recursive:true });
      const p = path.join('/tmp/zearn_workspace', path.basename(params.filename||'output.txt'));
      await fs.writeFile(p, params.content||'');
      return { success:true, filename:params.filename, bytes:params.content?.length||0, path:p };
    }
    case 'database_query': return await getRAGContext(params.query||'');
    case 'api_call': {
      const r = await fetch(params.url, { method:params.method||'GET',
        headers:{ 'Content-Type':'application/json', ...(params.headers||{}) },
        body: params.body ? JSON.stringify(params.body) : undefined,
        signal:AbortSignal.timeout(10000) });
      const txt = await r.text();
      let data; try { data=JSON.parse(txt); } catch { data=txt; }
      return { url:params.url, status:r.status, ok:r.ok, data };
    }
    case 'shell_command': {
      if (BLOCKED_SHELL.some(p=>p.test(params.command||''))) return { error:'Command blocked by safety policy' };
      if (checkRisky(params.command||'')) return { error:'High-risk command requires approval via oversight' };
      return await sandboxRun(params.command||'', 'bash');
    }
    default: return { error:`Unknown tool: ${toolName}` };
  }
}

async function runAgentLoop(message, systemPrompt, userId, onStep) {
  const intent = await analyseIntent(message);
  onStep({ type:'intent', data:intent });

  // High risk → request approval
  if (intent.risk_level === 'high' || checkRisky(message)) {
    const oversight = createOversightRequest(intent.goal, intent.risk_level, userId);
    return { needsApproval:true, oversight, result:oversight.message };
  }

  // Simple → skip loop
  if (intent.task_type === 'single_step' && !intent.requires_tools) {
    return { useDirectAI:true, intent };
  }

  onStep({ type:'tools_selected', data: intent.tool_hints });
  const steps = [];
  let msgs = [{ role:'user', content:message }];
  let finalResult = '';
  let iter = 0;

  while(iter < 6) {
    iter++;
    const tools_ctx = intent.tool_hints.length ?
      `\n\n[TOOLS AVAILABLE]: ${intent.tool_hints.join(', ')}\nTo call a tool respond with: TOOL_CALL: {"tool":"name","params":{}}\nOtherwise respond normally.` : '';

    const resp = await callAI(msgs, systemPrompt + tools_ctx, 2000);
    const toolMatch = resp.match(/TOOL_CALL:\s*(\{[\s\S]*?\})/m);

    if (!toolMatch) { finalResult = resp; break; }

    let toolCall; try { toolCall = JSON.parse(toolMatch[1]); } catch { finalResult = resp; break; }

    onStep({ type:'tool_call', data:{ tool:toolCall.tool }});
    const result = await executeAgentTool(toolCall.tool, toolCall.params||{}, userId);
    steps.push({ iter, tool:toolCall.tool, result:JSON.stringify(result).slice(0,300) });
    onStep({ type:'tool_result', data:{ tool:toolCall.tool, result }});

    msgs = [...msgs, { role:'assistant', content:resp },
      { role:'user', content:`Tool ${toolCall.tool} result:\n${JSON.stringify(result)}\n\nContinue.` }];
  }

  // Validate output score
  let score = 7;
  try {
    const val = await callAI(
      [{ role:'user', content:`Goal: ${intent.goal}\nOutput: ${finalResult.slice(0,400)}` }],
      `Score this AI output 1-10. Reply ONLY with JSON: {"score":8,"completeness":"complete|partial"}`, 80
    );
    const vp = JSON.parse(val.replace(/```json|```/g,'').trim());
    score = vp.score || 7;
    onStep({ type:'validation', data:{ score }});
  } catch {}

  return { result:finalResult, intent, steps, score, iterations:iter };
}

// ── PROJECT CONFIG (ZEARN.md) ──────────────────────────────────
function parseZearnMd(content) {
  const cfg = { stack:[], conventions:[], rules:[], testFramework:null, deployTarget:null, commands:{} };
  let section = null;
  for (const line of content.split('\n')) {
    const t = line.trim();
    if (t.startsWith('## ')) { section = t.slice(3).toLowerCase(); continue; }
    if (section==='stack' && t.startsWith('-')) cfg.stack.push(t.slice(1).trim());
    else if (section==='conventions' && t.startsWith('-')) cfg.conventions.push(t.slice(1).trim());
    else if (section==='rules' && t.startsWith('-')) cfg.rules.push(t.slice(1).trim());
    if (t.toLowerCase().includes('test framework:')) cfg.testFramework = t.split(':')[1]?.trim();
    if (t.toLowerCase().includes('deploy:')) cfg.deployTarget = t.split(':')[1]?.trim();
  }
  return cfg;
}

// ═══════════════════════════════════════════════════════════════
// v9.0 ROUTES
// ═══════════════════════════════════════════════════════════════

// ── Agent Loop ─────────────────────────────────────────────────
app.post('/agent', authMiddleware, async (req, res) => {
  res.setHeader('Content-Type','text/event-stream');
  res.setHeader('Cache-Control','no-cache');
  res.setHeader('Connection','keep-alive');
  res.setHeader('X-Accel-Buffering','no');
  res.flushHeaders();
  const hb = setInterval(()=>{ if(!res.writableEnded) res.write(': hb\n\n'); },15000);
  req.on('close',()=>clearInterval(hb));

  const { message, outputStyle='default' } = req.body;
  if (!message) { res.write('data: [DONE]\n\n'); clearInterval(hb); return res.end(); }

  // Check approval command
  const approvalMatch = message.match(/^(approve|deny)\s+(oversight_\w+)/i);
  if (approvalMatch) {
    const result = processOversight(approvalMatch[2], approvalMatch[1].toLowerCase(), req.userId);
    res.write(`data: ${JSON.stringify({ text: result.approved ? '✅ Approved. Proceeding...' : '❌ Denied. Action cancelled.' })}\n\n`);
    res.write('data: [DONE]\n\n');
    clearInterval(hb);
    return res.end();
  }

  const stylePfx = getStyleAddition(outputStyle);
  const systemPrompt = buildSuperPrompt(classifyIntent(message)) + stylePfx;

  const result = await runAgentLoop(message, systemPrompt, req.userId, (step) => {
    res.write(`data: ${JSON.stringify({ step_type:step.type, step_data:step.data })}\n\n`);
  });

  if (result.needsApproval) {
    res.write(`data: ${JSON.stringify({ text:result.result, needs_approval:true, pending_action:{ goal:result.oversight.requestId } })}\n\n`);
    res.write('data: [DONE]\n\n');
    clearInterval(hb); return res.end();
  }

  if (result.useDirectAI) {
    // Fall through to normal streaming
    const msgs = [{ role:'user', content:message }];
    await streamAI(msgs, systemPrompt, res);
    res.write('data: [DONE]\n\n');
    clearInterval(hb); return res.end();
  }

  // Stream result
  const chunks = (result.result||'').match(/.{1,50}/g)||[result.result||''];
  for (const chunk of chunks) {
    res.write(`data: ${JSON.stringify({ text:chunk })}\n\n`);
    await new Promise(r=>setTimeout(r,5));
  }
  res.write(`data: ${JSON.stringify({ agent_summary:{ iterations:result.iterations, validation_score:result.score, tools_used:result.steps?.map(s=>s.tool)||[] }})}\n\n`);
  res.write('data: [DONE]\n\n');
  clearInterval(hb); res.end();
});

app.post('/agent/analyse', async (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ error:'message required' });
  const intent = await analyseIntent(message);
  res.json({ intent });
});

app.get('/agent/tools', (req, res) => {
  res.json({ tools:[
    { name:'web_search',    description:'Search the web via DuckDuckGo', risk:'low' },
    { name:'code_execute',  description:'Run JavaScript/Python/Bash in sandbox', risk:'low' },
    { name:'file_write',    description:'Write a file to workspace', risk:'low' },
    { name:'database_query',description:'Search ZEARN knowledge base', risk:'low' },
    { name:'api_call',      description:'HTTP call to any endpoint', risk:'medium' },
    { name:'shell_command', description:'Run shell command (high risk)', risk:'high' },
  ]});
});

// ── Oversight ──────────────────────────────────────────────────
app.get('/oversight/pending', authMiddleware, (req, res) => {
  const pending = [...oversightQueue.values()].filter(r=>r.userId===req.userId&&r.status==='pending');
  res.json({ pending });
});
app.post('/oversight/:id/:decision', authMiddleware, (req, res) => {
  const { id, decision } = req.params;
  if (!['approve','deny'].includes(decision)) return res.status(400).json({ error:'approve or deny only' });
  res.json(processOversight(id, decision, req.userId));
});

// ── Sandbox ────────────────────────────────────────────────────
app.post('/sandbox/run', async (req, res) => {
  const { code, language='javascript' } = req.body;
  if (!code) return res.status(400).json({ error:'code required' });
  res.json(await sandboxRun(code, language));
});
app.post('/sandbox/lint', (req, res) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ error:'code required' });
  res.json(sandboxLint(code));
});
app.post('/sandbox/diff', (req, res) => {
  const { original, modified, filename } = req.body;
  if (!original || !modified) return res.status(400).json({ error:'original and modified required' });
  res.json(sandboxDiff(original, modified, filename));
});

// ── Deepfake ───────────────────────────────────────────────────
app.post('/detect/deepfake', async (req, res) => {
  const { imageBase64, mimeType='image/jpeg' } = req.body;
  if (!imageBase64) return res.status(400).json({ error:'imageBase64 required' });
  try { res.json(await detectDeepfake(imageBase64, mimeType)); }
  catch(e) { res.status(500).json({ error:e.message }); }
});

// ── Project Config ─────────────────────────────────────────────
app.post('/project/config/parse', (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ error:'content required' });
  res.json({ config: parseZearnMd(content) });
});
app.post('/project/config/generate', (req, res) => {
  const { projectName='My Project', stack=[], deployTarget='Render', conventions=[] } = req.body;
  res.json({ config:`# ${projectName} — ZEARN AI Configuration\n\n## Stack\n${(stack.length?stack:['Node.js','Express','PostgreSQL']).map(s=>`- ${s}`).join('\n')}\n\n## Deploy\n${deployTarget}\n\n## Conventions\n- Use ES modules (import/export)\n- async/await for all async code\n- Try/catch on all risky operations\n${conventions.map(c=>`- ${c}`).join('\n')}\n\n## Rules\n- Never use var — only const and let\n- All functions need JSDoc comments\n- No hardcoded secrets — use process.env\n` });
});

// ── Output Styles ──────────────────────────────────────────────
app.get('/output-styles', (req, res) => res.json({ styles: OUTPUT_STYLES }));

  // ── Vision Ask — answer a question about a live camera frame ──────────
  app.post('/api/vision/ask', async (req, res) => {
    try {
      const { image, question, mode = 'general' } = req.body;
      if (!image || !question) return res.status(400).json({ error: 'image and question required' });
      const sid = req.headers['x-session-id'] || 'anonymous';
      const geminiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_1;
      if (!geminiKey) return res.status(500).json({ error: 'GEMINI_API_KEY not configured' });
      const https = await import('https');
      const bodyStr = JSON.stringify({
        contents: [{ parts: [
          { text: `You are ZEARN Vision AI. The user asks: "${question}". Analyze the image and answer directly, practically, and helpfully.` },
          { inline_data: { mime_type: 'image/jpeg', data: image } }
        ]}],
        generationConfig: { temperature: 0.5, maxOutputTokens: 1024 }
      });
      const answer = await new Promise((resolve, reject) => {
        const path = `/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`;
        const req2 = https.default.request(
          { hostname: 'generativelanguage.googleapis.com', path, method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(bodyStr) } },
          res2 => { let d=''; res2.on('data',c=>d+=c); res2.on('end',()=>{ try{const j=JSON.parse(d);resolve(j.candidates?.[0]?.content?.parts?.[0]?.text||'No answer')}catch(e){reject(e)} }); }
        );
        req2.on('error', reject);
        req2.setTimeout(25000, () => req2.destroy(new Error('Vision timeout')));
        req2.write(bodyStr); req2.end();
      });
      // Save as memory background
      setImmediate(async () => {
        try {
          if (pool) {
            await pool.query('INSERT INTO user_memory (session_id,memory_type,content,importance) VALUES ($1,$2,$3,$4)',
              [sid,'vision_query',`Vision query: "${question}" → ${answer.slice(0,100)}`,5]).catch(()=>{});
          }
        } catch {}
      });
      res.json({ answer, question, mode });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });


  // ── Notebook Teach — extract facts from uploaded document ─────────────
  app.post('/api/notebook/teach', async (req, res) => {
    try {
      const { content, sourceName = 'Document', sourceType = 'text' } = req.body;
      if (!content) return res.status(400).json({ error: 'No content provided' });
      const sid = req.headers['x-session-id'] || 'notebook';
      const extractPrompt = `Extract 8-15 high-quality, specific, reusable facts from this document.
Return ONLY valid JSON array: [{"fact":"specific fact","category":"science/tech/business/coding/uganda/general","confidence":0.9}]
Document "${sourceName}": ${content.slice(0, 6000)}`;
      const resultRaw = await callAI(
        [{ role: 'user', content: extractPrompt }],
        'Extract knowledge from documents. Return ONLY valid JSON array, no other text.'
      );
      let facts = [];
      try {
        const match = (typeof resultRaw === 'string' ? resultRaw : String(resultRaw)).match(/\[[\s\S]*\]/);
        if (match) facts = JSON.parse(match[0]).filter(f => f?.fact && f.fact.length > 20);
      } catch {}
      if (!facts.length) {
        facts = content.replace(/\n+/g,' ').split(/[.!?]+/).filter(s=>s.trim().length>40).slice(0,10)
          .map(s=>({fact:s.trim(),category:'notebook-upload',confidence:0.75}));
      }
      let added = 0;
      if (pool) {
        for (const fact of facts) {
          try {
            await pool.query('INSERT INTO knowledge (fact,source,confidence,category) VALUES ($1,$2,$3,$4)',
              [fact.fact, `notebook: ${sourceName}`, fact.confidence||0.85, fact.category||'notebook-upload']);
            added++;
          } catch {}
        }
        // Save memory of upload
        await pool.query('INSERT INTO user_memory (session_id,memory_type,content,importance) VALUES ($1,$2,$3,$4)',
          [sid,'document_uploaded',`Uploaded: "${sourceName}" — ${added} facts extracted`,7]).catch(()=>{});
      }
      res.json({ success: true, factsAdded: added, totalExtracted: facts.length, sourceName,
        preview: facts.slice(0,3).map(f=>f.fact.slice(0,80)) });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });



// 404 — must be last (after ALL routes including v9)
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
});

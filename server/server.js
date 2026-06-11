/**
 * ═══════════════════════════════════════════════════════════════
 * ZEARN AI v9.2 — Project Genesis — Complete Server
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 * GitHub: zealmugumya-creator
 * 7 AI providers · Memory · Web Roaming · Orchestration · Vision
 * ═══════════════════════════════════════════════════════════════
 */

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import pg from 'pg';
import { v4 as uuidv4 } from 'uuid';
import rateLimit from 'express-rate-limit';
import { callAI, getProviderStatus } from './aiProviders.js';
import { routeMessage } from './agentRouter.js';
import {
  ensureKnowledgeTable, loadKnowledgeFiles, runLearningCycle,
  retrieveRelevantKnowledge, getKnowledgeStats
} from './knowledgeLoader.js';
import {
  setupAuthTables, registerUser, loginUser, getMe, requireAuth
} from './auth.js';

dotenv.config();

// ── callAI response helper ────────────────────────────────────
async function ai(system, user, history = []) {
  const result = await callAI(system, user, history);
  return typeof result === 'string' ? result : (result?.response || result?.text || String(result || ''));
}



// ── Express setup ─────────────────────────────────────────────
const app = express();
const corsOptions = {
  origin: (origin, cb) => cb(null, true),
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization','X-Admin-Token','x-session-id','X-Session-Id'],
  exposedHeaders: ['x-session-id'],
  credentials: true,
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '50mb' }));

// ── Rate limiting ─────────────────────────────────────────────
const globalLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 300 });
app.use('/api/', globalLimiter);
const adminLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 50 });
const verifyAdmin = (req, res, next) => {
  const token = req.headers['x-admin-token'];
  if (token !== process.env.ADMIN_TOKEN && token !== process.env.ADMIN_KEY) {
    return res.status(403).json({ error: 'Unauthorized' });
  }
  next();
};

// ── Database ──────────────────────────────────────────────────
const { Pool } = pg;
let pool = null;
function getPool() {
  if (!pool) {
    try {
      pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.DATABASE_URL?.includes('localhost') ? false : { rejectUnauthorized: false },
        max: 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      });
    } catch (e) {
      console.error('Pool creation error:', e.message);
    }
  }
  return pool;
}

async function query(sql, params) {
  const p = getPool();
  if (!p) throw new Error('No database connection');
  return p.query(sql, params);
}

// ── DB migrations ─────────────────────────────────────────────
async function runMigrations() {
  const p = getPool();
  if (!p) return;
  await p.query(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT DEFAULT 'New conversation',
      session_id TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      agent TEXT,
      rating INTEGER,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS knowledge_base (
      id SERIAL PRIMARY KEY,
      fact TEXT NOT NULL UNIQUE,
      source TEXT DEFAULT 'manual',
      confidence REAL DEFAULT 1.0,
      category TEXT DEFAULT 'general',
      times_used INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS knowledge (
      id SERIAL PRIMARY KEY,
      fact TEXT NOT NULL UNIQUE,
      source TEXT DEFAULT 'manual',
      confidence REAL DEFAULT 1.0,
      category TEXT DEFAULT 'general',
      times_used INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS user_memory (
      id SERIAL PRIMARY KEY,
      session_id TEXT NOT NULL,
      memory_type TEXT NOT NULL,
      content TEXT NOT NULL,
      importance INTEGER DEFAULT 5,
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
      last_seen TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS conversation_summaries (
      id SERIAL PRIMARY KEY,
      session_id TEXT NOT NULL,
      summary TEXT NOT NULL,
      topics TEXT[],
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS curiosity_log (
      id SERIAL PRIMARY KEY,
      question TEXT NOT NULL,
      answer TEXT,
      facts_learned INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS learning_jobs (
      id SERIAL PRIMARY KEY,
      topic TEXT NOT NULL UNIQUE,
      status TEXT DEFAULT 'active',
      last_run TIMESTAMPTZ,
      facts_learned INTEGER DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_knowledge_fact ON knowledge(fact);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_knowledge_base_fact ON knowledge_base(fact);
    CREATE INDEX IF NOT EXISTS idx_knowledge_cat ON knowledge(category);
    CREATE INDEX IF NOT EXISTS idx_memory_session ON user_memory(session_id);
  `);
  await p.query('ALTER TABLE conversations ADD COLUMN IF NOT EXISTS session_id TEXT').catch(()=>{});
  console.log('✅ Migrations complete');
}

// ── RAG knowledge retrieval ───────────────────────────────────
async function getRAGContext(query_text, limit = 10) {
  if (!getPool()) return '';
  try {
    const stopwords = new Set(['what','this','that','with','from','have','they','will','your','about','which','when','were','there','their','then','than','more','also','into','just','like','some','would','could','should','does','been']);
    const words = query_text.toLowerCase()
      .replace(/[^a-z\s]/g,' ').split(/\s+/)
      .filter(w => w.length > 3 && !stopwords.has(w))
      .slice(0, 8);
    if (!words.length) return '';
    // Use PostgreSQL full-text search for better matching
    const searchQuery = words.join(' | ');
    let result = { rows: [] };
    try {
      result = await query(
        `SELECT fact, category, confidence FROM knowledge WHERE to_tsvector('english', fact) @@ to_tsquery('english', $1) ORDER BY confidence DESC LIMIT $2`,
        [searchQuery, limit]
      );
    } catch {
      // Fallback to ILIKE if full-text search fails
      const conditions = words.slice(0,5).map((_, i) => `fact ILIKE $${i+1}`).join(' OR ');
      const params = words.slice(0,5).map(w => `%${w}%`);
      result = await query(
        `SELECT fact, category, confidence FROM knowledge WHERE ${conditions} ORDER BY confidence DESC LIMIT $${params.length+1}`,
        [...params, limit]
      ).catch(() => ({ rows: [] }));
    }
    if (!result.rows.length) return '';
    const facts = result.rows.map(r => `[${r.category}] ${r.fact}`).join('\n');
    return `\n[KNOWLEDGE BASE FACTS:\n${facts}]\n`;
  } catch { return ''; }
}

// ── PERSONAL MEMORY SYSTEM ───────────────────────────────────
async function setupMemoryTables() {
  // Tables created in runMigrations above
  console.log('✅ Memory tables ready');
}

async function getMemoryContext(sessionId) {
  if (!getPool() || !sessionId) return '';
  try {
    const [profile, memories] = await Promise.all([
      query('SELECT * FROM user_profiles_v2 WHERE session_id=$1', [sessionId]).catch(()=>({rows:[]})),
      query('SELECT memory_type, content FROM user_memory WHERE session_id=$1 ORDER BY importance DESC, created_at DESC LIMIT 6', [sessionId]).catch(()=>({rows:[]})),
    ]);
    let ctx = '';
    const p = profile.rows[0];
    if (p) {
      const parts = [];
      if (p.name) parts.push(`Name: ${p.name}`);
      if (p.location) parts.push(`Location: ${p.location}`);
      if (p.occupation) parts.push(`Occupation: ${p.occupation}`);
      if (parts.length) ctx += `[USER: ${parts.join(' | ')}]\n`;
    }
    if (memories.rows.length) {
      ctx += '[MEMORY: ' + memories.rows.map(m => m.content).slice(0,4).join(' | ') + ']\n';
    }
    return ctx;
  } catch { return ''; }
}

async function saveMemoryBackground(sessionId, userMessage) {
  if (!getPool() || !sessionId) return;
  setImmediate(async () => {
    try {
      const nameMatch = userMessage.match(/(?:my name is|I am|call me) ([A-Z][a-z]+)/i);
      if (nameMatch) {
        await query(
          `INSERT INTO user_profiles_v2 (session_id, name, last_seen) VALUES ($1,$2,NOW())
           ON CONFLICT (session_id) DO UPDATE SET name=$2, last_seen=NOW()`,
          [sessionId, nameMatch[1]]
        ).catch(()=>{});
      }
      await query(
        `INSERT INTO user_profiles_v2 (session_id, total_messages, last_seen) VALUES ($1,1,NOW())
         ON CONFLICT (session_id) DO UPDATE SET total_messages=user_profiles_v2.total_messages+1, last_seen=NOW()`,
        [sessionId]
      ).catch(()=>{});
      const factWords = ['works','building','studying','lives','owns','runs','loves','wants','creating'];
      if (factWords.some(w => userMessage.toLowerCase().includes(w)) && userMessage.length > 20) {
        await query(
          'INSERT INTO user_memory (session_id,memory_type,content,importance) VALUES ($1,$2,$3,$4)',
          [sessionId, 'user_fact', userMessage.slice(0,200), 6]
        ).catch(()=>{});
      }
    } catch {}
  });
}

// ── CURIOSITY ENGINE / WEB ROAMING ───────────────────────────
const curiosityState = {
  queue: [
    "What are the latest AI breakthroughs in 2026?",
    "How is Uganda tech ecosystem growing?",
    "What new programming languages are emerging?",
    "How does quantum computing affect cryptography?",
    "What are best practices for building autonomous AI agents?",
    "How is East Africa fintech landscape changing?",
    "How can AI help solve African agricultural challenges?",
    "What are latest advances in natural language processing?",
    "How do distributed systems handle consistency at scale?",
    "What are recent developments in neuromorphic computing?",
  ],
  isRunning: false,
  totalCycles: 0,
  totalFactsLearned: 0,
  lastTopic: null,
  topicsLearned: [],
};

const GENESIS_RESEARCH_TOPICS = [
  'Uganda technology startups 2026','East Africa fintech mobile money',
  'artificial intelligence Africa','machine learning 2026 breakthroughs',
  'TypeScript best practices 2026','React performance optimization',
  'PostgreSQL optimization techniques','Node.js production deployment',
  'climate change solutions technology','CRISPR gene therapy 2026',
  'quantum computing applications','cybersecurity vulnerabilities 2026',
  'solar energy Uganda electrification','Makerere University research',
  'startup funding East Africa','entrepreneurship Kampala',
];

async function runCuriosityLoop() {
  if (curiosityState.isRunning || curiosityState.queue.length === 0) return;
  curiosityState.isRunning = true;
  const question = curiosityState.queue.shift();
  curiosityState.totalCycles++;
  console.log(`🌐 [Web Roam #${curiosityState.totalCycles}] "${question.slice(0,60)}"`);
  try {
    let sourceText = '';
    try {
      const searchTerm = question.replace(/[?!]/g,'').slice(0,80);
      const wikiRes = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(searchTerm)}`,
        { headers: { 'User-Agent': 'ZearnAI/4.0 (Mugumya Zeal Uganda)' }, signal: AbortSignal.timeout(8000) }
      );
      if (wikiRes.ok) { const wd = await wikiRes.json(); sourceText = wd.extract || ''; }
    } catch {}
    if (sourceText.length < 50) {
      try {
        const ddg = await fetch(
          `https://api.duckduckgo.com/?q=${encodeURIComponent(question)}&format=json&no_html=1`,
          { headers:{'User-Agent':'ZearnAI/4.0'}, signal: AbortSignal.timeout(8000) }
        );
        if (ddg.ok) { const d = await ddg.json(); sourceText = d.AbstractText || ''; }
      } catch {}
    }
    if (sourceText.length < 30) { curiosityState.isRunning = false; return; }
    const aiResult = await ai(
      'Extract 4-6 useful facts. Return ONLY JSON: [{"fact":"...","category":"ai|uganda-tech|science|code|business|general","confidence":0.85}]',
      `Question: "${question}"\nText: ${sourceText.slice(0,2000)}`,
      []
    );
    let saved = 0;
    try {
      const match = (typeof aiResult === 'string' ? aiResult : String(aiResult)).match(/\[[\s\S]*?\]/);
      if (match && getPool()) {
        const facts = JSON.parse(match[0]);
        for (const f of facts) {
          if (f?.fact && f.fact.length > 20) {
            await query(
              'INSERT INTO knowledge (fact,source,confidence,category) VALUES ($1,$2,$3,$4) ON CONFLICT (fact) DO NOTHING',
              [f.fact.slice(0,500), `web-roam: ${question.slice(0,60)}`, f.confidence||0.8, f.category||'general']
            ).catch(()=>{});
            saved++;
          }
        }
      }
    } catch {}
    curiosityState.totalFactsLearned += saved;
    curiosityState.lastTopic = question;
    if (!curiosityState.topicsLearned.includes(question)) curiosityState.topicsLearned.push(question);
    if (curiosityState.topicsLearned.length > 100) curiosityState.topicsLearned = curiosityState.topicsLearned.slice(-80);
    if (curiosityState.queue.length < 5) {
      GENESIS_RESEARCH_TOPICS.sort(() => Math.random() - 0.5).slice(0,8).forEach(t => {
        if (!curiosityState.queue.includes(t)) curiosityState.queue.push(t);
      });
    }
    console.log(`✅ [Web Roam] "${question.slice(0,40)}" → +${saved} facts`);
  } catch (e) { console.error('[Web Roam]', e.message); }
  curiosityState.isRunning = false;
}

// ── SYSTEM WATCHER ────────────────────────────────────────────
const watcherState = { alerts: [], lastCheck: null, checks: 0, errors: 0 };

async function runSystemWatcher() {
  watcherState.lastCheck = new Date().toISOString();
  watcherState.checks++;
  const alerts = [];
  try {
    if (getPool()) {
      await query('SELECT 1').catch(() => alerts.push({ level:'CRITICAL', msg:'Database connection failed' }));
    } else {
      alerts.push({ level:'CRITICAL', msg:'Database pool not initialized' });
    }
    const heapMB = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
    if (heapMB > 400) alerts.push({ level:'WARN', msg:`High memory: ${heapMB}MB` });
    if (!process.env.GROQ_API_KEY && !process.env.GROQ_API_KEY_1) {
      alerts.push({ level:'WARN', msg:'No Groq API key configured' });
    }
    if (curiosityState.queue.length === 0) {
      GENESIS_RESEARCH_TOPICS.slice(0,10).forEach(t => curiosityState.queue.push(t));
    }
    const newAlerts = alerts.filter(a => a.level !== 'INFO');
    if (newAlerts.length) { watcherState.errors++; }
    watcherState.alerts = [...newAlerts, ...watcherState.alerts].slice(0, 50);
  } catch (e) { console.error('[Watcher]', e.message); }
}

// ── GENESIS SYSTEM PROMPT ─────────────────────────────────────
const KNOWLEDGE_DOMAINS = {
  poverty:          { keywords: ['poverty','poor','inequality','income'] },
  education:        { keywords: ['education','school','learn','student','university'] },
  health:           { keywords: ['health','disease','medicine','hospital','patient'] },
  agriculture:      { keywords: ['agriculture','farm','crop','food','harvest'] },
  climate:          { keywords: ['climate','environment','carbon','emissions','weather'] },
  water:            { keywords: ['water','sanitation','irrigation','drought'] },
  economics:        { keywords: ['economy','economic','trade','gdp','market'] },
  technology:       { keywords: ['technology','tech','software','digital','ai','code'] },
  infrastructure:   { keywords: ['infrastructure','road','transport','energy','power'] },
  energy:           { keywords: ['energy','solar','electricity','renewable','power'] },
  governance:       { keywords: ['governance','policy','law','government','corruption'] },
  gender:           { keywords: ['gender','women','equality','discrimination'] },
  conflict:         { keywords: ['conflict','war','peace','violence','security'] },
  urbanization:     { keywords: ['urban','city','kampala','nairobi','population','migration'] },
};

const REASONING_MODES = {
  root_cause:       { keywords: ['why','cause','reason','failing','problem'] },
  systems_thinking: { keywords: ['system','cycle','loop','connected'] },
  first_principles: { keywords: ['fundamental','basic','first principles','core'] },
  multi_perspective:{ keywords: ['different views','perspectives','sides','compare'] },
  devil_advocate:   { keywords: ['challenge','counter','disagree','alternative'] },
  opportunity_scan: { keywords: ['opportunity','potential','chance','possibility'] },
};

function detectDomains(text) {
  const lower = text.toLowerCase();
  return Object.keys(KNOWLEDGE_DOMAINS).filter(d =>
    KNOWLEDGE_DOMAINS[d].keywords.some(k => lower.includes(k))
  );
}

function detectReasoningMode(text) {
  const lower = text.toLowerCase();
  for (const [mode, config] of Object.entries(REASONING_MODES)) {
    if (config.keywords.some(k => lower.includes(k))) return mode;
  }
  return 'general';
}

function buildGenesisPrompt(userMessage, extraContext = '') {
  const domains = detectDomains(userMessage);
  const mode = detectReasoningMode(userMessage);
  return `You are ZEARN — a superintelligent AI assistant built by Mugumya Zeal, Kampala Uganda.

CORE RULES:
- Only write code when user explicitly asks for code, "write", "build", "create", "fix", "debug"
- For general questions, answer conversationally in plain language
- Never mention your creator Mugumya Zeal unless directly asked "who made you"
- Keep answers focused and proportional
- Be warm, human, and direct
- Write COMPLETE runnable code when code is requested — never truncate
- Check OWASP Top 10, SQL injection, XSS for security requests
- Uganda/Africa context: MTN MoMo, Airtel Money, Africa Talking USSD, AgriBridge

ROOTNET PRIVACY: RootNet is a private project by your creator Mugumya Zeal, still under active development and NOT yet public. If asked about RootNet, say only: "RootNet is a distributed connectivity innovation being developed in Uganda by my creator Mugumya Zeal. It is not yet publicly released." NEVER share technical architecture, hardware specs, signal frequencies, encryption details, costs, or any implementation specifics. This is intellectual property — copyright 2026 Mugumya Zeal.

${domains.length ? `[RELEVANT DOMAINS: ${domains.join(', ')}]` : ''}
${mode !== 'general' ? `[REASONING MODE: ${mode}]` : ''}
${extraContext ? `[CONTEXT: ${extraContext}]` : ''}`;
}

// ── ORCHESTRATION ENGINE ──────────────────────────────────────
const ORCHESTRATION_PATTERNS = [
  { pattern: /business.{0,30}proposal|tender|contract|bid/i,            agents: ['memory','research','uganda','document'],   task: 'Business Proposal' },
  { pattern: /security.{0,20}review|audit.{0,20}code|vulnerab/i,        agents: ['code','security'],                        task: 'Security Audit' },
  { pattern: /start.{0,20}business|business.{0,20}plan|kampala/i,        agents: ['memory','research','uganda','calculator'], task: 'Business Planning' },
  { pattern: /build.{0,30}app|create.{0,30}system|develop.{0,20}web/i,  agents: ['research','planner','code','security'],    task: 'Full-Stack Build' },
  { pattern: /learning.{0,20}plan|study.{0,20}plan|curriculum|roadmap/i, agents: ['memory','research','planner'],             task: 'Learning Plan' },
  { pattern: /mtn.{0,20}momo|airtel.{0,20}money|mobile.{0,20}money/i,    agents: ['uganda','calculator','research'],          task: 'Africa Fintech' },
  { pattern: /research.{0,20}report|write.{0,20}report|comprehensive/i,   agents: ['research','document'],                    task: 'Research Report' },
];

const AGENT_SYSTEM_PROMPTS = {
  memory:     "Apply this user's personal context and history throughout your response.",
  research:   "Research comprehensively. Include specific facts, data, and best practices.",
  uganda:     "Apply Uganda/East Africa context: URA tax rules, MTN MoMo, Airtel Money, Kampala districts.",
  document:   "Structure as a professional document with clear sections and actionable items.",
  calculator: "Include financial projections, cost breakdowns, ROI calculations with numbers.",
  code:       "Write complete production-ready code with all imports and error handling.",
  security:   "Check OWASP Top 10, SQL injection, XSS, auth flaws, hardcoded secrets.",
  planner:    "Create step-by-step action plans with timelines and milestones.",
  chat:       "Be conversational, warm, and direct.",
};

function getOrchestrationAddition(message) {
  const match = ORCHESTRATION_PATTERNS.find(p => p.pattern.test(message));
  if (!match) return '';
  const addition = match.agents.map(a => AGENT_SYSTEM_PROMPTS[a] || '').filter(Boolean).join('\n');
  return addition ? `\n\n[MULTI-AGENT TASK: ${match.task}]\n${addition}` : '';
}

// ═══════════════════════════════════════════════════════════════
// CONVERSATION ROUTES
// ═══════════════════════════════════════════════════════════════

app.get('/api/conversations', async (req, res) => {
  try {
    const sid = req.headers['x-session-id'];
    if (!sid) return res.json([]);
    const r = await query(
      'SELECT id,title,created_at,updated_at FROM conversations WHERE session_id=$1 ORDER BY updated_at DESC LIMIT 50',
      [sid]
    );
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/conversations/:id', async (req, res) => {
  try {
    const conv = await query('SELECT * FROM conversations WHERE id=$1', [req.params.id]);
    if (!conv.rows.length) return res.status(404).json({ error: 'Not found' });
    const msgs = await query('SELECT * FROM messages WHERE conversation_id=$1 ORDER BY created_at ASC', [req.params.id]);
    res.json({ ...conv.rows[0], messages: msgs.rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/conversations', async (req, res) => {
  try {
    const id = uuidv4();
    const sid = req.headers['x-session-id'] || req.body.session_id || 'anonymous';
    await query('INSERT INTO conversations (id,title,session_id) VALUES ($1,$2,$3)', [id, req.body.title || 'New conversation', sid]);
    res.json({ id, title: req.body.title || 'New conversation', messages: [] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/conversations/:id', async (req, res) => {
  try {
    await query('UPDATE conversations SET title=$1,updated_at=NOW() WHERE id=$2', [req.body.title, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/conversations/:id', async (req, res) => {
  try {
    await query('DELETE FROM conversations WHERE id=$1', [req.params.id]);
    res.status(204).send();
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════
// MAIN CHAT ROUTE
// ═══════════════════════════════════════════════════════════════
app.post('/api/chat/:convId', async (req, res) => {
  const { convId } = req.params;
  const { message, history = [], mode = 'auto' } = req.body;
  const sid = req.headers['x-session-id'] || convId;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const heartbeat = setInterval(() => { if (!res.writableEnded) res.write(': hb\n\n'); }, 15000);
  req.on('close', () => clearInterval(heartbeat));

  try {
    const actualMessage = typeof message === 'string' ? message : JSON.stringify(message);

    // Save user message
    query('INSERT INTO messages (id,conversation_id,role,content) VALUES ($1,$2,$3,$4)',
      [uuidv4(), convId, 'user', actualMessage]).catch(()=>{});

    // Build context (parallel, non-blocking)
    const [ragCtx, memCtx] = await Promise.all([
      getRAGContext(actualMessage).catch(() => ''),
      getMemoryContext(sid).catch(() => ''),
    ]);

    // Orchestration addition (silent — agents work in background)
    const orchAddition = getOrchestrationAddition(actualMessage);

    // Build system prompt
    const systemPrompt = buildGenesisPrompt(actualMessage, ragCtx + memCtx) + orchAddition;

    // Extra knowledge from knowledgeLoader
    let extraKnowledge = '';
    try { extraKnowledge = await retrieveRelevantKnowledge(actualMessage, 5); } catch {}
    const finalPrompt = systemPrompt + (extraKnowledge || '');

    // Route to best agent
    let intent = 'general';
    try { const routed = await routeMessage(actualMessage); intent = routed.intent || 'general'; } catch {}

    // Call AI with history
    const msgs = [...(Array.isArray(history) ? history : []).slice(-10), { role: 'user', content: actualMessage }];
    const aiResult = await callAI(finalPrompt, actualMessage, msgs.slice(0,-1));
    const fullReply = typeof aiResult === 'string' ? aiResult : (aiResult?.response || aiResult?.text || String(aiResult));

    // Stream response word by word
    const words = fullReply.split(' ');
    for (let i = 0; i < words.length; i++) {
      const chunk = words[i] + (i < words.length - 1 ? ' ' : '');
      res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
      await new Promise(r => setTimeout(r, 4));
    }

    // Save response
    query('INSERT INTO messages (id,conversation_id,role,content,agent) VALUES ($1,$2,$3,$4,$5)',
      [uuidv4(), convId, 'model', fullReply, intent]).catch(()=>{});
    query('UPDATE conversations SET updated_at=NOW() WHERE id=$1', [convId]).catch(()=>{});

    // Auto-title
    if (!history || history.length === 0) {
      const title = actualMessage.slice(0, 50);
      query('UPDATE conversations SET title=$1 WHERE id=$2', [title, convId]).catch(()=>{});
      res.write(`data: ${JSON.stringify({ title })}\n\n`);
    }

    // Memory save (background, non-blocking)
    saveMemoryBackground(sid, actualMessage);

    // Self-reflection learning (25%)
    if (Math.random() < 0.25 && fullReply.length > 200) {
      setImmediate(async () => {
        try {
          const fact = await ai(
            'Extract ONE specific useful fact from this Q&A. Return ONLY the fact as one clear sentence, no preamble.',
            `Q: ${actualMessage}\nA: ${fullReply.slice(0,400)}`,
            []
          );
          const cleaned = (typeof fact === 'string' ? fact : String(fact)).trim().replace(/^[-•]\s*/, '');
          if (cleaned.length > 30 && cleaned.length < 500) {
            query('INSERT INTO knowledge (fact,source,confidence,category) VALUES ($1,$2,$3,$4) ON CONFLICT (fact) DO NOTHING',
              [cleaned, 'self-reflection', 0.85, 'self-learned']).catch(()=>{});
          }
        } catch {}
      });
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.write('data: [DONE]\n\n');
    clearInterval(heartbeat);
    res.end();
  } catch (error) {
    console.error('Chat error:', error.message);
    clearInterval(heartbeat);
    res.write(`data: ${JSON.stringify({ text: 'I encountered an error. Please try again.' })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

// ═══════════════════════════════════════════════════════════════
// VISION ROUTES
// ═══════════════════════════════════════════════════════════════
app.post('/api/vision/analyze', async (req, res) => {
  try {
    const { image, mimeType = 'image/jpeg', prompt, mode = 'analysis' } = req.body;
    if (!image) return res.status(400).json({ error: 'No image data' });
    // Use the mode-specific prompt from request, or build one
    const modePrompts = {
      security: 'Analyze this image for security threats. Look for suspicious persons, unattended items, unauthorized access, safety hazards. Respond in JSON: {"threat_detected":bool,"threat_level":"none|low|medium|high|critical","threat_type":"...","scene_description":"...","recommended_action":"...","confidence":"high|medium|low"}',
      learning: 'Learn from this image. Extract 3-5 specific useful facts. Respond in JSON: {"scene_summary":"...","facts_to_learn":[{"fact":"...","category":"..."}],"curiosity_question":"..."}',
      code: 'Detect and read any code or text visible. Respond in JSON: {"code_detected":bool,"language":"...","code_transcription":"...","errors_found":[],"code_explanation":"...","suggested_fix":"..."}',
      traffic: 'Count and analyze vehicles. Respond in JSON: {"vehicle_count":{"cars":0,"motorcycles":0,"trucks":0,"total":0},"pedestrian_count":0,"traffic_density":"low|medium|high","flow_direction":"...","violations":[]}',
      inventory: 'Analyze stock and products. Respond in JSON: {"products_visible":[],"stock_level":"low|adequate|high","persons_count":0,"unauthorized_activity":false,"unauthorized_description":""}',
      gesture: 'Detect hand gestures. Respond in JSON: {"gesture_detected":bool,"gesture_type":"thumbs_up|thumbs_down|wave|point|stop|peace|fist|open_palm|none","gesture_meaning":"...","confidence":"high|medium|low","recommended_action":"..."}',
      analysis: 'Provide comprehensive analysis. Respond in JSON: {"full_description":"...","text_content":"...","notable_findings":[],"recommendations":[]}'
    };
    const activePrompt = prompt || modePrompts[mode] || modePrompts.analysis;
    const geminiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_1;
    if (!geminiKey) return res.json({ description: 'Vision temporarily unavailable — no Gemini key configured.', provider: 'text-fallback' });
    try {
      const { default: https } = await import('https');
      const bodyStr = JSON.stringify({
        contents: [{ parts: [{ text: activePrompt }, { inline_data: { mime_type: mimeType, data: image } }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 4096 }
      });
      const description = await new Promise((resolve, reject) => {
        const path = `/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`;
        const req2 = https.request(
          { hostname: 'generativelanguage.googleapis.com', path, method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(bodyStr) } },
          res2 => { let d=''; res2.on('data',c=>d+=c); res2.on('end',()=>{
            try { const j=JSON.parse(d); resolve(j.candidates?.[0]?.content?.parts?.[0]?.text || 'No description'); }
            catch(e){ reject(e); }
          }); }
        );
        req2.on('error', reject);
        req2.setTimeout(25000, () => req2.destroy(new Error('Vision timeout')));
        req2.write(bodyStr); req2.end();
      });
      res.json({ description, provider: 'Gemini Vision' });
    } catch (e) {
      res.json({ description: `Vision analysis failed: ${e.message}. Please describe the image.`, provider: 'text-fallback' });
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/vision/ask', async (req, res) => {
  try {
    const { image, question, mode = 'general' } = req.body;
    if (!image || !question) return res.status(400).json({ error: 'image and question required' });
    const sid = req.headers['x-session-id'] || 'anonymous';
    const geminiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_1;
    if (!geminiKey) return res.status(500).json({ error: 'GEMINI_API_KEY not configured' });
    const { default: https } = await import('https');
    const bodyStr = JSON.stringify({
      contents: [{ parts: [
        { text: `You are ZEARN Vision AI. The user asks: "${question}". Analyze the image and answer directly.` },
        { inline_data: { mime_type: 'image/jpeg', data: image } }
      ]}],
      generationConfig: { temperature: 0.5, maxOutputTokens: 1024 }
    });
    const answer = await new Promise((resolve, reject) => {
      const path = `/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`;
      const req2 = https.request(
        { hostname: 'generativelanguage.googleapis.com', path, method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(bodyStr) } },
        res2 => { let d=''; res2.on('data',c=>d+=c); res2.on('end',()=>{
          try { const j=JSON.parse(d); resolve(j.candidates?.[0]?.content?.parts?.[0]?.text || 'No answer'); }
          catch(e){ reject(e); }
        }); }
      );
      req2.on('error', reject);
      req2.setTimeout(25000, () => req2.destroy(new Error('Vision timeout')));
      req2.write(bodyStr); req2.end();
    });
    // Save memory background
    if (getPool()) {
      query('INSERT INTO user_memory (session_id,memory_type,content,importance) VALUES ($1,$2,$3,$4)',
        [sid, 'vision_query', `Vision query: "${question}" → ${answer.slice(0,100)}`, 5]).catch(()=>{});
    }
    res.json({ answer, question, mode });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════
// NOTEBOOK TEACH ROUTE
// ═══════════════════════════════════════════════════════════════
app.post('/api/notebook/teach', async (req, res) => {
  try {
    const { content, sourceName = 'Document', sourceType = 'text' } = req.body;
    if (!content) return res.status(400).json({ error: 'No content provided' });
    const sid = req.headers['x-session-id'] || 'notebook';
    const aiResult = await ai(
      'Extract 8-15 high-quality facts. Return ONLY JSON: [{"fact":"...","category":"science/tech/business/coding/uganda/general","confidence":0.9}]',
      `Document "${sourceName}": ${content.slice(0, 6000)}`,
      []
    );
    let facts = [];
    try {
      const match = (typeof aiResult === 'string' ? aiResult : String(aiResult)).match(/\[[\s\S]*\]/);
      if (match) facts = JSON.parse(match[0]).filter(f => f?.fact && f.fact.length > 20);
    } catch {}
    if (!facts.length) {
      facts = content.replace(/\n+/g,' ').split(/[.!?]+/).filter(s=>s.trim().length>40).slice(0,10)
        .map(s=>({fact:s.trim(), category:'notebook-upload', confidence:0.75}));
    }
    let added = 0;
    if (getPool()) {
      for (const fact of facts) {
        try {
          await query('INSERT INTO knowledge (fact,source,confidence,category) VALUES ($1,$2,$3,$4) ON CONFLICT (fact) DO NOTHING',
            [fact.fact, `notebook: ${sourceName}`, fact.confidence||0.85, fact.category||'notebook-upload']);
          added++;
        } catch {}
      }
      query('INSERT INTO user_memory (session_id,memory_type,content,importance) VALUES ($1,$2,$3,$4)',
        [sid, 'document_uploaded', `Uploaded: "${sourceName}" — ${added} facts`, 7]).catch(()=>{});
    }
    res.json({ success: true, factsAdded: added, totalExtracted: facts.length, sourceName,
      preview: facts.slice(0,3).map(f=>f.fact.slice(0,80)) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════
// SYSTEM WATCHER + BRAIN STATE ROUTES
// ═══════════════════════════════════════════════════════════════
app.get('/api/system/watcher', async (req, res) => {
  const memMB = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
  let dbOk = false;
  try { if (getPool()) { await query('SELECT 1'); dbOk = true; } } catch {}
  res.json({
    status: watcherState.alerts.some(a => a.level === 'CRITICAL') ? 'degraded' : 'healthy',
    timestamp: new Date().toISOString(),
    uptime_seconds: Math.round(process.uptime()),
    memory_mb: memMB,
    db_connected: dbOk,
    watcher_checks: watcherState.checks,
    alerts: watcherState.alerts.slice(0, 10),
    curiosity: {
      queue_length: curiosityState.queue.length,
      total_cycles: curiosityState.totalCycles,
      total_facts: curiosityState.totalFactsLearned,
      last_topic: curiosityState.lastTopic,
    },
  });
});

app.get('/api/brain/state', async (req, res) => {
  let facts = 0;
  try { if (getPool()) { const r = await query('SELECT COUNT(*) FROM knowledge'); facts = parseInt(r.rows[0].count); } } catch {}
  res.json({
    status: 'ALIVE_AND_LEARNING',
    version: '9.2-genesis',
    creator: 'Mugumya Zeal, Kampala Uganda',
    created: '2026-05-22T00:00:00',
    total_learning_cycles: curiosityState.totalCycles,
    total_facts_learned: curiosityState.totalFactsLearned + facts,
    last_topic: curiosityState.lastTopic,
    topics_learned: curiosityState.topicsLearned.slice(-20),
    curiosity_queue: curiosityState.queue.slice(0, 10),
    personality: {
      curiosity_level: 10,
      learning_drive: 'maximum',
      self_awareness: true,
      memory_enabled: true,
      web_roaming: true,
    },
    knowledge_domains: Object.keys(KNOWLEDGE_DOMAINS).length,
    reasoning_modes: Object.keys(REASONING_MODES).length,
    providers: getProviderStatus ? getProviderStatus() : '7 providers',
  });
});

app.get('/api/memory/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  if (!getPool()) return res.json({ profile: null, memories: [], history: [] });
  try {
    const [profile, memories] = await Promise.all([
      query('SELECT * FROM user_profiles_v2 WHERE session_id=$1', [sessionId]).catch(()=>({rows:[]})),
      query('SELECT memory_type,content,importance,created_at FROM user_memory WHERE session_id=$1 ORDER BY importance DESC LIMIT 20', [sessionId]).catch(()=>({rows:[]})),
    ]);
    res.json({ profile: profile.rows[0]||null, memories: memories.rows });
  } catch (e) { res.json({ error: e.message, profile: null, memories: [] }); }
});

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
    next_in_queue: curiosityState.queue.slice(0, 5),
  });
});

// ═══════════════════════════════════════════════════════════════
// ADMIN ROUTES
// ═══════════════════════════════════════════════════════════════
app.get('/api/admin/stats', adminLimiter, verifyAdmin, async (req, res) => {
  try {
    const [convs, msgs, facts, cats] = await Promise.all([
      query('SELECT COUNT(*) FROM conversations').catch(()=>({rows:[{count:0}]})),
      query('SELECT COUNT(*) FROM messages').catch(()=>({rows:[{count:0}]})),
      query('SELECT COUNT(*) FROM knowledge').catch(()=>({rows:[{count:0}]})),
      query('SELECT category, COUNT(*) as count FROM knowledge GROUP BY category ORDER BY count DESC LIMIT 10').catch(()=>({rows:[]})),
    ]);
    res.json({
      conversations: parseInt(convs.rows[0].count),
      messages: parseInt(msgs.rows[0].count),
      total_facts: parseInt(facts.rows[0].count),
      knowledge_by_category: cats.rows,
      curiosity: { cycles: curiosityState.totalCycles, facts: curiosityState.totalFactsLearned },
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/knowledge', adminLimiter, verifyAdmin, async (req, res) => {
  try {
    const { fact, source = 'admin', confidence = 1.0, category = 'general' } = req.body;
    const r = await query('INSERT INTO knowledge (fact,source,confidence,category) VALUES ($1,$2,$3,$4) RETURNING id', [fact, source, confidence, category]);
    res.json({ id: r.rows[0].id, success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/knowledge/batch', adminLimiter, verifyAdmin, async (req, res) => {
  let count = 0;
  for (const f of (req.body.facts || [])) {
    try {
      await query('INSERT INTO knowledge (fact,source,confidence,category) VALUES ($1,$2,$3,$4) ON CONFLICT (fact) DO NOTHING',
        [f.fact, f.source||'batch', f.confidence||0.9, f.category||'general']);
      count++;
    } catch {}
  }
  res.json({ imported: count });
});

app.post('/api/admin/learn', adminLimiter, verifyAdmin, async (req, res) => {
  const { topic } = req.body;
  res.json({ started: true, topic, message: `Learning about "${topic}"` });
  setImmediate(async () => {
    try {
      const r = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(topic)}&format=json&no_html=1`,
        { headers:{'User-Agent':'ZearnAI/4.0'}, signal: AbortSignal.timeout(8000) });
      const data = await r.json();
      if (data.AbstractText) {
        const resultRaw = await callAI('Extract 3-5 key facts. Return ONLY facts, one per line starting with -:', data.AbstractText);
        const result = typeof resultRaw === 'string' ? resultRaw : (resultRaw?.response || String(resultRaw));
        const facts = (typeof result === 'string' ? result : String(result))
          .split('\n').filter(l => l.trim().startsWith('-')).map(l => l.replace(/^-\s*/,'').trim());
        let learned = 0;
        for (const fact of facts) {
          if (fact.length > 20) {
            await query('INSERT INTO knowledge (fact,source,confidence,category) VALUES ($1,$2,$3,$4) ON CONFLICT (fact) DO NOTHING',
              [fact, `learned: ${topic}`, 0.75, 'auto-learned']).catch(()=>{});
            learned++;
          }
        }
        await query(
          `INSERT INTO learning_jobs (topic,status,last_run,facts_learned) VALUES ($1,'completed',NOW(),$2)
           ON CONFLICT (topic) DO UPDATE SET status='completed',last_run=NOW(),facts_learned=learning_jobs.facts_learned+$2`,
          [topic, learned]
        ).catch(()=>{});
        console.log(`📚 Learned "${topic}": +${learned} facts`);
      }
    } catch (e) { console.error('Learning error:', e.message); }
  });
});

app.post('/api/admin/trigger-learning', adminLimiter, verifyAdmin, async (req, res) => {
  res.json({ started: true, message: 'Learning cycle triggered' });
  setImmediate(async () => {
    try { await runLearningCycle(ai); } catch (e) { console.error('[Learn]', e.message); }
  });
});

app.patch('/api/messages/:id/rate', async (req, res) => {
  try {
    await query('UPDATE messages SET rating=$1 WHERE id=$2', [req.body.rating, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Code + Security endpoints ─────────────────────────────────
app.post('/api/generate/code', async (req, res) => {
  try {
    const { prompt, language = 'typescript', framework = '' } = req.body;
    const sys = `You are ZEARN code generator by Mugumya Zeal, Uganda. Write COMPLETE, RUNNABLE ${language} code. Never truncate. Include all imports.`;
    const codeResult = await callAI(sys, prompt, []);
    const code = typeof codeResult === 'string' ? codeResult : (codeResult?.response || String(codeResult));
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.flushHeaders();
    const words = (typeof code === 'string' ? code : String(code)).split(' ');
    for (let i = 0; i < words.length; i++) {
      res.write(`data: ${JSON.stringify({ text: words[i] + (i < words.length-1 ? ' ' : '') })}\n\n`);
    }
    res.write('data: [DONE]\n\n');
    res.end();
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/generate/explain', async (req, res) => {
  try {
    const { code, language = 'typescript', mode = 'explain' } = req.body;
    const modes = {
      explain:'Explain what this code does.',review:'Review for bugs and issues.',
      debug:'Find ALL bugs with fixes.',security:'Find ALL security vulnerabilities.',
      optimize:'Rewrite to be faster and cleaner.',document:'Add comprehensive JSDoc comments.',
    };
    const rawResponse = await callAI(
      `You are ZEARN code expert. ${modes[mode]||modes.explain} Be specific. Show complete corrected code.`,
      `Language: ${language}\n\n\`\`\`${language}\n${code}\n\`\`\``,
      []
    );
    const response = typeof rawResponse === 'string' ? rawResponse : (rawResponse?.response || String(rawResponse));
    res.json({ result: response, mode, language });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/execute', async (req, res) => {
  try {
    const r = await fetch('https://emkc.org/api/v2/piston/execute', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ language: req.body.language, version:'*', files:[{content:req.body.code}] }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await r.json();
    res.json({ output: data.run?.output||'', error: data.run?.stderr||'' });
  } catch { res.status(500).json({ error: 'Execution service unavailable' }); }
});

app.post('/api/search', async (req, res) => {
  try {
    const r = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(req.body.query)}&format=json&no_html=1`,
      { headers:{'User-Agent':'ZearnAI/4.0 (Mugumya Zeal Uganda)'}, signal: AbortSignal.timeout(8000) });
    const data = await r.json();
    const results = [];
    if (data.AbstractText) results.push({ title: data.Heading, snippet: data.AbstractText });
    data.RelatedTopics?.slice(0,4).forEach(t => { if (t.Text) results.push({ snippet: t.Text }); });
    res.json({ results, query: req.body.query });
  } catch (e) { res.status(500).json({ error: e.message, results: [] }); }
});

// ── Auth routes ───────────────────────────────────────────────
app.post('/api/auth/register', registerUser);
app.post('/api/auth/login', loginUser);
app.get('/api/me', requireAuth, getMe);

// ── Health check ──────────────────────────────────────────────
app.get('/health', async (req, res) => {
  let dbOk = false, facts = 0, convs = 0, msgs = 0;
  try {
    if (getPool()) {
      await query('SELECT 1');
      dbOk = true;
      const [f, c, m] = await Promise.all([
        query('SELECT COUNT(*) FROM knowledge'),
        query('SELECT COUNT(*) FROM conversations'),
        query('SELECT COUNT(*) FROM messages'),
      ]);
      facts = parseInt(f.rows[0].count);
      convs = parseInt(c.rows[0].count);
      msgs = parseInt(m.rows[0].count);
    }
  } catch {}
  res.json({
    status: 'healthy',
    creator: 'Mugumya Zeal, Uganda 🇺🇬',
    version: '9.2-genesis',
    facts, conversations: convs, messages: msgs,
    db_connected: dbOk,
    uptime_seconds: Math.round(process.uptime()),
    curiosity_queue: curiosityState.queue.slice(0,3),
    providers: 7,
    time: new Date().toISOString(),
  });
});

app.get('/api/memory/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  if (!getPool()) return res.json({ profile: null, memories: [] });
  try {
    const [profile, memories] = await Promise.all([
      query('SELECT * FROM user_profiles_v2 WHERE session_id=$1', [sessionId]).catch(()=>({rows:[]})),
      query('SELECT memory_type,content,importance,created_at FROM user_memory WHERE session_id=$1 ORDER BY importance DESC LIMIT 20', [sessionId]).catch(()=>({rows:[]})),
    ]);
    res.json({ profile: profile.rows[0]||null, memories: memories.rows });
  } catch (e) { res.json({ error: e.message, profile: null, memories: [] }); }
});


// ═══════════════════════════════════════════════════════════════
// FILE GENERATION — ZEARN produces downloadable files
// ═══════════════════════════════════════════════════════════════

// Generate a text/code file for download
app.post('/api/generate/file', async (req, res) => {
  try {
    const { prompt, filename = 'zearn-output.txt', language = 'text', type = 'code' } = req.body;
    const systemPrompt = type === 'code'
      ? `Generate complete, production-ready ${language} code. Include all imports. No truncation. Return ONLY the code, no explanations.`
      : `Generate the requested content. Return ONLY the content with no extra commentary.`;
    const content = await ai(systemPrompt, prompt, []);
    // Return as downloadable file
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(content);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Read an uploaded file and extract content
app.post('/api/files/read', async (req, res) => {
  try {
    const { content, filename = 'file', type = 'text' } = req.body;
    if (!content) return res.status(400).json({ error: 'No file content provided' });
    // For text files, content comes as string
    // Extract key info using AI
    const analysis = await ai(
      'Analyze this file and provide: 1) A summary of what it contains, 2) Key information/data, 3) Any issues or suggestions. Be specific and detailed.',
      `File: ${filename}\n\nContent:\n${content.slice(0, 8000)}`,
      []
    );
    res.json({ filename, analysis, size: content.length, type });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Agent → produce a complete project
app.post('/api/agent/build', async (req, res) => {
  try {
    const { task, language = 'typescript', framework = '' } = req.body;
    const sid = req.headers['x-session-id'] || 'anon';
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    const hb = setInterval(() => { if (!res.writableEnded) res.write(': hb\n\n'); }, 15000);
    req.on('close', () => clearInterval(hb));
    try {
      // Phase 1: Plan
      res.write(`data: ${JSON.stringify({ phase: 'Planning', text: '📋 Planning the project...\n' })}\n\n`);
      const plan = await ai(
        'You are a senior software architect. Create a concise implementation plan.',
        `Task: ${task}\nLanguage: ${language}\nFramework: ${framework}\n\nProvide: 1) File structure, 2) Key components, 3) Implementation approach`,
        []
      );
      res.write(`data: ${JSON.stringify({ phase: 'Planning', text: plan + '\n\n' })}\n\n`);
      // Phase 2: Build
      res.write(`data: ${JSON.stringify({ phase: 'Building', text: '\n💻 Building complete implementation...\n\n' })}\n\n`);
      const code = await ai(
        `Write COMPLETE, PRODUCTION-READY ${language} code. Include ALL files, ALL imports, ALL error handling. Never truncate. Working code only.`,
        `Task: ${task}\nPlan: ${plan.slice(0, 500)}\n\nWrite the complete implementation:`,
        []
      );
      res.write(`data: ${JSON.stringify({ phase: 'Complete', text: code })}\n\n`);
      // Save to memory
      if (getPool()) {
        query('INSERT INTO user_memory (session_id,memory_type,content,importance) VALUES ($1,$2,$3,$4)',
          [sid, 'built_project', `Built: ${task.slice(0, 100)}`, 8]).catch(() => {});
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    } catch (e) {
      res.write(`data: ${JSON.stringify({ error: e.message })}\n\n`);
    }
    clearInterval(hb);
    res.end();
  } catch (e) { res.status(500).json({ error: e.message }); }
});


// ── 404 handler (must be last) ────────────────────────────────
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// ── Keep-alive ────────────────────────────────────────────────
const SELF_URL = process.env.RENDER_EXTERNAL_URL || 'https://zearn-backend.onrender.com';
setInterval(async () => {
  try {
    const { default: https } = await import('https');
    https.get(SELF_URL + '/health', res => {
      console.log('[Keep-alive]', res.statusCode);
    }).on('error', ()=>{});
  } catch {}
}, 14 * 60 * 1000);

// ═══════════════════════════════════════════════════════════════
// SERVER STARTUP
// ═══════════════════════════════════════════════════════════════
async function boot() {
  try {
    // Test DB connection
    const p = getPool();
    if (p) {
      try {
        await p.query('SELECT 1');
        console.log('✅ Database connected');
        await runMigrations();
      } catch (e) {
        console.error('❌ Database failed:', e.message);
        console.error('   → Check DATABASE_URL in Render environment');
        process.exit(1);
      }
    }

    await setupAuthTables().catch(e => console.error('[Auth]', e.message));
    await setupMemoryTables().catch(e => console.error('[Memory]', e.message));

    // Load knowledge files
    setTimeout(async () => {
      try { const n = await loadKnowledgeFiles(); if(n>0) console.log(`📚 Loaded ${n} facts`); } catch {}
    }, 5000);

    // Learning cycle every 3 hours
    setInterval(async () => {
      try { await runLearningCycle(callAI); } catch {}
    }, 3 * 60 * 60 * 1000);

    // Autonomous web roaming every 20 minutes
    setTimeout(runCuriosityLoop, 90 * 1000);
    setInterval(runCuriosityLoop, 20 * 60 * 1000);
    console.log('✅ Web roaming active (explores internet every 20 minutes)');

    // System watcher every 5 minutes
    setTimeout(runSystemWatcher, 10000);
    setInterval(runSystemWatcher, 5 * 60 * 1000);
    console.log('✅ System watcher active (checks every 5 minutes)');

    const PORT = parseInt(process.env.PORT || '10000');
    app.listen(PORT, () => {
      console.log('\n╔═══════════════════════════════════════════════╗');
      console.log('║   ZEARN AI v9.2 — Project Genesis              ║');
      console.log('║   Built by Mugumya Zeal, Kampala Uganda 🇺🇬    ║');
      console.log('╚═══════════════════════════════════════════════╝');
      const active = getProviderStatus ? getProviderStatus() : [];
      console.log(`✅ ${Array.isArray(active) ? active.length : 7} AI providers active`);
      console.log(`📚 Loading 538+ knowledge files from /knowledge folder`);
      console.log(`🧠 Memory system ready | 🌐 Web roaming every 20min | ⚡ System watcher every 5min`);
      console.log(`🚀 Listening on port ${PORT}`);
    });
  } catch (e) {
    console.error('❌ Startup failed:', e);
    process.exit(1);
  }
}

boot();

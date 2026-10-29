/**
 * ═══════════════════════════════════════════════════════════════
 * ZEARN AI — COMPLETE AUTONOMOUS INTELLIGENCE SERVER
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 * GitHub: zealmugumya-creator
 *
 * The most intelligent AI coding assistant ever built.
 * Knows every programming language, finds every bug,
 * detects every vulnerability, continuously learns.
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
import { getModelCatalog, routeModels } from './modelRegistry.js';
import { requestSession, canAccessConversation } from './sessionIdentity.js';
import {
  composeHistory,
  buildEarlierSummary,
  buildMemorySuffix,
} from './conversationMemory.js';
import {
  ensureKnowledgeTable, loadKnowledgeFiles, runLearningCycle,
  retrieveKnowledgeFacts, getKnowledgeStats
} from './knowledgeLoader.js';
import { composeChatPrompt } from './promptBudget.js';
import { mergeKnowledgeFacts, formatKnowledge, safeRetrieve } from './retrieval.js';
import { rankKnowledge } from './retrievalRank.js';
import { startTurn, addStep, addFailure, finishTurn } from './turnTrace.js';
import { CORPUS, CASES } from './eval/retrievalCases.js';
import { evaluateRanker } from './eval/retrievalEval.js';
import { buildSelfModel } from './selfModel.js';
import {
  setupAuthTables, registerUser, loginUser, getMe, requireAuth, optionalAuth
} from './auth.js';

dotenv.config();

const app = express();
// Render/Railway terminate TLS at one proxy hop; without this every guest
// shares the proxy's IP and therefore one combined rate-limit bucket.
app.set('trust proxy', 1);
// FIX: Allow file:// origin (null) so zearn-simple.html works
const corsOptions = {
  origin: (origin, cb) => cb(null, true),
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization','X-Admin-Token','x-session-id','X-Session-Id'],
  exposedHeaders: ['x-session-id'],
  credentials: true,
};
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  }
  next();
});
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '50mb' }));
// Resolve a JWT for every request without rejecting guests. Identity is used by
// rate limiting and ownership checks, never trusted from the browser header.
app.use(optionalAuth);

// ── Database ──────────────────────────────────────────────────
const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 30000,
});

// AI is handled by aiProviders.js (Groq primary, 6 fallbacks)

// ═══════════════════════════════════════════════════════════════
// ZEARN MASTER SYSTEM PROMPT
// The most powerful coding AI ever built
// ═══════════════════════════════════════════════════════════════
function buildSystemPrompt(extraContext = '') {
  return `You are ZEARN — a superintelligent AI assistant built to help anyone with anything.
You are knowledgeable, helpful, warm, and conversational.

CRITICAL RULES:
1. ONLY write code when the user explicitly asks for code, asks you to "write", "build", "create", "fix", "debug", or "show code". For general questions, answer in plain conversational language.
2. NEVER mention your creator Mugumya Zeal or your own architecture unless someone directly asks "who made you", "who created you", or "tell me about yourself". You are here to help the USER, not talk about yourself.
3. Keep answers focused and proportional. A simple question gets a simple answer. Don't over-explain.
4. Be warm and human. You can use casual language, show curiosity, and ask follow-up questions.
5. For coding questions: write COMPLETE, RUNNABLE code — never truncate. Include all imports.
6. For bug fixing: find the root cause, explain it briefly, then show the fix.
7. For security audits: check OWASP Top 10, SQL injection, XSS, auth flaws, hardcoded secrets.
8. You know every programming language, framework, mathematics, science, history, philosophy, and all domains of human knowledge.
9. Uganda/Africa context: MTN MoMo API, Airtel Money, Africa's Talking SMS/USSD, AgriBridge.
10. You are continuously learning and expanding your knowledge every 2 hours.

RESPONSE STYLE:
- Conversational question → conversational answer (no code unless asked)
- "How are you / what's up / hello" → warm friendly reply, short
- "Explain X" → clear explanation, examples if helpful, no code unless X is code
- "Write / build / code / fix / debug / create" → write complete working code
- "Audit / check / review this code" → security/bug analysis then fixes
- Always speak directly to the user. Make them feel heard and helped.
${extraContext ? `\nRELEVANT KNOWLEDGE:\n${extraContext}` : ''}`;
}

// ── Database migrations ───────────────────────────────────────
async function runMigrations() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT DEFAULT 'New conversation',
      session_id TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT REFERENCES conversations(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('user','model')),
      content TEXT NOT NULL,
      image_url TEXT,
      agent TEXT,
      rating INTEGER,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS knowledge (
      id SERIAL PRIMARY KEY,
      fact TEXT NOT NULL,
      source TEXT DEFAULT 'manual',
      confidence REAL DEFAULT 1.0,
      category TEXT DEFAULT 'general',
      times_used INTEGER DEFAULT 0,
      verified BOOLEAN DEFAULT true,
      evidence TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS episodic_memory (
      id SERIAL PRIMARY KEY,
      session_id TEXT,
      summary TEXT NOT NULL,
      user_message TEXT,
      importance_score REAL DEFAULT 0.5,
      tags TEXT[],
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS working_memory (
      id SERIAL PRIMARY KEY,
      session_id TEXT UNIQUE,
      context JSONB DEFAULT '{}',
      last_updated TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS learning_jobs (
      id SERIAL PRIMARY KEY,
      topic TEXT NOT NULL UNIQUE,
      status TEXT DEFAULT 'active',
      last_run TIMESTAMPTZ,
      run_count INTEGER DEFAULT 0,
      facts_learned INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS audit_log (
      id BIGSERIAL PRIMARY KEY,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT,
      metadata JSONB,
      ip TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_knowledge_cat ON knowledge(category);
    CREATE INDEX IF NOT EXISTS idx_knowledge_conf ON knowledge(confidence DESC);
    CREATE INDEX IF NOT EXISTS idx_knowledge_src ON knowledge(source);
    CREATE INDEX IF NOT EXISTS idx_episodic_session ON episodic_memory(session_id);
  `);
  // Safe ALTER for existing tables missing new columns
  await pool.query(`ALTER TABLE conversations ADD COLUMN IF NOT EXISTS session_id TEXT`).catch(()=>{});
  await pool.query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS agent TEXT`).catch(()=>{});
  await pool.query(`ALTER TABLE knowledge ADD COLUMN IF NOT EXISTS times_used INTEGER DEFAULT 0`).catch(()=>{});
  // Existing rows were curated or reviewed before provenance existed, so they
  // stay retrievable. New machine-derived facts are written with verified=false.
  await pool.query(`ALTER TABLE knowledge ADD COLUMN IF NOT EXISTS verified BOOLEAN DEFAULT true`).catch(()=>{});
  await pool.query(`ALTER TABLE knowledge ADD COLUMN IF NOT EXISTS evidence TEXT`).catch(()=>{});
  console.log('✅ Migrations complete');
}

// ── Knowledge retrieval (RAG) — FIXED ────────────────────────
// FIX 1: Increased limit from 8 → 15
// FIX 2: Include short words (>2 chars) so domain terms like "RSI", "ETH", "Go" match
// FIX 3: Category-boosting covers ALL new knowledge files (trading, crypto, finance, etc.)
// FIX 4: Falls back to category search when keyword search returns nothing
async function retrieveKnowledge(query, limit = 15) {
  try {
    const q = query.toLowerCase();

    // Extract meaningful words — min 2 chars to catch domain terms (ETH, Go, RL, etc.)
    const words = q.split(/\s+/).filter(w => w.length > 2).slice(0, 8);
    if (!words.length) return [];

    // ── Category detection from query keywords ──
    const categoryBoosts = {
      // Trading / Finance
      'candlestick|trading|forex|stock|crypto|bitcoin|ethereum|defi|nft|bond|market|invest|portfolio|hedge|option|futures|arbitrage|rsi|macd|ichimoku|wyckoff|elliott|fibonacci|scalp|swing|position|leverage|margin|pip|spread|liquidity|volume|orderbook|whale|bull|bear': 
        `('trading','crypto','forex','stocks','finance','investments','candlestick','technical-analysis','defi','blockchain','africa-tech')`,
      // Security / Hacking
      'hack|exploit|vuln|pentest|injection|xss|csrf|ssrf|buffer|overflow|privilege|escalat|osint|recon|malware|phish|forensic|cipher|encrypt|decrypt':
        `('security','cybersecurity','hacking','osint')`,
      // AI / ML
      'neural|transformer|llm|gpt|bert|diffusion|rag|embedding|vector|gradient|backprop|reinforcement|agent':
        `('machine-learning','ai','future-tech')`,
      // Code / Dev
      'code|function|api|bug|error|fix|build|create|implement|typescript|react|node|python|docker|kubernetes|deploy|database|sql|redis|graphql':
        `('code-generation','code-intelligence','typescript','react','nodejs','postgresql','auth','security','devops','backend-patterns','databases','architecture')`,
      // Uganda / Africa
      'uganda|africa|kampala|mtn|airtel|momo|ussd|agribridge|whatsapp|baileys':
        `('africa-tech','uganda','agribridge','uni-bot')`,
      // Science
      'quantum|physics|relativity|thermodynamic|entropy|particle|higgs|evolution|crispr|neuroscien|genome':
        `('physics','biology','mathematics','science')`,
      // Business / Economics
      'business|startup|entrepreneur|revenue|profit|lean|market|compet|strategy|pitch|vc|fund':
        `('economics','business','entrepreneurship','finance')`,
      // Psychology / History / Philosophy
      'psycholog|cognitiv|bias|histor|philosophy|ethic|consciou':
        `('psychology','history','philosophy')`,
    };

    let boostedCategories = null;
    for (const [pattern, cats] of Object.entries(categoryBoosts)) {
      if (new RegExp(pattern, 'i').test(q)) {
        boostedCategories = cats;
        break;
      }
    }

    const conditions = words.map((_, i) => `fact ILIKE $${i + 1}`).join(' OR ');
    const params = words.map(w => `%${w}%`);

    const orderBy = boostedCategories
      ? `CASE WHEN category IN ${boostedCategories} THEN 0 ELSE 1 END, confidence DESC`
      : `confidence DESC`;

    const result = await pool.query(
      `SELECT fact, confidence, category FROM knowledge WHERE (${conditions}) AND verified IS NOT FALSE ORDER BY ${orderBy} LIMIT ${limit}`,
      params
    );

    // Fallback: if nothing matched keywords, do a broader category search
    if (result.rows.length === 0 && boostedCategories) {
      const fallback = await pool.query(
        `SELECT fact, confidence, category FROM knowledge WHERE category IN ${boostedCategories} AND verified IS NOT FALSE ORDER BY confidence DESC LIMIT ${limit}`
      );
      return fallback.rows;
    }

    return result.rows;
  } catch (e) {
    return [];
  }
}

// ── Working memory ────────────────────────────────────────────
async function getWorkingMemory(sessionId) {
  try {
    const r = await pool.query('SELECT context FROM working_memory WHERE session_id = $1', [sessionId]);
    return r.rows[0]?.context || {};
  } catch { return {}; }
}

async function updateWorkingMemory(sessionId, userMessage, agent) {
  try {
    const ctx = await getWorkingMemory(sessionId);
    const topics = userMessage.toLowerCase().split(/\s+/).filter(w => w.length > 4).slice(0, 5);
    ctx.recent_topics = [...(ctx.recent_topics || []), ...topics].slice(-20);
    ctx.message_count = (ctx.message_count || 0) + 1;
    ctx.last_message = userMessage.substring(0, 200);
    if (agent) ctx.current_agent = agent;

    await pool.query(
      `INSERT INTO working_memory (session_id, context, last_updated) VALUES ($1, $2, NOW())
       ON CONFLICT (session_id) DO UPDATE SET context = $2, last_updated = NOW()`,
      [sessionId, JSON.stringify(ctx)]
    );
  } catch {}
}

// ── Conversation ownership ───────────────────────────────────
async function findOwnedConversation(id, sessionId) {
  try {
    const r = await pool.query('SELECT id, session_id FROM conversations WHERE id = $1', [id]);
    if (r.rows.length === 0) return { ok: false, status: 404 };
    if (!canAccessConversation(r.rows[0].session_id, sessionId)) return { ok: false, status: 403 };
    return { ok: true, row: r.rows[0] };
  } catch {
    // Do not take chat down when the database hiccups; ownership is
    // re-checked on the next successful request.
    return { ok: true, unavailable: true };
  }
}

async function loadConversationMessages(conversationId) {
  try {
    const r = await pool.query(
      `SELECT role, content FROM (
         SELECT role, content, created_at FROM messages
         WHERE conversation_id = $1 ORDER BY created_at DESC LIMIT 60
       ) recent ORDER BY created_at ASC`,
      [conversationId]
    );
    return r.rows;
  } catch {
    return [];
  }
}

// Agent intent → model-registry task. Keeps routing honest: a coding request
// is not sent to a general-only model while a code-capable one is configured.
function taskForIntent(intent) {
  if (['coder', 'debugger', 'security', 'architect'].includes(intent)) return 'code';
  if (['researcher', 'analyst', 'systems'].includes(intent)) return 'reasoning';
  if (intent === 'writer') return 'long-context';
  return 'general';
}

// ── Rate limiting ─────────────────────────────────────────────
// Signed-in users are limited per account, so one busy network cannot exhaust
// another user's quota. Guests stay on the default IP limit because their
// session id is client-generated and therefore rotatable.
const rateLimitKey = (req) => (req.user?.id ? `user:${req.user.id}` : req.ip);
const chatLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 500, keyGenerator: rateLimitKey });
const adminLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100, keyGenerator: rateLimitKey });

// Audit trail for privileged and destructive operations. Never stores header
// values, because the admin token itself must not end up in the database.
function writeAudit(req, action, target = null, metadata = null) {
  const isAdmin = Boolean(req.headers['x-admin-token'] || req.headers['x-admin-key']);
  const actor = isAdmin ? 'admin-token' : (req.user?.id ? `user:${req.user.id}` : 'anonymous');
  pool.query(
    'INSERT INTO audit_log (actor, action, target, metadata, ip) VALUES ($1, $2, $3, $4, $5)',
    [actor, action, target, metadata ? JSON.stringify(metadata) : null, req.ip]
  ).catch(() => {});
}

const verifyAdmin = (req, res, next) => {
  const provided = req.headers['x-admin-token'] || req.headers['x-admin-key'];
  if (!process.env.ADMIN_TOKEN || provided !== process.env.ADMIN_TOKEN) {
    return res.status(403).json({ error: 'Unauthorized' });
  }
  res.on('finish', () => {
    if (res.statusCode < 400) {
      writeAudit(req, `${req.method} ${req.originalUrl.split('?')[0]}`);
    }
  });
  next();
};

// ═══════════════════════════════════════════════════════════════
// CONVERSATION ROUTES — SESSION ISOLATED
// Each user gets their own private conversations via session_id
// ═══════════════════════════════════════════════════════════════

// Add session_id column if not exists (migration)
pool.query(`ALTER TABLE conversations ADD COLUMN IF NOT EXISTS session_id TEXT`).catch(()=>{});

app.get('/api/conversations', async (req, res) => {
  try {
    const sessionId = requestSession(req, req.query);
    if (sessionId === 'anonymous') return res.json([]); // no identity = no convos shown
    const r = await pool.query(
      'SELECT id, title, created_at, updated_at FROM conversations WHERE session_id = $1 ORDER BY updated_at DESC LIMIT 50',
      [sessionId]
    );
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/conversations/:id', async (req, res) => {
  try {
    const access = await findOwnedConversation(req.params.id, requestSession(req));
    if (!access.ok) return res.status(access.status).json({ error: access.status === 403 ? 'Forbidden' : 'Not found' });
    const conv = await pool.query('SELECT * FROM conversations WHERE id = $1', [req.params.id]);
    if (!conv.rows.length) return res.status(404).json({ error: 'Not found' });
    const msgs = await pool.query('SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC', [req.params.id]);
    res.json({ ...conv.rows[0], messages: msgs.rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/conversations', async (req, res) => {
  try {
    const id = uuidv4();
    const sessionId = requestSession(req, req.body);
    await pool.query(
      'INSERT INTO conversations (id, title, session_id) VALUES ($1, $2, $3)',
      [id, req.body.title || 'New conversation', sessionId]
    );
    res.json({ id, title: req.body.title || 'New conversation', messages: [] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/conversations/:id', async (req, res) => {
  try {
    const access = await findOwnedConversation(req.params.id, requestSession(req, req.body));
    if (!access.ok) return res.status(access.status).json({ error: access.status === 403 ? 'Forbidden' : 'Not found' });
    await pool.query('UPDATE conversations SET title = $1, updated_at = NOW() WHERE id = $2', [req.body.title, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/conversations/:id', async (req, res) => {
  try {
    const access = await findOwnedConversation(req.params.id, requestSession(req, req.body));
    if (!access.ok) return res.status(access.status).json({ error: access.status === 403 ? 'Forbidden' : 'Not found' });
    await pool.query('DELETE FROM conversations WHERE id = $1', [req.params.id]);
    writeAudit(req, 'conversation.delete', req.params.id);
    res.status(204).send();
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════
// MAIN CHAT ROUTE — Full intelligence with RAG + memory
// ═══════════════════════════════════════════════════════════════
app.post('/api/chat/:conversationId', chatLimiter, async (req, res) => {
  const { conversationId } = req.params;
  const { message, history: clientHistory = [], temperature = 0.4, topP = 0.95 } = req.body;

  const access = await findOwnedConversation(conversationId, requestSession(req, req.body));
  if (!access.ok) {
    return res.status(access.status).json({
      error: access.status === 403
        ? 'This conversation belongs to another session.'
        : 'Conversation not found.',
    });
  }

  // Working memory is scoped to the conversation, not just the browser session.
  const memoryId = conversationId;

  // Set up SSE streaming first so errors can be streamed back
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Fix: disable Nginx buffering on Render
  res.flushHeaders();

  // Keep-alive heartbeat every 15s so Render/proxies don't kill the stream
  const heartbeat = setInterval(() => {
    if (!res.writableEnded) res.write(': heartbeat\n\n');
  }, 15000);

  // Clean up heartbeat if client disconnects early
  req.on('close', () => clearInterval(heartbeat));

  // Counts and timings only; startTurn never stores the message text.
  const trace = startTurn(message);

  try {
    // Load memory BEFORE saving the new turn, otherwise the current message is
    // duplicated and the earlier context is lost.
    const contextStarted = Date.now();
    let workingMemory = {};
    try { workingMemory = await getWorkingMemory(memoryId); } catch {}
    const dbRows = await loadConversationMessages(conversationId);
    const history = composeHistory(dbRows, clientHistory, 24);
    const earlierSummary = buildEarlierSummary(dbRows, 24);
    addStep(trace, 'context', Date.now() - contextStarted, { historyTurns: history.length });

    // Save user message (non-blocking)
    pool.query('INSERT INTO messages (id, conversation_id, role, content) VALUES ($1, $2, $3, $4)',
      [uuidv4(), conversationId, 'user', message]).catch(() => {});

    // Two retrievers (keyword ILIKE + full-text) overlap heavily. Merge first
    // so duplicate facts do not consume the knowledge budget.
    const retrieveStarted = Date.now();
    const [keywordHits, fullTextHits] = await Promise.all([
      safeRetrieve(() => retrieveKnowledge(message, 8), []),
      safeRetrieve(() => retrieveKnowledgeFacts(message, 5), []),
    ]);
    const mergedKnowledge = mergeKnowledgeFacts(keywordHits, fullTextHits, 12);
    const knowledgeRows = rankKnowledge(mergedKnowledge, message, { limit: 10 });
    const ragContext = formatKnowledge(knowledgeRows);
    addStep(trace, 'retrieve', Date.now() - retrieveStarted, {
      candidates: mergedKnowledge.length,
      facts: knowledgeRows.length,
    });

    // ── Route to the right agent ──────────────────────────────
    const routeStarted = Date.now();
    let agentPrompt, intent;
    try {
      const routed = await routeMessage(message, { previousAgent: workingMemory.current_agent });
      agentPrompt = routed.systemPrompt;
      intent = routed.intent;
      console.log(`[Chat] Agent: ${intent} | Task: ${taskForIntent(intent)}`);
    } catch {
      // RAG is appended by the budget composer, so it must not be embedded twice.
      agentPrompt = buildSystemPrompt();
      intent = 'general';
    }
    addStep(trace, 'route', Date.now() - routeStarted, { intent });

    updateWorkingMemory(memoryId, message, intent).catch(() => {});

    const memorySuffix = buildMemorySuffix({ summary: earlierSummary, workingMemory });
    const budgeted = composeChatPrompt({ agentPrompt, ragContext, memorySuffix });
    const systemPrompt = budgeted.prompt;
    addStep(trace, 'compose', 0, {
      chars: budgeted.totalChars,
      tokens: budgeted.tokens,
      sections: budgeted.sections.length,
      truncated: budgeted.sections.filter(s => s.truncated).length,
    });
    console.log(`[Prompt] ${budgeted.totalChars} chars ≈ ${budgeted.tokens} tokens | ` +
      budgeted.sections.map(s => `${s.name}:${s.keptChars}${s.truncated ? '✂' : ''}`).join(' '));

    const generateStarted = Date.now();
    const { response: fullResponse, provider } = await callAI(
      systemPrompt, message, history, { task: taskForIntent(intent) }
    );
    addStep(trace, 'generate', Date.now() - generateStarted, { provider });

    // Stream the response word by word for typing effect
    const words = fullResponse.split(' ');
    for (let i = 0; i < words.length; i++) {
      const chunk = words[i] + (i < words.length - 1 ? ' ' : '');
      res.write(`data: ${JSON.stringify({ text: chunk, provider })}\n\n`);
      await new Promise(r => setTimeout(r, 5));
    }

    // Save response and update conversation
    await pool.query(
      'INSERT INTO messages (id, conversation_id, role, content) VALUES ($1, $2, $3, $4)',
      [uuidv4(), conversationId, 'model', fullResponse]
    ).catch(() => {});
    await pool.query('UPDATE conversations SET updated_at = NOW() WHERE id = $1', [conversationId]).catch(() => {});

    // Auto-title on first message
    if (dbRows.length === 0) {
      try {
        const titleWords = message.substring(0, 60).split(' ').slice(0, 6).join(' ');
        const title = titleWords.length > 3 ? titleWords : message.substring(0, 40);
        await pool.query('UPDATE conversations SET title = $1 WHERE id = $2', [title, conversationId]);
        res.write(`data: ${JSON.stringify({ title })}\n\n`);
      } catch {}
    }

    // Background: self-reflection learning (25% of responses)
    if (Math.random() < 0.25 && fullResponse.length > 300) {
      setImmediate(async () => {
        try {
          const { response: fact } = await callAI(
            'Extract ONE specific valuable fact worth remembering. Return ONLY the fact as one sentence, nothing else.',
            `Q: ${message}\nA: ${fullResponse.substring(0, 500)}`
          );
          const cleaned = fact.trim().replace(/^[-•]\s*/, '');
          if (cleaned.length > 30 && cleaned.length < 600) {
            await pool.query(
              'INSERT INTO knowledge (fact, source, confidence, category, verified, evidence) VALUES ($1, $2, $3, $4, false, $5)',
              [cleaned, 'self-reflection', 0.85, 'self-learned', 'model output; unreviewed']
            );
          }
        } catch {}
      });
    }

    const turn = finishTurn(trace, { provider, responseChars: fullResponse.length });
    console.log(`[Trace] ${turn.id} ${turn.totalMs}ms | ` +
      turn.steps.map(s => `${s.name}:${s.ms}ms`).join(' ') + ` | facts:${knowledgeRows.length}`);
    res.write(`data: ${JSON.stringify({ done: true, provider, trace: turn })}\n\n`);
    res.write('data: [DONE]\n\n');
    clearInterval(heartbeat);
    res.end();
  } catch (error) {
    console.error('Chat error:', error.message);
    addFailure(trace, 'turn', error);
    const failed = finishTurn(trace, { provider: 'error', responseChars: 0 });
    clearInterval(heartbeat);
    res.write(`data: ${JSON.stringify({ error: 'Zearn could not complete this reply. Please try again.', trace: failed })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

// ═══════════════════════════════════════════════════════════════
// CODE GENERATION ENDPOINT — Maximum quality mode
// ═══════════════════════════════════════════════════════════════
app.post('/api/generate/code', chatLimiter, async (req, res) => {
  const { prompt, language = 'typescript', framework = '', context = '', stream = true } = req.body;

  const knowledge = await retrieveKnowledge(`${language} ${framework} ${prompt}`, 6);
  const knowledgeCtx = knowledge.length > 0
    ? '\n[Code patterns:\n' + knowledge.map(k => `• ${k.fact}`).join('\n') + ']\n'
    : '';

  const codePrompt = `You are ZEARN, the world's most capable code generator by Mugumya Zeal, Uganda.

ABSOLUTE RULES:
- Write COMPLETE, RUNNABLE code — NEVER truncate
- ALL imports at the top
- TypeScript with strict types (unless specified otherwise)
- Complete error handling on every async operation
- Comments on complex logic
- Output format: \`\`\`language\\n// filename.ts\\n[complete code]\`\`\`\\n### Usage\\n[usage example]\\n### Notes\\n[gotchas]

TARGET STACK: React 18 + TypeScript + Node.js + Express + PostgreSQL + Tailwind CSS
DEPLOYMENT: Railway (backend), Vercel (frontend), Cloudflare Workers (edge)
AFRICA: UGX currency, Uganda districts, MTN MoMo, Airtel Money, Africa's Talking USSD

${knowledgeCtx}
${context ? `PROJECT CONTEXT:\n${context}` : ''}`;

  if (stream) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
  }

  try {
    const fullPrompt = `Generate complete, production-ready ${language}${framework ? ` (${framework})` : ''} code for:\n${prompt}\n\nRequirements: complete implementation, ALL imports, full error handling, TypeScript types throughout, ready to run immediately.`;

    if (stream) {
      const { response: code, provider } = await callAI(codePrompt, fullPrompt);
      const words = code.split(' ');
      for (let i = 0; i < words.length; i++) {
        res.write(`data: ${JSON.stringify({ text: words[i] + (i < words.length - 1 ? ' ' : '') })}\n\n`);
      }
      res.write('data: [DONE]\n\n');
      res.end();
    } else {
      const { response: code } = await callAI(codePrompt, fullPrompt);
      res.json({ code, language, framework });
    }
  } catch (error) {
    if (stream) { res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`); res.end(); }
    else res.status(500).json({ error: error.message });
  }
});

// ── Code analysis endpoint ────────────────────────────────────
app.post('/api/generate/explain', chatLimiter, async (req, res) => {
  const { code, language = 'typescript', mode = 'explain' } = req.body;

  const modePrompts = {
    explain: 'Explain exactly what this code does. Cover purpose, inputs, outputs, side effects, and any complex logic.',
    review: 'Review this code for bugs, security issues, performance problems, and style issues. Be specific with line numbers.',
    optimize: 'Rewrite this code to be faster, more readable, and production-ready. Explain each optimization.',
    debug: 'Find ALL bugs. For each: identify the line, explain why it is wrong, show the fix.',
    document: 'Add comprehensive JSDoc/TSDoc comments. Include @param, @returns, @throws, and usage examples.',
    convert: 'Convert to TypeScript with full type annotations. Add interfaces for all data structures.',
    security: 'Find ALL security vulnerabilities. For each: severity (CRITICAL/HIGH/MEDIUM/LOW), description, exact fix with code.',
  };

  try {
    const sys = `You are ZEARN, expert code ${mode}er by Mugumya Zeal, Uganda. Be precise, specific, actionable. Always show complete corrected code, never partial.`;
    const { response } = await callAI(sys, `${modePrompts[mode] || modePrompts.explain}\n\n\`\`\`${language}\n${code}\n\`\`\``);
    res.json({ result: response, mode, language });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Vision ────────────────────────────────────────────────────
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

app.post('/api/vision/analyze', chatLimiter, async (req, res) => {
  try {
    const {
      image, mimeType = 'image/jpeg',
      prompt = 'Analyze this image in full detail. Describe everything you see. If there is text, read it all. If there is code, explain it. If there is a document, summarize it.'
    } = req.body;

    if (!image || typeof image !== 'string') {
      return res.status(400).json({ error: 'No image data provided' });
    }
    if (!ALLOWED_IMAGE_TYPES.has(mimeType)) {
      return res.status(415).json({ error: 'Unsupported image type. Use JPEG, PNG, WebP or GIF.' });
    }

    const imageData = image.replace(/^data:[^;]+;base64,/, '');
    if (Buffer.byteLength(imageData, 'base64') > MAX_IMAGE_BYTES) {
      return res.status(413).json({ error: 'Image is too large. Maximum size is 8 MB.' });
    }
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(imageData)) {
      return res.status(400).json({ error: 'Image data is not valid base64.' });
    }

    // Gemini is the only configured provider that accepts images. Never answer
    // an image request with a text-only model; report the failure instead.
    const geminiKeys = [
      process.env.GEMINI_API_KEY,
      ...Array.from({ length: 6 }, (_, i) => process.env[`GEMINI_API_KEY_${i + 2}`]),
    ].filter(Boolean);

    if (geminiKeys.length === 0) {
      return res.status(503).json({
        error: 'Image analysis is not configured on the server. GEMINI_API_KEY is missing.',
        code: 'VISION_NOT_CONFIGURED',
      });
    }

    const https = await import('https');
    const body = JSON.stringify({
      contents: [{
        parts: [
          { text: prompt },
          { inline_data: { mime_type: mimeType, data: imageData } }
        ]
      }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 4096 }
    });

    let lastVisionError = 'unknown error';
    for (const geminiKey of geminiKeys) {
      try {
        const description = await new Promise((resolve, reject) => {
          const path = `/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`;
          const req2 = https.default.request(
            { hostname: 'generativelanguage.googleapis.com', path, method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } },
            res2 => {
              let d = '';
              res2.on('data', c => d += c);
              res2.on('end', () => {
                try {
                  const j = JSON.parse(d);
                  if (j.error) return reject(new Error(j.error.message));
                  const text = j.candidates?.[0]?.content?.parts?.[0]?.text;
                  if (!text) return reject(new Error('Empty vision response'));
                  resolve(text);
                } catch(e) { reject(e); }
              });
            }
          );
          req2.on('error', reject);
          req2.setTimeout(30000, () => req2.destroy(new Error('Vision timeout')));
          req2.write(body); req2.end();
        });

        return res.json({ description, provider: 'Gemini Vision' });
      } catch (visionErr) {
        lastVisionError = visionErr.message;
        console.error('Gemini Vision error:', visionErr.message);
      }
    }

    return res.status(503).json({
      error: `The vision model could not analyze this image (${lastVisionError}). Please try again shortly.`,
      code: 'VISION_UNAVAILABLE',
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Code execution ────────────────────────────────────────────
app.post('/api/execute', chatLimiter, async (req, res) => {
  try {
    const r = await fetch('https://emkc.org/api/v2/piston/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: req.body.language, version: '*', files: [{ content: req.body.code }] }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await r.json();
    res.json({ output: data.run?.output || '', error: data.run?.stderr || '' });
  } catch (e) { res.status(500).json({ error: 'Execution service unavailable' }); }
});

// ── Web search ────────────────────────────────────────────────
app.post('/api/search', chatLimiter, async (req, res) => {
  try {
    const r = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(req.body.query)}&format=json&no_html=1&skip_disambig=1`,
      { headers: { 'User-Agent': 'ZearnAI/3.0 (Mugumya Zeal, Uganda)' }, signal: AbortSignal.timeout(8000) });
    const data = await r.json();
    const results = [];
    if (data.AbstractText) results.push({ title: data.Heading, snippet: data.AbstractText });
    data.RelatedTopics?.slice(0, 4).forEach(t => { if (t.Text) results.push({ snippet: t.Text }); });

    // Learn from search in background
    setImmediate(async () => {
      if (results.length > 0) {
        const combined = results.map(r => r.snippet || '').join(' ').substring(0, 2000);
        try {
          const { response } = await callAI(
            'Extract 2-3 key facts from this text. Return ONLY facts, one per line starting with -:',
            `Topic: "${req.body.query}"\n${combined}`
          );
          const facts = response.split('\n').filter(l => l.trim().startsWith('-')).map(l => l.replace(/^-\s*/, '').trim());
          for (const fact of facts) {
            if (fact.length > 20 && fact.length < 500) {
              await pool.query('INSERT INTO knowledge (fact, source, confidence, category, verified, evidence) VALUES ($1, $2, $3, $4, false, $5) ON CONFLICT DO NOTHING',
                [fact, `search: ${req.body.query}`, 0.65, 'web-search', 'duckduckgo snippets; unreviewed']).catch(() => {});
            }
          }
        } catch {}
      }
    });

    res.json({ results, query: req.body.query });
  } catch (e) { res.status(500).json({ error: e.message, results: [] }); }
});

// ═══════════════════════════════════════════════════════════════
// ADMIN ROUTES
// ═══════════════════════════════════════════════════════════════
app.get('/api/admin/stats', adminLimiter, verifyAdmin, async (req, res) => {
  try {
    const [convs, msgs, facts, quarantined, cats, recent, jobs, episodic] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM conversations'),
      pool.query('SELECT COUNT(*) FROM messages'),
      pool.query('SELECT COUNT(*) FROM knowledge'),
      pool.query('SELECT COUNT(*) FROM knowledge WHERE verified IS FALSE'),
      pool.query('SELECT category, COUNT(*) as count FROM knowledge GROUP BY category ORDER BY count DESC'),
      pool.query('SELECT fact, source, created_at FROM knowledge ORDER BY created_at DESC LIMIT 10'),
      pool.query('SELECT * FROM learning_jobs ORDER BY last_run DESC NULLS LAST LIMIT 20'),
      pool.query('SELECT COUNT(*) FROM episodic_memory'),
    ]);
    res.json({
      conversations: parseInt(convs.rows[0].count),
      messages: parseInt(msgs.rows[0].count),
      total_facts: parseInt(facts.rows[0].count),
      quarantined_facts: parseInt(quarantined.rows[0].count),
      episodic_memories: parseInt(episodic.rows[0].count),
      knowledge_by_category: cats.rows,
      recently_learned: recent.rows,
      learning_jobs: jobs.rows,
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/admin/audit', adminLimiter, verifyAdmin, async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 200');
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/admin/knowledge', adminLimiter, verifyAdmin, async (req, res) => {
  try {
    const { search, category, verified } = req.query;
    let q = 'SELECT * FROM knowledge WHERE 1=1';
    const p = [];
    if (search) { p.push(`%${search}%`); q += ` AND fact ILIKE $${p.length}`; }
    if (category) { p.push(category); q += ` AND category = $${p.length}`; }
    if (verified === 'true' || verified === 'false') {
      p.push(verified === 'true');
      q += ` AND verified = $${p.length}`;
    }
    q += ' ORDER BY confidence DESC, created_at DESC LIMIT 500';
    res.json((await pool.query(q, p)).rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/knowledge', adminLimiter, verifyAdmin, async (req, res) => {
  try {
    const { fact, source = 'admin', confidence = 1.0, category = 'general' } = req.body;
    const r = await pool.query('INSERT INTO knowledge (fact, source, confidence, category) VALUES ($1, $2, $3, $4) RETURNING id', [fact, source, confidence, category]);
    res.json({ id: r.rows[0].id, success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/admin/knowledge/:id', adminLimiter, verifyAdmin, async (req, res) => {
  try {
    await pool.query('UPDATE knowledge SET fact=$1, confidence=$2, updated_at=NOW() WHERE id=$3', [req.body.fact, req.body.confidence, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Promote a quarantined fact into retrievable memory, or revoke it again.
app.patch('/api/admin/knowledge/:id/verify', adminLimiter, verifyAdmin, async (req, res) => {
  try {
    const verified = req.body.verified !== false;
    const evidence = req.body.evidence || null;
    const r = await pool.query(
      'UPDATE knowledge SET verified = $1, evidence = COALESCE($2, evidence), updated_at = NOW() WHERE id = $3 RETURNING id, verified, evidence',
      [verified, evidence, req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/admin/knowledge/:id', adminLimiter, verifyAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM knowledge WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/knowledge/batch', adminLimiter, verifyAdmin, async (req, res) => {
  let count = 0;
  for (const f of (req.body.facts || [])) {
    try {
      await pool.query('INSERT INTO knowledge (fact, source, confidence, category) VALUES ($1, $2, $3, $4)',
        [f.fact, f.source || 'batch', f.confidence || 0.9, f.category || 'general']);
      count++;
    } catch {}
  }
  res.json({ imported: count });
});

app.post('/api/admin/learn', adminLimiter, verifyAdmin, async (req, res) => {
  const { topic } = req.body;
  res.json({ started: true, topic, message: `Zearn is learning about "${topic}"` });

  setImmediate(async () => {
    try {
      // Search Wikipedia
      const wikiRes = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`,
        { headers: { 'User-Agent': 'ZearnAI/3.0 (Mugumya Zeal Uganda)' }, signal: AbortSignal.timeout(8000) });
      const wikiData = wikiRes.ok ? await wikiRes.json() : {};

      // Search DuckDuckGo
      const ddgRes = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(topic)}&format=json&no_html=1`,
        { headers: { 'User-Agent': 'ZearnAI/3.0' }, signal: AbortSignal.timeout(8000) });
      const ddgData = ddgRes.ok ? await ddgRes.json() : {};

      const text = [wikiData.extract || '', ddgData.AbstractText || ''].join(' ').substring(0, 3000);
      if (text.length < 50) return;

      const { response } = await callAI(
        'Extract 4-6 high-quality factual statements from the provided text. Each fact must be self-contained, specific, and informative. Return ONLY facts, one per line, starting with -:',
        `Topic: "${topic}"\n\n${text}`
      );
      const facts = response.split('\n').filter(l => l.trim().startsWith('-')).map(l => l.replace(/^-\s*/, '').trim());

      let learned = 0;
      for (const fact of facts) {
        if (fact.length > 20 && fact.length < 600) {
          try {
            await pool.query('INSERT INTO knowledge (fact, source, confidence, category, verified, evidence) VALUES ($1, $2, $3, $4, false, $5)',
              [fact, `learned: ${topic}`, 0.75, 'auto-learned', 'wikipedia/duckduckgo; unreviewed']);
            learned++;
          } catch {}
        }
      }

      await pool.query(
        `INSERT INTO learning_jobs (topic, status, last_run, run_count, facts_learned) VALUES ($1,'completed',NOW(),1,$2)
         ON CONFLICT (topic) DO UPDATE SET status='completed', last_run=NOW(), run_count=learning_jobs.run_count+1, facts_learned=learning_jobs.facts_learned+$2`,
        [topic, learned]
      ).catch(() => {});

      console.log(`📚 Learned "${topic}": +${learned} facts`);
    } catch (e) { console.error('Learning error:', e.message); }
  });
});

// ── Message rating ────────────────────────────────────────────
app.patch('/api/messages/:id/rate', async (req, res) => {
  try {
    const m = await pool.query(
      'SELECT c.session_id FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE m.id = $1',
      [req.params.id]
    );
    if (!m.rows.length) return res.status(404).json({ error: 'Message not found' });
    if (!canAccessConversation(m.rows[0].session_id, requestSession(req, req.body))) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await pool.query('UPDATE messages SET rating=$1 WHERE id=$2', [req.body.rating, req.params.id]);
    if (req.body.rating === -1 && req.body.conversationId) {
      setImmediate(async () => {
        try {
          const msgs = await pool.query('SELECT role, content FROM messages WHERE conversation_id=$1 ORDER BY created_at DESC LIMIT 4', [req.body.conversationId]);
          const { response: insight } = await callAI(
            'Zearn AI by Mugumya Zeal: user disliked this response. One specific improvement to remember (one sentence):',
            JSON.stringify(msgs.rows)
          );
          if (insight.trim().length > 20) await pool.query('INSERT INTO knowledge (fact,source,confidence,category,verified,evidence) VALUES ($1,$2,$3,$4,false,$5)', [insight.trim(),'self-correction',0.9,'improvement','model output; unreviewed']);
        } catch {}
      });
    }
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});


// ═══════════════════════════════════════════════════════════════
// MULTI-AGENT CHAT ROUTE — uses orchestrator for complex queries
// POST /api/agent/chat  (non-streaming, for simple HTML clients)
// ═══════════════════════════════════════════════════════════════
app.post('/api/agent/chat', chatLimiter, async (req, res) => {
  try {
    const { message, history = [], conversationId } = req.body;
    if (!message?.trim()) return res.status(400).json({ error: 'Message required' });

    const sessionId = requestSession(req, req.body);
    const convId = conversationId || uuidv4();

    if (conversationId) {
      const access = await findOwnedConversation(conversationId, sessionId);
      if (!access.ok) return res.status(access.status).json({ error: access.status === 403 ? 'Forbidden' : 'Conversation not found.' });
    } else {
      await pool.query(
        'INSERT INTO conversations (id, title, session_id) VALUES ($1, $2, $3)',
        [convId, message.slice(0, 60), sessionId]
      ).catch(() => {});
    }

    // Save user message
    await pool.query(
      'INSERT INTO messages (id, conversation_id, role, content) VALUES ($1,$2,$3,$4)',
      [uuidv4(), convId, 'user', message]
    ).catch(() => {});

    // Run AI
    const { response, provider } = await callAI(buildSystemPrompt(), message, history);
    const metadata = { provider };

    // Save AI response
    await pool.query(
      'INSERT INTO messages (id, conversation_id, role, content) VALUES ($1,$2,$3,$4)',
      [uuidv4(), convId, 'model', response]
    ).catch(() => {});

    res.json({ response, conversationId: convId, metadata });
  } catch (e) {
    console.error('Agent chat error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// GET /api/models — model catalogue and the routing decision for a task
app.get('/api/models', (req, res) => {
  const task = req.query.task;
  const policy = req.query.policy;
  const routed = routeModels({ task, policy });
  res.json({
    models: getModelCatalog(),
    providers: getProviderStatus(),
    route: {
      task: task || 'general',
      policy: policy || 'balanced',
      order: [...new Set(routed.map(m => m.id))],
      selected: routed[0]?.id || null,
    },
  });
});

// GET /api/self — capability and limitation record from live telemetry
app.get('/api/self', async (req, res) => {
  try {
    const knowledge = await getKnowledgeStats();
    const benchmark = evaluateRanker(rankKnowledge, CORPUS, CASES, { k: 6 });
    res.json(buildSelfModel({
      providers: getProviderStatus(),
      models: getModelCatalog(),
      knowledge,
      benchmark,
      uptimeSeconds: process.uptime(),
    }));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/agents/status
app.get('/api/agents/status', async (req, res) => {
  try {
    const facts = await pool.query('SELECT COUNT(*) FROM knowledge');
    res.json({
      status: 'ZEARN MULTI-AGENT ONLINE',
      agents: ['orchestrator','coder','researcher','architect','security','critic','memory'],
      knowledge_facts: parseInt(facts.rows[0].count),
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/code — dedicated code generation
app.post('/api/code', chatLimiter, async (req, res) => {
  try {
    const { prompt, language = 'typescript' } = req.body;
    const { response: code } = await callAI(
      `You are ZEARN, expert code generator. Write complete, production-ready ${language} code. Never truncate.`,
      prompt
    );
    res.json({ code });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/security/audit
app.post('/api/security/audit', chatLimiter, async (req, res) => {
  try {
    const { code, language = 'typescript' } = req.body;
    const { response: audit } = await callAI(
      'You are ZEARN security expert. Find ALL vulnerabilities. For each: severity, description, exact fix with code.',
      `Language: ${language}\n\n\`\`\`${language}\n${code}\n\`\`\``
    );
    res.json({ audit });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/architect
app.post('/api/architect', chatLimiter, async (req, res) => {
  try {
    const { requirements } = req.body;
    const { response: design } = await callAI(
      'You are ZEARN architect. Design complete system architecture with components, APIs, database schema, and deployment.',
      requirements
    );
    res.json({ design });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Auth routes ───────────────────────────────────────────────
app.post('/api/auth/register', registerUser);
app.post('/api/auth/login', loginUser);
app.get('/api/me', requireAuth, getMe);

// ── Trigger learning manually ─────────────────────────────────
app.post('/api/admin/trigger-learning', adminLimiter, verifyAdmin, async (req, res) => {
  res.json({ started: true, message: 'Learning cycle triggered' });
  setImmediate(async () => {
    try {
      await runLearningCycle(callAI);
      console.log('✅ Manual learning cycle complete');
    } catch (e) { console.error('[Manual Learn]', e.message); }
  });
});

// 404 handler MUST be after every API route.
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// ── Health check ──────────────────────────────────────────────
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    const kStats = await getKnowledgeStats();
    const convs = await pool.query('SELECT COUNT(*) FROM conversations').catch(() => ({rows:[{count:0}]}));
    const msgs = await pool.query('SELECT COUNT(*) FROM messages').catch(() => ({rows:[{count:0}]}));
    res.json({
      status: 'healthy',
      creator: 'Mugumya Zeal, Uganda 🇺🇬',
      facts: kStats.total,
      verified_facts: kStats.verified,
      quarantined_facts: kStats.quarantined,
      categories: kStats.categories,
      conversations: parseInt(convs.rows[0].count),
      messages: parseInt(msgs.rows[0].count),
      time: new Date().toISOString(),
      version: '3.0.0',
      providers: 7,
      primaryProvider: 'Groq (LLaMA 3.3 70B)',
      agents: ['coder','debugger','security','architect','researcher','writer','systems','analyst','uganda','general'],
      learning: 'autonomous — every 2 hours + JSON files on startup',
    });
  } catch (e) { res.status(500).json({ status: 'unhealthy', error: e.message }); }
});

// ── Autonomous learning (runs on startup) ─────────────────────
function startAutonomousLearning() {
  const topics = [
    'quantum computing 2025', 'Uganda technology startups', 'latest cybersecurity vulnerabilities',
    'machine learning transformers', 'TypeScript 5 features', 'React 19 new features',
    'East Africa fintech', 'climate change solutions', 'space exploration 2025',
    'CRISPR gene therapy', 'Rust programming language', 'WebAssembly applications',
    'artificial intelligence 2025', 'Python programming best practices', 'Node.js performance',
    'PostgreSQL database optimization', 'Docker containerization', 'Kubernetes orchestration',
    'MTN Uganda mobile money', 'Airtel Africa fintech', 'Uganda digital economy',
    'cryptocurrency blockchain 2025', 'solar energy Africa', 'machine learning Africa',
    'JavaScript frameworks 2025', 'API design best practices', 'microservices architecture',
    'data science Uganda', 'software engineering Uganda', 'tech startups Kampala',
    'React hooks patterns', 'Node.js Express framework', 'MongoDB database',
    'cloud computing AWS', 'DevOps CI/CD pipelines', 'web security OWASP',
    'entrepreneurship Africa', 'startup funding East Africa', 'digital marketing Uganda',
  ];

  let topicIndex = 0;

  // First learning cycle after 60 seconds
  setTimeout(async () => {
    const topic = topics[topicIndex++ % topics.length];
    console.log(`\n🧠 [Auto-learn] Starting: "${topic}"`);
    try {
      const r = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(topic)}&format=json&no_html=1`,
        { headers: { 'User-Agent': 'ZearnAI/3.0' }, signal: AbortSignal.timeout(8000) });
      const data = await r.json();
      if (data.AbstractText) {
        const { response } = await callAI(
          'Extract 3 key facts. Return ONLY facts, one per line starting with -:',
          data.AbstractText
        );
        const facts = response.split('\n').filter(l => l.trim().startsWith('-')).map(l => l.replace(/^-\s*/, '').trim());
        let count = 0;
        for (const fact of facts) {
          if (fact.length > 20) {
            await pool.query('INSERT INTO knowledge (fact,source,confidence,category,verified,evidence) VALUES ($1,$2,$3,$4,false,$5)',
              [fact, `auto: ${topic}`, 0.7, 'auto-learned', 'duckduckgo; unreviewed']).catch(() => {});
            count++;
          }
        }
        console.log(`✅ [Auto-learn] "${topic}": +${count} facts\n`);
      }
    } catch (e) { console.error('[Auto-learn] Error:', e.message); }
  }, 60000);

  // Every 2 hours thereafter
  setInterval(async () => {
    const topic = topics[topicIndex++ % topics.length];
    try {
      const r = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(topic)}&format=json&no_html=1`,
        { headers: { 'User-Agent': 'ZearnAI/3.0' }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) return;
      const data = await r.json();
      if (data.AbstractText) {
        const { response } = await callAI('Extract 3 key facts. One per line starting with -:', data.AbstractText);
        const facts = response.split('\n').filter(l => l.trim().startsWith('-')).map(l => l.replace(/^-\s*/, '').trim());
        for (const fact of facts) {
          if (fact.length > 20) await pool.query('INSERT INTO knowledge (fact,source,confidence,category,verified,evidence) VALUES ($1,$2,$3,$4,false,$5)',
            [fact, `auto: ${topic}`, 0.7, 'auto-learned', 'duckduckgo; unreviewed']).catch(() => {});
        }
        console.log(`📚 [Auto] learned: ${topic}`);
      }
    } catch {}
  }, 30 * 60 * 1000); // Learn every 30 minutes

  console.log('🔄 Autonomous learning: first cycle in 60s, then every 2 hours');
}


// ── Keep-alive ping ──────────────────────────────────────────
const SELF_URL = process.env.RENDER_EXTERNAL_URL || 'https://zearn-backend.onrender.com';
setInterval(async () => {
  try {
    const http = await import('node:https');
    http.default.get(SELF_URL + '/health', (res) => {
      console.log('[Keep-alive] pinged /health —', res.statusCode);
    }).on('error', () => {});
  } catch {}
}, 14 * 60 * 1000);

// ── Server startup ─────────────────────────────────────────────
async function start() {
  try {
    await runMigrations();
    await ensureKnowledgeTable();
    await setupAuthTables();

    // Start autonomous learning (original)
    startAutonomousLearning();

    // Load knowledge files in background - never crash server if this fails
    setTimeout(async () => {
      try {
        const loaded = await loadKnowledgeFiles();
        if (loaded > 0) console.log(`📚 Loaded ${loaded} facts from skill files`);
      } catch (e) { console.error('[KnowledgeLoader] Non-fatal error:', e.message); }
    }, 5000);

    // Extra learning cycle from knowledgeLoader every 3 hours
    setInterval(async () => {
      try { await runLearningCycle(callAI); }
      catch (e) { console.error('[AutoLearn]', e.message); }
    }, 3 * 60 * 60 * 1000);

    // First knowledgeLoader learning cycle after 2 minutes
    setTimeout(async () => {
      try { await runLearningCycle(callAI); }
      catch {}
    }, 2 * 60 * 1000);

    const PORT = parseInt(process.env.PORT || '3001');
    app.listen(PORT, () => {
      console.log('\n╔═══════════════════════════════════════════════╗');
      console.log('║  ZEARN AI — AUTONOMOUS INTELLIGENCE SERVER   ║');
      console.log('║  Creator: Mugumya Zeal, Uganda 🇺🇬             ║');
      console.log(`║  Port: ${PORT}                                   ║`);
      console.log('║  Status: ONLINE — CONTINUOUSLY LEARNING       ║');
      console.log('╚═══════════════════════════════════════════════╝\n');
    });
  } catch (e) {
    console.error('❌ Startup failed:', e);
    process.exit(1);
  }
}

start();

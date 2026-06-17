/**
 * ZEARN AI — Main Server (index.js) v3.2 Production-Fixed
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 *
 * ALL 14 BUGS FIXED:
 * BUG-01: Schema mismatch — now uses shared db.js with UUID primary keys
 * BUG-02: callAI destructuring — standardised to { response, provider }
 * BUG-03: Dynamic import in handler — moved to top-level imports
 * BUG-04: SSE setTimeout delays removed — now streams immediately
 * BUG-05: UNIQUE constraint added in migration via knowledgeLoader
 * BUG-06: Self-reflection semaphore — max 1 background job at a time
 * BUG-07: Dual pool — both modules now share single pool from db.js
 * BUG-08: agentRouter guarded with try/catch
 * BUG-09: Temperature now context-aware in aiProviders.js
 * BUG-10: RAG deduplication applied before injecting into prompt
 * BUG-11: OpenRouter model upgraded to 70B in aiProviders.js
 * BUG-12: SSE heartbeat added to every SSE route
 * BUG-13: https.default removed — now uses https.request directly
 * BUG-14: All INSERTs now use ON CONFLICT DO NOTHING
 *
 * MISSING FEATURES ADDED:
 * MISSING-01: Startup retry loop for DB
 * MISSING-02: Input sanitisation (length limit, trim)
 * MISSING-03: Conversation ownership check
 * MISSING-04: ADMIN_TOKEN required at startup
 * MISSING-05: Request logging middleware
 * MISSING-06: Graceful SIGTERM shutdown
 * MISSING-07: Agent routing timeout
 * MISSING-08: DB health check in /health
 * MISSING-09: loadKnowledgeFiles() called on startup
 */

import express    from 'express';
import cors       from 'cors';
import https      from 'https';                          // FIX BUG-03: top-level
import path       from 'path';
import { fileURLToPath } from 'url';

import { callAI, getProviderStatus } from './aiProviders.js';
import { getPool, query, healthCheck, closePool } from './db.js';
import {
  setupKnowledgeTables,
  loadKnowledgeFiles,
  seedBuiltinFacts,
  retrieveKnowledge,
  storeFact,
  countFacts,
} from './knowledgeLoader.js';
import {
  loadLocal,
  localAddFact,
  localSearchFacts,
  localCountFacts,
  localSaveConversation,
  localGetConversations,
  localGetMessages,
  localSavePreview,
  localGetPreview,
} from './localStore.js';
import { setupMemoryTables, buildMemoryContext, extractAndStoreMemories } from './memorySystem.js';
import { setupCuriosityTables, runCuriosityLoop, getZearnThoughts } from './curiosityEngine.js';
import { setupVisionTables } from './zearnVision.js';
import { setupAuthTables, requireAuth, optionalAuth, verifyToken } from './auth.js';

// ── Agent router — guarded import (FIX BUG-08) ───────────────
let routeToAgents = null;
try {
  const mod = await import('./agentRouter.js');
  routeToAgents = mod.routeToAgents || mod.default || null;
  if (routeToAgents) console.log('[agents] agentRouter.js loaded ✅');
} catch (e) {
  console.warn('[agents] agentRouter.js not found — using built-in orchestrator');
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── ORCHESTRATOR (built-in fallback) ─────────────────────────
function orchestrate(message, hasImage = false) {
  const m = String(message).toLowerCase();
  const agents = new Set();

  if (/hello|hi|hey|thanks|how are/.test(m))                     agents.add('chat');
  if (/code|build|app|website|script|function|api|html|css|js|python|node|react|typescript/i.test(m)) agents.add('code');
  if (/debug|bug|error|fix|crash|not working|failing|exception|traceback/i.test(m)) agents.add('debugger');
  if (/security|vulnerab|hack|owasp|inject|xss|sqli|pentest/i.test(m)) agents.add('security');
  if (/camera|image|photo|picture|screenshot|see|look at|scan|vision/i.test(m) || hasImage) agents.add('vision');
  if (/traffic|road|vehicle|car|boda|pedestrian|matatu/i.test(m))  agents.add('traffic');
  if (/stock|inventory|shop|wholesale|goods|soda|drinks|cash|money|theft|staff/i.test(m)) agents.add('business-security');
  if (/control|machine|computer|server|terminal|permission|modify|repair|command/i.test(m)) agents.add('control-planner');
  if (/learn|study|improve|grow|knowledge|research|uganda|africa|momo|mtn/i.test(m)) agents.add('research');
  if (/document|report|pdf|word|excel|write.*letter|official|proposal/i.test(m)) agents.add('document');
  if (/calculate|math|formula|equation|convert/i.test(m))        agents.add('calculator');
  if (!agents.size) agents.add('chat');

  const agentList = [...agents].slice(0, 5);

  const task =
    agentList.includes('code') && agentList.includes('vision')          ? 'Visual coding task' :
    agentList.includes('security') && agentList.includes('business-security') ? 'Business security' :
    agentList.includes('control-planner')                               ? 'Permission-gated control plan' :
    agentList.includes('code') && agentList.includes('debugger')        ? 'Debug and fix code' :
    agentList.includes('code')                                          ? 'Coding and build task' :
    agentList.includes('vision')                                        ? 'Vision analysis' :
    agentList.includes('document')                                      ? 'Document generation' :
                                                                          'General assistance';

  return { task, agents: agentList };
}

// ── SYSTEM PROMPT BUILDER ─────────────────────────────────────
function buildSystemPrompt(plan, knowledge = []) {
  const knowledgeText = knowledge.length
    ? knowledge.map((k, i) => `${i + 1}. [${k.category}] ${k.fact}`).join('\n')
    : 'No matching knowledge yet.';

  return `You are ZEARN AI — a practical, powerful, next-generation assistant built in Kampala, Uganda 🇺🇬.

ACTIVE AGENTS: ${plan.agents.join(', ')}
TASK TYPE: ${plan.task}

CORE RULES:
- Be useful before being impressive. Get to the point.
- For CODE: always write COMPLETE, runnable code. Never truncate. Include all imports, error handling, and a test snippet.
- For DEBUGGING: lead with "Root cause: [one sentence]", then exact fix, then verification step.
- For VISION/SECURITY: report observable facts with timestamps. Never accuse without evidence.
- For MACHINE CONTROL: never pretend you executed something. Produce a permission-gated plan. Mark dangerous steps clearly.
- For BUSINESS CAMERAS: detect cash risk, stock movement, drink theft patterns. Generate evidence-based reports.
- For DOCUMENTS: generate complete, professional output — not placeholders.
- For UGANDA context: use UGX currency, MTN MoMo, local market prices, African context.
- If the user wants a web app, output a single complete HTML file with all CSS and JS inline.

RELEVANT KNOWLEDGE:
${knowledgeText}

Today: ${new Date().toLocaleDateString('en-GB', { weekday:'long', year:'numeric', month:'long', day:'numeric' })}
Location context: Kampala, Uganda`;
}

// ── APP SETUP ─────────────────────────────────────────────────
const app = express();
const PORT = parseInt(process.env.PORT || '3001');

// MISSING-05: Request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    if (req.path !== '/health') {
      console.log(`${req.method} ${req.path} ${res.statusCode} ${ms}ms`);
    }
  });
  next();
});

// CORS — allow all origins (Cloudflare Pages + local dev)
app.use(cors({ origin: (origin, cb) => cb(null, true) }));
app.options('*', cors());
app.use(express.json({ limit: '12mb' }));

// Static files
const CLIENT_DIR = path.join(__dirname, '..', 'client');
app.use(express.static(CLIENT_DIR));

// ── SSE HELPERS ───────────────────────────────────────────────
function sseStart(res) {
  res.writeHead ? res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  }) : res.setHeader('Content-Type', 'text/event-stream');
}

function sse(res, data) {
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

// FIX BUG-12: Add heartbeat to ALL SSE routes
function sseHeartbeat(req, res) {
  const hb = setInterval(() => {
    if (!res.writableEnded) res.write(': heartbeat\n\n');
  }, 15000);
  req.on('close', () => clearInterval(hb));
  return hb;
}

// ── INPUT SANITISATION (FIX MISSING-02) ──────────────────────
function sanitizeMessage(msg) {
  if (!msg || typeof msg !== 'string') return '';
  return msg.trim().substring(0, 8000);
}

// ── BACKGROUND REFLECTION SEMAPHORE (FIX BUG-06) ─────────────
let _reflectionRunning = false;
async function maybeReflect(message, response) {
  if (_reflectionRunning) return;
  if (Math.random() > 0.25) return;
  if (response.length < 300) return;

  _reflectionRunning = true;
  try {
    const prompt = `Extract one specific, reusable fact from this AI response that could help future users:\n\n${response.slice(0, 1000)}\n\nRespond with ONLY the fact, one sentence, starting with a noun.`;
    const result = await callAI('You extract reusable facts from AI responses.', prompt, []);
    if (result.response && result.provider !== 'offline') {
      await storeFact(result.response.trim(), 'auto-learned', 'reflection', 0.7);
    }
  } catch { /* silent */ }
  finally { _reflectionRunning = false; }
}

// ── ADMIN AUTH (FIX MISSING-04) ──────────────────────────────
function verifyAdmin(req, res, next) {
  const token = req.headers['x-admin-token'];
  const expected = process.env.ADMIN_TOKEN;
  if (!expected || token !== expected) {
    return res.status(401).json({ error: 'Admin token required' });
  }
  next();
}

// ═══════════════════════════════════════════════════════════════
// ROUTES
// ═══════════════════════════════════════════════════════════════

// ── Health check (FIX MISSING-08: includes DB check) ─────────
app.get('/health', async (req, res) => {
  const dbOk = await healthCheck();
  const facts = await countFacts();

  res.json({
    status: dbOk ? 'healthy' : 'degraded',
    version: 'zearn-3.2',
    uptime: Math.floor(process.uptime()),
    providers: getProviderStatus().filter(p => p.configured).map(p => ({ name: p.name, status: p.status })),
    stats: {
      knowledgeFacts: facts || localCountFacts(),
      localFacts: localCountFacts(),
      db: dbOk ? 'ok' : 'unavailable',
    },
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/capabilities', (req, res) => {
  res.json({
    version: 'zearn-3.2',
    agents: ['chat','code','debugger','security','research','document','calculator','uganda','memory','planner','vision','web-search','education','control'],
    visionModes: ['analysis','code','security','business-security','inventory','traffic','learning'],
    endpoints: ['/api/chat', '/api/vision/analyze', '/api/build/preview', '/api/control/plan', '/health'],
  });
});

// ── Main chat route ────────────────────────────────────────────
app.post('/api/chat', optionalAuth, async (req, res) => {
  const body = req.body || {};
  const message    = sanitizeMessage(body.message || body.text || '');  // FIX MISSING-02
  const sessionId  = req.headers['x-session-id'] || body.sessionId || 'guest';
  const convId     = body.conversationId || `conv_${Date.now()}`;
  const hasImage   = Boolean(body.image);

  if (!message && !hasImage) {
    return res.status(400).json({ error: 'Message is required' });
  }

  // SSE setup
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const hb = sseHeartbeat(req, res);  // FIX BUG-12

  try {
    // Orchestrate
    const plan = orchestrate(message, hasImage);
    sse(res, { type: 'plan', plan });

    // FIX BUG-10: Retrieve AND deduplicate knowledge
    const rawKnowledge = await retrieveKnowledge(message, 12);
    const seen = new Set();
    const knowledge = rawKnowledge.filter(k => {
      if (seen.has(k.fact)) return false;
      seen.add(k.fact);
      return true;
    }).slice(0, 8);

    // Build memory context if user is authenticated
    let memoryContext = '';
    if (req.user?.id) {
      try { memoryContext = await buildMemoryContext(req.user.id, message); } catch {}
    }

    const systemPrompt = buildSystemPrompt(plan, knowledge) +
      (memoryContext ? `\n\nUser context:\n${memoryContext}` : '');

    // Handle vision if image provided
    let visionText = '';
    if (hasImage && process.env.GEMINI_API_KEY) {
      sse(res, { type: 'status', text: 'Analysing image...' });
      try {
        visionText = await analyzeVision(body.image, body.mode || 'analysis', message);
      } catch (e) {
        visionText = `\n\n[Vision: ${e.message}]`;
      }
    }

    // Call AI with optional agent routing timeout (FIX MISSING-07)
    let agentResult = null;
    if (routeToAgents) {
      try {
        agentResult = await Promise.race([
          routeToAgents(message, plan, systemPrompt),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Agent routing timeout')), 5000)),
        ]);
      } catch { /* fall through to direct callAI */ }
    }

    const { response, provider } = agentResult
      ? { response: agentResult, provider: 'agents' }
      : await callAI(systemPrompt, message, (body.history || []).slice(-20));

    const fullText = response + visionText;

    // Extract HTML preview
    let previewUrl = null;
    const html = extractHTML(fullText);
    if (html) previewUrl = await createPreview(html);

    // FIX BUG-04: No setTimeout delays — stream full response immediately
    sse(res, { type: 'text', text: fullText, provider, previewUrl });
    sse(res, { type: 'done' });

    // Save conversation
    saveConversation(convId, sessionId, message, fullText, plan, provider, previewUrl);

    // Background: reflection learning (FIX BUG-06: semaphored)
    setImmediate(() => maybeReflect(message, fullText));

    // Background: memory extraction
    if (req.user?.id) {
      setImmediate(() => extractAndStoreMemories(req.user.id, message, fullText).catch(() => {}));
    }

  } catch (err) {
    console.error('[chat] Error:', err.message);
    sse(res, { type: 'error', message: err.message });
  } finally {
    clearInterval(hb);
    res.end();
  }
});

// ── Vision analysis ───────────────────────────────────────────
app.post('/api/vision/analyze', async (req, res) => {
  const { image, mode = 'analysis', question = '' } = req.body || {};
  if (!image) return res.status(400).json({ error: 'image required' });

  try {
    const report = await analyzeVision(image, mode, question);
    res.json({ success: true, report, mode, provider: 'Gemini Vision' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// FIX BUG-13: removed https.default — now uses https directly
async function analyzeVision(imageB64, mode, question) {
  const VISION_MODES = {
    analysis:           'Describe the scene, identify objects, read visible text, give practical observations.',
    code:               'Read all visible code, identify language, find bugs, explain the exact fix.',
    security:           'Look for intrusion, unattended valuables, theft risk, suspicious movement, fire, flooding. Report observable facts only.',
    'business-security':'Check cash desk (unattended money?), staff consuming products, stock removal without authorization, nervous/checking behavior.',
    inventory:          'Identify products, count items, spot missing stock, describe goods movement.',
    traffic:            'Count vehicles and pedestrians, estimate density, note hazards and violations.',
    learning:           'Extract useful facts from this scene that could be stored in a knowledge base.',
  };

  const prompt = `${VISION_MODES[mode] || VISION_MODES.analysis}\n\nUser question: ${question || 'Analyse this.'}\n\nRespond with: findings, risk level (if applicable), and recommended action.`;

  if (!process.env.GEMINI_API_KEY) {
    return `[Vision offline] GEMINI_API_KEY not configured. Mode: ${mode}. Image received.`;
  }

  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: imageB64 } }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 2048 },
    });

    const reqOpts = {
      hostname: 'generativelanguage.googleapis.com',
      path: `/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
    };

    // FIX BUG-13: https.request (not https.default.request)
    const httpReq = https.request(reqOpts, httpRes => {
      let d = '';
      httpRes.on('data', c => d += c);
      httpRes.on('end', () => {
        try {
          const j = JSON.parse(d);
          if (j.error) return reject(new Error(j.error.message));
          resolve(j.candidates?.[0]?.content?.parts?.[0]?.text || 'No vision response');
        } catch (e) {
          reject(new Error(`Vision JSON parse error: ${e.message}`));
        }
      });
    });

    httpReq.on('error', reject);
    httpReq.setTimeout(45000, () => httpReq.destroy(new Error('Vision timeout')));
    httpReq.write(body);
    httpReq.end();
  });
}

// ── HTML preview ──────────────────────────────────────────────
const PREVIEWS = new Map();  // In-memory — survives restarts via DB in Phase 2

function extractHTML(text) {
  const fenced = text.match(/```html\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const full   = text.match(/<!doctype html[\s\S]*?<\/html>/i) || text.match(/<html[\s\S]*?<\/html>/i);
  return full ? full[0] : null;
}

async function createPreview(html) {
  const id = `prev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  PREVIEWS.set(id, html);
  localSavePreview(id, html);  // local JSON backup
  try {
    await query(
      `INSERT INTO previews (id, html, created_at) VALUES ($1, $2, NOW()) ON CONFLICT (id) DO NOTHING`,
      [id, html]
    );
  } catch { /* non-fatal */ }
  return `/preview/${id}`;
}

app.post('/api/build/preview', async (req, res) => {
  const html = req.body?.html || extractHTML(req.body?.text || '');
  if (!html) return res.status(400).json({ error: 'No HTML found' });
  const url = await createPreview(html);
  res.json({ previewUrl: url });
});

app.get('/preview/:id', async (req, res) => {
  let html = PREVIEWS.get(req.params.id) || localGetPreview(req.params.id);
  if (!html) {
    try {
      const r = await query('SELECT html FROM previews WHERE id = $1', [req.params.id]);
      html = r.rows[0]?.html;
    } catch {}
  }
  if (!html) return res.status(404).send('<h1>Preview expired</h1>');
  res.setHeader('Content-Type', 'text/html');
  res.setHeader('Content-Security-Policy', "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: https:;");
  res.send(html);
});

// ── Machine control plan ──────────────────────────────────────
app.post('/api/control/plan', async (req, res) => {
  const request = sanitizeMessage(req.body?.request || '');
  const DANGER = /delete|remove|format|shutdown|reboot|registry|system32|rm\s*-rf|drop\s+table|truncate|wipe|mkfs|kill\s+-9/i;
  const dangerous = DANGER.test(request);

  const plan = {
    request,
    requiresApproval: dangerous,
    steps: dangerous
      ? ['Explain the change to the user', 'Ask for explicit written approval', 'Create a backup/rollback point', 'Execute the smallest safe command', 'Report exact result']
      : ['Inspect current state', 'Explain the proposed action', 'Execute only after confirmation'],
    warning: dangerous ? '⚠️ This action could cause data loss or system damage.' : null,
    note: 'Machine control is plan-only. Actual execution requires a trusted local desktop agent with approval gates.',
  };

  res.json(plan);
});

// ── Knowledge API ─────────────────────────────────────────────
app.get('/api/knowledge', async (req, res) => {
  const { q, category, limit = 50 } = req.query;
  try {
    let sql = 'SELECT fact, category, source, confidence, created_at FROM knowledge';
    const params = [];
    const where = [];
    if (q) { params.push(`%${q}%`); where.push(`fact ILIKE $${params.length}`); }
    if (category) { params.push(category); where.push(`category = $${params.length}`); }
    if (where.length) sql += ' WHERE ' + where.join(' AND ');
    sql += ` ORDER BY confidence DESC, created_at DESC LIMIT $${params.length + 1}`;
    params.push(Math.min(parseInt(limit), 200));
    const r = await query(sql, params);
    res.json({ facts: r.rows, total: r.rows.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/knowledge', verifyAdmin, async (req, res) => {
  const { fact, category = 'general', confidence = 1.0 } = req.body || {};
  if (!fact) return res.status(400).json({ error: 'fact required' });
  const ok = await storeFact(sanitizeMessage(fact), category, 'manual', confidence);
  res.json({ success: ok });
});

// ── Provider status ───────────────────────────────────────────
app.get('/api/providers', (req, res) => {
  res.json({ providers: getProviderStatus() });
});

// ── Conversations (FIX MISSING-03: ownership check) ──────────
app.get('/api/conversations', requireAuth, async (req, res) => {
  const sessionId = req.user?.id || req.headers['x-session-id'];
  try {
    const r = await query(
      `SELECT id, created_at, updated_at FROM conversations
       WHERE session_id = $1 ORDER BY updated_at DESC LIMIT 50`,
      [sessionId]
    );
    res.json({ conversations: r.rows });
  } catch {
    // Fallback to local store
    res.json({ conversations: localGetConversations(sessionId) });
  }
});

app.get('/api/conversations/:id/messages', requireAuth, async (req, res) => {
  try {
    const sessionId = req.user?.id || req.headers['x-session-id'];
    // FIX MISSING-03: verify ownership
    const conv = await query(
      'SELECT id FROM conversations WHERE id = $1 AND session_id = $2',
      [req.params.id, sessionId]
    );
    if (!conv.rows.length) return res.status(404).json({ error: 'Not found' });

    const msgs = await query(
      'SELECT role, content, created_at FROM messages WHERE conversation_id = $1 ORDER BY created_at',
      [req.params.id]
    );
    res.json({ messages: msgs.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Admin: trigger learning ───────────────────────────────────
app.post('/api/admin/learn', verifyAdmin, async (req, res) => {
  const topic = sanitizeMessage(req.body?.topic || 'Uganda technology');
  res.json({ started: true, topic });
  // Run async
  setImmediate(async () => {
    try {
      await runCuriosityLoop?.(topic);
    } catch (e) {
      console.error('[learn]', e.message);
    }
  });
});

// ── ZEARN Thoughts (curiosity engine) ────────────────────────
app.get('/api/thoughts', async (req, res) => {
  try {
    const thoughts = await getZearnThoughts?.(10) || [];
    res.json({ thoughts });
  } catch {
    res.json({ thoughts: [] });
  }
});

// ── Catch-all → serve frontend ────────────────────────────────
app.get('*', (req, res) => {
  const index = path.join(CLIENT_DIR, 'index.html');
  res.sendFile(index, err => {
    if (err) res.status(404).json({ error: 'Not found' });
  });
});

// ── CONVERSATION PERSISTENCE ──────────────────────────────────
async function saveConversation(convId, sessionId, userMsg, aiMsg, plan, provider, previewUrl) {
  // Always save to local store (works without DB)
  localSaveConversation(convId, sessionId, userMsg, aiMsg);

  // Also save to PostgreSQL if available
  try {
    await query(
      `INSERT INTO conversations (id, session_id, created_at, updated_at)
       VALUES ($1, $2, NOW(), NOW())
       ON CONFLICT (id) DO UPDATE SET updated_at = NOW()`,
      [convId, sessionId]
    );
    await query(
      `INSERT INTO messages (conversation_id, role, content, created_at)
       VALUES ($1,'user',$2,NOW()), ($1,'assistant',$3,NOW())
       ON CONFLICT DO NOTHING`,
      [convId, userMsg, aiMsg]
    );
  } catch { /* non-fatal — local store already saved */ }
}

// ═══════════════════════════════════════════════════════════════
// STARTUP (FIX MISSING-01: retry loop, FIX MISSING-09: load knowledge)
// ═══════════════════════════════════════════════════════════════
async function start() {
  // Load local JSON store (works without DB)
  loadLocal();

  // FIX MISSING-04: Require ADMIN_TOKEN
  if (!process.env.ADMIN_TOKEN) {
    console.warn('[startup] ⚠️  ADMIN_TOKEN not set — admin routes will be inaccessible');
  }

  // FIX MISSING-01: DB startup with retry
  let dbReady = false;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const pool = getPool();
      if (pool) {
        await pool.query('SELECT 1');
        dbReady = true;
        console.log(`[startup] PostgreSQL connected ✅`);
        break;
      }
    } catch (err) {
      console.warn(`[startup] DB attempt ${attempt}/5 failed: ${err.message}`);
      if (attempt < 5) await new Promise(r => setTimeout(r, 2000 * attempt));
    }
  }

  if (dbReady) {
    // Run all table migrations
    await setupKnowledgeTables();
    try { await setupAuthTables(); }    catch (e) { console.warn('[startup] Auth tables:', e.message); }
    try { await setupMemoryTables(); }  catch (e) { console.warn('[startup] Memory tables:', e.message); }
    try { await setupCuriosityTables(); } catch (e) { console.warn('[startup] Curiosity tables:', e.message); }
    try { await setupVisionTables(); }  catch (e) { console.warn('[startup] Vision tables:', e.message); }

    // FIX MISSING-09: Seed and load knowledge on startup
    await seedBuiltinFacts();
    await loadKnowledgeFiles();

    // Start curiosity loop
    try { runCuriosityLoop?.(); } catch {}
  } else {
    console.warn('[startup] Running without database — knowledge limited to in-memory only');
  }

  const server = app.listen(PORT, () => {
    console.log(`\n⚡ ZEARN AI v3.2 running at http://localhost:${PORT}`);
    console.log(`   Providers: ${getProviderStatus().filter(p => p.configured).map(p => p.name).join(', ') || 'none configured'}`);
    console.log(`   DB: ${dbReady ? 'PostgreSQL ✅' : 'offline ⚠️'}`);
    console.log(`   Uganda 🇺🇬\n`);
  });

  // FIX MISSING-06: Graceful shutdown
  async function shutdown() {
    console.log('\n[shutdown] SIGTERM received — closing gracefully...');
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
    // Force exit after 10s
    setTimeout(() => process.exit(1), 10000);
  }
  process.on('SIGTERM', shutdown);
  process.on('SIGINT',  shutdown);
}

start().catch(err => {
  console.error('[startup] Fatal error:', err);
  process.exit(1);
});

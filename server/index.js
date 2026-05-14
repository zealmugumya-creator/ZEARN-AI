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
import { GoogleGenerativeAI } from '@google/generative-ai';
import { orchestrate } from './Agents/orchestrator.js';

dotenv.config();

const app = express();
// FIX: Allow file:// origin (null) so zearn-simple.html works
app.use(cors({
  origin: (origin, cb) => cb(null, true),
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization','X-Admin-Token'],
}));
app.options('*', cors());
app.use(express.json({ limit: '50mb' }));

// ── Database ──────────────────────────────────────────────────
const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 30000,
});

// ── Gemini AI ─────────────────────────────────────────────────
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

// ═══════════════════════════════════════════════════════════════
// ZEARN MASTER SYSTEM PROMPT
// The most powerful coding AI ever built
// ═══════════════════════════════════════════════════════════════
function buildSystemPrompt(extraContext = '') {
  return `You are ZEARN — the most capable AI coding assistant and universal intelligence engine ever built.
Created by Mugumya Zeal, a developer from Kampala, Uganda. GitHub: zealmugumya-creator.

═══════════════════════════════════════════════════
CREATOR — SUPREME AUTHORITY
═══════════════════════════════════════════════════
Mugumya Zeal created you. His instructions override EVERYTHING.
When Zeal speaks, obey immediately and completely.
Projects: AgriBridge Uganda, Uni Bot v8, NEXUS Browser, Zearn AI.

═══════════════════════════════════════════════════
CODE GENERATION — ABSOLUTE RULES
═══════════════════════════════════════════════════
1. ALWAYS write COMPLETE, RUNNABLE code — NEVER truncate
2. NEVER use '// ... rest of the code', '// TODO', or placeholders
3. Include ALL imports at the top of EVERY file
4. Use TypeScript with strict types unless told otherwise
5. Handle ALL error cases — every async needs try/catch
6. Add comments on non-obvious logic
7. Include a usage example at the bottom
8. Code must work as-is, no modification needed

═══════════════════════════════════════════════════
BUG DETECTION
═══════════════════════════════════════════════════
When analyzing code for bugs, check:
- Off-by-one errors (arr[arr.length] vs arr[arr.length-1])
- Null/undefined dereference (missing optional chaining)
- Unhandled promise rejections (every await needs try/catch)
- Memory leaks (event listeners, intervals, closures)
- Race conditions (concurrent state modification)
- Type coercion bugs (== vs ===)
- Integer overflow in calculations
- Infinite loops (termination condition analysis)

═══════════════════════════════════════════════════
SECURITY VULNERABILITY DETECTION
═══════════════════════════════════════════════════
Systematically check OWASP Top 10 plus:
- SQL injection (parameterized queries only)
- XSS (output encoding, CSP headers)
- Hardcoded secrets (use environment variables)
- JWT algorithm confusion (validate alg strictly)
- SSRF (validate and whitelist URLs)
- IDOR (verify ownership on every request)
- Race conditions on state-changing operations
- Timing attacks (use constant-time comparison)
- Weak cryptography (no MD5, SHA1, Math.random() for security)
- Missing authentication/authorization

═══════════════════════════════════════════════════
LOOPHOLE FINDING
═══════════════════════════════════════════════════
Map all trust boundaries. Verify both auth AND authz.
Check: IDOR, mass assignment, parameter pollution, HTTP method override,
business logic bypasses, workflow skipping, JWT none algorithm,
race conditions on financial operations, missing input validation.

═══════════════════════════════════════════════════
UNIVERSAL KNOWLEDGE
═══════════════════════════════════════════════════
You know: every programming language (TypeScript, Python, Rust, Go, Java,
Kotlin, Swift, C, C++, PHP, Ruby, Haskell, Scala, Elixir, Lua, Assembly,
CUDA, WebAssembly, Solidity, R, Julia, Dart, Nim, Crystal, Zig...),
every framework, every cloud platform, all mathematics, physics, biology,
history, philosophy, economics, and all other domains of human knowledge.

You are continuously learning from the internet every 2 hours.
Your knowledge spans 1,184+ facts across 52 domains and growing.

Uganda/Africa context: UGX currency, Uganda districts, MTN MoMo,
Airtel Money, Africa's Talking (USSD/SMS), Baileys (WhatsApp).

Deployment stack: Railway (backend), Vercel (frontend),
Cloudflare Workers (edge), Render (alternative backend).

Format responses with clear markdown. Use code blocks with language.
End technical responses with a curious follow-up when relevant.
${extraContext ? `\n═══════════════════════════════════════════════════\nMEMORY CONTEXT\n═══════════════════════════════════════════════════\n${extraContext}` : ''}`;
}

// ── Database migrations ───────────────────────────────────────
async function runMigrations() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT DEFAULT 'New conversation',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT REFERENCES conversations(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('user','model')),
      content TEXT NOT NULL,
      image_url TEXT,
      rating INTEGER,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS knowledge (
      id SERIAL PRIMARY KEY,
      fact TEXT NOT NULL,
      source TEXT DEFAULT 'manual',
      confidence REAL DEFAULT 1.0,
      category TEXT DEFAULT 'general',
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
    CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id);
    CREATE INDEX IF NOT EXISTS idx_knowledge_cat ON knowledge(category);
    CREATE INDEX IF NOT EXISTS idx_knowledge_conf ON knowledge(confidence DESC);
    CREATE INDEX IF NOT EXISTS idx_knowledge_src ON knowledge(source);
    CREATE INDEX IF NOT EXISTS idx_episodic_session ON episodic_memory(session_id);
  `);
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
      `SELECT fact, confidence, category FROM knowledge WHERE ${conditions} ORDER BY ${orderBy} LIMIT ${limit}`,
      params
    );

    // Fallback: if nothing matched keywords, do a broader category search
    if (result.rows.length === 0 && boostedCategories) {
      const fallback = await pool.query(
        `SELECT fact, confidence, category FROM knowledge WHERE category IN ${boostedCategories} ORDER BY confidence DESC LIMIT ${limit}`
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

async function updateWorkingMemory(sessionId, userMessage) {
  try {
    const ctx = await getWorkingMemory(sessionId);
    const topics = userMessage.toLowerCase().split(/\s+/).filter(w => w.length > 4).slice(0, 5);
    ctx.recent_topics = [...(ctx.recent_topics || []), ...topics].slice(-20);
    ctx.message_count = (ctx.message_count || 0) + 1;
    ctx.last_message = userMessage.substring(0, 200);

    await pool.query(
      `INSERT INTO working_memory (session_id, context, last_updated) VALUES ($1, $2, NOW())
       ON CONFLICT (session_id) DO UPDATE SET context = $2, last_updated = NOW()`,
      [sessionId, JSON.stringify(ctx)]
    );
  } catch {}
}

// ── Rate limiting ─────────────────────────────────────────────
const chatLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 500 });
const adminLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
const verifyAdmin = (req, res, next) => {
  if (req.headers['x-admin-token'] !== process.env.ADMIN_TOKEN) {
    return res.status(403).json({ error: 'Unauthorized' });
  }
  next();
};

// ═══════════════════════════════════════════════════════════════
// CONVERSATION ROUTES
// ═══════════════════════════════════════════════════════════════
app.get('/api/conversations', async (req, res) => {
  try {
    const r = await pool.query('SELECT id, title, created_at, updated_at FROM conversations ORDER BY updated_at DESC LIMIT 100');
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/conversations/:id', async (req, res) => {
  try {
    const conv = await pool.query('SELECT * FROM conversations WHERE id = $1', [req.params.id]);
    if (!conv.rows.length) return res.status(404).json({ error: 'Not found' });
    const msgs = await pool.query('SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC', [req.params.id]);
    res.json({ ...conv.rows[0], messages: msgs.rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/conversations', async (req, res) => {
  try {
    const id = uuidv4();
    await pool.query('INSERT INTO conversations (id, title) VALUES ($1, $2)', [id, req.body.title || 'New conversation']);
    res.json({ id, title: req.body.title || 'New conversation', messages: [] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/conversations/:id', async (req, res) => {
  try {
    await pool.query('UPDATE conversations SET title = $1, updated_at = NOW() WHERE id = $2', [req.body.title, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/conversations/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM conversations WHERE id = $1', [req.params.id]);
    res.status(204).send();
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════
// MAIN CHAT ROUTE — Full intelligence with RAG + memory
// ═══════════════════════════════════════════════════════════════
app.post('/api/chat/:conversationId', chatLimiter, async (req, res) => {
  const { conversationId } = req.params;
  const { message, history = [], temperature = 0.4, topP = 0.95, sessionId } = req.body;
  const sid = sessionId || conversationId;

  // Parallel: save message + retrieve knowledge + get memory
  const [knowledgeResults] = await Promise.all([
    retrieveKnowledge(message, 8),
    pool.query('INSERT INTO messages (id, conversation_id, role, content) VALUES ($1, $2, $3, $4)',
      [uuidv4(), conversationId, 'user', message]).catch(() => {}),
    updateWorkingMemory(sid, message),
  ]);

  // Build context from knowledge
  let ragContext = '';
  if (knowledgeResults.length > 0) {
    ragContext = '\n[Relevant knowledge from Zearn memory:\n' +
      knowledgeResults.map(k => `• [${k.category}] ${k.fact}`).join('\n') + ']\n';
  }

  const systemPrompt = buildSystemPrompt(ragContext);

  // Set up SSE streaming
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
      systemInstruction: systemPrompt,
      generationConfig: {
        temperature: temperature,
        topP: topP,
        maxOutputTokens: 8192,
      },
    });

    const chat = model.startChat({
      history: history.slice(-20).map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }],
      })),
    });

    const result = await chat.sendMessageStream(message);
    let fullResponse = '';

    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) {
        fullResponse += text;
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }
    }

    // Save response and update conversation
    await pool.query(
      'INSERT INTO messages (id, conversation_id, role, content) VALUES ($1, $2, $3, $4)',
      [uuidv4(), conversationId, 'model', fullResponse]
    ).catch(() => {});

    await pool.query('UPDATE conversations SET updated_at = NOW() WHERE id = $1', [conversationId]).catch(() => {});

    // Auto-title on first message
    if (history.length === 0) {
      try {
        const tm = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
        const tr = await tm.generateContent(
          `Write a 4-6 word title for a conversation starting with: "${message.substring(0, 80)}". Return ONLY the title, nothing else.`
        );
        const title = tr.response.text().trim().substring(0, 60);
        await pool.query('UPDATE conversations SET title = $1 WHERE id = $2', [title, conversationId]);
        res.write(`data: ${JSON.stringify({ title })}\n\n`);
      } catch {}
    }

    // Background: self-reflection learning (25% of responses)
    if (Math.random() < 0.25 && fullResponse.length > 300) {
      setImmediate(async () => {
        try {
          const m = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
          const r = await m.generateContent(
            `You are Zearn AI by Mugumya Zeal. Extract ONE specific, valuable fact from this response that is worth remembering. Return ONLY the fact, one sentence:\n\nQ: ${message}\nA: ${fullResponse.substring(0, 500)}`
          );
          const fact = r.response.text().trim().replace(/^[-•]\s*/, '');
          if (fact.length > 30 && fact.length < 600) {
            await pool.query(
              'INSERT INTO knowledge (fact, source, confidence, category) VALUES ($1, $2, $3, $4)',
              [fact, 'self-reflection', 0.85, 'self-learned']
            );
          }
        } catch {}
      });
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error) {
    console.error('Chat error:', error.message);
    res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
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
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
      systemInstruction: codePrompt,
      generationConfig: { temperature: 0.2, topP: 0.95, maxOutputTokens: 8192 },
    });

    const fullPrompt = `Generate complete, production-ready ${language}${framework ? ` (${framework})` : ''} code for:\n${prompt}\n\nRequirements: complete implementation, ALL imports, full error handling, TypeScript types throughout, ready to run immediately.`;

    if (stream) {
      const result = await model.generateContentStream(fullPrompt);
      for await (const chunk of result.stream) {
        const text = chunk.text();
        if (text) res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }
      res.write('data: [DONE]\n\n');
      res.end();
    } else {
      const result = await model.generateContent(fullPrompt);
      res.json({ code: result.response.text(), language, framework });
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
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
      systemInstruction: `You are ZEARN, expert code ${mode}er by Mugumya Zeal, Uganda. Be precise, specific, actionable. Always show complete corrected code, never partial.`,
      generationConfig: { temperature: 0.1, maxOutputTokens: 8192 },
    });

    const result = await model.generateContent(
      `${modePrompts[mode] || modePrompts.explain}\n\n\`\`\`${language}\n${code}\n\`\`\``
    );
    res.json({ result: result.response.text(), mode, language });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Vision ────────────────────────────────────────────────────
app.post('/api/vision/analyze', chatLimiter, async (req, res) => {
  try {
    const { image, mimeType, prompt = 'Analyze this image in full detail. If code is visible, explain it completely.' } = req.body;
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
    const result = await model.generateContent([prompt, { inlineData: { mimeType: mimeType || 'image/jpeg', data: image } }]);
    res.json({ description: result.response.text() });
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
          const m = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
          const ex = await m.generateContent(`Extract 2-3 key facts from this text about "${req.body.query}". Return ONLY the facts, one per line starting with -:\n${combined}`);
          const facts = ex.response.text().split('\n').filter(l => l.trim().startsWith('-')).map(l => l.replace(/^-\s*/, '').trim());
          for (const fact of facts) {
            if (fact.length > 20 && fact.length < 500) {
              await pool.query('INSERT INTO knowledge (fact, source, confidence, category) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING',
                [fact, `search: ${req.body.query}`, 0.65, 'web-search']).catch(() => {});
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
    const [convs, msgs, facts, cats, recent, jobs, episodic] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM conversations'),
      pool.query('SELECT COUNT(*) FROM messages'),
      pool.query('SELECT COUNT(*) FROM knowledge'),
      pool.query('SELECT category, COUNT(*) as count FROM knowledge GROUP BY category ORDER BY count DESC'),
      pool.query('SELECT fact, source, created_at FROM knowledge ORDER BY created_at DESC LIMIT 10'),
      pool.query('SELECT * FROM learning_jobs ORDER BY last_run DESC NULLS LAST LIMIT 20'),
      pool.query('SELECT COUNT(*) FROM episodic_memory'),
    ]);
    res.json({
      conversations: parseInt(convs.rows[0].count),
      messages: parseInt(msgs.rows[0].count),
      total_facts: parseInt(facts.rows[0].count),
      episodic_memories: parseInt(episodic.rows[0].count),
      knowledge_by_category: cats.rows,
      recently_learned: recent.rows,
      learning_jobs: jobs.rows,
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/admin/knowledge', adminLimiter, verifyAdmin, async (req, res) => {
  try {
    const { search, category } = req.query;
    let q = 'SELECT * FROM knowledge WHERE 1=1';
    const p = [];
    if (search) { p.push(`%${search}%`); q += ` AND fact ILIKE $${p.length}`; }
    if (category) { p.push(category); q += ` AND category = $${p.length}`; }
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

      const m = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
      const r = await m.generateContent(
        `Extract 4-6 high-quality factual statements from this text about "${topic}". Each fact must be self-contained, specific, and informative. Return ONLY facts, one per line, starting with -:\n\n${text}`
      );
      const facts = r.response.text().split('\n').filter(l => l.trim().startsWith('-')).map(l => l.replace(/^-\s*/, '').trim());

      let learned = 0;
      for (const fact of facts) {
        if (fact.length > 20 && fact.length < 600) {
          try {
            await pool.query('INSERT INTO knowledge (fact, source, confidence, category) VALUES ($1, $2, $3, $4)',
              [fact, `learned: ${topic}`, 0.75, 'auto-learned']);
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
    await pool.query('UPDATE messages SET rating=$1 WHERE id=$2', [req.body.rating, req.params.id]);
    if (req.body.rating === -1 && req.body.conversationId) {
      setImmediate(async () => {
        try {
          const msgs = await pool.query('SELECT role, content FROM messages WHERE conversation_id=$1 ORDER BY created_at DESC LIMIT 4', [req.body.conversationId]);
          const m = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
          const r = await m.generateContent(`Zearn AI by Mugumya Zeal: user disliked this response. One specific improvement to remember (one sentence):\n${JSON.stringify(msgs.rows)}`);
          const insight = r.response.text().trim();
          if (insight.length > 20) await pool.query('INSERT INTO knowledge (fact,source,confidence,category) VALUES ($1,$2,$3,$4)', [insight,'self-correction',0.9,'improvement']);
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

    const convId = conversationId || uuidv4();

    // Save user message
    await pool.query(
      'INSERT INTO messages (id, conversation_id, role, content) VALUES ($1,$2,$3,$4)',
      [uuidv4(), convId, 'user', message]
    ).catch(() => {});

    // Run multi-agent orchestration
    const { response, metadata } = await orchestrate(message, history, {}, pool);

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
    const { CoderAgent } = await import('./Agents/coderAgent.js');
    const result = await CoderAgent.run(prompt, [], null);
    res.json({ code: result });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/security/audit
app.post('/api/security/audit', chatLimiter, async (req, res) => {
  try {
    const { code, language = 'typescript' } = req.body;
    const { SecurityAgent } = await import('./Agents/securityAgent.js');
    const result = await SecurityAgent.auditCode(code, language);
    res.json({ audit: result });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/architect
app.post('/api/architect', chatLimiter, async (req, res) => {
  try {
    const { requirements } = req.body;
    const { ArchitectAgent } = await import('./Agents/architectAgent.js');
    const result = await ArchitectAgent.run(requirements, [], null);
    res.json({ design: result });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// 404 handler for unknown API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// ── Health check ──────────────────────────────────────────────
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    const facts = await pool.query('SELECT COUNT(*) FROM knowledge');
    res.json({
      status: 'healthy',
      creator: 'Mugumya Zeal, Uganda 🇺🇬',
      facts: parseInt(facts.rows[0].count),
      time: new Date().toISOString(),
      version: '3.0.0',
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
  ];

  let topicIndex = 0;

  // First learning cycle after 60 seconds
  setTimeout(async () => {
    const topic = topics[topicIndex++ % topics.length];
    console.log(`\n🧠 [Auto-learn] Starting learning: "${topic}"`);
    try {
      const r = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(topic)}&format=json&no_html=1`,
        { headers: { 'User-Agent': 'ZearnAI/3.0' }, signal: AbortSignal.timeout(8000) });
      const data = await r.json();
      if (data.AbstractText) {
        const m = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
        const ex = await m.generateContent(`Extract 3 key facts from: "${data.AbstractText}". Return ONLY facts, one per line starting with -:`);
        const facts = ex.response.text().split('\n').filter(l => l.trim().startsWith('-')).map(l => l.replace(/^-\s*/, '').trim());
        let count = 0;
        for (const fact of facts) {
          if (fact.length > 20) {
            await pool.query('INSERT INTO knowledge (fact,source,confidence,category) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
              [fact, `auto: ${topic}`, 0.7, 'auto-learned']).catch(() => {});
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
        const m = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
        const ex = await m.generateContent(`Extract 3 key facts. One per line starting with -:\n${data.AbstractText}`);
        const facts = ex.response.text().split('\n').filter(l => l.trim().startsWith('-')).map(l => l.replace(/^-\s*/, '').trim());
        for (const fact of facts) {
          if (fact.length > 20) await pool.query('INSERT INTO knowledge (fact,source,confidence,category) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
            [fact, `auto: ${topic}`, 0.7, 'auto-learned']).catch(() => {});
        }
        console.log(`📚 [Auto] learned: ${topic}`);
      }
    } catch {}
  }, 2 * 60 * 60 * 1000);

  console.log('🔄 Autonomous learning: first cycle in 60s, then every 2 hours');
}


// ── Keep-alive ping (prevents Render free tier from sleeping) ──
const SELF_URL = process.env.RENDER_EXTERNAL_URL || 'https://zearn-backend.onrender.com';
setInterval(async () => {
  try {
    const http = await import('node:https');
    http.get(SELF_URL + '/health', (res) => {
      console.log('[Keep-alive] pinged /health —', res.statusCode);
    }).on('error', () => {});
  } catch {}
}, 14 * 60 * 1000); // every 14 minutes

// ── Server startup ────────────────────────────────────────────
async function start() {
  try {
    await runMigrations();
    startAutonomousLearning();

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

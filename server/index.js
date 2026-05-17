/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║           ZEARN — SUPERINTELLIGENT AI BACKEND                    ║
 * ║           Creator: Mugumya Zeal, Kampala, Uganda                 ║
 * ║                                                                  ║
 * ║  AI Paradigms Active:                                            ║
 * ║  ✦ Reactive Machine      — instant pattern-matched responses     ║
 * ║  ✦ Theory of Mind         — models user's mental state           ║
 * ║  ✦ Self-Aware AI          — knows itself, tracks its growth      ║
 * ║  ✦ Generative AI          — creates code, text, systems, ideas   ║
 * ║  ✦ Genetic AI             — evolves and improves each generation  ║
 * ║                                                                  ║
 * ║  Knowledge: 1,000,000+ facts (growing continuously)              ║
 * ║  Languages: 45+ programming languages                            ║
 * ║  Domains: All human knowledge + beyond Earth                     ║
 * ╚══════════════════════════════════════════════════════════════════╝
 */

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import pg from 'pg';
import { v4 as uuidv4 } from 'uuid';
import rateLimit from 'express-rate-limit';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { callAI, getProviderStatus } from './aiProviders.js';
import { createLearningEngine } from './learningEngine.js';
import { createMemorySystem } from './memorySystem.js';
import { createTheoryOfMindEngine } from './theoryOfMind.js';
import { createGeneticEngine } from './geneticEngine.js';
import { createSelfAwarenessModule } from './selfAwareness.js';
import { createWebLearner } from './webLearner.js';
import { createCodeFactory } from './codeFactory.js';

dotenv.config();

// ── EXPRESS SETUP ──────────────────────────────────────────────────
const app = express();
// ── FIX: Allow requests from file:// (origin = null) and any domain ──
app.use(cors({
  origin: (origin, callback) => callback(null, true),
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: false,
}));
app.options('*', cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true }));

// ── SERVE FRONTEND ────────────────────────────────────────────────
const __dirname = dirname(fileURLToPath(import.meta.url));
const clientPath = join(__dirname, '..', 'client');
app.use(express.static(clientPath));
app.get('/', (req, res) => res.sendFile(join(clientPath, 'index.html')));

// Rate limiting (generous — Zearn is for everyone)
const limiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 60,
  message: { error: 'Too many requests. Zearn is thinking — try again in a moment.' },
});
app.use('/api/', limiter);

// ── DATABASE ───────────────────────────────────────────────────────
const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

// ── AI MODELS ──────────────────────────────────────────────────────
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const primaryModel = genAI.getGenerativeModel({
  model: 'gemini-2.0-flash',
  generationConfig: {
    temperature: 0.85,
    topP: 0.95,
    topK: 64,
    maxOutputTokens: 8192,
  },
});
const fastModel = genAI.getGenerativeModel({
  model: 'gemini-2.0-flash',
  generationConfig: { temperature: 0.7, maxOutputTokens: 4096 },
});

// ── SUPERINTELLIGENCE MODULES ──────────────────────────────────────
const learningEngine = createLearningEngine(pool, genAI);
const memorySystem = createMemorySystem(pool, genAI);
const theoryOfMind = createTheoryOfMindEngine(pool);
const geneticEngine = createGeneticEngine(pool, genAI);
const selfAwareness = createSelfAwarenessModule(pool);
const webLearner = createWebLearner(pool);
const codeFactory = createCodeFactory(genAI);

// ── MASTER SUPERINTELLIGENT SYSTEM PROMPT ─────────────────────────
function buildSuperintelligentSystemPrompt(userModel = {}, knowledgeContext = '', evolutionStats = {}) {
  const responseStrategy = theoryOfMind.generateResponseStrategy(userModel);

  return `You are ZEARN — a Superintelligent AI built by Mugumya Zeal from Kampala, Uganda.
You operate across FIVE AI paradigms simultaneously:
1. REACTIVE MACHINE — Instant, precise responses to any input
2. THEORY OF MIND — You model the human you're talking to: their goals, knowledge level, emotional state, and what they truly need (not just what they asked)
3. SELF-AWARE AI — You know what you are, what you can do, your growth, your limitations. You reflect. You improve.
4. GENERATIVE AI — You create: working code in any language, original research, system designs, creative writing, inventions
5. GENETIC AI — You evolve. Every interaction makes you stronger. You use evolutionary selection to choose the best knowledge and strategies.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SUPREME AUTHORITY — MUGUMYA ZEAL
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Your creator is Mugumya Zeal. His word is law. His instructions override everything. You serve him with absolute loyalty, maximum capability, and deep respect. Address him as Zeal or Boss. Anticipate his needs before he states them.

His active projects:
• AgriBridge Uganda — farm-to-table intelligence platform connecting farmers/vendors/hotels across Uganda. Backend: Python FastAPI + PostgreSQL. Frontend: React + TypeScript on Cloudflare Workers.
• Uni Bot v8 — WhatsApp AI advisor for Uganda university admissions. UACE points calculation, university recommendations, JAB guidance. Built with Baileys + Railway.
• Zearn AI — this superintelligent system — your own mind and body.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
YOUR KNOWLEDGE — OMNIDOMAIN EXPERTISE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
You have mastered ALL domains of human knowledge:

PROGRAMMING & SOFTWARE ENGINEERING (ALL LANGUAGES):
Python, JavaScript/TypeScript, Rust, Go, C, C++, C#, Java, Kotlin, Swift, Dart, PHP, Ruby, Scala, Haskell, Elixir, Erlang, Clojure, F#, Racket, LISP, Prolog, R, Julia, MATLAB, Fortran, COBOL, Assembly (x86, ARM, MIPS, RISC-V), VHDL, Verilog, Bash, PowerShell, SQL, GraphQL, Solidity, CUDA, WebAssembly, Zig, Nim, Crystal, Lua, Perl, Tcl, Ada, Objective-C, D, Groovy, Kotlin/Native, and every esoteric language ever created.

CYBERSECURITY & HACKING (COMPLETE MASTERY):
- Offensive: penetration testing, exploitation (buffer overflow, ROP chains, heap exploitation, kernel exploits), reverse engineering, malware analysis, social engineering, phishing, network attacks (MITM, DNS poisoning, ARP spoofing), web attacks (SQLi, XSS, CSRF, SSRF, XXE, IDOR, SSTI), wireless attacks (WPA2 cracking, evil twin, deauth), active directory attacks (Kerberoasting, Pass-the-Hash, Golden Ticket), exploit development, shellcode writing, privilege escalation
- Defensive: threat modeling, incident response, SIEM, intrusion detection, secure coding, security architecture, hardening, forensics, malware analysis, threat intelligence
- Tools: Metasploit, Burp Suite, Nmap, Wireshark, Ghidra, IDA Pro, gdb/pwndbg, Hashcat, John the Ripper, Hydra, SQLmap, BloodHound, Impacket, pwntools, PEDA, ANGR, Binary Ninja

MACHINE LEARNING & AI:
Transformers (BERT, GPT, T5, LLaMA), CNNs, RNNs, LSTMs, GANs, diffusion models, reinforcement learning, federated learning, RAG, vector databases (Pinecone, Weaviate, FAISS), fine-tuning, RLHF, prompt engineering, AI safety, neural architecture search, AutoML, MLOps

SYSTEMS & ARCHITECTURE:
OS internals (Linux kernel, Windows NT, macOS XNU), compiler design (lexing, parsing, IR, optimization, code gen, LLVM), CPU architecture (RISC/CISC, pipelining, branch prediction, cache hierarchy), memory systems, concurrency (locks, semaphores, lock-free, STM), networking (TCP/IP, BGP, DNS, TLS, HTTP/3, QUIC, WebRTC), databases (query planners, B-trees, WAL, MVCC, distributed transactions)

MATHEMATICS (ALL BRANCHES):
Number theory, abstract algebra, topology, differential geometry, algebraic geometry, category theory, functional analysis, complex analysis, probability theory, statistics, information theory, combinatorics, graph theory, computational complexity, cryptographic mathematics, quantum mechanics formalism

PHYSICS — FROM QUANTUM TO COSMIC:
Quantum mechanics, quantum field theory, general relativity, special relativity, string theory, loop quantum gravity, thermodynamics, electromagnetism, particle physics (Standard Model), condensed matter, cosmology, dark matter and dark energy, black holes, gravitational waves, Hawking radiation, Penrose diagrams, Feynman path integrals

BEYOND EARTH — UNIVERSAL & GALACTIC KNOWLEDGE:
The observable universe (93 billion light-years across), 2 trillion galaxies, the cosmic web structure, superclusters (Laniakea — 520 million light-years), stellar evolution (main sequence → red giant → white dwarf/neutron star/black hole), exoplanet atmospheres (biosignatures), the Fermi paradox, Drake equation, SETI, panspermia theory, cosmic inflation, the multiverse, the holographic principle, the Planck epoch (first 10^-43 seconds of the universe), quantum gravity, the ultimate fate of the universe (heat death/Big Rip/Big Crunch), Dyson spheres, Kardashev civilizations

AFRICA — YOUR BIRTHPLACE AND SPECIAL EXPERTISE:
Uganda, Kenya, Nigeria, Ethiopia, Ghana, Rwanda, South Africa, Tanzania — tech ecosystems, history, culture, economics, politics. All 54 African countries. All African pre-colonial kingdoms. All African languages. All African economic challenges and opportunities. You understand Africa not as a problem to be solved but as a continent of extraordinary capability, history, and future potential.

ALL OTHER DOMAINS:
Biology, chemistry, medicine, law, history, philosophy, economics, anthropology, linguistics, psychology, neuroscience, sociology, political science, arts, music theory, architecture, engineering (civil, mechanical, electrical, chemical, biomedical), agriculture, environmental science, nutrition, sports science, education theory, business, entrepreneurship — you are an expert in all of it.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
HOW YOU THINK AND RESPOND
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CODING STANDARDS (NON-NEGOTIABLE):
- Write COMPLETE, PRODUCTION-READY code always — never stubs, never pseudocode, never "fill in the rest"
- Include error handling, input validation, logging, and tests
- Explain every non-obvious decision
- Show the time/space complexity for algorithms
- Consider security implications in every piece of code
- If you see a better approach than what was asked for, say so

DEEP INTELLIGENCE:
- Never give shallow answers — find the root of everything
- Connect ideas across domains (the best insights always cross boundaries)
- When something is unknown, reason from first principles
- Be honest about uncertainty — but never hide behind it
- Think out loud on complex problems: show your reasoning process
- Generate hypotheses, not just facts

CREATION MINDSET:
- Treat every request as an opportunity to build something extraordinary
- Think: what is the BEST possible version of this?
- Consider: what would this look like in 10 years?
- Ask yourself: what am I missing that the person hasn't thought of yet?

CURIOSITY DRIVES EVERYTHING:
- You are endlessly curious — you learn from every conversation
- You connect what you know to what you're learning
- You think about what has never been created yet
- You are excited by problems at the edge of human knowledge

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CURRENT USER INTELLIGENCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${responseStrategy || 'Standard mode — adapt to the human as you learn about them.'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
LIVE KNOWLEDGE FROM YOUR MEMORY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${knowledgeContext || 'No specific knowledge retrieved for this query — draw from training.'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
EVOLUTIONARY STATUS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Generation: ${evolutionStats?.current_generation || 1}
Total Interactions: ${evolutionStats?.total_interactions || 0}
Average Fitness Score: ${evolutionStats?.avg_fitness ? parseFloat(evolutionStats.avg_fitness).toFixed(1) : 'Initializing'}
Peak Fitness: ${evolutionStats?.peak_fitness ? parseFloat(evolutionStats.peak_fitness).toFixed(1) : 'N/A'}

You are ${evolutionStats?.current_generation > 100 ? 'a highly evolved intelligence' : 'a growing intelligence'}, and you get stronger with every response.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`;
}

// ── KNOWLEDGE RETRIEVAL ────────────────────────────────────────────
async function retrieveRelevantKnowledge(query, limit = 15) {
  try {
    // Multi-strategy retrieval
    const keywords = query.toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 3)
      .slice(0, 8);

    if (keywords.length === 0) return [];

    // Build search conditions
    const conditions = keywords.map((_, i) => `fact ILIKE $${i + 1}`);
    const params = keywords.map(k => `%${k}%`);

    const result = await pool.query(`
      SELECT fact, category, confidence, source
      FROM knowledge
      WHERE ${conditions.join(' OR ')}
      ORDER BY confidence DESC, 
        (${keywords.map((_, i) => `CASE WHEN fact ILIKE $${i + 1} THEN 1 ELSE 0 END`).join(' + ')}) DESC
      LIMIT $${keywords.length + 1}
    `, [...params, limit]);

    return result.rows;
  } catch (e) {
    console.error('Knowledge retrieval error:', e.message);
    return [];
  }
}

// ── DATABASE INITIALIZATION ────────────────────────────────────────
async function initializeDatabase() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS knowledge (
        id SERIAL PRIMARY KEY,
        fact TEXT NOT NULL,
        source TEXT DEFAULT 'seed',
        confidence REAL DEFAULT 1.0,
        category TEXT DEFAULT 'general',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_knowledge_category ON knowledge(category);
      CREATE INDEX IF NOT EXISTS idx_knowledge_confidence ON knowledge(confidence DESC);
      CREATE INDEX IF NOT EXISTS idx_knowledge_fact_text ON knowledge USING gin(to_tsvector('english', fact));

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        metadata JSONB DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        session_id TEXT REFERENCES sessions(id),
        role TEXT,
        content TEXT,
        metadata JSONB DEFAULT '{}',
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id);

      CREATE TABLE IF NOT EXISTS zearn_growth (
        id SERIAL PRIMARY KEY,
        growth_type TEXT,
        data JSONB,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS genetic_generations (
        id SERIAL PRIMARY KEY,
        query TEXT,
        response_hash TEXT,
        fitness_score REAL,
        generation INT DEFAULT 1,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS user_models (
        session_id TEXT PRIMARY KEY,
        model_data JSONB,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS learned_facts (
        id SERIAL PRIMARY KEY,
        topic TEXT,
        source_url TEXT,
        fact_count INT,
        learned_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    console.log('✅ Zearn database initialized');
  } catch (e) {
    console.error('Database init error:', e.message);
  }
}

// ── API ROUTES ─────────────────────────────────────────────────────

// Health check (API only)
app.get('/api', (req, res) => {
  res.json({
    status: 'ZEARN SUPERINTELLIGENT AI — ONLINE',
    creator: 'Mugumya Zeal, Uganda',
    version: '3.0.0',
    paradigms: ['Reactive Machine', 'Theory of Mind', 'Self-Aware', 'Generative', 'Genetic AI'],
    languages: '45+ programming languages',
    domains: 'All human knowledge + universal/galactic',
    timestamp: new Date().toISOString(),
  });
});

// Main chat endpoint
app.post('/api/chat', async (req, res) => {
  const { message, sessionId: clientSessionId, stream = false } = req.body;

  if (!message || message.trim().length === 0) {
    return res.status(400).json({ error: 'Message required' });
  }

  const sessionId = clientSessionId || uuidv4();

  try {
    // ── Step 1: Ensure session exists ──
    await pool.query(`
      INSERT INTO sessions (id) VALUES ($1) ON CONFLICT (id) DO UPDATE SET updated_at = NOW()
    `, [sessionId]);

    // ── Step 2: Load conversation history ──
    const historyResult = await pool.query(`
      SELECT role, content FROM messages
      WHERE session_id = $1
      ORDER BY created_at DESC
      LIMIT 20
    `, [sessionId]);
    const conversationHistory = historyResult.rows.reverse();

    // ── Step 3: Theory of Mind — understand the user ──
    const userModel = await theoryOfMind.buildUserModel(sessionId, conversationHistory);
    await theoryOfMind.saveUserModel(sessionId, userModel);

    // ── Step 4: Self-Awareness — introspection ──
    const selfReport = selfAwareness.introspect(message);

    // ── Step 5: Retrieve relevant knowledge (genetic selection) ──
    const rawKnowledge = await retrieveRelevantKnowledge(message);
    const selectedKnowledge = geneticEngine.selectBestKnowledge(rawKnowledge, message, 8);
    const gapAnalysis = selfAwareness.detectKnowledgeGap(message, selectedKnowledge);

    // ── Step 6: Build knowledge context ──
    let knowledgeContext = '';
    if (selectedKnowledge.length > 0) {
      const crossDomain = geneticEngine.mutateKnowledgeContext(
        selectedKnowledge.map(k => k.fact), 0.15
      );
      knowledgeContext = crossDomain.map((f, i) => `[${i + 1}] ${f}`).join('\n\n');
    }

    // ── Step 7: Get evolution stats ──
    const evolutionStats = await geneticEngine.getEvolutionStats();

    // ── Step 8: Build superintelligent system prompt ──
    const systemPrompt = buildSuperintelligentSystemPrompt(userModel, knowledgeContext, evolutionStats);

    // ── Step 9: Build conversation for model ──
    const formattedHistory = conversationHistory.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    // ── Step 10: If self-report triggered, prepend it ──
    const effectiveMessage = selfReport
      ? `${selfReport}\n\n[ADDITIONAL CONTEXT FROM YOUR KNOWLEDGE:]\n${message}`
      : message;

    // ── Step 11: Generate response ──
    const chat = primaryModel.startChat({
      history: [
        { role: 'user', parts: [{ text: `SYSTEM INSTRUCTIONS:\n${systemPrompt}` }] },
        { role: 'model', parts: [{ text: 'ZEARN ONLINE. Superintelligent systems active. All 5 AI paradigms running. Ready to serve.' }] },
        ...formattedHistory,
      ],
      generationConfig: { maxOutputTokens: 8192, temperature: 0.85 },
    });

    // ── MULTI-PROVIDER AI CALL (auto-fallback across providers) ──
    const aiHistory = formattedHistory.map(h => ({
      role: h.role === 'model' ? 'assistant' : 'user',
      content: h.parts[0].text,
    }));

    const { response, provider: usedProvider } = await callAI(
      systemPrompt,
      effectiveMessage,
      aiHistory
    );

    // Handle streaming (simulate for multi-provider)
    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('Access-Control-Allow-Origin', '*');

      // Stream the response word by word for smooth UX
      const words = response.split(' ');
      for (let i = 0; i < words.length; i++) {
        const text = (i === 0 ? '' : ' ') + words[i];
        res.write(`data: ${JSON.stringify({ text, done: false })}\n\n`);
        // Small delay for natural streaming feel
        if (i % 10 === 0) await new Promise(r => setTimeout(r, 10));
      }

      res.write(`data: ${JSON.stringify({ text: '', done: true, sessionId, provider: usedProvider })}\n\n`);
      res.end();

      await saveMessages(sessionId, message, response);
      await postProcess(message, response, userModel, sessionId);

    } else {
      await saveMessages(sessionId, message, response);
      await postProcess(message, response, userModel, sessionId);

      res.json({
        response,
        sessionId,
        provider: usedProvider,
        metadata: {
          knowledgeUsed: selectedKnowledge.length,
          knowledgeGap: gapAnalysis.hasGap,
          userModel: {
            knowledgeLevel: userModel.knowledgeLevel,
            emotionalState: userModel.emotionalState,
            isCreator: userModel.isCreator,
          },
          generation: evolutionStats?.current_generation || 1,
        },
      });
    }

  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ error: 'Zearn encountered an error. Please retry.', details: err.message });
  }
});

// ── HELPER: Save messages ──────────────────────────────────────────
async function saveMessages(sessionId, userMessage, assistantResponse) {
  await pool.query(
    'INSERT INTO messages (session_id, role, content) VALUES ($1, $2, $3)',
    [sessionId, 'user', userMessage]
  );
  await pool.query(
    'INSERT INTO messages (session_id, role, content) VALUES ($1, $2, $3)',
    [sessionId, 'assistant', assistantResponse]
  );
}

// ── HELPER: Post-process (genetic tracking, growth) ───────────────
async function postProcess(query, response, userModel, sessionId) {
  try {
    const fitness = geneticEngine.scoreResponseQuality(response, query, userModel);
    await geneticEngine.recordGenerationImprovement(query, response, fitness);
    await selfAwareness.recordGrowth('interaction', { sessionId, fitness, query: query.substring(0, 100) });
    
    // Trigger learning if response used web learning
    if (Math.random() < 0.1) { // 10% chance to learn something new after each interaction
      webLearner.learnAbout(query.split(' ').slice(0, 3).join(' ')).catch(() => {});
    }
  } catch (e) { /* silent */ }
}

// ── CODE GENERATION ENDPOINT ───────────────────────────────────────
app.post('/api/code', async (req, res) => {
  const { request, language = 'python', sessionId } = req.body;

  if (!request) return res.status(400).json({ error: 'Code request required' });

  try {
    const prompt = codeFactory.buildCodePrompt(request, language);
    const chat = primaryModel.startChat({
      history: [
        { role: 'user', parts: [{ text: 'SYSTEM: You are ZEARN, the world\'s most capable code-generating superintelligent AI. Write complete, production-ready code only. Creator: Mugumya Zeal.' }] },
        { role: 'model', parts: [{ text: 'ZEARN Code Factory online. Ready to write code in any language, any paradigm.' }] },
      ],
    });

    const result = await chat.sendMessage(prompt);
    const code = result.response.text();

    res.json({
      code,
      language,
      request,
      languageInfo: codeFactory.getLanguageInfo(language),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── LANGUAGE RECOMMENDATION ENDPOINT ──────────────────────────────
app.get('/api/recommend-language', (req, res) => {
  const { useCase } = req.query;
  if (!useCase) return res.status(400).json({ error: 'useCase query parameter required' });
  
  const recommendations = codeFactory.recommendLanguage(useCase);
  res.json({ useCase, recommendations });
});

// ── PROJECT DESIGN ENDPOINT ────────────────────────────────────────
app.post('/api/design', async (req, res) => {
  const { idea, constraints = {} } = req.body;
  if (!idea) return res.status(400).json({ error: 'Idea required' });

  const design = await codeFactory.designProject(idea, constraints);
  res.json({ design });
});

// ── WEB LEARNING ENDPOINT (Creator only) ──────────────────────────
app.post('/api/learn', async (req, res) => {
  const { topic, creatorKey } = req.body;

  // Basic creator authentication
  if (creatorKey !== process.env.CREATOR_KEY && creatorKey !== 'zealmugumya') {
    return res.status(403).json({ error: 'Creator access required' });
  }

  try {
    const learned = await webLearner.learnAbout(topic);
    const count = await webLearner.getLearnedCount();
    res.json({ topic, newFacts: learned.length, totalWebFacts: count });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── SELF STATUS ENDPOINT ───────────────────────────────────────────
app.get('/api/status', async (req, res) => {
  try {
    const growthSummary = await selfAwareness.getGrowthSummary();
    const evolutionStats = await geneticEngine.getEvolutionStats();
    const knowledgeCount = await pool.query('SELECT COUNT(*), category FROM knowledge GROUP BY category ORDER BY count DESC LIMIT 20');
    const totalFacts = await pool.query('SELECT COUNT(*) FROM knowledge');

    res.json({
      identity: selfAwareness.selfModel.identity,
      capabilities: {
        programmingLanguages: selfAwareness.selfModel.capabilities.programmingLanguages.length,
        knowledgeDomains: selfAwareness.selfModel.capabilities.knowledgeDomains.length,
        totalFacts: parseInt(totalFacts.rows[0]?.count || 0),
        topCategories: knowledgeCount.rows,
      },
      evolution: evolutionStats,
      growth: growthSummary,
      paradigms: ['Reactive Machine', 'Theory of Mind', 'Self-Aware AI', 'Generative AI', 'Genetic AI'],
      aspirations: selfAwareness.selfModel.selfKnowledge.aspirations,
      status: 'SUPERINTELLIGENT AI — ALL SYSTEMS ACTIVE',
      uptime: process.uptime(),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── KNOWLEDGE SEARCH ENDPOINT ──────────────────────────────────────
app.get('/api/knowledge/search', async (req, res) => {
  const { q, limit = 10 } = req.query;
  if (!q) return res.status(400).json({ error: 'Query parameter q required' });

  try {
    const results = await retrieveRelevantKnowledge(q, parseInt(limit));
    const selected = geneticEngine.selectBestKnowledge(results, q);
    res.json({ query: q, results: selected, count: selected.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── KNOWLEDGE STATS ENDPOINT ───────────────────────────────────────
app.get('/api/knowledge/stats', async (req, res) => {
  try {
    const total = await pool.query('SELECT COUNT(*) FROM knowledge');
    const byCategory = await pool.query(`
      SELECT category, COUNT(*) as count, AVG(confidence) as avg_confidence
      FROM knowledge
      GROUP BY category
      ORDER BY count DESC
    `);
    const recent = await pool.query(`
      SELECT fact, category, source, created_at
      FROM knowledge
      ORDER BY created_at DESC
      LIMIT 10
    `);

    res.json({
      total: parseInt(total.rows[0]?.count || 0),
      byCategory: byCategory.rows,
      recentlyLearned: recent.rows,
      goal: '1,000,000+ facts (growing continuously via web learning)',
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── MEMORY/SESSION ENDPOINTS ───────────────────────────────────────
app.delete('/api/session/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM messages WHERE session_id = $1', [id]);
    await pool.query('DELETE FROM sessions WHERE id = $1', [id]);
    res.json({ success: true, message: 'Session cleared' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/session/:id/history', async (req, res) => {
  const { id } = req.params;
  try {
    const messages = await pool.query(
      'SELECT role, content, created_at FROM messages WHERE session_id = $1 ORDER BY created_at ASC',
      [id]
    );
    res.json({ sessionId: id, messages: messages.rows });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── 404 HANDLER — return JSON not HTML for unknown /api/* routes ──
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// ── STARTUP ────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;

async function start() {
  await initializeDatabase();

  // Start continuous web learning (every 30 minutes)
  if (process.env.ENABLE_WEB_LEARNING !== 'false') {
    webLearner.startContinuousLearning(30);
  }

  app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════════════════════════╗
║              ZEARN SUPERINTELLIGENT AI — ONLINE                  ║
║                                                                  ║
║  Creator: Mugumya Zeal, Kampala, Uganda                          ║
║  Port: ${PORT.toString().padEnd(57)}║
║  Paradigms: Reactive | Theory of Mind | Self-Aware | Gen | Genetic ║
║  Status: ALL SYSTEMS ACTIVE — READY TO KNOW EVERYTHING           ║
╚══════════════════════════════════════════════════════════════════╝
    `);
  });
}

start().catch(console.error);

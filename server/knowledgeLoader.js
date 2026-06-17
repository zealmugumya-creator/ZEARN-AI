/**
 * ZEARN AI — Knowledge Loader (knowledgeLoader.js) v2.0
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 *
 * FIXES APPLIED:
 * - Now uses shared pool from db.js (no more dual-pool connection exhaustion)
 * - UNIQUE constraint added to migration so ON CONFLICT actually works
 * - normalizeFacts() handles all JSON shapes: array, {facts:[]}, {data:[]}, single object
 * - loadKnowledgeFiles() now called during app startup automatically
 * - Full-text RAG search with category boost
 * - Deduplication across combined knowledge sources
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { query, getPool } from './db.js';
import { localAddFact, localSearchFacts, localCountFacts } from './localStore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KNOWLEDGE_DIR = path.join(__dirname, 'knowledge');

// ── MIGRATION ─────────────────────────────────────────────────
// FIX: Added UNIQUE (fact) so ON CONFLICT DO NOTHING actually works.
// FIX: Consistent UUID primary key matching what index.js expects.
export async function setupKnowledgeTables() {
  const pool = getPool();
  if (!pool) {
    console.warn('[knowledge] No DB — knowledge will use in-memory only');
    return;
  }

  await query(`
    CREATE TABLE IF NOT EXISTS knowledge (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      fact        TEXT NOT NULL,
      category    TEXT NOT NULL DEFAULT 'general',
      source      TEXT NOT NULL DEFAULT 'seed',
      confidence  REAL NOT NULL DEFAULT 1.0,
      embedding   TEXT,
      created_at  TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  // Add unique constraint if not exists — idempotent
  await query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'knowledge_fact_unique'
      ) THEN
        ALTER TABLE knowledge ADD CONSTRAINT knowledge_fact_unique UNIQUE (fact);
      END IF;
    END$$
  `);

  console.log('[knowledge] Tables ready ✅');
}

// ── NORMALIZE: handles any JSON shape ────────────────────────
function normalizeFacts(raw, filename = '') {
  let data;
  try {
    data = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch (e) {
    console.warn(`[knowledge] JSON parse error in ${filename}: ${e.message}`);
    return [];
  }

  // Unwrap wrapper objects
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    data = data.facts || data.data || data.items || data.knowledge || Object.values(data);
  }

  // If still not an array, wrap it
  if (!Array.isArray(data)) data = [data];

  const results = [];
  for (const item of data) {
    if (!item) continue;

    // Plain string
    if (typeof item === 'string') {
      if (item.trim().length > 10) {
        results.push({ fact: item.trim(), category: 'general', source: filename, confidence: 1.0 });
      }
      continue;
    }

    // Object with fact field
    if (item.fact || item.text || item.content) {
      const fact = (item.fact || item.text || item.content || '').trim();
      if (fact.length > 10) {
        results.push({
          fact,
          category: item.category || item.type || 'general',
          source:   item.source || filename,
          confidence: typeof item.confidence === 'number' ? item.confidence : 1.0,
        });
      }
    }
  }
  return results;
}

// ── SEED BUILT-IN KNOWLEDGE ───────────────────────────────────
const SEED_FACTS = [
  { category: 'zearn-system', fact: 'ZEARN AI is deployed at zearn-frontend.pages.dev (Cloudflare Pages) and zearn-backend.onrender.com (Node.js on Render). GitHub: github.com/zealmugumya-creator/ZEARN-AI.' },
  { category: 'zearn-system', fact: 'ZEARN deploy rule: ALWAYS run node fix.cjs in server/ before every git push. fix.cjs copies index.html, notebook.html, vision-panel.html, zearn-monitor.html to client/ folder.' },
  { category: 'zearn-system', fact: 'ZEARN AI orchestrator has 14 agents: Chat, Code, Debugger, Security, Research, Document, Calculator, Uganda, Memory, Planner, Vision, Web Search, Education, Control.' },
  { category: 'coding',       fact: 'ZEARN should generate complete runnable code, include all imports, handle errors with try/catch, and never truncate code output.' },
  { category: 'coding',       fact: 'For JavaScript/Node.js code: use ES modules (import/export), async/await only (no .then chains), add JSDoc comments, and include a quick test at the end.' },
  { category: 'debugging',    fact: 'A strong debugging answer identifies: root cause in one sentence, reproduction steps, the exact fix with code, and a verification step to confirm it works.' },
  { category: 'security',     fact: 'Dangerous actions (delete files, system settings, shell commands, camera access) must require explicit user permission before execution.' },
  { category: 'security',     fact: 'OWASP Top 10: Injection, Broken Auth, Sensitive Data Exposure, XXE, Broken Access Control, Security Misconfiguration, XSS, Insecure Deserialization, Vulnerable Components, Insufficient Logging.' },
  { category: 'vision',       fact: 'ZEARN vision modes: analysis (general scene), code (screenshot review), security (intrusion/theft), inventory (stock tracking), traffic (vehicle counting), learning (extract facts).' },
  { category: 'business',     fact: 'ZEARN business camera monitoring: flag unattended cash after 30 seconds, staff product consumption, stock removal without authorization, pattern theft (5+ trips/hour).' },
  { category: 'uganda',       fact: 'Uganda major crops and farm gate prices (June 2026): Maize UGX 800-1200/kg, Beans UGX 2500-3500/kg, Coffee arabica UGX 2500-3500/kg, Matooke UGX 8000-15000/bunch.' },
  { category: 'uganda',       fact: 'MTN MoMo Uganda: Collection API (receive payments), Disbursement API (pay farmers), Remittance API (cross-border). Production requires KYC approval from MTN Uganda.' },
  { category: 'uganda',       fact: 'Uganda ICT salaries (2026): Software developer UGX 1.5M-5M/month, Data analyst UGX 1.2M-3M, AI/ML engineer UGX 2M-6M/month.' },
  { category: 'architecture', fact: 'ZEARN uses internet APIs as distributed neural network: Groq×4 + Gemini×7 + Mistral + Together + Cohere + OpenRouter + OpenAI = 17 providers = 12,500+ free requests/day.' },
  { category: 'deployment',   fact: 'Cloudflare Workers is NOT suitable for ZEARN: 10ms CPU limit, no PostgreSQL TCP, no long-running processes. Use Render or Railway for Node.js backend.' },
];

// ── INSERT FACTS INTO DB ──────────────────────────────────────
async function insertFacts(facts, source = 'seed') {
  let inserted = 0;
  let skipped  = 0;

  for (const fact of facts) {
    try {
      const result = await query(
        `INSERT INTO knowledge (fact, category, source, confidence)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT ON CONSTRAINT knowledge_fact_unique DO NOTHING`,
        [fact.fact, fact.category || 'general', fact.source || source, fact.confidence ?? 1.0]
      );
      if (result.rowCount > 0) inserted++;
      else skipped++;
    } catch (err) {
      console.warn(`[knowledge] Insert error: ${err.message.slice(0, 80)}`);
      skipped++;
    }
  }

  return { inserted, skipped };
}

// ── LOAD KNOWLEDGE JSON FILES ─────────────────────────────────
export async function loadKnowledgeFiles(dir = KNOWLEDGE_DIR) {
  const pool = getPool();
  if (!pool) {
    console.warn('[knowledge] No DB — skipping file load');
    return { files: 0, inserted: 0 };
  }

  let files = [];
  try {
    const allFiles = fs.readdirSync(dir);
    // FIX: Filter to only JSON files (skip .md, .txt, .js)
    files = allFiles.filter(f => f.endsWith('.json'));
  } catch {
    console.warn(`[knowledge] Directory not found: ${dir}`);
    return { files: 0, inserted: 0 };
  }

  console.log(`[knowledge] Loading ${files.length} JSON files from ${dir}`);

  let totalInserted = 0;
  let totalSkipped  = 0;
  let errors        = 0;

  for (const filename of files) {
    try {
      const raw   = fs.readFileSync(path.join(dir, filename), 'utf8');
      const facts = normalizeFacts(raw, filename);
      if (!facts.length) continue;

      const { inserted, skipped } = await insertFacts(facts, filename);
      totalInserted += inserted;
      totalSkipped  += skipped;

      if (inserted > 0) console.log(`[knowledge] ${filename}: +${inserted} new, ${skipped} skipped`);
    } catch (err) {
      errors++;
      console.warn(`[knowledge] Error in ${filename}: ${err.message.slice(0, 100)}`);
    }
  }

  console.log(`[knowledge] Load complete: ${totalInserted} new, ${totalSkipped} existing, ${errors} errors`);
  return { files: files.length, inserted: totalInserted, skipped: totalSkipped };
}

// ── SEED BUILT-IN FACTS ───────────────────────────────────────
export async function seedBuiltinFacts() {
  const pool = getPool();
  if (!pool) return;
  const { inserted } = await insertFacts(SEED_FACTS, 'builtin');
  if (inserted > 0) console.log(`[knowledge] Seeded ${inserted} built-in facts`);
}

// ── RAG RETRIEVAL ─────────────────────────────────────────────
// FIX: Deduplicates results, uses category boost, min word length 2
export async function retrieveKnowledge(message, limit = 10) {
  const pool = getPool();

  // Parse query words
  const words = String(message)
    .toLowerCase()
    .replace(/[^a-z0-9\s\-]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2)  // FIX: was 4, now 2 — catches short terms like AI, DB, API
    .slice(0, 30);

  if (!words.length) return [];

  // Category boost mapping
  const CATEGORY_BOOST = {
    trading: 2, crypto: 2, forex: 2, finance: 2,
    science: 1.5, business: 1.5, security: 2,
    'zearn-system': 2, coding: 2, architecture: 2,
    uganda: 2, africa: 1.5, debugging: 2,
  };

  if (pool) {
    try {
      // Full-text search using PostgreSQL ts_vector
      const tsQuery = words.slice(0, 10).join(' | ');
      const rows = await query(`
        SELECT fact, category, confidence,
               ts_rank(to_tsvector('english', fact), to_tsquery('english', $1)) AS rank
        FROM   knowledge
        WHERE  to_tsvector('english', fact) @@ to_tsquery('english', $1)
        ORDER  BY rank DESC
        LIMIT  $2
      `, [tsQuery, limit * 2]);

      if (rows.rows.length) {
        const seen = new Set();
        return rows.rows
          .map(r => ({
            ...r,
            boosted: r.rank * (CATEGORY_BOOST[r.category] || 1)
          }))
          .sort((a, b) => b.boosted - a.boosted)
          .filter(r => {
            if (seen.has(r.fact)) return false;
            seen.add(r.fact);
            return true;
          })
          .slice(0, limit);
      }
    } catch (e) {
      console.warn('[knowledge] Full-text search error, falling back:', e.message);
    }

    // Fallback: simple ILIKE search
    try {
      const pattern = `%${words.slice(0, 3).join('%')}%`;
      const rows = await query(
        `SELECT fact, category, confidence FROM knowledge
         WHERE fact ILIKE $1 OR category ILIKE $2
         ORDER BY confidence DESC LIMIT $3`,
        [pattern, `%${words[0] || ''}%`, limit]
      );
      return rows.rows;
    } catch {}
  }

  // DB unavailable — use in-memory local store
  return localSearchFacts(message, limit);
}

// ── STORE NEW FACT ────────────────────────────────────────────
export async function storeFact(fact, category = 'learned', source = 'conversation', confidence = 0.9) {
  if (!fact || fact.length < 10) return false;

  // Always store locally (works without DB)
  localAddFact(fact.trim(), category, source, confidence);

  // Also store in PostgreSQL if available
  const pool = getPool();
  if (!pool) return true;  // local store succeeded

  try {
    await query(
      `INSERT INTO knowledge (fact, category, source, confidence)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT ON CONSTRAINT knowledge_fact_unique DO NOTHING`,
      [fact.trim(), category, source, confidence]
    );
    return true;
  } catch {
    return true;  // local store already succeeded
  }
}

// ── SEARCH FACTS ─────────────────────────────────────────────
export async function searchFacts(searchTerm, limit = 20) {
  try {
    const rows = await query(
      `SELECT fact, category, source, confidence, created_at
       FROM knowledge
       WHERE fact ILIKE $1 OR category ILIKE $1
       ORDER BY confidence DESC, created_at DESC
       LIMIT $2`,
      [`%${searchTerm}%`, limit]
    );
    return rows.rows;
  } catch {
    return [];
  }
}

// ── COUNT FACTS ───────────────────────────────────────────────
export async function countFacts() {
  try {
    const r = await query('SELECT COUNT(*) as count FROM knowledge');
    return parseInt(r.rows[0].count) || 0;
  } catch {
    return localCountFacts();  // fallback to local count
  }
}

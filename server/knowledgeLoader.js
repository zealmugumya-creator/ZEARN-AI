/**
 * ZEARN AI — Knowledge Loader
 * Loads ALL .json files from knowledge/ folder on startup
 * and runs autonomous web learning every 30 minutes
 */

import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { looksLikeInstruction } from './factSafety.js';
import { fuseHybridKnowledge } from './retrieval.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { Pool } = pg;

let pool = null;
let loadedCount = 0;
let lastLoadTime = null;
let autonomousInterval = null;
let builtinFilesLoaded = false;
let builtinSeedPromise = null;
let lastRetrievalPath = 'none';

/** Which retrieval path ran most recently: hybrid, vector, lexical, keyword-fallback, or none. */
export function getLastRetrievalPath() {
  return lastRetrievalPath;
}

/** Normalize the repository's supported JSON shapes into safe DB facts. */
export function normalizeFacts(parsed, filename = 'knowledge') {
  let rows = [];
  if (Array.isArray(parsed)) rows = parsed;
  else if (parsed && typeof parsed === 'object') {
    for (const key of ['facts', 'knowledge', 'entries', 'items', 'data']) {
      if (Array.isArray(parsed[key])) { rows = parsed[key]; break; }
    }
    if (!rows.length && typeof parsed.fact === 'string') rows = [parsed];
  }

  const fallbackCategory = path.basename(filename, path.extname(filename))
    .replace(/^\d+[_-]?/, '').replace(/[_-]+/g, ' ').slice(0, 80) || 'general';
  const seen = new Set();
  return rows.map(row => {
    const fact = typeof row === 'string' ? row : row?.fact ?? row?.content ?? row?.text ?? row?.statement;
    if (typeof fact !== 'string') return null;
    const cleanFact = fact.replace(/\s+/g, ' ').trim();
    if (cleanFact.length < 20 || cleanFact.length > 2000) return null;
    const key = cleanFact.toLocaleLowerCase();
    if (seen.has(key)) return null;
    seen.add(key);
    const rawConfidence = typeof row === 'object' && row ? Number(row.confidence) : NaN;
    const confidence = Number.isFinite(rawConfidence) ? Math.max(0, Math.min(1, rawConfidence)) : 0.75;
    const category = typeof row === 'object' && row && typeof row.category === 'string'
      ? row.category.trim().slice(0, 80) || fallbackCategory
      : fallbackCategory;
    return { fact: cleanFact, confidence, category };
  }).filter(Boolean);
}

// ── Topics for autonomous learning ───────────────────────────────────────────
const LEARNING_TOPICS = [
  'Uganda technology startups 2026', 'East Africa fintech MTN MoMo',
  'Node.js best practices 2026', 'React hooks performance optimization',
  'PostgreSQL query optimization', 'AI agent architectures 2026',
  'Kampala business opportunities', 'AgriBridge Uganda farming technology',
  'cybersecurity OWASP top 10 2026', 'TypeScript advanced patterns',
  'Docker Kubernetes deployment', 'machine learning transformers explained',
  'REST API design best practices', 'JavaScript async await patterns',
  'Supabase PostgreSQL integration', 'Cloudflare Pages deployment',
  'Python data science pandas numpy', 'React Native mobile development',
  'web performance optimization', 'database indexing strategies',
  'microservices architecture patterns', 'CI/CD GitHub Actions workflow',
  'Redis caching strategies', 'GraphQL vs REST API comparison',
  'Uganda education technology', 'African tech ecosystem 2026',
  'cryptocurrency blockchain Uganda', 'solar energy Uganda rural areas',
  'agriculture smart farming Africa', 'digital payments Africa 2026',
  'Makerere University Uganda tech', 'RootNet distributed networking',
  'quantum computing basics 2026', 'climate tech solutions Africa',
  'LLM prompting engineering 2026'
];

let topicIndex = 0;

// ═══════════════════════════════════════════════════════════════════════════
// VECTOR RAG (optional) — real neural embeddings with ZERO API keys via a
// local Ollama server. Activates only when EMBED_URL is set (e.g.
// http://localhost:11434 for Ollama) with EMBED_MODEL (default
// nomic-embed-text). Falls back cleanly to lexical ts_rank search when
// embeddings or the pgvector extension aren't available — so the cloud
// deploy is never broken by this.
// ═══════════════════════════════════════════════════════════════════════════
const EMBED_URL = process.env.EMBED_URL || '';           // e.g. http://localhost:11434
const EMBED_MODEL = process.env.EMBED_MODEL || 'nomic-embed-text';
const EMBED_DIM = Number(process.env.EMBED_DIM || 768);  // nomic-embed-text = 768
let vectorReady = false;   // becomes true once pgvector + column exist

export function vectorEnabled() { return !!EMBED_URL && vectorReady; }

// Embed one string via the local Ollama embeddings endpoint. Ollama exposes
// both /api/embeddings and the OpenAI-style /v1/embeddings; we try the native
// one first.
export async function embedText(text) {
  if (!EMBED_URL) return null;
  const base = EMBED_URL.replace(/\/+$/, '');
  const input = String(text || '').slice(0, 8000);
  try {
    const r = await fetch(`${base}/api/embeddings`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: EMBED_MODEL, prompt: input }),
      signal: AbortSignal.timeout(30000),
    });
    if (r.ok) { const j = await r.json(); if (Array.isArray(j.embedding)) return j.embedding; }
  } catch {}
  // OpenAI-compatible fallback (LM Studio, llama.cpp, vLLM)
  try {
    const r = await fetch(`${base}/v1/embeddings`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: EMBED_MODEL, input }),
      signal: AbortSignal.timeout(30000),
    });
    if (r.ok) { const j = await r.json(); return j.data?.[0]?.embedding || null; }
  } catch {}
  return null;
}

const toVectorLiteral = arr => '[' + arr.map(x => (+x).toFixed(6)).join(',') + ']';

// Set up pgvector: extension, embedding column, and an IVFFlat index.
export async function setupVectorStore() {
  if (!EMBED_URL) return;
  const p = await ensurePool();
  if (!p) return;
  try {
    await p.query('CREATE EXTENSION IF NOT EXISTS vector');
    await p.query(`ALTER TABLE knowledge ADD COLUMN IF NOT EXISTS embedding vector(${EMBED_DIM})`);
    await p.query(`CREATE INDEX IF NOT EXISTS idx_knowledge_embedding ON knowledge USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100)`);
    vectorReady = true;
    console.log(`[Vectors] pgvector ready (dim=${EMBED_DIM}, model=${EMBED_MODEL} via ${EMBED_URL})`);
  } catch (e) {
    vectorReady = false;
    console.warn('[Vectors] pgvector unavailable — using lexical search:', e.message);
  }
}

// Embed any facts that don't yet have an embedding (call in batches).
export async function backfillEmbeddings(batch = 100) {
  if (!vectorEnabled()) return 0;
  const p = await ensurePool();
  if (!p) return 0;
  const rows = (await p.query('SELECT id, fact FROM knowledge WHERE embedding IS NULL LIMIT $1', [batch])).rows;
  let done = 0;
  for (const r of rows) {
    const vec = await embedText(r.fact);
    if (vec && vec.length === EMBED_DIM) {
      await p.query('UPDATE knowledge SET embedding = $1 WHERE id = $2', [toVectorLiteral(vec), r.id]).catch(() => {});
      done++;
    }
  }
  if (done) console.log(`[Vectors] embedded ${done} facts (batch)`);
  return done;
}

// Semantic search by cosine distance. Returns [] if unavailable so the
// caller can fall back to lexical search.
async function vectorSearch(query, limit) {
  if (!vectorEnabled()) return [];
  const p = await ensurePool();
  if (!p) return [];
  const vec = await embedText(query);
  if (!vec || vec.length !== EMBED_DIM) return [];
  try {
    const r = await p.query(
      `SELECT id, fact, source, category, confidence, verified, evidence,
              1 - (embedding <=> $1) AS semantic_score
       FROM knowledge WHERE embedding IS NOT NULL
         AND COALESCE(source, '') <> 'self-reflection'
         AND verified IS NOT FALSE
       ORDER BY embedding <=> $1 LIMIT $2`,
      [toVectorLiteral(vec), limit]
    );
    const configuredThreshold = Number(process.env.KNOWLEDGE_MIN_VECTOR_SIMILARITY);
    const threshold = Number.isFinite(configuredThreshold)
      ? Math.max(0, Math.min(1, configuredThreshold))
      : 0.35;
    return r.rows
      .map(row => ({ ...row, semanticScore: Number(row.semantic_score) }))
      .filter(row => Number.isFinite(row.semanticScore) && row.semanticScore >= threshold);
  } catch (e) {
    console.warn('[Vectors] search error, falling back:', e.message);
    return [];
  }
}

// ── Initialize with database pool ────────────────────────────────────────────
export function initKnowledgeLoader(dbPool) {
  pool = dbPool;
}

// ── Compatibility shims ───────────────────────────────────────
// index.js / orchestrator.js call these names; map them onto the
// real implementations below so every caller works without edits.

// Lazily grab the shared pool from db.js if initKnowledgeLoader()
// was never explicitly called (e.g. index.js imports getPool itself).
async function ensurePool() {
  if (pool) return pool;
  try {
    const { getPool } = await import('./db.js');
    pool = getPool();
  } catch (e) {
    console.error('[KnowledgeLoader] could not get shared pool:', e.message);
  }
  return pool;
}

export async function setupKnowledgeTables() {
  const p = await ensurePool();
  if (!p) return;

  // 1. Create table if it doesn't exist at all.
  await p.query(`
    CREATE TABLE IF NOT EXISTS knowledge (
      id         BIGSERIAL PRIMARY KEY,
      fact       TEXT NOT NULL,
      source     TEXT DEFAULT 'manual',
      category   TEXT DEFAULT 'general',
      confidence FLOAT DEFAULT 0.8,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `).catch(e => console.error('[KnowledgeLoader] setupKnowledgeTables (create table):', e.message));

  // 2. Self-heal: a previous deploy (e.g. scripts/setup.sql) may have
  // created this table BEFORE this code existed, possibly missing
  // columns this code relies on. Add anything missing — safe no-op
  // if already present.
  await p.query(`
    ALTER TABLE knowledge ADD COLUMN IF NOT EXISTS source     TEXT DEFAULT 'manual';
    ALTER TABLE knowledge ADD COLUMN IF NOT EXISTS category   TEXT DEFAULT 'general';
    ALTER TABLE knowledge ADD COLUMN IF NOT EXISTS confidence FLOAT DEFAULT 0.8;
    ALTER TABLE knowledge ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
    ALTER TABLE knowledge ADD COLUMN IF NOT EXISTS verified   BOOLEAN DEFAULT TRUE;
    ALTER TABLE knowledge ADD COLUMN IF NOT EXISTS evidence   TEXT;
  `).catch(e => console.error('[KnowledgeLoader] setupKnowledgeTables (columns):', e.message));

  // 3. De-duplicate existing rows BEFORE adding the unique constraint —
  // if any earlier broken deploy inserted the same fact text multiple
  // times (using a conflict target that never actually matched), the
  // ADD CONSTRAINT below would fail with "key is duplicated" and every
  // future insert would silently fail forever. Keep the newest exact copy;
  // do not deduplicate by a truncated prefix because distinct facts may
  // share their first 120 characters.
  await p.query(`
    DELETE FROM knowledge a USING knowledge b
    WHERE a.id < b.id AND a.fact = b.fact;
  `).catch(e => console.error('[KnowledgeLoader] setupKnowledgeTables (dedupe):', e.message));

  // 4. Named UNIQUE constraint — loadKnowledgeFiles() / storeFact() below
  // do "ON CONFLICT ON CONSTRAINT knowledge_fact_unique", so the
  // constraint must exist with exactly this name or every insert
  // silently fails (caught and swallowed) and 0 facts ever load.
  // Drop any older differently-named unique index on (fact) first so we
  // don't end up with two redundant unique indexes on the same column.
  await p.query(`DROP INDEX IF EXISTS idx_knowledge_fact;`)
    .catch(e => console.error('[KnowledgeLoader] setupKnowledgeTables (drop old index):', e.message));

  await p.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'knowledge_fact_unique'
      ) THEN
        ALTER TABLE knowledge
          ADD CONSTRAINT knowledge_fact_unique UNIQUE (fact);
      END IF;
    END $$;
  `).catch(e => console.error('[KnowledgeLoader] setupKnowledgeTables (constraint):', e.message));

  await p.query(`
    CREATE INDEX IF NOT EXISTS idx_knowledge_fts ON knowledge USING gin(to_tsvector('english', fact));
  `).catch(e => console.error('[KnowledgeLoader] setupKnowledgeTables (index):', e.message));

  // 5. Final verification — confirm the constraint actually exists now.
  // If it doesn't, every insert below will fail silently, so log loudly.
  try {
    const check = await p.query(
      `SELECT 1 FROM pg_constraint WHERE conname = 'knowledge_fact_unique'`
    );
    if (check.rowCount === 0) {
      console.error('[KnowledgeLoader] ⚠️  knowledge_fact_unique constraint STILL missing after setup — facts will fail to insert. Check earlier errors above.');
    } else {
      console.log('[KnowledgeLoader] ✅ knowledge_fact_unique constraint verified present');
    }
  } catch (e) {
    console.error('[KnowledgeLoader] could not verify constraint:', e.message);
  }
}

// Older/alternate name some callers use for the same seeding step.
// A successful zero-insert load still counts as complete (the database may
// already contain every fact), so don't repeat all file reads on startup.
export async function seedBuiltinFacts() {
  if (builtinFilesLoaded) return loadedCount;
  if (builtinSeedPromise) return builtinSeedPromise;
  builtinSeedPromise = loadKnowledgeFiles()
    .catch(e => { console.error('[KnowledgeLoader] seedBuiltinFacts:', e.message); return 0; })
    .finally(() => { builtinSeedPromise = null; });
  return builtinSeedPromise;
}

// Alias expected by index.js / orchestrator.js
export async function loadKnowledgeFiles() {
  await ensurePool();
  if (!pool) { console.log('[KnowledgeLoader] No pool — skipping file load'); return 0; }

  // Find knowledge folder
  const candidates = [
    path.join(__dirname, '..', 'knowledge'),         // server/../knowledge = repo/knowledge
    path.join(__dirname, 'knowledge'),               // server/knowledge
    path.join(process.cwd(), '..', 'knowledge'),     // cwd/../knowledge
    path.join(process.cwd(), 'knowledge'),           // cwd/knowledge
    '/opt/render/project/src/knowledge',             // Render absolute
  ];

  let knowledgeDir = null;
  for (const c of candidates) {
    if (fs.existsSync(c)) { knowledgeDir = c; break; }
  }

  if (!knowledgeDir) {
    console.log('[KnowledgeLoader] No knowledge/ folder found');
    return 0;
  }

  // The bundled knowledge set is a few MB; load all curated JSON files.
  // The old 30-file slice silently skipped most of the corpus.
  let files;
  try {
    files = fs.readdirSync(knowledgeDir)
      .filter(f => f.endsWith('.json') && f !== 'package.json' && !f.startsWith('.'))
      .sort();
  } catch (e) {
    console.log('[KnowledgeLoader] Cannot read directory:', e.message);
    return 0;
  }

  console.log(`[KnowledgeLoader] Found ${files.length} knowledge JSON files in: ${knowledgeDir}; loading in bounded batches`);

  let inserted = 0;
  let extracted = 0;
  let skippedInstructions = 0;
  let processed = 0;
  let _diagLogged = 0;
  let invalidFiles = 0;

  for (const filename of files) {
    processed++;
    if (processed % 50 === 0) {
      console.log(`[KnowledgeLoader] Progress: ${processed}/${files.length} files processed, ${inserted} new facts`);
    }

    const filepath = path.join(knowledgeDir, filename);
    try {
      const raw = fs.readFileSync(filepath, 'utf8');
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        const fixed = raw.replace(/\\(?!["\\/bfnrtu])/g, '\\\\').replace(/,\s*}/g, '}').replace(/,\s*]/g, ']');
        try { parsed = JSON.parse(fixed); } catch { continue; }
      }

      const normalized = normalizeFacts(parsed, filename);
      // Prompt/persona text is not a fact. Keeping it out of the store means
      // it can never be retrieved as "evidence"; retrieval also filters rows
      // that were stored before this check existed.
      const facts = normalized.filter(f => !looksLikeInstruction(f.fact));
      skippedInstructions += normalized.length - facts.length;
      extracted += facts.length;

      if (facts.length === 0 && raw.trim().length > 20 && _diagLogged < 5) {
        // File had real content but normalizeFacts() found nothing usable —
        // log the shape so we can see why, instead of guessing.
        _diagLogged++;
        console.log(`[KnowledgeLoader][DIAG] ${filename}: 0 facts extracted from ${raw.length} bytes. Parsed type: ${Array.isArray(parsed) ? 'array len=' + parsed.length : typeof parsed}. Sample: ${JSON.stringify(parsed).slice(0, 200)}`);
      }

      for (let offset = 0; offset < facts.length; offset += 100) {
        const batch = facts.slice(offset, offset + 100);
        const values = [];
        const tuples = batch.map((fact, index) => {
          const n = index * 4;
          values.push(fact.fact, filename, fact.confidence, fact.category);
          return `($${n + 1}, $${n + 4}, $${n + 3}, $${n + 2})`;
        });
        try {
          const result = await pool.query(
            `INSERT INTO knowledge (fact, category, confidence, source) VALUES ${tuples.join(', ')}
             ON CONFLICT ON CONSTRAINT knowledge_fact_unique DO NOTHING`,
            values
          );
          inserted += result.rowCount || 0;
        } catch (e) {
          if (_diagLogged < 15) {
            _diagLogged++;
            console.error(`[KnowledgeLoader][DIAG] Batch insert failed for ${filename}: ${e.message} (code=${e.code})`);
          }
        }
      }

      if (inserted > 0 && processed <= 40) {
        // Only log first 40 to avoid spam
        console.log(`[KnowledgeLoader] ✅ ${filename}: ${facts.length} facts extracted`);
      }
    } catch (e) {
      invalidFiles++;
      if (_diagLogged < 10) {
        _diagLogged++;
        console.warn(`[KnowledgeLoader] Skipped ${filename}: ${e.message}`);
      }
    }
  }

  loadedCount = inserted;
  lastLoadTime = new Date();
  builtinFilesLoaded = true;
  console.log(`[KnowledgeLoader] 🧠 Complete: ${processed} files, ${extracted} normalized facts, ${inserted} newly inserted${extracted > inserted ? `, ${extracted - inserted} already present` : ''}${skippedInstructions ? `, ${skippedInstructions} instruction-like entries skipped` : ''}${invalidFiles ? `; ${invalidFiles} invalid files skipped` : ''}`);
  return inserted;
}

// ── Retrieve relevant knowledge for RAG ──────────────────────────────────────

// ── Retrieve relevant knowledge for RAG ──────────────────────────────────────
async function lexicalSearch(query, limit) {
  lastRetrievalPath = 'full-text';
  try {
    const words = query.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 2 && !['the','and','for','are','but','not','you','all','can','had','was','one','our','out','day','get','has','its','now','see','two','way','who','did','let','put','say','she','too','use'].includes(w))
      .slice(0, 8);
    if (words.length === 0) return [];
    let result;
    try {
      // Rank by TEXTUAL RELEVANCE (ts_rank_cd), not just static confidence.
      // Previously this ordered by confidence DESC, so a barely-related fact
      // with high confidence outranked the fact that actually answered the
      // query. ts_rank_cd scores how well each fact matches the query terms;
      // we then bias slightly by confidence. This is a real relevance upgrade
      // with no embedding API required (Postgres tsvector = lexical vectors).
      const tsQuery = words.map(w => w + ':*').join(' | ');
      // The rank must be computed in a subquery: PostgreSQL only accepts an
      // output alias as a bare ORDER BY term, not inside an expression, and
      // `ORDER BY rank * (0.5 + confidence)` silently threw on every call.
      result = await pool.query(
        `SELECT id, fact, source, category, confidence, verified, evidence, rank FROM (
           SELECT id, fact, source, category, confidence, verified, evidence,
                  ts_rank_cd(to_tsvector('english', fact), to_tsquery('english', $1)) AS rank
           FROM knowledge
           WHERE COALESCE(source, '') <> 'self-reflection'
             AND verified IS NOT FALSE
             AND to_tsvector('english', fact) @@ to_tsquery('english', $1)
         ) ranked
         ORDER BY rank * (0.5 + confidence) DESC
         LIMIT $2`,
        [tsQuery, limit]
      );
      lastRetrievalPath = 'full-text';
    } catch (e) {
      // Fallback: rank by how many query words each fact contains (ILIKE),
      // so multi-term matches beat single-term ones. Warn rather than fail
      // silently: this path means the relevance ranking is not running.
      console.warn(`[KnowledgeLoader] full-text retrieval failed (${String(e.message).slice(0, 120)}); using keyword fallback`);
      lastRetrievalPath = 'keyword-fallback';
      const scoreExpr = words.map((w, i) => `(CASE WHEN fact ILIKE $${i+1} THEN 1 ELSE 0 END)`).join(' + ');
      const conditions = words.map((w, i) => `fact ILIKE $${i+1}`).join(' OR ');
      const params = words.map(w => `%${w}%`);
      result = await pool.query(
        `SELECT id, fact, source, category, confidence, verified, evidence, (${scoreExpr}) AS rank
         FROM knowledge WHERE COALESCE(source, '') <> 'self-reflection' AND verified IS NOT FALSE AND (${conditions})
         ORDER BY rank DESC, confidence DESC LIMIT ${limit}`,
        params
      );
    }
    return result.rows.slice(0, limit).filter(row => !looksLikeInstruction(row.fact));
  } catch (e) {
    console.error('[KnowledgeLoader] RAG error:', e.message);
    return [];
  }
}

async function retrieveRelevantKnowledge(query, limit = 15) {
  lastRetrievalPath = 'none';
  await ensurePool();
  if (!pool) return [];

  if (!vectorEnabled()) {
    const lexical = await lexicalSearch(query, limit);
    if (!lexical.length && lastRetrievalPath !== 'keyword-fallback') lastRetrievalPath = 'none';
    return lexical;
  }

  // Always run lexical and semantic search together. Vector hits must never
  // hide exact identifiers, error strings, API names, or code symbols.
  const [semanticResult, lexicalResult] = await Promise.allSettled([
    vectorSearch(query, limit),
    lexicalSearch(query, limit),
  ]);
  const semantic = semanticResult.status === 'fulfilled' ? semanticResult.value : [];
  const lexical = lexicalResult.status === 'fulfilled' ? lexicalResult.value : [];
  const semanticSafe = semantic.filter(row => !looksLikeInstruction(row.fact));
  const lexicalSafe = lexical.filter(row => !looksLikeInstruction(row.fact));

  if (semanticSafe.length && lexicalSafe.length) lastRetrievalPath = 'hybrid';
  else if (semanticSafe.length) lastRetrievalPath = 'vector';
  else if (lexicalSafe.length) {
    // Preserve whether the lexical SQL path needed the ILIKE fallback.
    if (lastRetrievalPath !== 'keyword-fallback') lastRetrievalPath = 'full-text';
  }
  else lastRetrievalPath = 'none';
  return fuseHybridKnowledge(lexicalSafe, semanticSafe, limit);
}

export async function retrieveKnowledge(query, limit = 8) {
  return retrieveRelevantKnowledge(query, limit);
}

export async function storeFact(fact, source = 'manual', confidence = 0.8, category = 'general') {
  const p = await ensurePool();
  if (!p || !fact) return false;
  try {
    await p.query(
      `INSERT INTO knowledge (fact, source, category, confidence)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (fact) DO UPDATE SET confidence = GREATEST(knowledge.confidence, $4), source = $2`,
      [fact.slice(0, 2000), source, category, confidence]
    );
    return true;
  } catch (e) {
    console.error('[KnowledgeLoader] storeFact error:', e.message);
    return false;
  }
}

export async function countFacts() {
  const p = await ensurePool();
  if (!p) return 0;
  try {
    const r = await p.query('SELECT COUNT(*) FROM knowledge');
    return parseInt(r.rows[0].count, 10);
  } catch { return 0; }
}

export async function getKnowledgeStats() {
  const p = await ensurePool();
  if (!p) return { total: 0, verified: 0, quarantined: 0, categories: [] };
  try {
    const total = await p.query('SELECT COUNT(*) FROM knowledge');
    const verified = await p.query('SELECT COUNT(*) FROM knowledge WHERE verified IS NOT FALSE');
    const byCategory = await p.query(
      'SELECT category, COUNT(*) as cnt FROM knowledge GROUP BY category ORDER BY cnt DESC LIMIT 10'
    );
    const totalCount = parseInt(total.rows[0].count, 10);
    const verifiedCount = parseInt(verified.rows[0].count, 10);
    return {
      total: totalCount,
      verified: verifiedCount,
      quarantined: totalCount - verifiedCount,
      categories: byCategory.rows,
    };
  } catch {
    return { total: 0, verified: 0, quarantined: 0, categories: [] };
  }
}

export { pool };

// ── Quarantine review ────────────────────────────────────────────────────────
// Machine-derived facts are stored with verified = false and are excluded from
// retrieval. These functions are the only path back into the retrievable set,
// and every decision is written to the hash-chained promotion ledger.

export async function listQuarantinedFacts(limit = 50) {
  const p = await ensurePool();
  if (!p) return [];
  try {
    const r = await p.query(
      `SELECT id, fact, source, category, confidence, created_at
       FROM knowledge WHERE verified IS FALSE
       ORDER BY created_at DESC LIMIT $1`,
      [Math.max(1, Math.min(200, Number(limit) || 50))]
    );
    return r.rows;
  } catch { return []; }
}

export async function getKnowledgeFactById(id) {
  const p = await ensurePool();
  if (!p) return null;
  try {
    const r = await p.query(
      'SELECT id, fact, source, category, confidence, verified, evidence FROM knowledge WHERE id = $1',
      [id]
    );
    return r.rows[0] || null;
  } catch { return null; }
}

/** Flip verified to TRUE and keep the reviewer's note alongside the fact. */
export async function markFactVerified(id, note = '') {
  const p = await ensurePool();
  if (!p) throw new Error('database unavailable');
  const r = await p.query(
    `UPDATE knowledge
        SET verified = TRUE,
            evidence = COALESCE(NULLIF(evidence, ''), '') ||
                       CASE WHEN COALESCE(evidence, '') = '' THEN '' ELSE E'\n' END || $2
      WHERE id = $1
      RETURNING id, fact, source, category, confidence, verified`,
    [id, String(note || '').slice(0, 2000)]
  );
  return r.rows[0] || null;
}


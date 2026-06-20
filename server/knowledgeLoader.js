/**
 * ZEARN AI — Knowledge Loader
 * Loads ALL .json files from knowledge/ folder on startup
 * and runs autonomous web learning every 30 minutes
 */

import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { Pool } = pg;

let pool = null;
let loadedCount = 0;
let lastLoadTime = null;
let autonomousInterval = null;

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
  `).catch(e => console.error('[KnowledgeLoader] setupKnowledgeTables (columns):', e.message));

  // 3. De-duplicate existing rows BEFORE adding the unique constraint —
  // if any earlier broken deploy inserted the same fact text multiple
  // times (using a conflict target that never actually matched), the
  // ADD CONSTRAINT below would fail with "key is duplicated" and every
  // future insert would silently fail forever. Keep the oldest copy.
  await p.query(`
    DELETE FROM knowledge a USING knowledge b
    WHERE a.id > b.id AND a.fact = b.fact;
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
// loadKnowledgeFiles() already seeds everything from knowledge/*.json,
// so seedBuiltinFacts() just ensures it has run at least once.
let _seeded = false;
export async function seedBuiltinFacts() {
  if (_seeded) return;
  _seeded = true;
  if (loadedCount === 0) {
    try { await loadKnowledgeFiles(); } catch (e) { console.error('[KnowledgeLoader] seedBuiltinFacts:', e.message); }
  }
}

// Alias expected by index.js / orchestrator.js
export async function retrieveKnowledge(query, limit = 8) {
  return retrieveRelevantKnowledge(query, limit);
}

// Store a single fact (used by self-reflection + /api/knowledge route)
export async function storeFact(fact, source = 'manual', confidence = 0.8, category = 'general') {
  const p = await ensurePool();
  if (!p || !fact) return false;
  try {
    await p.query(
      `INSERT INTO knowledge (fact, source, category, confidence)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT ON CONSTRAINT knowledge_fact_unique DO NOTHING`,
      [fact, source, category, confidence]
    );
    return true;
  } catch (e) {
    console.error('[KnowledgeLoader] storeFact:', e.message);
    return false;
  }
}

// Total fact count — used by /health and /api/knowledge/stats
export async function countFacts() {
  const p = await ensurePool();
  if (!p) return 0;
  try {
    const r = await p.query('SELECT COUNT(*)::int AS c FROM knowledge');
    return r.rows[0]?.c || 0;
  } catch {
    return 0;
  }
}

// ── Normalize any JSON structure ──────────────────────────────────────────────
function normalizeFacts(parsed, filename) {
  let arr = [];

  if (Array.isArray(parsed)) {
    arr = parsed;
  } else if (parsed && typeof parsed === 'object') {
    for (const key of ['facts', 'data', 'items', 'knowledge', 'entries', 'content']) {
      if (Array.isArray(parsed[key])) { arr = parsed[key]; break; }
    }
    if (arr.length === 0 && typeof parsed.fact === 'string') arr = [parsed];
    if (arr.length === 0) {
      for (const [key, val] of Object.entries(parsed)) {
        if (Array.isArray(val)) val.forEach(v => {
          if (typeof v === 'string') arr.push({ fact: v, category: key });
          else if (v?.fact) arr.push(v);
        });
      }
    }
  }

  return arr
    .map(item => {
      if (typeof item === 'string') return { fact: item, category: 'general', confidence: 0.85 };
      if (item?.fact) return {
        fact: String(item.fact).slice(0, 2000),
        category: String(item.category || 'general').slice(0, 100),
        confidence: parseFloat(item.confidence || 0.85) || 0.85
      };
      return null;
    })
    .filter(f => f && f.fact && f.fact.trim().length >= 15);
}

// ── Load ALL knowledge files on startup ───────────────────────────────────────
export async function loadKnowledgeFiles() {
  await ensurePool();
  if (!pool) { console.log('[KnowledgeLoader] No pool — skipping file load'); return 0; }

  // Find knowledge folder
  const candidates = [
    path.join(__dirname, '..', 'knowledge'),
    path.join(__dirname, 'knowledge'),
    '/opt/render/project/src/knowledge',
    path.join(process.cwd(), '..', 'knowledge'),
    path.join(process.cwd(), 'knowledge'),
  ];

  let knowledgeDir = null;
  for (const c of candidates) {
    if (fs.existsSync(c)) { knowledgeDir = c; break; }
  }

  if (!knowledgeDir) {
    console.log('[KnowledgeLoader] No knowledge/ folder found');
    return 0;
  }

  // Get ALL .json files — no filter, no limit
  let files;
  try {
    files = fs.readdirSync(knowledgeDir)
      .filter(f => f.endsWith('.json') && f !== 'package.json' && !f.startsWith('.'))
      .sort();
  } catch (e) {
    console.log('[KnowledgeLoader] Cannot read directory:', e.message);
    return 0;
  }

  console.log(`[KnowledgeLoader] Found ${files.length} knowledge files in: ${knowledgeDir}`);

  let inserted = 0;
  let _diagLogged = 0;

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

      const facts = normalizeFacts(parsed, filename);

      if (facts.length === 0 && raw.trim().length > 20 && _diagLogged < 5) {
        // File had real content but normalizeFacts() found nothing usable —
        // log the shape so we can see why, instead of guessing.
        _diagLogged++;
        console.log(`[KnowledgeLoader][DIAG] ${filename}: 0 facts extracted from ${raw.length} bytes. Parsed type: ${Array.isArray(parsed) ? 'array len=' + parsed.length : typeof parsed}. Sample: ${JSON.stringify(parsed).slice(0, 200)}`);
      }

      for (const fact of facts) {
        try {
          const r = await pool.query(
            `INSERT INTO knowledge (fact, category, confidence, source)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT ON CONSTRAINT knowledge_fact_unique DO NOTHING
             RETURNING id`,
            [fact.fact.trim(), fact.category, fact.confidence, filename]
          );
          if (r.rowCount > 0) inserted++;
        } catch (e) {
          if (_diagLogged < 15) {
            _diagLogged++;
            console.error(`[KnowledgeLoader][DIAG] INSERT failed for ${filename}: ${e.message} (code=${e.code})`);
          }
        }
      }

      if (inserted > 0 && processed <= 40) {
        // Only log first 40 to avoid spam
        console.log(`[KnowledgeLoader] ✅ ${filename}: ${facts.length} facts extracted`);
      }
    } catch (e) {
      // Skip bad files silently
    }
  }

  loadedCount = inserted;
  lastLoadTime = new Date();
  console.log(`[KnowledgeLoader] 🧠 Complete: ${inserted} new facts from ${processed} files`);
  return inserted;
}

// ── Retrieve relevant knowledge for RAG ──────────────────────────────────────
export async function retrieveRelevantKnowledge(query, limit = 15) {
  await ensurePool();
  if (!pool) return '';

  try {
    // Extract meaningful words (2+ chars)
    const words = query.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 2 && !['the','and','for','are','but','not','you','all','can','had','her','was','one','our','out','day','get','has','him','his','how','its','now','old','see','two','way','who','boy','did','let','put','say','she','too','use'].includes(w))
      .slice(0, 8);

    if (words.length === 0) return '';

    // Full-text search first, fall back to ILIKE
    let result;
    try {
      const tsQuery = words.map(w => w + ':*').join(' | ');
      result = await pool.query(
        `SELECT fact, category, confidence
         FROM knowledge
         WHERE to_tsvector('english', fact) @@ to_tsquery('english', $1)
         ORDER BY confidence DESC, id DESC
         LIMIT $2`,
        [tsQuery, limit]
      );
    } catch {
      result = { rows: [] };
    }

    // Fallback: ILIKE on most important words
    if (result.rows.length < 5) {
      const ilikeParts = words.slice(0, 4).map((w, i) => `fact ILIKE $${i + 1}`);
      const ilikeVals = words.slice(0, 4).map(w => `%${w}%`);
      const fallback = await pool.query(
        `SELECT fact, category, confidence
         FROM knowledge
         WHERE ${ilikeParts.join(' OR ')}
         ORDER BY confidence DESC
         LIMIT $${ilikeVals.length + 1}`,
        [...ilikeVals, limit]
      );
      // Merge, deduplicate
      const seen = new Set(result.rows.map(r => r.fact));
      for (const row of fallback.rows) {
        if (!seen.has(row.fact)) { result.rows.push(row); seen.add(row.fact); }
      }
    }

    if (result.rows.length === 0) return '';

    return '\n[ZEARN KNOWLEDGE BASE]\n' +
      result.rows.slice(0, limit).map(r => `• [${r.category}] ${r.fact}`).join('\n') +
      '\n';

  } catch (e) {
    console.error('[KnowledgeLoader] RAG error:', e.message);
    return '';
  }
}

// ── Autonomous web learning ───────────────────────────────────────────────────
export async function runLearningCycle(topic) {
  await ensurePool();
  if (!pool) return 0;

  const searchTopic = topic || LEARNING_TOPICS[topicIndex % LEARNING_TOPICS.length];
  topicIndex++;

  try {
    // DuckDuckGo instant answer
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(searchTopic)}&format=json&no_redirect=1&skip_disambig=1`;
    const resp = await fetch(ddgUrl, { signal: AbortSignal.timeout(8000) }).catch(() => null);
    if (!resp?.ok) return 0;

    const data = await resp.json().catch(() => null);
    if (!data) return 0;

    const texts = [];
    if (data.AbstractText && data.AbstractText.length > 30) texts.push(data.AbstractText);
    if (data.Answer && data.Answer.length > 20) texts.push(data.Answer);
    if (data.RelatedTopics) {
      data.RelatedTopics.slice(0, 5).forEach(t => {
        if (t?.Text?.length > 30) texts.push(t.Text);
      });
    }

    // Also try Wikipedia
    const wikiUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(searchTopic.replace(/ /g, '_'))}`;
    const wikiResp = await fetch(wikiUrl, { signal: AbortSignal.timeout(6000) }).catch(() => null);
    if (wikiResp?.ok) {
      const wikiData = await wikiResp.json().catch(() => null);
      if (wikiData?.extract && wikiData.extract.length > 50) {
        texts.push(...wikiData.extract.split('. ').filter(s => s.length > 40).slice(0, 8));
      }
    }

    if (texts.length === 0) return 0;

    let inserted = 0;
    for (const text of texts) {
      const fact = text.replace(/\s+/g, ' ').trim().slice(0, 1000);
      if (fact.length < 20) continue;
      try {
        const r = await pool.query(
          `INSERT INTO knowledge (fact, category, confidence, source)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT ON CONSTRAINT knowledge_fact_unique DO NOTHING
           RETURNING id`,
          [fact, 'auto-learned', 0.75, `web-${searchTopic.slice(0, 50)}`]
        );
        if (r.rowCount > 0) inserted++;
      } catch { /* duplicate */ }
    }

    return inserted;
  } catch (e) {
    return 0;
  }
}

// ── Start autonomous learning loop ────────────────────────────────────────────
export function startAutonomousLearning() {
  if (autonomousInterval) return;

  // Run after 2 min delay on startup, then every 30 min
  setTimeout(async () => {
    const n = await runLearningCycle();
    if (n > 0) console.log(`[KnowledgeLoader] 🌐 Auto-learned ${n} new facts`);

    autonomousInterval = setInterval(async () => {
      const n = await runLearningCycle();
      if (n > 0) console.log(`[KnowledgeLoader] 🌐 Auto-learned ${n} new facts`);
    }, 30 * 60 * 1000);

  }, 2 * 60 * 1000);

  console.log('[KnowledgeLoader] ✅ Autonomous learning scheduled (every 30 min)');
}

export function getStats() {
  return { loadedCount, lastLoadTime, topicsLearned: topicIndex };
}

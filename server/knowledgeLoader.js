/**
 * ZEARN AI — Knowledge Loader
 * Reads ALL JSON files from /knowledge folder and seeds them into PostgreSQL
 * Also runs autonomous web crawling to expand knowledge
 * 
 * Run: node knowledgeLoader.js
 * Or called automatically on server start
 */

import pg from 'pg';
import fs from 'fs/promises';
import path from 'path';
import https from 'https';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// ── Ensure knowledge table exists ─────────────────────────────
export async function ensureKnowledgeTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS knowledge (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      fact TEXT NOT NULL,
      source TEXT DEFAULT 'manual',
      confidence FLOAT DEFAULT 0.8,
      category TEXT DEFAULT 'general',
      created_at TIMESTAMP DEFAULT NOW(),
      times_used INTEGER DEFAULT 0,
      UNIQUE(fact)
    )
  `);
}

// ── Load all knowledge files (JSON + Python skill files) ─────
export async function loadKnowledgeFiles() {
  // Search multiple locations
  const searchPaths = [
    path.join(process.cwd()),                        // current dir (server/)
    path.join(process.cwd(), 'knowledge'),           // server/knowledge/
    path.join(process.cwd(), '..', 'knowledge'),     // ZEARN-AI/knowledge/
    '/opt/render/project/src/server',                // Render server path
    '/opt/render/project/src/knowledge',             // Render knowledge path
  ];

  let allFiles = [];
  let foundDir = '';

  for (const searchDir of searchPaths) {
    try {
      const dirFiles = await fs.readdir(searchDir);
      const skillFiles = dirFiles.filter(f =>
        (f.endsWith('.json') || f.endsWith('.py')) &&
        (f.startsWith('skill_') || f.startsWith('0') || f.includes('knowledge'))
      );
      if (skillFiles.length > 0) {
        allFiles = skillFiles.map(f => ({ file: f, dir: searchDir }));
        foundDir = searchDir;
        console.log(`[KnowledgeLoader] Found ${skillFiles.length} skill files in: ${searchDir}`);
        break;
      }
    } catch {}
  }

  if (!allFiles.length) {
    console.log('[KnowledgeLoader] No skill files found — skipping');
    return 0;
  }

  let totalLoaded = 0;

  for (const { file, dir } of allFiles) {
    try {
      const filePath = path.join(dir, file);
      const raw = await fs.readFile(filePath, 'utf8');
      let facts = [];
      const category = file.replace(/\.(json|py)$/, '').replace(/^\d+_/, '').replace(/^skill_/, '');

      if (file.endsWith('.json')) {
        try {
          const data = JSON.parse(raw);
          facts = extractFacts(data, file);
        } catch { continue; }
      } else if (file.endsWith('.py')) {
        // Extract facts from Python skill files
        // Look for string literals, docstrings, and fact arrays
        const lines = raw.split('\n');
        for (const line of lines) {
          const trimmed = line.trim();
          // Extract quoted strings that look like facts (40-500 chars)
          const matches = trimmed.match(/["']([A-Z][^"']{38,498})["']/g);
          if (matches) {
            for (const m of matches) {
              const fact = m.slice(1, -1).trim();
              if (fact.length > 40 && fact.length < 500 && !fact.includes('{') && !fact.includes('import ')) {
                facts.push(fact);
              }
            }
          }
          // Extract # comments that are facts
          if (trimmed.startsWith('#') && trimmed.length > 50) {
            const comment = trimmed.replace(/^#+\s*/, '');
            if (comment.length > 40 && /[A-Z]/.test(comment[0])) facts.push(comment);
          }
        }
      }

      for (const fact of facts) {
        if (!fact || fact.length < 15 || fact.length > 1000) continue;
        try {
          await pool.query(
            `INSERT INTO knowledge (fact, source, confidence, category)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (fact) DO UPDATE SET
               confidence = GREATEST(knowledge.confidence, $3),
               source = $2`,
            [fact.trim(), `skill/${file}`, 0.85, category]
          );
          totalLoaded++;
        } catch {}
      }
      if (facts.length > 0) console.log(`[KnowledgeLoader] ✅ ${file}: ${facts.length} facts extracted`);
    } catch (err) {
      console.error(`[KnowledgeLoader] ✗ ${file}: ${err.message}`);
    }
  }

  console.log(`[KnowledgeLoader] Total loaded from JSON files: ${totalLoaded}`);
  return totalLoaded;
}

// ── Extract facts from various JSON structures ────────────────
function extractFacts(data, filename) {
  const facts = [];

  // Array of strings
  if (Array.isArray(data)) {
    for (const item of data) {
      if (typeof item === 'string') facts.push(item);
      else if (item.fact) facts.push(item.fact);
      else if (item.content) facts.push(item.content);
      else if (item.text) facts.push(item.text);
      else if (item.description) facts.push(item.description);
      else if (typeof item === 'object') {
        // Extract all string values from object
        for (const val of Object.values(item)) {
          if (typeof val === 'string' && val.length > 20) facts.push(val);
        }
      }
    }
    return facts;
  }

  // Object with facts array
  if (data.facts) return extractFacts(data.facts, filename);
  if (data.knowledge) return extractFacts(data.knowledge, filename);
  if (data.data) return extractFacts(data.data, filename);

  // Object with string values — treat values as facts
  if (typeof data === 'object') {
    for (const [key, val] of Object.entries(data)) {
      if (typeof val === 'string' && val.length > 20) {
        facts.push(`${key}: ${val}`);
      } else if (Array.isArray(val)) {
        facts.push(...extractFacts(val, filename));
      }
    }
  }

  return facts;
}

// ── Web crawler: fetch and extract facts ──────────────────────
async function fetchURL(url) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { timeout: 10000, headers: { 'User-Agent': 'ZearnAI/3.0 (+https://zearn-frontend.pages.dev)' } }, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Timeout')));
    req.end();
  });
}

async function fetchWikipedia(topic) {
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`;
    const data = JSON.parse(await fetchURL(url));
    return data.extract || '';
  } catch { return ''; }
}

async function fetchDuckDuckGo(query) {
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const data = JSON.parse(await fetchURL(url));
    return data.AbstractText || '';
  } catch { return ''; }
}

// ── Autonomous learning topics ────────────────────────────────
const LEARNING_TOPICS = [
  // Coding & Tech
  'Node.js best practices', 'React hooks patterns', 'PostgreSQL optimization',
  'REST API design', 'GraphQL', 'WebSockets', 'Docker containers',
  'Kubernetes orchestration', 'CI/CD pipelines', 'Git workflow',
  // AI & ML
  'Machine learning algorithms', 'Neural networks', 'RAG retrieval augmented generation',
  'Large language models', 'Transformer architecture', 'Reinforcement learning',
  'Computer vision', 'Natural language processing',
  // Frontier Tech
  'Quantum computing', 'Neuromorphic computing', 'Brain computer interface',
  'DNA computing', 'Swarm intelligence', 'AGI artificial general intelligence',
  // Security
  'Cybersecurity best practices', 'SQL injection prevention', 'JWT security',
  'OAuth 2.0', 'Zero trust security', 'Penetration testing',
  // Uganda & Africa
  'Uganda technology startups', 'MTN Mobile Money', 'Africa fintech',
  'East Africa digital economy', 'Kampala tech ecosystem',
  // Science & Math
  'Linear algebra machine learning', 'Probability statistics',
  'Quantum mechanics basics', 'CRISPR gene editing', 'Solar energy Africa',
];

let learningIndex = 0;

export async function runLearningCycle(callAIFn) {
  const topic = LEARNING_TOPICS[learningIndex % LEARNING_TOPICS.length];
  learningIndex++;

  console.log(`\n🧠 [AutoLearn] Topic: "${topic}"`);

  // Fetch from both sources
  const [wikiText, ddgText] = await Promise.all([
    fetchWikipedia(topic),
    fetchDuckDuckGo(topic),
  ]);

  const combined = [wikiText, ddgText].filter(Boolean).join(' ').trim();
  if (combined.length < 80) {
    console.log(`[AutoLearn] Not enough content for "${topic}"`);
    return 0;
  }

  // Use AI to extract clean facts
  let facts = [];
  try {
    const { response } = await callAIFn(
      'Extract 4-6 specific, factual, self-contained sentences from this text. Each must be independently meaningful. Return ONLY the facts, one per line, starting with -:',
      combined.slice(0, 2500),
      []
    );
    facts = response.split('\n')
      .filter(l => l.trim().startsWith('-'))
      .map(l => l.replace(/^-\s*/, '').trim())
      .filter(f => f.length > 30 && f.length < 600);
  } catch (err) {
    console.error('[AutoLearn] AI extraction failed:', err.message);
    return 0;
  }

  let stored = 0;
  for (const fact of facts) {
    try {
      const result = await pool.query(
        `INSERT INTO knowledge (fact, source, confidence, category, verified, evidence)
         VALUES ($1, $2, $3, $4, false, $5)
         ON CONFLICT (fact) DO NOTHING
         RETURNING id`,
        [fact, `web:${topic}`, 0.75, 'auto-learned', 'web text; unreviewed']
      );
      if (result.rows.length) stored++;
    } catch {}
  }

  console.log(`[AutoLearn] ✅ "${topic}" → ${stored} new facts stored`);
  return stored;
}

// ── RAG: retrieve relevant knowledge ─────────────────────────
// Returns structured rows so callers can merge both retrievers and budget the
// result. Kept separate from formatting for that reason.
export async function retrieveKnowledgeFacts(question, limit = 5) {
  try {
    // Extract keywords (words > 3 chars, not stopwords)
    const stopwords = new Set(['what','this','that','with','from','have','they','will','your','about','which','when','were','there','their','then','than','more','also','into']);
    const words = String(question || '').toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 3 && !stopwords.has(w));

    if (!words.length) return [];

    // Search using PostgreSQL text search
    const searchQuery = words.slice(0, 6).join(' | ');
    const result = await pool.query(
      `SELECT fact, category, confidence
       FROM knowledge
       WHERE to_tsvector('english', fact) @@ to_tsquery('english', $1)
         AND verified IS NOT FALSE
       ORDER BY confidence DESC, times_used DESC
       LIMIT $2`,
      [searchQuery.replace(/[^a-z|\s]/g, ''), limit]
    ).catch(() => ({ rows: [] }));

    if (!result.rows.length) return [];

    // Mark as used
    const facts = result.rows.map(r => r.fact);
    await pool.query(
      'UPDATE knowledge SET times_used = times_used + 1 WHERE fact = ANY($1)',
      [facts]
    ).catch(() => {});

    return result.rows;
  } catch {
    return [];
  }
}

// ── Stats ─────────────────────────────────────────────────────
export async function getKnowledgeStats() {
  try {
    const total = await pool.query('SELECT COUNT(*) FROM knowledge');
    const verified = await pool.query('SELECT COUNT(*) FROM knowledge WHERE verified IS NOT FALSE');
    const byCategory = await pool.query(
      'SELECT category, COUNT(*) as cnt FROM knowledge GROUP BY category ORDER BY cnt DESC LIMIT 10'
    );
    return {
      total: parseInt(total.rows[0].count),
      verified: parseInt(verified.rows[0].count),
      quarantined: parseInt(total.rows[0].count) - parseInt(verified.rows[0].count),
      categories: byCategory.rows
    };
  } catch { return { total: 0, verified: 0, quarantined: 0, categories: [] }; }
}

export { pool };

// ── Run standalone ────────────────────────────────────────────
if (process.argv[1] === new URL(import.meta.url).pathname) {
  console.log('\n╔══════════════════════════════════════╗');
  console.log('║  ZEARN Knowledge Loader              ║');
  console.log('╚══════════════════════════════════════╝\n');
  await ensureKnowledgeTable();
  const loaded = await loadKnowledgeFiles();
  const stats = await getKnowledgeStats();
  console.log(`\n✅ Total facts in ZEARN brain: ${stats.total}`);
  console.log('By category:', stats.categories);
  await pool.end();
}

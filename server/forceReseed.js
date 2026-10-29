/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * NOTE: This is a standalone CLI script (node forceReseed.js / npm run seed:force),
 * run manually and separately from the server process. It intentionally creates
 * its own short-lived pool rather than importing db.js's shared pool, since the
 * server isn't running when this script executes. This does not contribute to
 * the index.js connection-pool-leak fix applied to the other 9 modules.
 *
 * ZEARN AI — Force Reseed ALL Knowledge Files
 * Run: node forceReseed.js
 * 
 * This script loads EVERY .json file from the knowledge/ folder
 * into PostgreSQL, skipping only exact duplicates.
 * Safe to run multiple times.
 */

import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('render.com') || process.env.DATABASE_URL?.includes('supabase')
    ? { rejectUnauthorized: false }
    : false,
  max: 5
});

// ── Normalize any JSON structure into [{fact, category, confidence}] ──────────
function normalizeFacts(parsed, filename) {
  let arr = [];

  if (Array.isArray(parsed)) {
    arr = parsed;
  } else if (parsed && typeof parsed === 'object') {
    // Try common wrapper keys
    for (const key of ['facts', 'data', 'items', 'knowledge', 'entries', 'content']) {
      if (Array.isArray(parsed[key])) { arr = parsed[key]; break; }
    }
    // Single fact object
    if (arr.length === 0 && typeof parsed.fact === 'string') arr = [parsed];
    // Object of category arrays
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
        confidence: parseFloat(item.confidence || item.score || 0.85) || 0.85,
        source: filename
      };
      return null;
    })
    .filter(f => f && f.fact && f.fact.trim().length >= 15);
}

// ── Ensure unique constraint exists ──────────────────────────────────────────
async function ensureSchema() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS knowledge (
        id SERIAL PRIMARY KEY,
        fact TEXT NOT NULL,
        category TEXT DEFAULT 'general',
        confidence FLOAT DEFAULT 0.85,
        source TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    // Try to add unique constraint — ignore if already exists
    await pool.query(`
      DO $$ BEGIN
        ALTER TABLE knowledge ADD CONSTRAINT knowledge_fact_unique UNIQUE (fact);
      EXCEPTION WHEN duplicate_table THEN NULL;
      WHEN others THEN NULL;
      END $$;
    `).catch(() => {});
    console.log('✅ Schema ready');
  } catch (e) {
    console.log('Schema note:', e.message);
  }
}

// ── Main seeder ───────────────────────────────────────────────────────────────
async function seedAll() {
  await ensureSchema();

  // Find knowledge folder — check multiple locations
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
    console.error('❌ knowledge/ folder not found. Checked:', candidates.join(', '));
    process.exit(1);
  }

  console.log(`📂 Knowledge folder: ${knowledgeDir}`);

  // Get ALL json files
  const files = fs.readdirSync(knowledgeDir)
    .filter(f => f.endsWith('.json') && f !== 'package.json' && !f.startsWith('.'))
    .sort();

  console.log(`📊 Found ${files.length} JSON files to process\n`);

  let totalInserted = 0;
  let totalSkipped = 0;
  let totalErrors = 0;
  let filesProcessed = 0;

  for (const filename of files) {
    const filepath = path.join(knowledgeDir, filename);
    filesProcessed++;

    if (filesProcessed % 50 === 0) {
      console.log(`⏳ Progress: ${filesProcessed}/${files.length} files | ${totalInserted} inserted | ${totalSkipped} duplicates`);
    }

    try {
      const raw = fs.readFileSync(filepath, 'utf8');
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (parseErr) {
        // Try fixing common JSON issues
        const fixed = raw
          .replace(/\\(?!["\\/bfnrtu])/g, '\\\\')  // fix bad escape sequences
          .replace(/,\s*}/g, '}')                     // trailing commas
          .replace(/,\s*]/g, ']');
        try {
          parsed = JSON.parse(fixed);
        } catch {
          totalErrors++;
          continue;
        }
      }

      const facts = normalizeFacts(parsed, filename);
      if (facts.length === 0) continue;

      // Batch insert with ON CONFLICT ignore
      for (const fact of facts) {
        try {
          const result = await pool.query(
            `INSERT INTO knowledge (fact, category, confidence, source)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT ON CONSTRAINT knowledge_fact_unique DO NOTHING
             RETURNING id`,
            [fact.fact.trim(), fact.category, fact.confidence, filename]
          );
          if (result.rowCount > 0) totalInserted++;
          else totalSkipped++;
        } catch {
          totalSkipped++;
        }
      }

    } catch (e) {
      totalErrors++;
    }
  }

  // Final count
  const countResult = await pool.query('SELECT COUNT(*) FROM knowledge');
  const totalInDB = parseInt(countResult.rows[0].count);

  console.log('\n════════════════════════════════════════');
  console.log('✅ ZEARN FORCE RESEED COMPLETE');
  console.log('════════════════════════════════════════');
  console.log(`📂 Files processed:  ${filesProcessed}`);
  console.log(`✅ New facts added:  ${totalInserted}`);
  console.log(`⏭  Duplicates skip:  ${totalSkipped}`);
  console.log(`❌ Parse errors:     ${totalErrors}`);
  console.log(`🧠 Total in brain:   ${totalInDB.toLocaleString()}`);
  console.log('════════════════════════════════════════\n');

  await pool.end();
}

seedAll().catch(e => {
  console.error('Fatal error:', e.message);
  process.exit(1);
});

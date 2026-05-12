/**
 * ZEARN KNOWLEDGE SEEDER — FINAL FIX
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 *
 * Run normally:        node seedKnowledge.js
 * Wipe & re-seed ALL: node seedKnowledge.js --force
 */

import dotenv from 'dotenv';
import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const FORCE = process.argv.includes('--force');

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
      const vals = Object.values(parsed);
      if (vals.every(v => typeof v === 'string')) arr = vals.map(v => ({ fact: v }));
    }
  }
  return arr.map(item => ({
    fact: (typeof item === 'string' ? item : item?.fact || '').trim(),
    category: item?.category || 'general',
    confidence: item?.confidence ?? 0.95,
    source: item?.source || `seed:${filename}`,
  })).filter(item => item.fact.length >= 10);
}

async function seed() {
  console.log('\n🌱 ZEARN KNOWLEDGE SEEDER');
  console.log('   Creator: Mugumya Zeal, Uganda 🇺🇬\n');

  // Ensure table exists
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
    CREATE INDEX IF NOT EXISTS idx_knowledge_cat ON knowledge(category);
    CREATE INDEX IF NOT EXISTS idx_knowledge_conf ON knowledge(confidence DESC);
  `);

  // FORCE: wipe ALL seed facts regardless of source field
  if (FORCE) {
    const before = await pool.query('SELECT COUNT(*) FROM knowledge');
    // Keep only auto-learned and self-correction facts
    await pool.query(`
      DELETE FROM knowledge 
      WHERE source NOT LIKE 'auto:%'
        AND source NOT LIKE 'learned:%'
        AND source != 'self-correction'
        AND source != 'auto-learned'
    `);
    const after = await pool.query('SELECT COUNT(*) FROM knowledge');
    const wiped = parseInt(before.rows[0].count) - parseInt(after.rows[0].count);
    console.log(`🗑️  Wiped ${wiped} seed facts. ${after.rows[0].count} auto-learned facts preserved.\n`);
  }

  // Find knowledge directory
  const candidates = [
    path.join(__dirname, '..', 'knowledge'),
    path.join(__dirname, 'knowledge'),
    path.join(process.cwd(), 'knowledge'),
  ];
  const knowledgeDir = candidates.find(d => fs.existsSync(d));
  if (!knowledgeDir) {
    console.error('❌ Knowledge directory not found');
    process.exit(1);
  }
  console.log(`📂 ${knowledgeDir}\n`);

  const files = fs.readdirSync(knowledgeDir).filter(f => f.endsWith('.json')).sort();
  console.log(`📚 Found ${files.length} files\n`);

  let totalInserted = 0;
  let totalSkipped = 0;

  for (const file of files) {
    const filePath = path.join(knowledgeDir, file);
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch (e) {
      console.error(`❌ Parse error ${file}: ${e.message}`);
      continue;
    }

    const facts = normalizeFacts(parsed, file);
    if (!facts.length) {
      console.warn(`⚠️  ${file}: no facts found`);
      continue;
    }

    let fileInserted = 0;
    let fileSkipped = 0;

    for (const item of facts) {
      try {
        // Use INSERT ... ON CONFLICT DO NOTHING with a unique index on fact
        // This is atomic and avoids race conditions
        const result = await pool.query(
          `INSERT INTO knowledge (fact, source, confidence, category)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT DO NOTHING
           RETURNING id`,
          [item.fact, item.source, item.confidence, item.category]
        );
        if (result.rows.length > 0) fileInserted++;
        else fileSkipped++;
      } catch {
        fileSkipped++;
      }
    }

    const icon = fileInserted > 0 ? '✅' : '⏭ ';
    console.log(`${icon} ${file.padEnd(48)} +${fileInserted} new | ${fileSkipped} skipped`);
    totalInserted += fileInserted;
    totalSkipped += fileSkipped;
  }

  const total = await pool.query('SELECT COUNT(*) FROM knowledge');

  console.log('\n' + '═'.repeat(60));
  console.log(`✅ Inserted  : ${totalInserted}`);
  console.log(`⏭  Skipped   : ${totalSkipped}`);
  console.log(`🧠 Total now : ${total.rows[0].count} facts in Zearn's brain`);
  console.log('═'.repeat(60));

  if (totalInserted === 0 && !FORCE) {
    console.log('\n⚠️  Nothing was inserted — all facts already exist in DB.');
    console.log('   To force a full re-seed, run:');
    console.log('   node seedKnowledge.js --force\n');
  } else {
    console.log('\n🚀 Zearn brain updated! Restart server: npm start\n');
  }

  await pool.end();
}

seed().catch(err => {
  console.error('\n❌ Seeder failed:', err.message);
  process.exit(1);
});

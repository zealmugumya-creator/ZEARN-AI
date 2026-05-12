/**
 * ZEARN KNOWLEDGE SEEDER
 * Loads all knowledge files into Neon PostgreSQL
 * Run: node seedKnowledge.js
 * Created by Mugumya Zeal, Uganda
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

  // Find knowledge directory (check multiple locations)
  const knowledgeDirs = [
    path.join(__dirname, '..', 'knowledge'),
    path.join(__dirname, 'knowledge'),
    path.join(process.cwd(), 'knowledge'),
  ];

  let knowledgeDir = null;
  for (const dir of knowledgeDirs) {
    if (fs.existsSync(dir)) { knowledgeDir = dir; break; }
  }

  if (!knowledgeDir) {
    console.error('❌ Knowledge directory not found. Expected at ../knowledge/ or ./knowledge/');
    process.exit(1);
  }

  const files = fs.readdirSync(knowledgeDir)
    .filter(f => f.endsWith('.json'))
    .sort();

  if (files.length === 0) {
    console.error('❌ No .json files found in knowledge directory');
    process.exit(1);
  }

  console.log(`📚 Found ${files.length} knowledge files:\n`);

  let totalInserted = 0;
  let totalSkipped = 0;
  const categoryStats = {};

  for (const file of files) {
    const filePath = path.join(knowledgeDir, file);
    let facts;

    try {
      facts = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch (e) {
      console.error(`❌ Failed to parse ${file}: ${e.message}`);
      continue;
    }

    let fileInserted = 0;
    let fileSkipped = 0;

    for (const item of facts) {
      if (!item.fact || item.fact.trim().length < 10) { fileSkipped++; continue; }

      try {
        // Check for duplicate (first 50 chars match)
        const existing = await pool.query(
          'SELECT id FROM knowledge WHERE SUBSTRING(fact, 1, 50) = $1 LIMIT 1',
          [item.fact.trim().substring(0, 50)]
        );

        if (existing.rows.length > 0) { fileSkipped++; continue; }

        await pool.query(
          'INSERT INTO knowledge (fact, source, confidence, category) VALUES ($1, $2, $3, $4)',
          [item.fact.trim(), item.source || `seed:${file}`, item.confidence || 0.95, item.category || 'general']
        );
        fileInserted++;

        // Track category stats
        const cat = item.category || 'general';
        categoryStats[cat] = (categoryStats[cat] || 0) + 1;
      } catch (e) {
        fileSkipped++;
      }
    }

    const status = fileInserted > 0 ? '✅' : '⏭ ';
    console.log(`${status} ${file.padEnd(45)} +${fileInserted} new, ${fileSkipped} skipped`);
    totalInserted += fileInserted;
    totalSkipped += fileSkipped;
  }

  // Get total count
  const total = await pool.query('SELECT COUNT(*) FROM knowledge');

  console.log('\n' + '═'.repeat(60));
  console.log('📊 SEEDING COMPLETE');
  console.log('═'.repeat(60));
  console.log(`✅ New facts inserted:  ${totalInserted}`);
  console.log(`⏭  Duplicates skipped:  ${totalSkipped}`);
  console.log(`🧠 Total facts in brain: ${total.rows[0].count}`);
  console.log('\nTop categories seeded:');

  Object.entries(categoryStats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .forEach(([cat, count]) => {
      console.log(`   ${cat.padEnd(35)} ${count} facts`);
    });

  console.log('\n' + '═'.repeat(60));
  console.log('🚀 Zearn is ready. Start server: npm run dev');
  console.log('═'.repeat(60) + '\n');

  await pool.end();
}

seed().catch(err => {
  console.error('\n❌ Seeder failed:', err.message);
  console.error('   Make sure DATABASE_URL is set in server/.env');
  process.exit(1);
});

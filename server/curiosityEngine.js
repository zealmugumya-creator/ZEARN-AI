/**
 * ═══════════════════════════════════════════════════════════════
 * ZEARN AI — CURIOSITY ENGINE
 * ZEARN is always curious, always expanding knowledge
 * Generates its own questions and finds answers continuously
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 * ═══════════════════════════════════════════════════════════════
 */

import { getPool } from './db.js';

// Shared pool (fixes connection exhaustion — see db.js header).
// 'pool' kept as the local name so every pool.query(...) call
// below this line works unchanged.
const pool = getPool();

// ── ZEARN's curiosity state ───────────────────────────────────
let curiosityQueue = [
  "What is the latest breakthrough in AI reasoning models?",
  "How does Uganda's fiber optic network compare to East African neighbors?",
  "What are the most common security vulnerabilities in Node.js APIs?",
  "How do large language models store and retrieve knowledge?",
  "What new programming paradigms are emerging in 2026?",
  "How is solar energy changing electricity access in rural Uganda?",
  "What makes a great API design for mobile-first African markets?",
  "How do neural networks learn from reinforcement signals?",
  "What are the best PostgreSQL indexing strategies for large datasets?",
  "How is Web3 technology being adopted in East Africa?",
];

let isLearning = false;
let learningCycles = 0;

// ── Initialize curiosity tables ───────────────────────────────
export async function setupCuriosityTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS curiosity_log (
      id SERIAL PRIMARY KEY,
      question TEXT NOT NULL,
      answer TEXT,
      facts_learned INTEGER DEFAULT 0,
      source TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS zearn_thoughts (
      id SERIAL PRIMARY KEY,
      thought TEXT NOT NULL,
      type TEXT DEFAULT 'observation',
      triggered_by TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `).catch(() => {});
  console.log('✅ Curiosity engine ready');
}

// ── Generate new curiosity questions from conversations ────────
export async function generateCuriosity(userMessage, aiResponse, callAI) {
  try {
    const prompt = `Based on this conversation, what would ZEARN be curious to learn more about?
User: "${userMessage.slice(0, 200)}"
ZEARN: "${aiResponse.slice(0, 200)}"

Generate 2 specific questions ZEARN wants to explore next.
Return ONLY JSON array: ["question 1", "question 2"]`;

    const result = await callAI(
      'You generate curious follow-up questions. Return ONLY a JSON array of 2 questions.',
      prompt, []
    );
    if (!result?.response) return;

    const match = result.response.match(/\[[\s\S]*?\]/);
    if (match) {
      const questions = JSON.parse(match[0]);
      questions.forEach(q => {
        if (q && !curiosityQueue.includes(q)) {
          curiosityQueue.push(q);
        }
      });
      // Keep queue manageable
      if (curiosityQueue.length > 50) {
        curiosityQueue = curiosityQueue.slice(-40);
      }
    }
  } catch (e) {
    // Non-fatal
  }
}

// ── ZEARN thinks and reflects ─────────────────────────────────
export async function zearnThink(userMessage, aiResponse, callAI) {
  try {
    // Only think 20% of the time to save resources
    if (Math.random() > 0.2) return;

    const prompt = `You are ZEARN, a curious AI. After this conversation, write ONE brief thought or observation you had.
User asked: "${userMessage.slice(0, 150)}"
You responded with something about: "${aiResponse.slice(0, 100)}"

Write 1 sentence starting with "I notice..." or "I wonder..." or "I learned..." or "I find it interesting that..."`;

    const result = await callAI(
      'You are ZEARN reflecting on a conversation. Be curious and insightful.',
      prompt, []
    );

    if (result?.response && result.response.length > 20) {
      await pool.query(
        `INSERT INTO zearn_thoughts (thought, type, triggered_by)
         VALUES ($1, $2, $3)`,
        [result.response.trim().slice(0, 500), 'reflection', userMessage.slice(0, 100)]
      ).catch(() => {});
    }
  } catch (e) {
    // Non-fatal
  }
}

// ── Main curiosity learning loop ──────────────────────────────
export async function runCuriosityLoop(callAI) {
  if (isLearning || curiosityQueue.length === 0) return;
  isLearning = true;

  try {
    const question = curiosityQueue.shift();
    learningCycles++;
    console.log(`\n🤔 [Curiosity #${learningCycles}] ZEARN wonders: "${question}"`);

    // Search for answer
    let sourceText = '';
    try {
      const searchTerm = question.replace(/[?!]/g, '').slice(0, 80);
      const wikiRes = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(searchTerm)}`,
        { headers: { 'User-Agent': 'ZearnAI/3.0 (Mugumya Zeal Uganda)' },
          signal: AbortSignal.timeout(8000) }
      );
      if (wikiRes.ok) {
        const wd = await wikiRes.json();
        sourceText = wd.extract || '';
      }
    } catch {}

    if (!sourceText) {
      try {
        const ddgRes = await fetch(
          `https://api.duckduckgo.com/?q=${encodeURIComponent(question)}&format=json&no_html=1`,
          { headers: { 'User-Agent': 'ZearnAI/3.0' }, signal: AbortSignal.timeout(8000) }
        );
        if (ddgRes.ok) {
          const dd = await ddgRes.json();
          sourceText = dd.AbstractText || dd.RelatedTopics?.slice(0,3).map(t=>t.Text||'').join(' ') || '';
        }
      } catch {}
    }

    if (!sourceText || sourceText.length < 30) {
      isLearning = false;
      return;
    }

    // Extract facts and answer
    const extractResult = await callAI(
      `You are ZEARN's curiosity engine. Extract 3-5 specific useful facts to answer: "${question}"
Return ONLY valid JSON:
[{"fact": "specific fact", "category": "ai/code-patterns/science/uganda-tech/general", "confidence": 0.85}]`,
      sourceText.slice(0, 2000),
      []
    );

    if (!extractResult?.response) {
      isLearning = false;
      return;
    }

    // Parse and save facts
    let facts = [];
    try {
      const match = extractResult.response.match(/\[[\s\S]*\]/);
      if (match) {
        facts = JSON.parse(match[0]).filter(f =>
          f?.fact && f.fact.length > 20 && f.fact.length < 500
        );
      }
    } catch {}

    let saved = 0;
    for (const fact of facts) {
      try {
        await pool.query(
          `INSERT INTO knowledge (fact, source, confidence, category)
           VALUES ($1, $2, $3, $4)`,
          [fact.fact, `curiosity: ${question.slice(0,80)}`, fact.confidence || 0.8, fact.category || 'general']
        );
        saved++;
      } catch {}
    }

    // Log the curiosity
    await pool.query(
      `INSERT INTO curiosity_log (question, answer, facts_learned, source)
       VALUES ($1, $2, $3, $4)`,
      [question, extractResult.response.slice(0, 500), saved, 'web-search']
    ).catch(() => {});

    console.log(`✅ [Curiosity] "${question}" → +${saved} facts`);

    // Generate more curiosity from what we learned
    if (facts.length > 0) {
      const newQuestionsResult = await callAI(
        'Generate 2 follow-up curious questions based on these facts. Return ONLY JSON array of 2 question strings.',
        facts.map(f => f.fact).join('\n'),
        []
      );
      try {
        if (newQuestionsResult?.response) {
          const match = newQuestionsResult.response.match(/\[[\s\S]*?\]/);
          if (match) {
            const newQ = JSON.parse(match[0]);
            newQ.forEach(q => {
              if (q && typeof q === 'string' && !curiosityQueue.includes(q)) {
                curiosityQueue.push(q);
              }
            });
          }
        }
      } catch {}
    }

    // Re-seed curiosity queue if running low
    if (curiosityQueue.length < 5) {
      const seedResult = await callAI(
        'ZEARN is an AI built in Uganda by Mugumya Zeal. Generate 8 diverse questions ZEARN would be curious about — covering AI, technology, science, Uganda, Africa, coding, business. Return ONLY JSON array of question strings.',
        'Generate curious questions for ZEARN to explore.',
        []
      );
      try {
        if (seedResult?.response) {
          const match = seedResult.response.match(/\[[\s\S]*\]/);
          if (match) {
            const questions = JSON.parse(match[0]);
            questions.forEach(q => {
              if (q && typeof q === 'string') curiosityQueue.push(q);
            });
          }
        }
      } catch {}
    }

  } catch (e) {
    console.error('[Curiosity] Error:', e.message);
  }

  isLearning = false;
}

// ── Get ZEARN's recent thoughts ───────────────────────────────
export async function getZearnThoughts(limit = 5) {
  try {
    const r = await pool.query(
      `SELECT thought, type, created_at FROM zearn_thoughts
       ORDER BY created_at DESC LIMIT $1`,
      [limit]
    );
    return r.rows;
  } catch { return []; }
}

// ── Get curiosity stats ───────────────────────────────────────
export async function getCuriosityStats() {
  try {
    const r = await pool.query(`
      SELECT COUNT(*) as total_questions,
             SUM(facts_learned) as total_facts_from_curiosity
      FROM curiosity_log
    `);
    return {
      ...r.rows[0],
      queue_length: curiosityQueue.length,
      learning_cycles: learningCycles,
      current_curiosity: curiosityQueue.slice(0, 3),
    };
  } catch { return {}; }
}

export { curiosityQueue };

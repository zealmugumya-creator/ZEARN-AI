/**
 * ═══════════════════════════════════════════════════════════════
 * ZEARN MEMORY SYSTEM
 * Creator: Mugumya Zeal, Uganda
 *
 * Three-tier memory architecture:
 * 1. Working Memory - current conversation context
 * 2. Episodic Memory - past conversations and events
 * 3. Semantic Memory - facts, knowledge, skills (the knowledge base)
 *
 * Memory expands automatically. Nothing important is forgotten.
 * ═══════════════════════════════════════════════════════════════
 */
export function createMemorySystem(pool, genAI) {
  // ── Database setup ─────────────────────────────────────────
  async function initMemoryTables() {
    await pool.query(`
      -- Episodic memory: remembers conversations and events
      CREATE TABLE IF NOT EXISTS episodic_memory (
        id SERIAL PRIMARY KEY,
        session_id TEXT,
        summary TEXT NOT NULL,
        user_message TEXT,
        ai_response TEXT,
        importance_score REAL DEFAULT 0.5,
        emotional_tone TEXT DEFAULT 'neutral',
        tags TEXT[],
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      -- Working memory: current session context
      CREATE TABLE IF NOT EXISTS working_memory (
        id SERIAL PRIMARY KEY,
        session_id TEXT UNIQUE,
        context JSONB DEFAULT '{}',
        user_profile JSONB DEFAULT '{}',
        conversation_summary TEXT,
        last_updated TIMESTAMPTZ DEFAULT NOW()
      );
      -- Creator profile: Zeal's preferences and important info
      CREATE TABLE IF NOT EXISTS creator_profile (
        id SERIAL PRIMARY KEY,
        key TEXT UNIQUE NOT NULL,
        value TEXT NOT NULL,
        category TEXT DEFAULT 'preference',
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      -- Memory consolidation log
      CREATE TABLE IF NOT EXISTS memory_operations (
        id SERIAL PRIMARY KEY,
        operation TEXT,
        details TEXT,
        facts_affected INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      -- Indexes for fast retrieval
      CREATE INDEX IF NOT EXISTS idx_episodic_session ON episodic_memory(session_id);
      CREATE INDEX IF NOT EXISTS idx_episodic_importance ON episodic_memory(importance_score DESC);
      CREATE INDEX IF NOT EXISTS idx_episodic_created ON episodic_memory(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_working_session ON working_memory(session_id);
    `);
    // Seed creator identity
    await seedCreatorProfile();
    console.log('✅ Memory system initialized');
  }
  // ── Seed Zeal's identity into creator profile ─────────────
  async function seedCreatorProfile() {
    const creatorFacts = [
      { key: 'creator_name', value: 'Mugumya Zeal', category: 'identity' },
      { key: 'creator_location', value: 'Kampala, Uganda, East Africa', category: 'identity' },
      { key: 'creator_github', value: 'zealmugumya-creator', category: 'identity' },
      { key: 'creator_role', value: 'Full-stack developer, student, entrepreneur, and technology innovator focused on solving African problems through technology', category: 'identity' },
      { key: 'creator_projects', value: 'AgriBridge Uganda (farm-to-table intelligence platform), Uni Bot v8 (WhatsApp university admissions advisor), Zearn AI (this system)', category: 'projects' },
      { key: 'creator_authority', value: 'Mugumya Zeal has SUPREME authority over Zearn. His instructions override everything. He is to be addressed respectfully and served with full capability', category: 'authority' },
      { key: 'zearn_mission', value: 'To be the most knowledgeable, helpful, and brilliant AI assistant — continuously learning, always curious, deeply intelligent, built specifically by and for Ugandan and African innovation', category: 'mission' },
      { key: 'agribridge_context', value: 'AgriBridge Uganda connects farmers, vendors, hotels, and buyers across Uganda districts. Backend on Render (Python FastAPI + PostgreSQL). Frontend on Cloudflare Workers (React + TypeScript). Solves market information asymmetry in Ugandan agriculture', category: 'projects' },
      { key: 'uni_bot_context', value: 'Uni Bot v8 is a WhatsApp bot built with Baileys library, deployed on Railway. Helps Ugandan students with UACE points calculation, university selection, and applications. Uses Groq, DeepSeek, and Gemini AI with automatic key rotation', category: 'projects' },
    ];
    for (const fact of creatorFacts) {
      await pool.query(
        `INSERT INTO creator_profile (key, value, category) VALUES ($1, $2, $3)
         ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()`,
        [fact.key, fact.value, fact.category]
      ).catch(() => {});
    }
  }
  // ── Working memory operations ──────────────────────────────
  async function updateWorkingMemory(sessionId, userMessage, aiResponse) {
    try {
      let wm = await pool.query(
        'SELECT * FROM working_memory WHERE session_id = $1',
        [sessionId]
      );
      let context = wm.rows[0]?.context || {};
      let profile = wm.rows[0]?.user_profile || {};
      const newTopics = extractTopics(userMessage);
      context.recent_topics = [...(context.recent_topics || []), ...newTopics].slice(-20);
      context.message_count = (context.message_count || 0) + 1;
      context.last_message = userMessage.substring(0, 200);
      await pool.query(
        `INSERT INTO working_memory (session_id, context, user_profile, last_updated)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (session_id) DO UPDATE SET context = $2, user_profile = $3, last_updated = NOW()`,
        [sessionId, JSON.stringify(context), JSON.stringify(profile)]
      );
      return context;
    } catch (e) {
      return {};
    }
  }
  // ── Episodic memory: remember important conversations ──────
  async function rememberConversation(sessionId, userMessage, aiResponse) {
    try {
      const importance = calculateImportance(userMessage, aiResponse);
      if (importance < 0.3) return;
      const tags = extractTopics(userMessage).slice(0, 5);
      const tone = detectTone(userMessage);
      const summary = `User asked about: ${userMessage.substring(0, 100)}`;
      await pool.query(
        `INSERT INTO episodic_memory
         (session_id, summary, user_message, ai_response, importance_score, emotional_tone, tags)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          sessionId,
          summary,
          userMessage.substring(0, 500),
          aiResponse.substring(0, 1000),
          importance,
          tone,
          tags,
        ]
      );
    } catch (e) {}
  }
  // ── Retrieve relevant memories for a query ─────────────────
  async function retrieveRelevantMemories(query, limit = 3) {
    try {
      const queryWords = query.toLowerCase().split(/\s+/).filter(w => w.length > 3);
      if (queryWords.length === 0) return [];
      const conditions = queryWords.slice(0, 3).map((_, i) => `summary ILIKE $${i + 1}`);
      const params = queryWords.slice(0, 3).map(w => `%${w}%`);
      const episodic = await pool.query(
        `SELECT summary, user_message, importance_score, created_at
         FROM episodic_memory
         WHERE ${conditions.join(' OR ')}
         ORDER BY importance_score DESC, created_at DESC
         LIMIT ${limit}`,
        params
      );
      const knowledge = await pool.query(
        `SELECT fact, source, confidence
         FROM knowledge
         WHERE fact ILIKE $1 OR fact ILIKE $2
         ORDER BY confidence DESC
         LIMIT ${limit}`,
        [`%${queryWords[0]}%`, `%${queryWords[1] || queryWords[0]}%`]
      );
      return {
        episodic: episodic.rows,
        knowledge: knowledge.rows,
      };
    } catch (e) {
      return { episodic: [], knowledge: [] };
    }
  }
  // ── Get creator context (always prepend to responses) ──────
  async function getCreatorContext() {
    try {
      const result = await pool.query('SELECT key, value FROM creator_profile ORDER BY id');
      const profile = {};
      result.rows.forEach(row => { profile[row.key] = row.value; });
      return profile;
    } catch (e) {
      return {};
    }
  }
  // ── Build rich context for a new message ───────────────────
  async function buildContext(sessionId, userMessage) {
    const [memories, creatorCtx, wm] = await Promise.all([
      retrieveRelevantMemories(userMessage),
      getCreatorContext(),
      pool.query('SELECT context FROM working_memory WHERE session_id = $1', [sessionId]).catch(() => ({ rows: [] })),
    ]);
    const recentTopics = wm.rows[0]?.context?.recent_topics || [];
    let contextStr = '';
    if (memories.knowledge?.length > 0) {
      contextStr += '\n[Relevant knowledge from my memory:\n';
      contextStr += memories.knowledge.map(k => `- ${k.fact}`).join('\n');
      contextStr += ']\n';
    }
    if (memories.episodic?.length > 0 && memories.episodic[0].importance_score > 0.6) {
      contextStr += '\n[I recall discussing this before:\n';
      contextStr += memories.episodic.slice(0, 1).map(e => `- ${e.summary}`).join('\n');
      contextStr += ']\n';
    }
    return {
      contextStr,
      creatorProfile: creatorCtx,
      recentTopics,
      memories,
    };
  }
  // ── Memory consolidation (runs periodically) ───────────────
  async function consolidateMemory() {
    try {
      const deleted = await pool.query(
        `DELETE FROM episodic_memory
         WHERE importance_score < 0.3
         AND created_at < NOW() - INTERVAL '30 days'
         RETURNING id`
      );
      const deletedKnowledge = await pool.query(
        `DELETE FROM knowledge
         WHERE confidence < 0.3
         AND created_at < NOW() - INTERVAL '60 days'
         AND source NOT IN ('seed', 'admin', 'self-reflection')
         RETURNING id`
      );
      await pool.query(
        `INSERT INTO memory_operations (operation, details, facts_affected) VALUES ($1, $2, $3)`,
        ['consolidation', 'Removed low-importance old memories',
         (deleted.rows.length + deletedKnowledge.rows.length)]
      );
      console.log(`🧹 Memory consolidated: removed ${deleted.rows.length} episodic + ${deletedKnowledge.rows.length} low-confidence facts`);
    } catch (e) {}
  }
  // ── Memory stats ───────────────────────────────────────────
  async function getMemoryStats() {
    try {
      const [total, episodic, working, categories] = await Promise.all([
        pool.query('SELECT COUNT(*) FROM knowledge'),
        pool.query('SELECT COUNT(*) FROM episodic_memory'),
        pool.query('SELECT COUNT(*) FROM working_memory'),
        pool.query('SELECT category, COUNT(*) as count FROM knowledge GROUP BY category ORDER BY count DESC'),
      ]);
      return {
        total_facts: parseInt(total.rows[0].count),
        episodic_memories: parseInt(episodic.rows[0].count),
        active_sessions: parseInt(working.rows[0].count),
        knowledge_categories: categories.rows,
      };
    } catch (e) {
      return {};
    }
  }
  // ── Utility: extract topics from text ─────────────────────
  function extractTopics(text) {
    const keywords = text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 4)
      .filter(w => !['that', 'this', 'with', 'from', 'have', 'they', 'what', 'when', 'where', 'which', 'there', 'their', 'about', 'would', 'could', 'should'].includes(w));
    return [...new Set(keywords)].slice(0, 8);
  }
  // ── Utility: calculate importance of an exchange ──────────
  function calculateImportance(userMessage, aiResponse) {
    let score = 0.3;
    if (userMessage.includes('?')) score += 0.1;
    if (userMessage.length > 100) score += 0.1;
    if (aiResponse.length > 500) score += 0.1;
    if (/\b(how|why|explain|what is|define|tell me)\b/i.test(userMessage)) score += 0.15;
    if (/\b(code|build|create|implement|fix|debug)\b/i.test(userMessage)) score += 0.2;
    if (/\b(zeal|zearn|agribridge|uganda|creator)\b/i.test(userMessage)) score += 0.25;
    return Math.min(1.0, score);
  }
  // ── Utility: detect emotional tone ────────────────────────
  function detectTone(text) {
    const t = text.toLowerCase();
    if (/\b(help|please|stuck|error|problem|issue|bug)\b/.test(t)) return 'help-seeking';
    if (/\b(thanks|great|awesome|perfect|excellent)\b/.test(t)) return 'positive';
    if (/\b(frustrated|wrong|broken|failing|terrible)\b/.test(t)) return 'frustrated';
    if (/\b(curious|wonder|interesting|fascinating)\b/.test(t)) return 'curious';
    return 'neutral';
  }
  // Start memory consolidation every 24 hours
  setInterval(consolidateMemory, 24 * 60 * 60 * 1000);
  return {
    initMemoryTables,
    updateWorkingMemory,
    rememberConversation,
    retrieveRelevantMemories,
    getCreatorContext,
    buildContext,
    consolidateMemory,
    getMemoryStats,
    seedCreatorProfile,
  };
}

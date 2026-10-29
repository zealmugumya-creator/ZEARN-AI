import { explicitlyRequestsMemory } from '../memoryConsent.js';

/**
 * ZEARN MEMORY AGENT
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 */
export const MemoryAgent = {
  async retrieve(query, pool, sessionId) {
    if (!pool || !sessionId) return { facts: [], episodic: [] };
    try {
      const words = query.toLowerCase().split(/\s+/).filter(w => w.length > 2).slice(0, 8);
      if (!words.length) return { facts: [], episodic: [] };
      const conditions = words.map((_, i) => `fact ILIKE $${i + 1}`).join(" OR ");
      const [facts, episodic] = await Promise.all([
        pool.query(
          `SELECT fact, confidence, category FROM knowledge WHERE ${conditions} ORDER BY confidence DESC LIMIT 12`,
          words.map(w => `%${w}%`)
        ).catch(() => ({ rows: [] })),
        pool.query(
          `SELECT summary FROM episodic_memory
           WHERE session_id = $1 AND (${words.slice(0,3).map((_,i)=>`(summary ILIKE $${i+2} OR user_message ILIKE $${i+2})`).join(" OR ")})
           ORDER BY importance_score DESC, created_at DESC LIMIT 3`,
          [sessionId, ...words.slice(0,3).map(w => `%${w}%`)]
        ).catch(() => ({ rows: [] })),
      ]);
      return { facts: facts.rows.map(r => r.fact), episodic: episodic.rows.map(r => r.summary) };
    } catch { return { facts: [], episodic: [] }; }
  },

  async store(query, response, pool, sessionId) {
    if (!pool || !sessionId || typeof query !== 'string' || typeof response !== 'string') return false;
    // Episodic memory is durable. Do not infer consent from message length,
    // code blocks, or words like "build"; only an explicit retention request
    // should create a cross-turn record.
    if (!explicitlyRequestsMemory(query)) return false;
    try {
      const importance = 0.8;
      await pool.query(
<<<<<<< HEAD
        `INSERT INTO episodic_memory (session_id, summary, user_message, importance_score) VALUES ($1,$2,$3,$4)`,
        ["agent-system", `Query: ${query.substring(0,100)}`, query.substring(0,500), importance]
      ).catch(() => {});
    } catch { }
=======
        `INSERT INTO episodic_memory (session_id, summary, user_message, ai_response, importance_score)
         VALUES ($1,$2,$3,$4,$5)`,
        [sessionId, `Query: ${query.substring(0,100)}`, query.substring(0,500), response.substring(0,1000), importance]
      );
      return true;
    } catch (error) {
      console.warn('[MemoryAgent] Episodic memory write failed:', error.message);
      return false;
    }
>>>>>>> origin/main
  }
};

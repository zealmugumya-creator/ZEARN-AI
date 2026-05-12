/**
 * ZEARN MEMORY AGENT
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 */
export const MemoryAgent = {
  async retrieve(query, pool) {
    if (!pool) return { facts: [], episodic: [] };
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
          `SELECT summary FROM episodic_memory WHERE ${words.slice(0,3).map((_,i)=>`summary ILIKE $${i+1}`).join(" OR ")} ORDER BY importance_score DESC LIMIT 3`,
          words.slice(0,3).map(w => `%${w}%`)
        ).catch(() => ({ rows: [] })),
      ]);
      return { facts: facts.rows.map(r => r.fact), episodic: episodic.rows.map(r => r.summary) };
    } catch { return { facts: [], episodic: [] }; }
  },

  async store(query, response, pool) {
    if (!pool) return;
    try {
      const importance = Math.min(1.0,
        0.3 +
        (query.length > 100 ? 0.1 : 0) +
        (response.length > 500 ? 0.1 : 0) +
        (response.includes("```") ? 0.2 : 0) +
        (query.match(/build|create|implement|fix/i) ? 0.2 : 0)
      );
      if (importance < 0.4) return;
      await pool.query(
        `INSERT INTO episodic_memory (session_id, summary, user_message, ai_response, importance_score) VALUES ($1,$2,$3,$4,$5)`,
        ["agent-system", `Query: ${query.substring(0,100)}`, query.substring(0,500), response.substring(0,1000), importance]
      ).catch(() => {});
    } catch { }
  }
};

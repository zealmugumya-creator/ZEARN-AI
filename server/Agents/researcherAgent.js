/**
 * ZEARN RESEARCHER AGENT
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 */
import { callAI } from "../aiProviders.js";
import https from "https";

const RESEARCHER_SYSTEM = `You are ZEARN's RESEARCHER AGENT — expert at finding and synthesizing information.
Find the most relevant, accurate, up-to-date information. Cite sources. Connect across domains.`;

async function fetchWikipedia(topic) {
  return new Promise((resolve) => {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`;
    https.get(url, { headers: { "User-Agent": "ZearnAI/1.0" }, timeout: 8000 }, (res) => {
      let data = "";
      res.on("data", c => data += c);
      res.on("end", () => { try { resolve(JSON.parse(data)); } catch { resolve(null); } });
    }).on("error", () => resolve(null));
  });
}

export const ResearcherAgent = {
  async run(query, pool = null) {
    const topic = query.replace(/what is|how does|explain|tell me about/gi, "").trim().split(" ").slice(0, 4).join(" ");
    const [wikiData, dbFacts] = await Promise.all([
      fetchWikipedia(topic).catch(() => null),
      pool ? ResearcherAgent.searchDB(query, pool) : [],
    ]);
    let context = "";
    if (wikiData?.extract) context += `\nWikipedia: ${wikiData.extract.substring(0, 500)}\n`;
    if (dbFacts?.length) context += `\nKnowledge base:\n${dbFacts.map(f => `• ${f.fact}`).join("\n")}\n`;
    const { response } = await callAI(RESEARCHER_SYSTEM, `${context}\nResearch: ${query}`, []);
    return response;
  },
  async searchDB(query, pool) {
    try {
      const words = query.toLowerCase().split(/\s+/).filter(w => w.length > 2).slice(0, 5);
      if (!words.length) return [];
      const conditions = words.map((_, i) => `fact ILIKE $${i + 1}`).join(" OR ");
      const result = await pool.query(
        `SELECT fact, confidence FROM knowledge WHERE ${conditions} ORDER BY confidence DESC LIMIT 8`,
        words.map(w => `%${w}%`)
      );
      return result.rows;
    } catch { return []; }
  }
};

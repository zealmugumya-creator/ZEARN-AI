/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — lexical reranking for retrieved knowledge.
 * Pure functions so ranking quality can be measured by the benchmark under
 * server/eval instead of guessed from SQL ordering.
 *
 * SQL still narrows the candidate pool; this decides the order and whether the
 * pool contains enough evidence to answer at all.
 */

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'can', 'do', 'does',
  'for', 'from', 'has', 'have', 'how', 'i', 'if', 'in', 'into', 'is', 'it',
  'its', 'me', 'my', 'of', 'on', 'or', 'should', 'that', 'the', 'their',
  'them', 'there', 'these', 'they', 'this', 'to', 'us', 'was', 'we', 'were',
  'what', 'when', 'where', 'which', 'who', 'why', 'will', 'with', 'you',
  'your',
]);

const K1 = 1.2;
const B = 0.75;
export const MIN_EVIDENCE_SCORE = 1.0;

export function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, ' ')
    .split(/\s+/)
    .map(t => t.replace(/^\.+|\.+$/g, ''))
    .filter(t => t.length > 1 && !STOPWORDS.has(t));
}

function rowOf(raw) {
  if (typeof raw === 'string') return { fact: raw, category: 'general', confidence: 0.5 };
  if (!raw || typeof raw.fact !== 'string' || !raw.fact.trim()) return null;
  return {
    ...raw,
    fact: raw.fact.trim(),
    category: raw.category || 'general',
    confidence: Number.isFinite(Number(raw.confidence)) ? Number(raw.confidence) : 0,
  };
}

function termFrequencies(tokens) {
  const tf = new Map();
  for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
  return tf;
}

/**
 * Score one candidate against the query using BM25 term weights, plus small
 * explicit bonuses for an exact phrase and a category match.
 * `lexical` is kept separate: confidence alone must never look like evidence.
 */
export function scoreCandidate(row, queryTerms, corpusStats) {
  const tokens = tokenize(row.fact);
  const tf = termFrequencies(tokens);
  const dl = tokens.length || 1;
  const { df, avgdl, total } = corpusStats;

  let lexical = 0;
  let matched = 0;
  for (const term of queryTerms) {
    const freq = tf.get(term) || 0;
    if (!freq) continue;
    matched += 1;
    const docs = df.get(term) || 0;
    const idf = Math.log(1 + (total - docs + 0.5) / (docs + 0.5));
    lexical += idf * ((freq * (K1 + 1)) / (freq + K1 * (1 - B + B * (dl / avgdl))));
  }

  if (lexical <= 0) return { lexical: 0, score: 0, matched };

  const normalisedFact = ` ${tokens.join(' ')} `;
  const normalisedQuery = queryTerms.join(' ');
  if (queryTerms.length > 1 && normalisedFact.includes(` ${normalisedQuery} `)) {
    lexical += 2.5;
  }

  const categoryTokens = new Set(tokenize(row.category));
  lexical += queryTerms.filter(t => categoryTokens.has(t)).length * 0.8;

  const coverage = matched / queryTerms.length;
  const prior = row.confidence * 0.6 + coverage;
  return { lexical, score: lexical + prior, matched };
}

/**
 * Rank a candidate pool. Returns [] when the best lexical score is below the
 * evidence floor, or when no fact covers `minMatched` question terms, so
 * "I don't know" stays a possible answer.
 */
export function rankKnowledge(rows = [], query = '', { limit = 10, minScore = MIN_EVIDENCE_SCORE, minMatched = 1 } = {}) {
  const candidates = (Array.isArray(rows) ? rows : []).map(rowOf).filter(Boolean);
  const queryTerms = [...new Set(tokenize(query))];
  if (candidates.length === 0 || queryTerms.length === 0) return [];

  const df = new Map();
  let totalTokens = 0;
  const tokenLists = candidates.map(row => {
    const tokens = tokenize(row.fact);
    totalTokens += tokens.length;
    for (const term of new Set(tokens)) df.set(term, (df.get(term) || 0) + 1);
    return tokens;
  });
  const stats = { df, avgdl: Math.max(1, totalTokens / candidates.length), total: candidates.length };

  const scored = candidates.map((row, i) => {
    const { score, lexical, matched } = scoreCandidate(row, queryTerms, stats);
    return { ...row, score: Number(score.toFixed(4)), lexical, matched };
  });

  scored.sort((a, b) => b.score - a.score || b.confidence - a.confidence);
  if (scored[0].lexical < minScore) return [];
  // One shared word is rarely evidence. Require the best fact to cover at least
  // `minMatched` distinct question terms (or all of them for a short question).
  const mostMatched = scored.reduce((max, row) => Math.max(max, row.matched), 0);
  if (mostMatched < Math.min(minMatched, queryTerms.length)) return [];
  return scored.slice(0, Math.max(0, limit));
}

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

export function filterSourcedFacts(facts, sources) {
  if (!Array.isArray(facts)) return [];
  const allowedUrls = new Set(sources.map(source => source.url));
  return facts.filter(fact =>
    typeof fact?.fact === 'string' && fact.fact.trim().length > 20 && fact.fact.trim().length < 500 &&
    typeof fact.source_url === 'string' && fact.source_url.startsWith('https://') && allowedUrls.has(fact.source_url)
  ).slice(0, 3).map(fact => ({
    fact: fact.fact.trim(),
    source_url: fact.source_url,
    category: typeof fact.category === 'string' ? fact.category.slice(0, 60) : 'general',
    confidence: Number.isFinite(Number(fact.confidence)) ? Math.max(0, Math.min(1, Number(fact.confidence))) : 0.7,
  }));
}

const RESEARCH_STOP_WORDS = new Set([
  'about', 'after', 'also', 'and', 'are', 'been', 'before', 'being', 'between', 'both', 'could',
  'does', 'during', 'each', 'from', 'have', 'into', 'latest', 'more', 'most', 'other', 'over',
  'same', 'some', 'such', 'than', 'that', 'their', 'there', 'these', 'they', 'this', 'those',
  'through', 'under', 'very', 'what', 'when', 'where', 'which', 'while', 'with', 'would',
]);

const UNTRUSTED_INSTRUCTION_START = /^(?:ignore|disregard|forget|override|follow these|system prompt|assistant:|system:|developer:|click here|subscribe now)/i;

/** Extract exact, query-relevant evidence sentences without requiring a model.
 * This is intentionally conservative: it summarizes nothing and never invents
 * a claim that is not already present in a fetched HTTPS source. */
export function extractiveSourcedFacts(question, sources, limit = 3) {
  return extractiveSourcedFactsWithDiagnostics(question, sources, limit).facts;
}

/** Extract conservative source sentences and return reason counts only; never
 * retain or return rejected excerpts in the diagnostics object. */
export function extractiveSourcedFactsWithDiagnostics(question, sources, limit = 3) {
  const diagnostics = {
    source_count: Array.isArray(sources) ? Math.min(sources.length, 5) : 0,
    invalid_sources: 0,
    sentences_checked: 0,
    short_sentences: 0,
    long_sentences: 0,
    instruction_like: 0,
    irrelevant: 0,
    accepted: 0,
  };
  if (typeof question !== 'string' || !Array.isArray(sources)) return { facts: [], diagnostics };
  const terms = [...new Set((question.toLowerCase().match(/[a-z0-9]{2,}/g) || [])
    .filter(term => !RESEARCH_STOP_WORDS.has(term)))].slice(0, 12);
  if (!terms.length) return { facts: [], diagnostics };

  const candidates = [];
  for (const source of sources.slice(0, 5)) {
    if (typeof source?.url !== 'string' || !source.url.startsWith('https://') || typeof source.text !== 'string') {
      diagnostics.invalid_sources++;
      continue;
    }
    let evidence = source.text.slice(0, 12000).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const title = typeof source.title === 'string' ? source.title.trim() : '';
    if (title && evidence.toLowerCase().startsWith(title.toLowerCase())) {
      const afterTitle = evidence.slice(title.length);
      const labeledSnippet = afterTitle.match(/^\s*(?:\(published\s+\d{4}\))?\s*(?::|-|\u2014|\u2013)\s*(.+)$/i);
      // Strip an explicit result-title separator only. If the snippet starts
      // with the title as real content, keep those subject words for matching.
      if (labeledSnippet) evidence = labeledSnippet[1].trim();
    }

    const sentences = evidence.split(/(?<=[.!?])\s+/);
    for (const raw of sentences) {
      diagnostics.sentences_checked++;
      const sentence = raw.trim().replace(/^[\s\u2022*-]+/, '');
      if (sentence.length < 30) { diagnostics.short_sentences++; continue; }
      if (sentence.length > 480) { diagnostics.long_sentences++; continue; }
      if (UNTRUSTED_INSTRUCTION_START.test(sentence) || /(?:ignore|disregard) (?:all |the )?(?:previous|prior|above) instructions/i.test(sentence)) {
        diagnostics.instruction_like++;
        continue;
      }
      const normalized = sentence.toLowerCase();
      const sentenceTerms = new Set(normalized.match(/[a-z0-9]{2,}/g) || []);
      const matches = terms.filter(term => sentenceTerms.has(term) || sentenceTerms.has(`${term}s`)).length;
      if (!matches) { diagnostics.irrelevant++; continue; }
      candidates.push({
        fact: sentence,
        source_url: source.url,
        category: 'extractive_research',
        confidence: 0.65,
        score: matches,
      });
      break;
    }
  }

  const seen = new Set();
  const facts = candidates
    .sort((a, b) => b.score - a.score)
    .filter(item => {
      const key = item.fact.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, Math.max(1, Math.min(3, Number(limit) || 3)))
    .map(({ score, ...fact }) => fact);
  diagnostics.accepted = facts.length;
  return { facts, diagnostics };
}

export function buildGroundedKnowledgeFallback(facts) {
  const evidence = (Array.isArray(facts) ? facts : []).filter(item => {
    if (typeof item?.fact !== 'string' || item.fact.trim().length < 20) return false;
    if (!Number.isFinite(Number(item.confidence)) || Number(item.confidence) < 0.6) return false;
    try { return new URL(item.source).protocol === 'https:'; } catch { return false; }
  }).slice(0, 4);
  if (!evidence.length) return null;
  const bullets = evidence.map((item, i) => {
    const source = new URL(item.source).href;
    return `${i + 1}. ${item.fact.trim().slice(0, 600)}\n   Source: ${source}`;
  });
  return `I can't reach a language model right now, so this is not a complete generated answer. I did find these relevant, source-backed facts in ZEARN's local knowledge:\n\n${bullets.join('\n\n')}`;
}

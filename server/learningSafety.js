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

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

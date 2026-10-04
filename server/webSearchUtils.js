/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Pure helpers for parsing public web search responses.
 */

function decodeHtmlEntities(value = '') {
  return String(value)
    .replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
}

export function parseDuckDuckGoResults(html) {
  const results = [];
  const blocks = String(html).split(/<div[^>]+class=["'][^"']*result[^"']*["'][^>]*>/i).slice(1);
  for (const block of blocks) {
    const link = block.match(/<a[^>]+class=["'][^"']*result__a[^"']*["'][^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i)
      || block.match(/<a[^>]+href=["']([^"']+)["'][^>]+class=["'][^"']*result__a[^"']*["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!link) continue;
    let href = decodeHtmlEntities(link[1]);
    try {
      if (href.startsWith('//')) href = `https:${href}`;
      const parsed = new URL(href, 'https://duckduckgo.com');
      const redirected = parsed.searchParams.get('uddg');
      const destination = new URL(redirected || parsed.href);
      if (destination.protocol !== 'https:') continue;
      href = destination.href;
    } catch { continue; }
    const title = decodeHtmlEntities(link[2].replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
    const snippetMatch = block.match(/<a[^>]+class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/a>/i)
      || block.match(/<td[^>]+class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/td>/i);
    const snippet = decodeHtmlEntities((snippetMatch?.[1] || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (title && !results.some(item => item.url === href)) results.push({ title, snippet, url: href });
    if (results.length >= 6) break;
  }
  return results;
}

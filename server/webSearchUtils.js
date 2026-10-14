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

// Keep operational diagnostics useful without persisting arbitrary upstream
// response bodies, search queries, URLs, or exception text.
export function categorizeSourceFailure(error) {
  const message = String(error?.message || error || '');
  const causeCode = String(error?.cause?.code || '');
  const status = Number(message.match(/\bHTTP\s+(\d{3})\b/i)?.[1]);
  if (status === 401 || status === 403) return `http_${status}_denied`;
  if (status === 404) return 'http_404_not_found';
  if (status === 408 || status === 504) return 'http_timeout';
  if (status === 429) return 'http_429_rate_limited';
  if (status >= 500) return `http_${status}_server_error`;
  if (status >= 400) return `http_${status}_rejected`;
  if (/timeout|timed out|aborterror/i.test(message)) return 'timeout';
  if (/TLS|CERT|certificate|unable to verify|UNABLE_TO_VERIFY/i.test(`${message} ${causeCode}`)) return 'tls_error';
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|EACCES|fetch failed|network/i.test(`${message} ${causeCode}`)) return 'network_error';
  return 'request_failed';
}

export function formatSourceDiagnostics(diagnostics = {}) {
  return Object.entries(diagnostics)
    .filter(([name]) => /^[a-z][a-z0-9_]{0,39}$/i.test(name))
    .slice(0, 8)
    .map(([name, status]) => {
      const safeStatus = /^[a-z][a-z0-9_]{0,59}$/i.test(String(status)) ? String(status) : 'unknown';
      return `${name}: ${safeStatus}`;
    })
    .join('; ');
}

export function isWebCapabilityRefusal(response = '') {
  return /(?:i(?:'m| am) sorry[, ]*)?(?:i )?(?:can(?:not|'t)|don't) (?:browse|search|access|fetch) (?:the )?(?:web|internet)|no (?:web|internet) access/i.test(String(response));
}

export function formatWebEvidenceFallback(evidence = []) {
  const safe = evidence.filter(item => {
    try { return new URL(item?.url).protocol === 'https:'; } catch { return false; }
  }).slice(0, 5).map(item => ({
    title: String(item.title || 'Search result').replace(/\s+/g, ' ').replace(/[\[\]`*_]/g, '').slice(0, 180),
    snippet: String(item.snippet || item.text || '').replace(/\s+/g, ' ').replace(/[\\`*_{}\[\]()#+!|<>]/g, '\\$&').slice(0, 500),
    url: new URL(item.url).href,
  }));
  if (!safe.length) return 'I tried a live web lookup, but it returned no usable sources this time. That does not mean web search is unavailable; please retry later. I will not invent current news or citations.';
  return [
    'I searched the web, but the selected AI provider incorrectly declined as if it could not browse. Here is a limited digest of the search-result snippets I actually received (not a review of the full articles):',
    ...safe.map(item => `- **${item.title}**${item.snippet ? ` — ${item.snippet}` : ''} [Source](${item.url})`),
    '',
    'Search snippets can be incomplete; open the linked sources for full details.',
  ].join('\n');
}

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Read-only page reader for the in-app panel. It fetches a PUBLIC https page on the server (so the
 * site's frame-blocking headers do not matter), re-validates every redirect, and returns the title,
 * readable text and links. It never returns raw HTML, never runs scripts, and never sends the
 * visitor's cookies or tokens anywhere.
 */

import { fetchPublicHttpsUrl } from './urlSafety.js';

const MAX_REDIRECTS = 3;
const MAX_TEXT = 12000;
const MAX_LINKS = 40;

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
const decode = s => s.replace(/&(?:amp|lt|gt|quot|nbsp|#39);/g, m => ENTITIES[m]);

export function extractPage(html, baseUrl) {
  const title = decode((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] || '').replace(/\s+/g, ' ').trim()).slice(0, 200);
  const links = [];
  const seen = new Set();
  for (const m of html.matchAll(/<a\s[^>]*href\s*=\s*["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    if (links.length >= MAX_LINKS) break;
    let href;
    try { href = new URL(decode(m[1]), baseUrl); } catch { continue; }
    if (href.protocol !== 'https:' || seen.has(href.href)) continue;
    seen.add(href.href);
    const label = decode(m[2].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 120);
    links.push({ url: href.href, label: label || href.hostname });
  }
  const text = decode(html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|br)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
  ).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
  return { title, text: text.slice(0, MAX_TEXT), truncated: text.length > MAX_TEXT, links };
}

export async function readPage(rawUrl, { fetchPage = fetchPublicHttpsUrl } = {}) {
  let current = String(rawUrl || '').trim();
  if (!current) throw Object.assign(new Error('Type a web address first.'), { statusCode: 400 });
  if (!/^https?:\/\//i.test(current)) current = `https://${current}`;
  if (current.length > 2000) throw Object.assign(new Error('That address is too long.'), { statusCode: 400 });
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let page;
    try { page = await fetchPage(current.replace(/^http:\/\//i, 'https://')); }
    catch (error) { throw Object.assign(new Error(error.message || 'The page could not be fetched.'), { statusCode: 400 }); }
    if ([301, 302, 303, 307, 308].includes(page.statusCode) && page.headers?.location) {
      current = new URL(page.headers.location, page.url).href;
      continue;
    }
    if (page.statusCode >= 400) throw Object.assign(new Error(`The site answered with status ${page.statusCode}.`), { statusCode: 502 });
    const type = String(page.headers?.['content-type'] || '');
    if (!/text\/html|text\/plain|application\/xhtml/i.test(type)) {
      throw Object.assign(new Error('Only web pages and plain text can be read here, not files or media.'), { statusCode: 415 });
    }
    return { url: page.url, status: page.statusCode, ...(/text\/plain/i.test(type) ? { title: '', text: page.body.slice(0, MAX_TEXT), truncated: page.body.length > MAX_TEXT, links: [] } : extractPage(page.body, page.url)) };
  }
  throw Object.assign(new Error('That page redirected too many times.'), { statusCode: 400 });
}

export function registerPageReaderRoutes(app, { requireSession, limiter, reader = readPage } = {}) {
  app.post('/api/page/read', requireSession, limiter, async (req, res) => {
    try {
      const url = req.body?.url;
      if (typeof url !== 'string') return res.status(400).json({ error: 'A web address is required.' });
      return res.json(await reader(url));
    } catch (error) {
      return res.status(error.statusCode || 502).json({ error: error.statusCode ? error.message : 'The page could not be read.' });
    }
  });
}

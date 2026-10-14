/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeOpenAlexWorks, reconstructOpenAlexAbstract, searchOpenAlex } from '../webCrawler.js';
import { categorizeSourceFailure, formatSourceDiagnostics, formatWebEvidenceFallback, isWebCapabilityRefusal, parseDuckDuckGoResults } from '../webSearchUtils.js';

test('parses titled DuckDuckGo results, decodes snippets, and unwraps safe HTTPS links', () => {
  const html = `<div class="result results_links">
    <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fdocs.example.org%2Fguide&amp;rut=x">Docs &amp; Guide</a>
    <a class="result__snippet">A &lt;safe&gt; technical summary.</a>
  </div><div class="result results_links">
    <a class="result__a" href="http://unsafe.example/path">Unsafe HTTP destination</a>
    <a class="result__snippet">Do not include.</a>
  </div>`;
  assert.deepEqual(parseDuckDuckGoResults(html), [{
    title: 'Docs & Guide',
    snippet: 'A <safe> technical summary.',
    url: 'https://docs.example.org/guide',
  }]);
});

test('returns no results for unrelated HTML or malformed links', () => {
  assert.deepEqual(parseDuckDuckGoResults('<html><body>no search entries</body></html>'), []);
  assert.deepEqual(parseDuckDuckGoResults('<div class="result"><a class="result__a" href="javascript:alert(1)">bad</a></div>'), []);
});

test('reconstructs OpenAlex inverted-index abstracts and accepts only HTTPS scholarly URLs', () => {
  const abstract = reconstructOpenAlexAbstract({
    "evidence.": [3], "This": [0], "a": [2], "is": [1], "useful": [4], "claim": [5], "with": [6], "enough": [7], "supporting": [8], "context.": [9],
  });
  assert.equal(abstract, 'This is a evidence. useful claim with enough supporting context.');
  const results = normalizeOpenAlexWorks({ results: [
    { id: 'https://openalex.org/W1', doi: 'https://doi.org/10.1000/example', title: 'A sourced study', publication_year: 2025,
      abstract_inverted_index: { This: [0], study: [1], contains: [2], enough: [3], detailed: [4], abstract: [5], evidence: [6], for: [7], a: [8], cautious: [9], research: [10], process: [11], with: [12], useful: [13], contextual: [14], claims: [15] } },
    { id: 'https://attacker.example/W2', title: 'Untrusted source', publication_year: 2025,
      abstract_inverted_index: { This: [0], abstract: [1], is: [2], long: [3], enough: [4], but: [5], URL: [6], is: [7], not: [8], an: [9], allowed: [10], scholarly: [11], source: [12] } },
    { id: 'https://openalex.org/W3', title: 'Missing abstract', publication_year: 2025 },
  ] });
  assert.equal(results.length, 1);
  assert.equal(results[0].url, 'https://doi.org/10.1000/example');
  assert.equal(results[0].publicationYear, 2025);
  assert.match(results[0].abstract, /cautious research process/);
});

test('OpenAlex adapter issues a bounded keyless request and returns reconstructed cited evidence', async () => {
  const previousFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: new URL(String(url)), options };
    return new Response(JSON.stringify({ results: [{
      id: 'https://openalex.org/W9', title: 'Research about AI reasoning', publication_year: 2026,
      doi: 'https://doi.org/10.1000/ai-reasoning',
      abstract_inverted_index: { Recent: [0], reasoning: [1], systems: [2], were: [3], evaluated: [4], carefully: [5], using: [6], reproducible: [7], scientific: [8], methods: [9], and: [10], public: [11], benchmarks: [12], to: [13], measure: [14], performance: [15] },
    }] }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    const result = await searchOpenAlex('latest AI reasoning', 3);
    assert.equal(result.diagnostic, 'results');
    assert.equal(result.results.length, 1);
    assert.equal(result.results[0].publicationYear, 2026);
    assert.match(result.results[0].abstract, /reproducible scientific methods/);
    assert.equal(request.url.protocol, 'https:');
    assert.equal(request.url.hostname, 'api.openalex.org');
    assert.equal(request.url.searchParams.get('per-page'), '3');
    assert.equal(request.options.headers.Accept, 'application/json');
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test('categorizes search failures without retaining upstream message content', () => {
  assert.equal(categorizeSourceFailure('HTTP 429 from https://private.example/?token=secret'), 'http_429_rate_limited');
  assert.equal(categorizeSourceFailure(new Error('fetch failed')), 'network_error');
  assert.equal(categorizeSourceFailure(Object.assign(new TypeError('fetch failed'), { cause: { code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' } })), 'tls_error');
  assert.equal(categorizeSourceFailure('certificate verify failed'), 'tls_error');
  assert.equal(categorizeSourceFailure('request exceeded timeout'), 'timeout');
});

test('formats source diagnostics from bounded labels and safe status codes only', () => {
  const diagnostic = formatSourceDiagnostics({
    html_search: 'http_429_rate_limited',
    wikipedia_summary: 'no_results',
    'unsafe name; token=secret': 'raw upstream response',
    other: 'https://private.example/?api_key=secret',
  });
  assert.match(diagnostic, /html_search: http_429_rate_limited/);
  assert.match(diagnostic, /wikipedia_summary: no_results/);
  assert.doesNotMatch(diagnostic, /secret|private\.example|raw upstream response/);
});

test('detects a model web-access refusal so retrieved search evidence can still be presented', () => {
  assert.equal(isWebCapabilityRefusal("I'm sorry, but I can't browse the web to fetch or summarize the latest AI news."), true);
  assert.equal(isWebCapabilityRefusal('Here is a summary of the retrieved sources.'), false);
});

test('formats a refusal fallback only from retrieved HTTPS search evidence', () => {
  const result = formatWebEvidenceFallback([
    { title: 'Latest model update', snippet: 'The lab announced a new model.', url: 'https://news.example/article' },
    { title: 'Unsafe item', snippet: 'Do not cite this.', url: 'http://bad.example/' },
  ]);
  assert.match(result, /Latest model update/);
  assert.match(result, /https:\/\/news\.example\/article/);
  assert.doesNotMatch(result, /Unsafe item|Do not cite this/);
  assert.match(formatWebEvidenceFallback([]), /no usable sources/);
});

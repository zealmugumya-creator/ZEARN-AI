/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { formatWebEvidenceFallback, isWebCapabilityRefusal, parseDuckDuckGoResults } from '../webSearchUtils.js';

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

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Loads the real md() renderer out of the client page so the test cannot drift from production code.
const here = path.dirname(fileURLToPath(import.meta.url));
const html = readFileSync(path.resolve(here, '../../client/index.html'), 'utf8');
const escH = html.match(/function escH\(s\)\{[^\n]*\}/)[0];
const start = html.indexOf('function md(t){');
const end = html.indexOf('// ── Voice', start);
const md = new Function(`${escH}\n${html.slice(start, end)}\nreturn md;`)();

test('raw HTML in model output is escaped, never live', () => {
  for (const evil of ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', '<svg onload=alert(1)>']) {
    const out = md(evil);
    assert.ok(!/<(img|script|svg)\b/i.test(out), out);
  }
});

test('only http(s) and mailto links become anchors', () => {
  assert.ok(!md('[x](javascript:alert(1))').includes('<a '));
  assert.ok(!md('[x](data:text/html,hi)').includes('<a '));
  const ok = md('[a](https://example.com/?a=1&b=2)');
  assert.match(ok, /<a href="https:\/\/example\.com\/\?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">a<\/a>/);
  assert.match(md('[m](mailto:a@b.co)'), /<a href="mailto:a@b\.co"/);
});

test('quotes in a URL cannot break out of the href attribute', () => {
  const out = md('[a](https://e.com/"onmouseover="alert(1))');
  assert.ok(!/ onmouseover=/i.test(out), out);
});

test('normal markdown still renders and code blocks keep blank lines', () => {
  assert.match(md('**hi** `c`'), /<strong>hi<\/strong> <code>c<\/code>/);
  const code = md('```js\n<b>x</b>\n\ny\n```');
  assert.ok(code.includes('&lt;b&gt;x&lt;/b&gt;\n\ny'), code);
});

test('client and server index pages stay identical', () => {
  assert.equal(html, readFileSync(path.resolve(here, '../index.html'), 'utf8'));
});

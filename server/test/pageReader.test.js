import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPage, readPage, registerPageReaderRoutes } from '../pageReader.js';

const html = '<html><head><title>Hello &amp; Welcome</title><style>p{}</style></head><body><script>alert(1)</script><p>First</p><p>Second</p><a href="/about">About us</a><a href="http://insecure.test/x">http</a><a href="javascript:alert(1)">bad</a><a href="/about">dup</a></body></html>';

test('extractPage returns title, text without scripts, and only https links', () => {
  const page = extractPage(html, 'https://site.test/home');
  assert.equal(page.title, 'Hello & Welcome');
  assert.ok(page.text.includes('First') && page.text.includes('Second'));
  assert.ok(!page.text.includes('alert'));
  assert.deepEqual(page.links, [{ url: 'https://site.test/about', label: 'About us' }]);
});

test('readPage follows redirects through the safe fetcher and upgrades http', async () => {
  const calls = [];
  const fetchPage = async url => {
    calls.push(url);
    if (calls.length === 1) return { statusCode: 302, headers: { location: '/final' }, body: '', url };
    return { statusCode: 200, headers: { 'content-type': 'text/html; charset=utf-8' }, body: html, url };
  };
  const page = await readPage('http://site.test/start', { fetchPage });
  assert.deepEqual(calls, ['https://site.test/start', 'https://site.test/final']);
  assert.equal(page.url, 'https://site.test/final');
});

test('readPage refuses media, errors, redirect loops and blocked hosts', async () => {
  await assert.rejects(() => readPage('site.test', { fetchPage: async url => ({ statusCode: 200, headers: { 'content-type': 'video/mp4' }, body: '', url }) }), /Only web pages/);
  await assert.rejects(() => readPage('site.test', { fetchPage: async url => ({ statusCode: 404, headers: {}, body: '', url }) }), /status 404/);
  await assert.rejects(() => readPage('site.test', { fetchPage: async url => ({ statusCode: 301, headers: { location: '/again' }, body: '', url }) }), /too many times/);
  await assert.rejects(() => readPage('https://127.0.0.1/x'), /Private or reserved|not allowed/);
  await assert.rejects(() => readPage('https://localhost/x'), /not allowed/);
  await assert.rejects(() => readPage(''), /web address/);
});

test('route requires a session and limits input', async () => {
  const routes = {};
  const app = { post: (path, ...handlers) => { routes[path] = handlers; } };
  registerPageReaderRoutes(app, { requireSession: (_q, _s, next) => next(), limiter: (_q, _s, next) => next(), reader: async url => ({ url, title: 'T', text: 'x', links: [] }) });
  const handler = routes['/api/page/read'].at(-1);
  const respond = () => { const r = { code: 200, body: null, status(c) { r.code = c; return r; }, json(b) { r.body = b; return r; } }; return r; };
  const bad = respond(); await handler({ body: {} }, bad); assert.equal(bad.code, 400);
  const ok = respond(); await handler({ body: { url: 'site.test' } }, ok); assert.equal(ok.body.title, 'T');
  assert.equal(routes['/api/page/read'].length, 3);
});

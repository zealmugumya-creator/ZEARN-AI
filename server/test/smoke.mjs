/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN smoke tests — end-to-end assertions against a running backend.
 * Guards the regressions fixed during the July 2026 hardening pass:
 * download headers, route ordering, security gates, rate limiting,
 * conversation persistence, and clean 404s.
 *
 * Usage:  BASE_URL=https://zearn-backend.onrender.com node test/smoke.mjs
 *         (defaults to the production URL; no dependencies required)
 */

import { randomBytes } from 'node:crypto';

const BASE = process.env.BASE_URL || 'https://zearn-backend.onrender.com';
const SID = 'g_' + randomBytes(24).toString('hex');

let pass = 0, fail = 0;
const results = [];
function check(name, cond, detail = '') {
  if (cond) { pass++; results.push(`  ✅ ${name}`); }
  else { fail++; results.push(`  ❌ ${name}${detail ? ' — ' + detail : ''}`); }
}
const J = { 'Content-Type': 'application/json' };

async function main() {
  console.log(`\nZEARN smoke tests → ${BASE}\n`);

  // ── Health ──────────────────────────────────────────────────
  {
    const r = await fetch(`${BASE}/health`);
    const b = await r.json();
    check('health returns 200', r.status === 200);
    check('health reports healthy + db ok', b.status === 'healthy' && b.db === 'ok', JSON.stringify(b));
  }

  // ── File generate → download round-trip (BUG-01/02) ─────────
  let filename;
  {
    const gen = await fetch(`${BASE}/api/files/generate`, {
      method: 'POST', headers: J,
      body: JSON.stringify({ format: 'txt', title: 'smoke', content: 'smoke test ' + SID }),
    });
    const gb = await gen.json();
    check('files/generate succeeds', gen.status === 200 && gb.success, JSON.stringify(gb));
    filename = gb.filename;

    if (filename) {
      const dl = await fetch(`${BASE}/api/files/download/${filename}`);
      const ct = dl.headers.get('content-type') || '';
      const cd = dl.headers.get('content-disposition') || '';
      const body = await dl.text();
      check('download returns the file, not HTML', dl.status === 200 && !body.startsWith('<!DOCTYPE'), ct);
      check('download sets attachment disposition', cd.includes('attachment'), cd);
      check('download content-type is text/plain', ct.includes('text/plain'), ct);
    }
  }

  // ── files/list is reachable (BUG-02: wildcard used to swallow it) ─
  {
    const r = await fetch(`${BASE}/api/files/list`);
    check('files/list returns 200 (not swallowed by :id)', r.status === 200);
  }

  // ── Unknown /api route → clean JSON 404 (not HTML) ──────────
  {
    const r = await fetch(`${BASE}/api/does-not-exist-${Date.now()}`);
    const ct = r.headers.get('content-type') || '';
    check('unknown /api route → 404', r.status === 404);
    check('unknown /api route → JSON, not SPA HTML', ct.includes('application/json'), ct);
  }

  // ── Security gates: unauthenticated access is blocked (SEC-03/04) ─
  for (const path of ['/api/business/briefing', '/api/staff/anyone']) {
    const r = await fetch(`${BASE}${path}`);
    check(`GET ${path} blocked without admin token`, r.status === 401 || r.status === 403, 'got ' + r.status);
  }
  {
    const r = await fetch(`${BASE}/api/knowledge`, {
      method: 'POST', headers: J, body: JSON.stringify({ fact: 'poison-' + Date.now() }),
    });
    check('POST /api/knowledge blocked (RAG poisoning)', r.status === 401 || r.status === 403, 'got ' + r.status);
  }

  // ── Conversation persistence (BUG-03/04) ────────────────────
  {
    const c = await fetch(`${BASE}/api/conversations`, {
      method: 'POST', headers: { ...J, 'x-session-id': SID },
      body: JSON.stringify({ title: 'smoke conversation' }),
    });
    const cb = await c.json();
    check('conversation create returns id', c.status === 200 && !!cb.id, JSON.stringify(cb));

    if (cb.id) {
      await fetch(`${BASE}/api/chat/${cb.id}`, {
        method: 'POST', headers: { ...J, 'x-session-id': SID },
        body: JSON.stringify({ message: 'smoke ping', history: [] }),
      }).then(r => r.text());
      await new Promise(r => setTimeout(r, 6000)); // background persistence

      const hist = await fetch(`${BASE}/api/conversations/${cb.id}`, { headers: { 'x-session-id': SID } }).then(r => r.json());
      check('messages persist after chat', (hist.messages || []).length >= 2, `${(hist.messages||[]).length} msgs`);

      const list = await fetch(`${BASE}/api/conversations`, { headers: { 'x-session-id': SID } }).then(r => r.json());
      check('conversation appears in sidebar list', Array.isArray(list) && list.length >= 1);

      const OTHER_SID = 'g_' + randomBytes(24).toString('hex');
      const otherHistory = await fetch(`${BASE}/api/conversations/${cb.id}`, { headers: { 'x-session-id': OTHER_SID } });
      check('another session cannot read this conversation', otherHistory.status === 404, 'got ' + otherHistory.status);
      const otherList = await fetch(`${BASE}/api/conversations`, { headers: { 'x-session-id': OTHER_SID } }).then(r => r.json());
      check('another session cannot see this conversation in its sidebar', Array.isArray(otherList) && !otherList.some(c => c.id === cb.id));
      const otherDelete = await fetch(`${BASE}/api/conversations/${cb.id}`, { method: 'DELETE', headers: { 'x-session-id': OTHER_SID } });
      check('another session cannot delete this conversation', otherDelete.status === 404, 'got ' + otherDelete.status);

      await fetch(`${BASE}/api/conversations/${cb.id}`, { method: 'DELETE', headers: { 'x-session-id': SID } });
    }
  }

  // ── Notebook grounding (NotebookLM-style) ───────────────────
  {
    // no sources → 400
    const empty = await fetch(`${BASE}/api/notebook/ask`, {
      method: 'POST', headers: J, body: JSON.stringify({ question: 'hi', sources: [] }),
    });
    check('notebook/ask rejects zero sources', empty.status === 400);

    // grounded answer must use the source and cite it
    const uniqueFact = 'The Zephyr-9 reactor outputs exactly 4271 kilowatts.';
    const r = await fetch(`${BASE}/api/notebook/ask`, {
      method: 'POST', headers: J,
      body: JSON.stringify({
        question: 'What is the Zephyr-9 reactor output?',
        sources: [{ name: 'spec.txt', content: uniqueFact }],
      }),
    });
    const text = await r.text();
    check('notebook/ask answers from the source', /4271/.test(text), text.slice(0, 120));
    check('notebook/ask cites [Source 1]', /Source\s*1/i.test(text));

    // question the sources cannot answer → refusal, not invention
    const r2 = await fetch(`${BASE}/api/notebook/ask`, {
      method: 'POST', headers: J,
      body: JSON.stringify({
        question: 'What is the capital of France?',
        sources: [{ name: 'spec.txt', content: uniqueFact }],
      }),
    });
    const t2 = (await r2.text()).toLowerCase();
    check("notebook refuses what sources don't cover", t2.includes("don't cover") || t2.includes('do not cover') || t2.includes('not covered') || !t2.includes('paris'), t2.slice(0, 120));
  }

  // ── Rate limiting on auth (SEC-06) ──────────────────────────
  {
    let got429 = false;
    for (let i = 0; i < 11; i++) {
      const r = await fetch(`${BASE}/api/auth/login`, {
        method: 'POST', headers: J,
        body: JSON.stringify({ email: `rl${i}@invalid.test`, password: 'x' }),
      });
      if (r.status === 429) { got429 = true; break; }
    }
    check('auth login rate-limits after burst (429)', got429);
  }

  console.log(results.join('\n'));
  console.log(`\n${pass} passed, ${fail} failed\n`);
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.error('smoke run crashed:', e); process.exit(2); });

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

// Reference companion for the ZEARN device protocol. It EXECUTES NOTHING: it pairs, polls,
// and answers `ping` / `project.inspect` with canned output so the server, the browser
// dashboard and the real Windows companion can be developed against a known-good client.
//
//   node scripts/fake-companion.mjs pair <baseUrl> <CODE> [device name]
//   node scripts/fake-companion.mjs run
//
// Credentials are kept in .zearn-fake-companion.json (gitignored). Treat it like a password.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const STATE_FILE = '.zearn-fake-companion.json';
const [, , command, ...args] = process.argv;

async function api(base, method, path, { token, body } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try { json = await res.json(); } catch { /* empty body */ }
  return { status: res.status, body: json };
}

async function pair() {
  const [base, code, name = 'Fake companion'] = args;
  if (!base || !code) throw new Error('usage: pair <baseUrl> <CODE> [name]');
  const res = await api(base, 'POST', '/api/device/pair', { body: { code, name, platform: 'other', app_version: 'fake-0.1' } });
  if (res.status !== 201) throw new Error(`pairing failed (${res.status}): ${JSON.stringify(res.body)}`);
  writeFileSync(STATE_FILE, JSON.stringify({
    base, device_id: res.body.device_id, refresh_secret: res.body.refresh_secret,
  }, null, 2), { mode: 0o600 });
  console.log(`Paired as device ${res.body.device_id}. Credentials saved to ${STATE_FILE}.`);
}

async function run() {
  if (!existsSync(STATE_FILE)) throw new Error(`No ${STATE_FILE}. Run "pair" first.`);
  const state = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
  let token = null; let tokenAt = 0;
  const seen = new Set();

  async function ensureToken() {
    if (token && Date.now() - tokenAt < 8 * 60 * 1000) return token;
    const res = await api(state.base, 'POST', '/api/device/token', { body: { device_id: state.device_id, refresh_secret: state.refresh_secret } });
    if (res.status === 403) { console.error('This device was revoked. Stopping.'); process.exit(3); }
    if (res.status !== 200) throw new Error(`token exchange failed (${res.status})`);
    token = res.body.access_token; tokenAt = Date.now();
    return token;
  }
  const send = async (taskId, type, data = {}) => api(state.base, 'POST', `/api/device/tasks/${taskId}/events`, {
    token: await ensureToken(), body: { event_id: randomUUID(), type, data },
  });

  console.log(`Polling ${state.base} as ${state.device_id}. Ctrl+C to stop.`);
  for (;;) {
    try {
      const res = await api(state.base, 'GET', '/api/device/tasks/next?wait=20', { token: await ensureToken() });
      if (res.status === 403) { console.error('Device revoked. Stopping.'); process.exit(3); }
      if (res.status === 401) { token = null; continue; }
      if (res.status !== 200) throw new Error(`poll failed (${res.status})`);
      for (const id of res.body.cancel || []) { await send(id, 'cancelled'); console.log(`cancelled ${id}`); }
      const task = res.body.task;
      if (!task || seen.has(task.id)) continue;
      seen.add(task.id);
      console.log(`task ${task.id}: ${task.kind} (level ${task.level})`);
      if (!['ping', 'project.inspect'].includes(task.kind)) {
        await send(task.id, 'failed', { error: `fake companion does not execute "${task.kind}"` });
        continue;
      }
      await send(task.id, 'started');
      await send(task.id, 'output', { stream: 'stdout', text: task.kind === 'ping' ? 'pong' : `(simulated) inspected ${task.payload?.path}` });
      await send(task.id, 'completed', { exit_code: 0, summary: 'simulated' });
    } catch (error) {
      console.error('poll error:', error.message);
      await new Promise(r => setTimeout(r, 5000));
    }
  }
}

try {
  if (command === 'pair') await pair();
  else if (command === 'run') await run();
  else { console.log('usage: pair <baseUrl> <CODE> [name] | run'); process.exit(2); }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

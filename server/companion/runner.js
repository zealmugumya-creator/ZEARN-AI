/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * ZEARN Windows companion: pulls tasks over HTTPS (outbound only) and runs ONLY read-only work.
 * Anything else is refused here, even if the server were to send it.
 */
import { randomUUID } from 'node:crypto';
import { redact } from './redact.js';
import { inspectProject } from './inspect.js';

const SUPPORTED = new Set(['ping', 'project.inspect']);

export function createCompanion({ base, deviceId, getRefreshSecret, getApprovedFolders, fetchFn = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), log = console.log, inspect = inspectProject, waitSeconds = 20 }) {
  let token = null; let tokenAt = 0; let stopped = false; let revoked = false;
  const seen = new Set();
  const running = new Map(); // taskId -> AbortController

  async function api(method, path, { auth, body } = {}) {
    const res = await fetchFn(`${base}${path}`, {
      method, headers: { 'content-type': 'application/json', ...(auth ? { authorization: `Bearer ${auth}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout((waitSeconds + 15) * 1000),
    });
    let json = null; try { json = await res.json(); } catch { /* empty */ }
    return { status: res.status, body: json };
  }

  async function ensureToken() {
    if (token && Date.now() - tokenAt < 8 * 60 * 1000) return token;
    const res = await api('POST', '/api/device/token', { body: { device_id: deviceId, refresh_secret: await getRefreshSecret() } });
    if (res.status === 403) { revoked = true; throw Object.assign(new Error('device_revoked'), { fatal: true }); }
    if (res.status !== 200 || !res.body?.access_token) throw new Error(`token exchange failed (${res.status})`);
    token = res.body.access_token; tokenAt = Date.now();
    return token;
  }

  async function send(taskId, type, data = {}) {
    const res = await api('POST', `/api/device/tasks/${taskId}/events`, { auth: await ensureToken(), body: { event_id: randomUUID(), type, data } });
    if (res.status === 401) { token = null; }
    return res;
  }

  async function execute(task) {
    const ctl = new AbortController(); running.set(task.id, ctl);
    try {
      if (!SUPPORTED.has(task.kind) || Number(task.level) > 1) {
        await send(task.id, 'failed', { error: `This companion only runs read-only tasks. "${task.kind}" was not run.` });
        return;
      }
      await send(task.id, 'started');
      if (task.kind === 'ping') {
        await send(task.id, 'output', { stream: 'stdout', text: 'pong' });
        await send(task.id, 'completed', { exit_code: 0, summary: 'pong' });
        return;
      }
      const text = await inspect(task.payload?.path, { approvedFolders: await getApprovedFolders(), signal: ctl.signal });
      await send(task.id, 'output', { stream: 'stdout', text });
      await send(task.id, 'completed', { exit_code: 0, summary: 'inspected' });
    } catch (error) {
      if (ctl.signal.aborted) await send(task.id, 'cancelled').catch(() => {});
      else await send(task.id, 'failed', { error: redact(error?.message || 'failed').slice(0, 500) }).catch(() => {});
    } finally { running.delete(task.id); }
  }

  async function step() {
    const res = await api('GET', `/api/device/tasks/next?wait=${waitSeconds}`, { auth: await ensureToken() });
    if (res.status === 403) { revoked = true; throw Object.assign(new Error('device_revoked'), { fatal: true }); }
    if (res.status === 401) { token = null; return; }
    if (res.status !== 200) throw new Error(`poll failed (${res.status})`);
    for (const id of res.body?.cancel || []) {
      running.get(id)?.abort();
      if (!running.has(id)) await send(id, 'cancelled').catch(() => {});
      log(`cancelled ${id}`);
    }
    const task = res.body?.task;
    if (!task || seen.has(task.id)) return;
    seen.add(task.id);
    log(`task ${task.id}: ${task.kind} (level ${task.level})`);
    await execute(task);
  }

  async function run() {
    let delay = 2000;
    while (!stopped) {
      try { await step(); delay = 2000; }
      catch (error) {
        if (error.fatal) { log('This device was revoked in ZEARN. Stopping.'); return { revoked: true }; }
        log(`offline or error: ${error.message} (retrying in ${Math.round(delay / 1000)}s)`);
        await sleep(delay); delay = Math.min(delay * 2, 30_000);
      }
    }
    return { revoked };
  }

  return { run, step, stop: () => { stopped = true; for (const c of running.values()) c.abort(); }, get revoked() { return revoked; } };
}

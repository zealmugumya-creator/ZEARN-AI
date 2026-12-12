/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { createController } from './controller.js';
import { createApprovals } from './approvals.js';
import { levelOf, LEVEL, validateParams, describe, PolicyError } from './policy.js';

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};
const LOCAL_HOST = /^(127\.0\.0\.1|localhost)(:\d+)?$/;

// A small local HTTP API in front of the controller. Bind it to 127.0.0.1 only.
export function createHelperServer({ adb, token, audit, origins = [], approvals = createApprovals(), dangerousEnabled = false, consoleConfirm = async () => false, readApk }) {
  if (!token || token.length < 16) throw new Error('A helper token of at least 16 characters is required');
  const controller = createController({ adb, audit, dangerousEnabled, ...(readApk ? { readApk } : {}) });
  // One console question at a time, so two requests can never share one answer.
  let queue = Promise.resolve();
  const askConsole = (description) => { const run = queue.then(() => consoleConfirm(description)); queue = run.catch(() => {}); return run; };

  const send = (res, status, body, cors = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors });
    res.end(JSON.stringify(body));
  };

  const readJson = (req) => new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 16 * 1024) { reject(new Error('body too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('invalid JSON')); } });
    req.on('error', reject);
  });

  return http.createServer(async (req, res) => {
    // Block DNS-rebinding: only requests addressed to localhost are served.
    if (!LOCAL_HOST.test(req.headers.host || '')) return send(res, 403, { error: 'bad host' });
    const origin = req.headers.origin;
    const cors = origin && origins.includes(origin)
      ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Access-Control-Allow-Headers': 'Authorization, Content-Type',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Private-Network': 'true' }
      : {};
    if (req.method === 'OPTIONS') { res.writeHead(cors['Access-Control-Allow-Origin'] ? 204 : 403, cors); return res.end(); }
    if (origin && !cors['Access-Control-Allow-Origin']) return send(res, 403, { error: 'origin not allowed' });

    const auth = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (!auth || !safeEqual(auth[1], token)) return send(res, 401, { error: 'unauthorized' }, cors);

    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && url.pathname === '/status') {
        return send(res, 200, { ok: true, serial: adb.serial, pending: approvals.size() }, cors);
      }
      if (req.method === 'POST' && url.pathname === '/action') {
        const { action, params } = await readJson(req);
        const level = levelOf(action);
        if (level === LEVEL.BLOCKED) {
          await audit?.({ action: String(action).slice(0, 40), outcome: 'blocked' });
          return send(res, 403, { error: `action "${String(action).slice(0, 40)}" is not allowed` }, cors);
        }
        let clean = validateParams(action, params);
        if (level === LEVEL.DANGEROUS) {
          if (!dangerousEnabled) return send(res, 403, { error: 'dangerous actions are switched off on this helper' }, cors);
          clean = await controller.prepare(action, clean);
          // The question is asked on the PC console, where only you can answer it. The HUD, voice and AI cannot.
          const yes = await askConsole(describe(action, clean));
          if (!yes) { await audit?.({ action, outcome: 'denied-on-console' }); return send(res, 403, { error: 'you did not approve this on the PC console' }, cors); }
          return send(res, 200, { ok: true, result: await controller.execute(action, clean, { approved: true }) }, cors);
        }
        if (level === LEVEL.CONFIRM) {
          return send(res, 202, { needsApproval: true, ...approvals.request(action, clean, describe(action, clean)) }, cors);
        }
        return send(res, 200, { ok: true, result: await controller.execute(action, clean) }, cors);
      }
      if (req.method === 'POST' && url.pathname === '/approve') {
        const { id } = await readJson(req);
        const item = approvals.take(String(id));
        if (!item) return send(res, 404, { error: 'unknown, expired or already used approval' }, cors);
        return send(res, 200, { ok: true, result: await controller.execute(item.action, item.params, { approved: true }) }, cors);
      }
      if (req.method === 'POST' && url.pathname === '/deny') {
        const { id } = await readJson(req);
        await audit?.({ action: 'approval', outcome: 'denied' });
        return send(res, 200, { ok: approvals.deny(String(id)) }, cors);
      }
      return send(res, 404, { error: 'not found' }, cors);
    } catch (e) {
      const status = e instanceof PolicyError ? 400 : 500;
      return send(res, status, { error: status === 400 ? e.message : 'phone command failed' }, cors);
    }
  });
}

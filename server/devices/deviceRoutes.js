/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Device routes.
 *
 *   /api/devices/...        a signed-in ACCOUNT (browser/app). Guests and the
 *                           bare admin token are refused: a device belongs to a
 *                           person, not to a session id.
 *   /api/device/...         a paired COMPANION, authenticated by its own device
 *                           token. The global user-login middleware skips this
 *                           prefix (see isDeviceCompanionPath), so every handler
 *                           here must authenticate itself.
 *
 * Transport is plain HTTPS with a bounded long-poll rather than WebSocket: it
 * needs no new dependency, works through Render's proxy, and a host that sleeps
 * loses nothing because tasks live in Postgres. A WebSocket can be added later
 * without changing the task contract.
 */

import { safeEqual } from '../authUtils.js';
import { ActionPolicyError, assertActionAllowed } from '../actionPolicy.js';
import { checkCommand } from './commandPolicy.js';
import { describe as describePhone } from '../phone/policy.js';
import {
  approveTask, claimNextTask, createPairingCode, expireApprovals, rejectTask, createTask, exchangeRefreshSecret, expireLeases,
  getDevice, getDeviceForAuth, getTaskWithEvents, ingestEvent, listCancelRequests,
  listDevices, listPermissions, listTasks, redeemPairingCode, requestCancel,
  revokeDevice, setPermission, touchDevice,
} from './deviceStore.js';
import {
  ACCESS_TOKEN_TTL_SECONDS, signDeviceAccessToken, validateDeviceSecretConfig,
  verifyDeviceAccessToken,
} from './deviceCrypto.js';
import { APPROVAL_TTL_SECONDS, displayStatus, isDeviceOnline, isUuid } from './devicePolicy.js';

export function deviceFeatureStatus(env = process.env) {
  if (env.ZEARN_DEVICES_ENABLED !== 'true') return { enabled: false, reason: 'ZEARN_DEVICES_ENABLED is not "true"' };
  const secret = validateDeviceSecretConfig(env);
  if (!secret.ok) return { enabled: false, reason: secret.reason };
  return { enabled: true, secret: secret.secret };
}

/** Paths the global user-login middleware must not intercept. */
export function isDeviceCompanionPath(pathname) {
  return /^\/api\/device\//.test(String(pathname || ''));
}

const passthrough = (_req, _res, next) => next();
const defaultSleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function publicDevice(device, now = Date.now()) {
  if (!device) return null;
  const { owner_key: _owner, refresh_hash: _hash, ...rest } = device;
  return { ...rest, online: isDeviceOnline(device, now) };
}

function publicTask(task, now = Date.now()) {
  if (!task) return null;
  const { owner_key: _owner, device_name, device_status, device_last_seen_at, ...rest } = task;
  const device = { status: device_status, last_seen_at: device_last_seen_at };
  const extra = {};
  if (rest.status === 'awaiting_approval') {
    extra.approval_expires_at = new Date(new Date(rest.created_at).getTime() + APPROVAL_TTL_SECONDS * 1000).toISOString();
  }
  if (rest.kind === 'command') extra.command_check = checkCommand(rest.payload?.command);
  if (rest.kind === 'phone.action') { try { extra.approval_summary = describePhone(rest.payload.action, rest.payload.params); } catch { extra.approval_summary = 'phone action'; } }
  return {
    ...rest,
    ...extra,
    device_name,
    display_status: device_status === undefined ? rest.status : displayStatus(rest, device, now),
  };
}

export function registerDeviceRoutes(app, {
  query, validateSession, getOwnerKey, adminToken = '', deviceTokenSecret,
  limiters = {}, logger = console, sleep = defaultSleep, now = () => Date.now(),
} = {}) {
  if (!app || typeof app.get !== 'function' || typeof query !== 'function'
    || typeof validateSession !== 'function' || typeof getOwnerKey !== 'function') {
    throw new TypeError('Device routes require app, query, validateSession and getOwnerKey.');
  }
  if (typeof deviceTokenSecret !== 'string' || deviceTokenSecret.length < 32) {
    throw new TypeError('Device routes require a device token secret of at least 32 characters.');
  }
  const pairLimiter = limiters.pair || passthrough;
  const tokenLimiter = limiters.token || passthrough;
  const writeLimiter = limiters.write || passthrough;

  async function actionPolicyResponse(res) {
    try {
      await assertActionAllowed(query, 'device');
      return null;
    } catch (error) {
      const status = error instanceof ActionPolicyError ? error.status : 503;
      return res.status(status).json({
        error: error.message || 'ZEARN device actions are unavailable.',
        code: error.code || 'policy_unavailable',
      });
    }
  }

  const fail = (res, error, status = 500) => (message) => {
    logger.error(`[Devices] ${message}:`, error?.message || error);
    return res.status(status).json({ error: 'Internal error' });
  };

  // ── account auth (browser / app) ──
  async function requireAccount(req, res, next) {
    try {
      let uid = req.user?.uid || req.userId || null;
      if (!uid) {
        const header = req.headers?.authorization;
        const token = (header?.startsWith('Bearer ') ? header.slice(7) : null) || req.headers?.['x-zearn-token'];
        if (token && !safeEqual(token, adminToken)) {
          const session = await validateSession(token, req);
          if (session?.uid) { req.user = session; uid = session.uid; }
        }
      }
      if (!uid) return res.status(401).json({ error: 'Account login required' });
      const ownerKey = getOwnerKey(uid, null);
      if (!ownerKey || !ownerKey.startsWith('user:')) return res.status(401).json({ error: 'Account login required' });
      req.deviceOwnerKey = ownerKey;
      return next();
    } catch (error) {
      logger.error('[Devices] account auth failed:', error.message);
      return res.status(401).json({ error: 'Account login required' });
    }
  }

  // ── companion auth ──
  async function requireDevice(req, res, next) {
    try {
      const header = req.headers?.authorization || '';
      const token = header.startsWith('Bearer ') ? header.slice(7) : '';
      const claims = token ? verifyDeviceAccessToken(token, deviceTokenSecret) : null;
      if (!claims) return res.status(401).json({ error: 'invalid_device_token' });
      const device = await getDeviceForAuth({ query, deviceId: claims.deviceId });
      if (!device || device.owner_key !== claims.ownerKey) return res.status(401).json({ error: 'invalid_device_token' });
      if (device.status !== 'active') return res.status(403).json({ error: 'device_revoked' });
      req.device = device;
      return next();
    } catch (error) {
      return fail(res, error)('device auth failed');
    }
  }

  // ───────────────────────── account routes ─────────────────────────

  app.post('/api/devices/pairing-codes', requireAccount, writeLimiter, async (req, res) => {
    try {
      const blocked = await actionPolicyResponse(res);
      if (blocked) return blocked;
      const made = await createPairingCode({ query, ownerKey: req.deviceOwnerKey });
      if (!made.ok) return res.status(429).json({ error: made.error });
      return res.status(201).json({ code: made.code, expires_at: made.expiresAt });
    } catch (error) { return fail(res, error)('pairing code failed'); }
  });

  app.get('/api/devices', requireAccount, async (req, res) => {
    try {
      const rows = await listDevices({ query, ownerKey: req.deviceOwnerKey });
      return res.json({ devices: rows.map(row => publicDevice(row, now())) });
    } catch (error) { return fail(res, error)('list devices failed'); }
  });

  app.get('/api/devices/:deviceId', requireAccount, async (req, res) => {
    try {
      const device = await getDevice({ query, ownerKey: req.deviceOwnerKey, deviceId: req.params.deviceId });
      if (!device) return res.status(404).json({ error: 'Device not found' });
      const permissions = await listPermissions({ query, ownerKey: req.deviceOwnerKey, deviceId: device.id });
      return res.json({ device: publicDevice(device, now()), permissions });
    } catch (error) { return fail(res, error)('get device failed'); }
  });

  app.post('/api/devices/:deviceId/revoke', requireAccount, writeLimiter, async (req, res) => {
    try {
      const result = await revokeDevice({ query, ownerKey: req.deviceOwnerKey, deviceId: req.params.deviceId });
      if (result.notFound) return res.status(404).json({ error: 'Device not found' });
      return res.json({ revoked: true, already_revoked: Boolean(result.alreadyRevoked), cancelled_tasks: result.cancelledTasks });
    } catch (error) { return fail(res, error)('revoke failed'); }
  });

  app.put('/api/devices/:deviceId/permissions/:capability', requireAccount, writeLimiter, async (req, res) => {
    try {
      const body = req.body || {};
      const result = await setPermission({
        query, ownerKey: req.deviceOwnerKey, deviceId: req.params.deviceId, capability: req.params.capability,
        enabled: body.enabled !== false, autoMaxLevel: body.auto_max_level == null ? 1 : Number(body.auto_max_level),
        scope: body.scope == null ? {} : body.scope,
      });
      if (result.notFound) return res.status(404).json({ error: 'Device not found' });
      if (!result.ok) return res.status(400).json({ error: result.error });
      return res.json({ permission: result.permission });
    } catch (error) { return fail(res, error)('set permission failed'); }
  });

  app.post('/api/devices/:deviceId/tasks', requireAccount, writeLimiter, async (req, res) => {
    try {
      const blocked = await actionPolicyResponse(res);
      if (blocked) return blocked;
      const device = await getDevice({ query, ownerKey: req.deviceOwnerKey, deviceId: req.params.deviceId });
      if (!device) return res.status(404).json({ error: 'Device not found' });
      const body = req.body || {};
      const made = await createTask({
        query, ownerKey: req.deviceOwnerKey, device, kind: body.kind, payload: body.payload,
        createdBy: req.deviceOwnerKey,
      });
      if (made.denied) return res.status(403).json({ error: made.error });
      if (!made.ok) return res.status(made.error === 'too_many_open_tasks' ? 429 : 400).json({ error: made.error });
      return res.status(201).json({
        task: publicTask({ ...made.task, device_status: device.status, device_last_seen_at: device.last_seen_at, device_name: device.name }, now()),
        decision: made.decision.decision,
        approval_required: made.decision.decision === 'needs_approval',
      });
    } catch (error) { return fail(res, error)('create task failed'); }
  });

  app.get('/api/devices/:deviceId/tasks', requireAccount, async (req, res) => {
    try {
      if (!isUuid(req.params.deviceId)) return res.status(404).json({ error: 'Device not found' });
      await expireApprovals({ query, ownerKey: req.deviceOwnerKey });
      const rows = await listTasks({ query, ownerKey: req.deviceOwnerKey, deviceId: req.params.deviceId, limit: req.query?.limit });
      return res.json({ tasks: rows.map(row => publicTask(row, now())) });
    } catch (error) { return fail(res, error)('list tasks failed'); }
  });

  app.get('/api/device-tasks/:taskId', requireAccount, async (req, res) => {
    try {
      await expireApprovals({ query, ownerKey: req.deviceOwnerKey });
      const found = await getTaskWithEvents({ query, ownerKey: req.deviceOwnerKey, taskId: req.params.taskId, afterEventId: req.query?.after });
      if (!found) return res.status(404).json({ error: 'Task not found' });
      return res.json({ task: publicTask(found.task, now()), events: found.events });
    } catch (error) { return fail(res, error)('get task failed'); }
  });

  app.post('/api/device-tasks/:taskId/cancel', requireAccount, writeLimiter, async (req, res) => {
    try {
      const result = await requestCancel({ query, ownerKey: req.deviceOwnerKey, taskId: req.params.taskId });
      if (result.notFound) return res.status(404).json({ error: 'Task not found' });
      if (!result.ok) return res.status(409).json({ error: result.error });
      return res.json({ task: publicTask(result.task, now()), already: Boolean(result.already) });
    } catch (error) { return fail(res, error)('cancel failed'); }
  });

  // Approval is bound to the action the person saw: the page sends back the
  // action_hash it displayed, and the server refuses if the task changed, expired,
  // was already decided, or the capability has since been switched off.
  app.post('/api/device-tasks/:taskId/approve', requireAccount, writeLimiter, async (req, res) => {
    try {
      const blocked = await actionPolicyResponse(res);
      if (blocked) return blocked;
      const result = await approveTask({ query, ownerKey: req.deviceOwnerKey, taskId: req.params.taskId, actionHash: req.body?.action_hash });
      if (result.notFound) return res.status(404).json({ error: 'Task not found' });
      if (!result.ok) {
        const status = ['capability_not_granted', 'command_blocked'].includes(result.error) ? 403 : 409;
        return res.status(status).json({ error: result.error, reason: result.reason });
      }
      return res.json({ task: publicTask(result.task, now()), approved: true });
    } catch (error) { return fail(res, error)('approve failed'); }
  });

  app.post('/api/device-tasks/:taskId/reject', requireAccount, writeLimiter, async (req, res) => {
    try {
      const result = await rejectTask({ query, ownerKey: req.deviceOwnerKey, taskId: req.params.taskId });
      if (result.notFound) return res.status(404).json({ error: 'Task not found' });
      if (!result.ok) return res.status(409).json({ error: result.error });
      return res.json({ task: publicTask(result.task, now()), rejected: true });
    } catch (error) { return fail(res, error)('reject failed'); }
  });

  // ──────────────────────── companion routes ────────────────────────

  app.post('/api/device/pair', pairLimiter, async (req, res) => {
    try {
      const blocked = await actionPolicyResponse(res);
      if (blocked) return blocked;
      const body = req.body || {};
      const result = await redeemPairingCode({
        query, code: body.code, name: body.name, platform: body.platform,
        appVersion: body.app_version, capabilities: body.capabilities,
      });
      if (!result.ok) {
        const status = result.error === 'invalid_or_expired_code' ? 400 : 422;
        return res.status(status).json({ error: result.error });
      }
      const accessToken = signDeviceAccessToken({ deviceId: result.device.id, ownerKey: result.device.owner_key }, deviceTokenSecret);
      return res.status(201).json({
        device_id: result.device.id,
        refresh_secret: result.refreshSecret,
        access_token: accessToken,
        expires_in: ACCESS_TOKEN_TTL_SECONDS,
      });
    } catch (error) { return fail(res, error)('pair failed'); }
  });

  app.post('/api/device/token', tokenLimiter, async (req, res) => {
    try {
      const body = req.body || {};
      const result = await exchangeRefreshSecret({ query, deviceId: body.device_id, refreshSecret: body.refresh_secret });
      if (!result.ok) return res.status(result.error === 'device_revoked' ? 403 : 401).json({ error: result.error });
      return res.json({
        access_token: signDeviceAccessToken({ deviceId: result.deviceId, ownerKey: result.ownerKey }, deviceTokenSecret),
        expires_in: ACCESS_TOKEN_TTL_SECONDS,
      });
    } catch (error) { return fail(res, error)('token exchange failed'); }
  });

  app.post('/api/device/heartbeat', requireDevice, async (req, res) => {
    try {
      await touchDevice({ query, deviceId: req.device.id });
      return res.json({ ok: true, server_time: new Date(now()).toISOString() });
    } catch (error) { return fail(res, error)('heartbeat failed'); }
  });

  // Long-poll: returns as soon as there is a task or a cancel request, else after `wait` s.
  app.get('/api/device/tasks/next', requireDevice, async (req, res) => {
    let closed = false;
    res.on?.('close', () => { closed = true; });
    try {
      const wait = Math.min(Math.max(parseInt(req.query?.wait, 10) || 0, 0), 20);
      let claim = req.query?.claim !== '0'; // claim=0: a busy companion only wants cancel requests
      let actionPaused = false;
      if (claim) {
        try { await assertActionAllowed(query, 'device'); }
        catch { claim = false; actionPaused = true; }
      }
      const deadline = now() + wait * 1000;
      await touchDevice({ query, deviceId: req.device.id });
      for (;;) {
        if (closed) return undefined; // do not lease a task to a connection that is gone
        await expireLeases({ query, deviceId: req.device.id });
        const task = claim ? await claimNextTask({ query, deviceId: req.device.id, ownerKey: req.device.owner_key }) : null;
        const cancel = await listCancelRequests({ query, deviceId: req.device.id });
        if (task || cancel.length || now() >= deadline) return res.json({ task: task || null, cancel, ...(actionPaused ? { paused: true } : {}) });
        await sleep(1500);
      }
    } catch (error) { return fail(res, error)('next task failed'); }
  });

  app.post('/api/device/tasks/:taskId/events', requireDevice, async (req, res) => {
    try {
      const body = req.body || {};
      const result = await ingestEvent({
        query, deviceId: req.device.id, taskId: req.params.taskId,
        eventId: body.event_id, type: body.type, data: body.data,
      });
      if (result.notFound) return res.status(404).json({ error: 'Task not found' });
      if (result.limited) return res.status(429).json({ error: result.error });
      if (!result.ok) return res.status(400).json({ error: result.error });
      return res.json({ accepted: true, duplicate: result.duplicate, status: result.status });
    } catch (error) { return fail(res, error)('event failed'); }
  });
}

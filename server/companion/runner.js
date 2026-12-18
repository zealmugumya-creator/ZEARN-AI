/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * ZEARN Windows companion: pulls tasks over HTTPS (outbound only) and runs ONLY read-only work.
 * Anything else is refused here, even if the server were to send it.
 */
import { randomUUID } from 'node:crypto';
import { redact } from './redact.js';
import { inspectProject } from './inspect.js';
import { runCommand as defaultRunCommand, scrubEnv } from './commandRunner.js';
import { runProject as defaultRunProject } from './projectRunner.js';
import { resolveApproved } from './scope.js';
import { checkCommand } from '../devices/commandPolicy.js';
import { computeActionHash } from '../devices/devicePolicy.js';
import { levelOf, LEVEL, validateParams } from '../phone/policy.js';

const SUPPORTED = new Set(['ping', 'project.inspect', 'command', 'project.run', 'phone.read', 'phone.action']);

export function createCompanion({ base, deviceId, getRefreshSecret, getApprovedFolders, getAllowCommands = async () => false, getAllowPhone = async () => false, getPhoneController = async () => null, runCommand = defaultRunCommand, runProject = defaultRunProject, fetchFn = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), log = console.log, inspect = inspectProject, waitSeconds = 20 }) {
  let token = null; let tokenAt = 0; let stopped = false; let revoked = false;
  const seen = new Set();
  const running = new Map(); // taskId -> AbortController
  const inflight = new Set(); // long-running command promises; polling for cancels continues while they run
  const MAX_CONCURRENT_COMMANDS = 1;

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

  async function executeCommand(task, ctl) {
    const fail = (error) => send(task.id, 'failed', { error });
    // Gate 1: the task must be exactly what the person approved (hash recomputed here, not trusted).
    if (task.action_hash !== computeActionHash({ deviceId, kind: task.kind, payload: task.payload })) return fail('The task does not match what was approved, so it was not run.');
    // Gate 2: this PC must have commands switched on locally.
    if (!(await getAllowCommands())) return fail('Commands are switched off on this PC. Run: node scripts/companion.mjs commands on');
    // Gate 3: local safety check, independent of the server.
    const check = checkCommand(task.payload?.command);
    if (check.blocked) return fail(check.reason);
    // Gate 4: folder scope, resolved on this PC.
    let cwd;
    try { cwd = await resolveApproved(task.payload?.cwd, await getApprovedFolders()); } catch (error) { return fail(error.message); }
    await send(task.id, 'started');
    const pending = [];
    let lastBeat = Date.now();
    const beat = setInterval(() => { if (Date.now() - lastBeat > 15_000) { lastBeat = Date.now(); pending.push(send(task.id, 'heartbeat').catch(() => {})); } }, 5000);
    let result;
    try {
      result = await runCommand({
        command: task.payload.command, cwd, timeoutSeconds: task.payload.timeout_seconds, signal: ctl.signal,
        onOutput: (chunk) => { lastBeat = Date.now(); pending.push(send(task.id, 'output', chunk).catch(() => {})); },
      });
    } finally { clearInterval(beat); }
    await Promise.all(pending);
    if (result.status === 'cancelled') return send(task.id, 'cancelled');
    if (result.status === 'timeout') return send(task.id, 'failed', { error: 'Stopped: it ran longer than its time limit.', exit_code: result.exitCode, duration_ms: result.durationMs });
    if (result.status === 'completed') return send(task.id, 'completed', { exit_code: 0, duration_ms: result.durationMs, summary: 'command finished' });
    return send(task.id, 'failed', { error: result.error || `Command exited with code ${result.exitCode}.`, exit_code: result.exitCode, duration_ms: result.durationMs });
  }

  // Run a ZEARN project on this PC. Same gates as a command (hash recomputed, local switch, approved folder),
  // plus: the files are fetched only for this approved task, and the commands are fixed (npm test / npm start).
  async function executeProject(task, ctl) {
    const fail = (error) => send(task.id, 'failed', { error });
    if (task.action_hash !== computeActionHash({ deviceId, kind: task.kind, payload: task.payload })) return fail('The task does not match what was approved, so it was not run.');
    if (!(await getAllowCommands())) return fail('Commands are switched off on this PC. Run: node scripts/companion.mjs commands on');
    let baseFolder;
    try {
      const approved = await getApprovedFolders();
      baseFolder = await resolveApproved(approved?.[0], approved);
    } catch (error) { return fail(error.message); }
    const mode = task.payload?.mode === 'start' ? 'start' : 'test';
    const got = await api('GET', `/api/device/tasks/${task.id}/project`, { auth: await ensureToken() });
    if (got.status !== 200 || !Array.isArray(got.body?.files)) return fail(`Could not fetch the project from ZEARN (${got.status}).`);
    await send(task.id, 'started');
    const pending = [];
    let lastBeat = Date.now();
    const beat = setInterval(() => { if (Date.now() - lastBeat > 15_000) { lastBeat = Date.now(); pending.push(send(task.id, 'heartbeat').catch(() => {})); } }, 5000);
    let result;
    try {
      result = await runProject({
        project: got.body.project, files: got.body.files, baseFolder, mode, signal: ctl.signal,
        timeoutSeconds: task.payload?.timeout_seconds,
        run: (o) => runCommand({ ...o, env: { ...scrubEnv(), ...(o.env || {}) } }),
        onOutput: (chunk) => { lastBeat = Date.now(); pending.push(send(task.id, 'output', chunk).catch(() => {})); },
      });
    } catch (error) { clearInterval(beat); await Promise.all(pending); return fail(redact(error?.message || 'could not run the project').slice(0, 300)); }
    finally { clearInterval(beat); }
    await Promise.all(pending);
    if (result.status === 'cancelled') return send(task.id, 'cancelled');
    if (result.status === 'completed') return send(task.id, 'completed', { exit_code: 0, summary: result.url ? `ran at ${result.url}` : 'tests passed', ...(result.url ? { result: { url: result.url } } : {}) });
    if (result.status === 'timeout') return mode === 'start' ? send(task.id, 'completed', { exit_code: 0, summary: 'time limit reached; the project was stopped' }) : fail('The tests ran longer than their time limit and were stopped.');
    return send(task.id, 'failed', { error: result.error || `It ended with exit code ${result.exitCode ?? '?'}.`, exit_code: result.exitCode ?? null });
  }

  // Phone actions (relayed). Same idea as commands: hash recomputed here, a local switch, the phone policy
  // re-checked locally, and only read/confirm-level actions. Dangerous actions are never run through this path.
  async function executePhone(task) {
    const fail = (error) => send(task.id, 'failed', { error });
    if (task.action_hash !== computeActionHash({ deviceId, kind: task.kind, payload: task.payload })) return fail('The task does not match what was approved, so it was not run.');
    if (!(await getAllowPhone())) return fail('Phone control is switched off on this PC. Run: node scripts/companion.mjs phone on');
    const action = task.payload?.action;
    const want = task.kind === 'phone.read' ? LEVEL.READ : LEVEL.CONFIRM;
    if (levelOf(action) !== want || action === 'screenshot') return fail(`"${String(action).slice(0, 30)}" cannot be run this way.`);
    const controller = await getPhoneController();
    if (!controller) return fail('No phone is set up on this PC. Run: node scripts/phone-helper-install.mjs --serial <address>');
    let params;
    try { params = validateParams(action, task.payload?.params || {}); } catch (error) { return fail(error.message); }
    await send(task.id, 'started');
    try {
      const result = await controller.execute(action, params, { approved: task.kind === 'phone.action' });
      await send(task.id, 'output', { stream: 'stdout', text: `${action}: ok` });
      return send(task.id, 'completed', { exit_code: 0, result, summary: `${action} done` });
    } catch (error) {
      return fail(redact(error?.message || 'phone action failed').slice(0, 300));
    }
  }

  async function execute(task) {
    const ctl = new AbortController(); running.set(task.id, ctl);
    try {
      const needsL3 = task.kind === 'command' || task.kind === 'phone.action' || task.kind === 'project.run';
      const allowed = SUPPORTED.has(task.kind) && (needsL3 ? Number(task.level) === 3 : Number(task.level) <= 1);
      if (!allowed) {
        await send(task.id, 'failed', { error: `This companion does not run "${task.kind}" at level ${task.level}. It was not run.` });
        return;
      }
      if (task.kind === 'command') { await executeCommand(task, ctl); return; }
      if (task.kind === 'project.run') { await executeProject(task, ctl); return; }
      if (task.kind === 'phone.read' || task.kind === 'phone.action') { await executePhone(task); return; }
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
    // While a command is running, keep polling (so Cancel works) but do not take on more work.
    const busy = inflight.size >= MAX_CONCURRENT_COMMANDS;
    const res = await api('GET', `/api/device/tasks/next?wait=${waitSeconds}${busy ? '&claim=0' : ''}`, { auth: await ensureToken() });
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
    if (task.kind === 'command' || task.kind === 'project.run') {
      const job = execute(task).catch((error) => log(`task ${task.id} crashed: ${error.message}`)).finally(() => inflight.delete(job));
      inflight.add(job);
    } else await execute(task);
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

  return { run, step, idle: () => Promise.all([...inflight]), stop: () => { stopped = true; for (const c of running.values()) c.abort(); }, get revoked() { return revoked; } };
}

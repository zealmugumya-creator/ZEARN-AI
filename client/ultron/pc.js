/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Ask ZEARN to act on your paired PC: parsing, a small client for the /api/devices endpoints, and honest
 * result summaries. Browser dependencies are injected so this is unit-tested in Node.
 *
 * Rules baked in:
 *  - Inspect and ping are read-only. Anything that runs a command becomes an APPROVAL REQUEST that the
 *    person must press Approve on, on screen. Speech can never approve a command: misheard words must not run code.
 *  - The result sentence is built only from what the PC reported. No report, no claim.
 */

const PC_WORDS = '(?:my )?(?:pc|computer|laptop|desktop|windows)';
const WIN_PATH = /([a-z]:\\[^\n"]*?)(?=\s+(?:on|in|for)\b|$)/i;

const FRIENDLY = [
  [/^(?:the )?(?:tests?|unit tests?)$/, 'npm test'],
  [/^(?:the )?build$/, 'npm run build'],
  [/^git status$/, 'git status'],
  [/^git log$/, 'git log --oneline -n 10'],
  [/^git diff$/, 'git diff --stat'],
  [/^(?:npm )?install(?: dependencies)?$/, 'npm install'],
  [/^node (?:--)?version$/, 'node --version'],
];

/** → null (not a PC command) | { error } | { action:'status'|'inspect'|'command', path?, command?, label } */
export function parsePcCommand(raw, { defaultFolder = '' } = {}) {
  const text = String(raw ?? '').trim().replace(/[.!?]+$/g, '');
  const t = text.toLowerCase();
  if (!t) return null;
  const mentionsPc = new RegExp(`\\b${PC_WORDS}\\b`, 'i').test(t);

  if (mentionsPc && /^(?:ping|is|are|check|status)\b.*\b(?:online|connected|awake|there|status|ping)\b|^ping\b/.test(t)) return { action: 'status', label: 'check your PC' };

  const win0 = text.match(WIN_PATH);
  const inspectVerb = /^(?:inspect|look at|scan|summari[sz]e|check)\b/.test(t);
  if (inspectVerb && (win0 || /\b(?:project|folder|repo|repository)\b/.test(t)) && (win0 || mentionsPc || /^inspect\b/.test(t))) {
    const path = win0 ? win0[1].trim() : defaultFolder;
    if (!path) return { error: 'Tell me which folder, for example: inspect C:\\dev\\ZEARN-AI on my PC. Or set a default folder in the PC panel.' };
    return { action: 'inspect', path, label: `inspect ${path}` };
  }

  const run = text.match(/^(?:run|execute)\s+(.+?)(?:\s+(?:on|in)\s+(?:my\s+)?(?:pc|computer|laptop|desktop|windows))?(?:\s+in\s+(.+))?$/i);
  if (run && (mentionsPc || /^(?:run|execute)\s+(?:the\s+)?(?:tests?|build|git\s)/i.test(text))) {
    let what = run[1].trim().replace(/^(?:the )?command\s+/i, '');
    const friendly = FRIENDLY.find(([re]) => re.test(what.toLowerCase()));
    const command = friendly ? friendly[1] : what;
    const win = (run[2] || '').match(WIN_PATH);
    const folder = win ? win[1].trim() : defaultFolder;
    if (!folder) return { error: 'Which folder should it run in? Set a default folder in the PC panel, or say: run npm test in C:\\dev\\ZEARN-AI.' };
    if (command.length > 400) return { error: 'That command is too long to take by voice. Type it on the Devices page.' };
    return { action: 'command', command, path: folder, label: `run "${command}" in ${folder}` };
  }
  return null;
}

const TERMINAL = new Set(['succeeded', 'failed', 'cancelled']);

export function createPcClient({ base, getHeaders = () => ({}), fetchFn = (...a) => fetch(...a), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), pollMs = 1500 } = {}) {
  async function api(method, path, body) {
    const res = await fetchFn(`${base}${path}`, {
      method, headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000),
    });
    let json = {}; try { json = await res.json(); } catch { /* empty */ }
    return { status: res.status, body: json };
  }
  async function pickDevice() {
    const r = await api('GET', '/api/devices');
    if (r.status === 404) throw new Error('Device support is not switched on for this ZEARN server.');
    if (r.status === 401) throw new Error('Sign in to ZEARN with your account first (guests cannot use devices).');
    if (r.status !== 200) throw new Error('Could not reach your devices right now.');
    const active = (r.body.devices || []).filter((d) => d.status === 'active');
    if (!active.length) throw new Error('No paired PC yet. Pair one on the Devices page.');
    return active.find((d) => d.online) || active[0];
  }
  async function request(device, kind, payload) {
    const r = await api('POST', `/api/devices/${device.id}/tasks`, { kind, payload });
    if (r.status === 403) {
      const msg = kind === 'command' ? 'Commands are not allowed for this PC yet. Press "Allow commands" on the Devices page.' : 'Reading files is not allowed for this PC yet. Press "Allow reading files" on the Devices page.';
      throw new Error(msg);
    }
    if (r.status !== 201) throw new Error(`Could not queue it (${r.body.error || r.status}).`);
    return { task: r.body.task, approvalRequired: r.body.approval_required === true, device };
  }
  async function watch(taskId, { timeoutMs = 120000, onUpdate = () => {} } = {}) {
    const deadline = Date.now() + timeoutMs; let after = ''; let text = '';
    for (;;) {
      const r = await api('GET', `/api/device-tasks/${taskId}${after ? `?after=${encodeURIComponent(after)}` : ''}`);
      if (r.status !== 200) throw new Error('Lost contact with the server.');
      for (const e of r.body.events || []) { after = e.id; if (e.type === 'output' && e.data?.text) text += `${e.data.text}\n`; }
      const task = r.body.task; onUpdate(task);
      if (TERMINAL.has(task.status)) return { task, output: text.trim() };
      if (Date.now() > deadline) return { task, output: text.trim(), timedOut: true };
      await sleep(pollMs);
    }
  }
  const approve = (task) => api('POST', `/api/device-tasks/${task.id}/approve`, { action_hash: task.action_hash });
  const reject = (taskId) => api('POST', `/api/device-tasks/${taskId}/reject`);
  async function listAwaiting() {
    const d = await api('GET', '/api/devices');
    if (d.status !== 200) return [];
    const out = [];
    for (const dev of (d.body.devices || []).filter((x) => x.status === 'active')) {
      const r = await api('GET', `/api/devices/${dev.id}/tasks?limit=50`);
      if (r.status === 200) out.push(...(r.body.tasks || []).filter((t) => t.status === 'awaiting_approval' && (t.kind === 'command' || t.kind === 'phone.action' || t.kind === 'project.run')));
    }
    return out;
  }
  return { pickDevice, request, watch, approve, reject, listAwaiting };
}

/** One honest sentence built only from what the PC reported. */
export function summarisePcResult(action, { task, output = '', timedOut = false }) {
  const short = (s, n) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')}…` : s);
  if (task.display_status === 'waiting_for_device' || (timedOut && ['pending', 'claimed'].includes(task.status))) return 'Your PC did not pick that up. It may be offline or asleep. The request is still queued.';
  if (timedOut) return 'It is still running on your PC. I will not call it done until the PC says so.';
  if (task.status === 'cancelled') return task.failure_reason === 'rejected_by_user' ? 'You rejected it, so nothing ran.' : 'It was cancelled, so it did not finish.';
  if (task.status === 'failed') {
    const why = task.failure_reason || task.result?.error || 'it failed';
    return `That failed on your PC: ${short(String(why), 160)}${output ? ` Output: ${short(output.replace(/\s+/g, ' '), 200)}` : ''}`;
  }
  if (task.status === 'succeeded') {
    if (action === 'status') return 'Your PC is online and answered.';
    if (action === 'inspect') return `Inspected. ${short(output.replace(/\s+/g, ' '), 300)} The full listing is on screen.`;
    const code = task.result?.exit_code;
    return `Finished${code === 0 ? ' with exit code 0' : ''}. ${output ? short(output.replace(/\s+/g, ' '), 300) : 'No output.'}`;
  }
  return `Current status: ${task.display_status || task.status}.`;
}

/**
 * Phone through ZEARN. Same interface as createPhoneClient (run / approve / deny / status), so the voice
 * session works unchanged, but the request travels browser -> ZEARN -> your PC's companion -> phone, so the
 * browser never has to reach 127.0.0.1 (the thing Chrome keeps blocking).
 * Only read and confirm-level actions go this way; dangerous ones and screenshots need the local helper.
 */
export const RELAY_READ = new Set(['battery', 'device_info', 'foreground']);
export const RELAY_CONFIRM = new Set(['notifications', 'tap', 'swipe', 'key', 'type_text', 'open_app', 'dial']);
export const canRelay = (action) => RELAY_READ.has(action) || RELAY_CONFIRM.has(action);

export function createPhoneRelayClient({ pc }) {
  const waiting = new Map(); // id -> task
  const resultOf = (res) => {
    const { task } = res;
    if (task.status === 'succeeded') return task.result?.result || {};
    const why = task.failure_reason || task.result?.error || (res.timedOut ? 'the PC did not answer in time (is the companion running, with "phone on"?)' : task.status);
    throw new Error(`Your PC could not do that: ${String(why).slice(0, 160)}`);
  };
  return {
    async status() { const d = await pc.pickDevice(); return { ok: true, serial: `${d.name} (via ZEARN)` }; },
    async run(action, params = {}) {
      if (!canRelay(action)) throw new Error(`"${action}" cannot go through ZEARN. Use the direct helper for it.`);
      const device = await pc.pickDevice();
      const kind = RELAY_READ.has(action) ? 'phone.read' : 'phone.action';
      const made = await pc.request(device, kind, { action, params });
      if (made.approvalRequired) {
        const id = `relay:${made.task.id}`; waiting.set(id, made.task);
        return { needsApproval: true, id, description: made.task.approval_summary || action, expiresInMs: 10 * 60 * 1000 };
      }
      return { ok: true, result: resultOf(await pc.watch(made.task.id, { timeoutMs: 40000 })) };
    },
    async approve(id) {
      const task = waiting.get(id); if (!task) throw new Error('That approval is unknown or already used.');
      waiting.delete(id);
      const r = await pc.approve(task);
      if (r.status !== 200) throw new Error('The approval was refused (it may have expired, or phone control was switched off).');
      return { ok: true, result: resultOf(await pc.watch(task.id, { timeoutMs: 40000 })) };
    },
    async deny(id) { const task = waiting.get(id); waiting.delete(id); if (task) await pc.reject(task.id); return { ok: Boolean(task) }; },
  };
}

/** Picks relay or the direct helper per action. Dangerous actions and screenshots always use the direct helper. */
export function createPhoneRouter({ relay, direct, getMode = () => 'relay' }) {
  const pick = (action) => (getMode() === 'relay' && canRelay(action) ? relay : direct);
  const byId = (id) => (String(id).startsWith('relay:') ? relay : direct);
  return {
    status: () => (getMode() === 'relay' ? relay.status() : direct.status()),
    run: (action, params) => pick(action).run(action, params),
    approve: (id) => byId(id).approve(id),
    deny: (id) => byId(id).deny(id),
  };
}

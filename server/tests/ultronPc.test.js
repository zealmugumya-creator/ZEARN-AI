/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePcCommand, createPcClient, summarisePcResult, createPhoneRelayClient, createPhoneRouter, canRelay } from '../../client/ultron/pc.js';
import { classifyIntent, createVoiceSession } from '../../client/ultron/voice.js';

const F = 'C:\\dev\\ZEARN-AI';

test('PC commands parse: status, inspect, run (friendly names), with explicit or default folder', () => {
  assert.equal(parsePcCommand('is my pc online').action, 'status');
  assert.equal(parsePcCommand('ping my computer').action, 'status');
  assert.deepEqual(parsePcCommand(`inspect ${F} on my pc`), { action: 'inspect', path: F, label: `inspect ${F}` });
  assert.equal(parsePcCommand('inspect my project', { defaultFolder: F }).path, F);
  assert.match(parsePcCommand('inspect my project').error, /which folder/);
  const tests = parsePcCommand('run the tests on my pc', { defaultFolder: F });
  assert.equal(tests.action, 'command'); assert.equal(tests.command, 'npm test'); assert.equal(tests.path, F);
  assert.equal(parsePcCommand(`run git status in ${F}`).command, 'git status');
  assert.equal(parsePcCommand('run node version on my laptop', { defaultFolder: F }).command, 'node --version');
  assert.match(parsePcCommand('run the tests on my pc').error, /folder/);
});

test('ordinary talk is not a PC command', () => {
  for (const s of ['check my computer science homework', 'what is a pc', 'run for president', 'build a react app', 'open the window', 'inspect the evidence', 'is the shop online']) {
    const r = parsePcCommand(s, { defaultFolder: F });
    assert.ok(r === null || (s === 'inspect the evidence' && r.action === 'inspect'), `${s} -> ${JSON.stringify(r)}`);
  }
  assert.equal(classifyIntent('run the tests on my pc', { defaultFolder: F }).intent, 'pc');
  assert.equal(classifyIntent('open whatsapp on my phone').intent, 'phone');
});

function fakeApi(handlers) {
  const calls = [];
  const fetchFn = async (url, init) => {
    const u = new URL(url); const key = `${init.method} ${u.pathname}`; calls.push({ key, body: init.body && JSON.parse(init.body) });
    const h = handlers[key]; if (!h) return { status: 404, json: async () => ({}) };
    const r = typeof h === 'function' ? h() : h; return { status: r.status ?? 200, json: async () => r.body };
  };
  return { fetchFn, calls };
}
const DEV = { id: 'd1', name: 'HP', status: 'active', online: true };

test('PC client: picks the online device, queues a command as an approval request, reports permission errors plainly', async () => {
  const api = fakeApi({
    'GET /api/devices': { body: { devices: [{ ...DEV, id: 'x', online: false }, DEV] } },
    'POST /api/devices/d1/tasks': { status: 201, body: { task: { id: 't1', action_hash: 'h' }, approval_required: true } },
  });
  const c = createPcClient({ base: 'http://x', fetchFn: api.fetchFn });
  assert.equal((await c.pickDevice()).id, 'd1');
  const made = await c.request(DEV, 'command', { command: 'npm test', cwd: F });
  assert.equal(made.approvalRequired, true);
  assert.deepEqual(api.calls.at(-1).body, { kind: 'command', payload: { command: 'npm test', cwd: F } });
  const denied = createPcClient({ base: 'http://x', fetchFn: fakeApi({ 'POST /api/devices/d1/tasks': { status: 403, body: { error: 'capability_not_granted' } } }).fetchFn });
  await assert.rejects(() => denied.request(DEV, 'command', {}), /Allow commands/);
  await assert.rejects(() => createPcClient({ base: 'http://x', fetchFn: fakeApi({ 'GET /api/devices': { status: 401, body: {} } }).fetchFn }).pickDevice(), /Sign in/);
  await assert.rejects(() => createPcClient({ base: 'http://x', fetchFn: fakeApi({ 'GET /api/devices': { body: { devices: [] } } }).fetchFn }).pickDevice(), /No paired PC/);
});

test('result summaries are built only from what the PC reported', () => {
  assert.match(summarisePcResult('status', { task: { status: 'succeeded' } }), /online/);
  assert.match(summarisePcResult('command', { task: { status: 'succeeded', result: { exit_code: 0 } }, output: 'all good' }), /exit code 0.*all good/);
  assert.match(summarisePcResult('command', { task: { status: 'failed', failure_reason: 'Command exited with code 1.' }, output: 'boom' }), /failed.*code 1.*boom/);
  assert.match(summarisePcResult('command', { task: { status: 'cancelled', failure_reason: 'rejected_by_user' } }), /rejected/);
  assert.match(summarisePcResult('command', { task: { status: 'pending', display_status: 'waiting_for_device' }, timedOut: true }), /offline|did not pick/);
  assert.match(summarisePcResult('command', { task: { status: 'running' }, timedOut: true }), /still running/);
});

function session(extra) {
  const said = []; const spoken = [];
  const s = createVoiceSession({
    recognition: {}, synth: { speak: (u) => spoken.push(u.text), cancel() {} }, makeUtterance: (text) => ({ text }),
    send: async () => 'chat reply', runBrain: async () => 'x', onTranscript: (w, t) => said.push(`${w}: ${t}`), ...extra,
  });
  s.start(); return { s, said };
}

test('voice: a spoken command becomes an approval request, never runs, and "confirm" cannot approve it', async () => {
  const api = fakeApi({
    'GET /api/devices': { body: { devices: [DEV] } },
    'POST /api/devices/d1/tasks': { status: 201, body: { task: { id: 't1', action_hash: 'h' }, approval_required: true } },
    'GET /api/device-tasks/t1': { body: { task: { id: 't1', status: 'awaiting_approval' }, events: [] } },
  });
  let approvalShown = 0;
  const pc = createPcClient({ base: 'http://x', fetchFn: api.fetchFn, sleep: async () => { throw new Error('stop'); } });
  const { s, said } = session({ pc, getDefaultFolder: () => F, onPcApproval: () => { approvalShown++; } });
  await s.handleFinal('zearn run the tests on my pc');
  assert.equal(approvalShown, 1);
  assert.ok(said.some((l) => /Approve in the PC panel/.test(l)), said.join('|'));
  await s.handleFinal('zearn confirm');
  assert.ok(!api.calls.some((c) => /approve/.test(c.key)), 'speech never approves a command');
});

test('voice: ping reports from the PC, and a missing pairing is explained', async () => {
  const api = fakeApi({
    'GET /api/devices': { body: { devices: [DEV] } },
    'POST /api/devices/d1/tasks': { status: 201, body: { task: { id: 't2' }, approval_required: false } },
    'GET /api/device-tasks/t2': { body: { task: { id: 't2', status: 'succeeded' }, events: [{ id: 1, type: 'output', data: { text: 'pong' } }] } },
  });
  const { s, said } = session({ pc: createPcClient({ base: 'http://x', fetchFn: api.fetchFn }) });
  await s.handleFinal('zearn is my pc online');
  assert.ok(said.some((l) => /Your PC is online and answered/.test(l)), said.join('|'));
  const none = session({ pc: createPcClient({ base: 'http://x', fetchFn: fakeApi({ 'GET /api/devices': { body: { devices: [] } } }).fetchFn }) });
  await none.s.handleFinal('zearn is my pc online');
  assert.ok(none.said.some((l) => /No paired PC/.test(l)));
});

test('HUD wiring: PC panel uses textContent only and approvals need a button', async () => {
  const { readFileSync } = await import('node:fs');
  const hud = readFileSync(new URL('../../client/ultron/hud.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../../client/ultron.html', import.meta.url), 'utf8');
  assert.ok(!/innerHTML/.test(hud));
  assert.match(html, /id="pcapprovals"/); assert.match(html, /id="ask"/);
  assert.match(hud, /pc\.approve\(t\)/);
});

test('phone relay client: reads return results, taps return an approval request, approve runs, failures are explained', async () => {
  const calls = [];
  const pc = {
    pickDevice: async () => ({ id: 'd1', name: 'HP', online: true }),
    request: async (dev, kind, payload) => { calls.push({ kind, payload }); return kind === 'phone.read'
      ? { task: { id: 'r1' }, approvalRequired: false } : { task: { id: 'a1', action_hash: 'h', approval_summary: 'Tap the screen at (1, 2)' }, approvalRequired: true }; },
    watch: async (id) => ({ task: id === 'r1' ? { status: 'succeeded', result: { result: { level: 80, charging: true } } } : { status: 'failed', failure_reason: 'phone is locked' } }),
    approve: async () => ({ status: 200 }), reject: async () => ({ status: 200 }),
  };
  const relay = createPhoneRelayClient({ pc });
  assert.deepEqual((await relay.run('battery')).result, { level: 80, charging: true });
  const ask = await relay.run('tap', { x: 1, y: 2 });
  assert.equal(ask.needsApproval, true); assert.match(ask.id, /^relay:/); assert.match(ask.description, /Tap the screen/);
  assert.deepEqual(calls.map((c) => c.kind), ['phone.read', 'phone.action']);
  await assert.rejects(() => relay.approve(ask.id), /phone is locked/);
  await assert.rejects(() => relay.approve(ask.id), /unknown or already used/);
  await assert.rejects(() => relay.run('send_sms', {}), /cannot go through ZEARN/);
  assert.equal(canRelay('screenshot'), false); assert.equal(canRelay('call'), false); assert.equal(canRelay('battery'), true);
});

test('phone router: relay for relayable actions, direct for screenshots and dangerous ones, ids route back', async () => {
  const log = [];
  const mk = (name) => ({ status: async () => name, run: async (a) => { log.push(`${name}:${a}`); return {}; }, approve: async (id) => { log.push(`${name}:approve:${id}`); return {}; }, deny: async () => ({}) });
  const r = createPhoneRouter({ relay: mk('relay'), direct: mk('direct'), getMode: () => 'relay' });
  await r.run('battery'); await r.run('screenshot'); await r.run('call'); await r.approve('relay:x'); await r.approve('abc');
  assert.deepEqual(log, ['relay:battery', 'direct:screenshot', 'direct:call', 'relay:approve:relay:x', 'direct:approve:abc']);
  const d = createPhoneRouter({ relay: mk('relay'), direct: mk('direct'), getMode: () => 'direct' });
  log.length = 0; await d.run('battery'); assert.deepEqual(log, ['direct:battery']);
});

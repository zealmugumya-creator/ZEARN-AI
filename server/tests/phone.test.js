/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import http from 'node:http';
import assert from 'node:assert/strict';
import { createAdbClient } from '../phone/adbClient.js';
import { createController, parseBattery, parseForeground, encodeInputText } from '../phone/controller.js';
import { createApprovals } from '../phone/approvals.js';
import { PassThrough } from 'node:stream';
import { createConsoleConfirm } from '../phone/consoleConfirm.js';
import { createHelperServer } from '../phone/helper.js';
import { levelOf, validateParams, isSensitivePackage, PolicyError } from '../phone/policy.js';

const SERIAL = '192.168.1.6:44289';
function fakeAdb({ focus = 'com.whatsapp/com.whatsapp.Main' } = {}) {
  const calls = [];
  const runner = async (file, args, opts) => {
    calls.push({ file, args, opts });
    const joined = args.join(' ');
    if (joined.includes('dumpsys battery')) return 'level: 61\n temperature: 341\n AC powered: false\n USB powered: true\n';
    if (joined.includes('dumpsys window')) return `  mCurrentFocus=Window{abc u0 ${focus}}\n`;
    if (joined.includes('getprop ro.product.model')) return 'SM-S908U\n';
    if (joined.includes('getprop ro.build.version.release')) return '14\n';
    if (joined.includes('screencap')) return Buffer.from([137, 80, 78, 71]);
    if (joined.includes('dumpsys notification')) return 'NotificationRecord(0x1 pkg=com.whatsapp user=0)\nNotificationRecord(0x2 pkg=com.mtn.momo user=0)\n';
    return '';
  };
  return { adb: createAdbClient({ serial: SERIAL, runner }), calls };
}

test('policy levels are as designed', () => {
  assert.equal(levelOf('battery'), 'read');
  assert.equal(levelOf('tap'), 'confirm');
  for (const a of ['shell', 'install', 'uninstall', 'send_sms', 'call', 'reboot', 'factory_reset']) assert.equal(levelOf(a), 'dangerous', a);
  for (const a of ['delete', 'push', 'nonsense']) assert.equal(levelOf(a), 'blocked', a);
});

test('policy validates parameters strictly', () => {
  assert.deepEqual(validateParams('tap', { x: 10, y: 20 }), { x: 10, y: 20 });
  assert.throws(() => validateParams('tap', { x: -1, y: 2 }), PolicyError);
  assert.throws(() => validateParams('tap', { x: '1; rm -rf', y: 2 }), PolicyError);
  assert.throws(() => validateParams('type_text', { text: 'hi; reboot' }), PolicyError);
  assert.throws(() => validateParams('type_text', { text: 'a`id`' }), PolicyError);
  assert.throws(() => validateParams('open_app', { package: 'com.x; reboot' }), PolicyError);
  assert.throws(() => validateParams('open_app', { package: 'com.mtn.momo' }), PolicyError);
  assert.throws(() => validateParams('key', { key: 'POWER' }), PolicyError);
  assert.throws(() => validateParams('dial', { number: '077; id' }), PolicyError);
  assert.equal(validateParams('key', { key: 'home' }).key, 'HOME');
  assert.ok(isSensitivePackage('com.stanbic.bank'));
  assert.ok(!isSensitivePackage('com.whatsapp'));
});

test('adb client needs a safe serial and always targets it', async () => {
  assert.throws(() => createAdbClient({ serial: 'x; calc' }));
  const { adb, calls } = fakeAdb();
  await adb.shell(['getprop', 'ro.product.model']);
  assert.deepEqual(calls[0].args.slice(0, 3), ['-s', SERIAL, 'shell']);
});

test('parsers read battery and foreground app', () => {
  assert.deepEqual(parseBattery('level: 61\n temperature: 341\n USB powered: true'), { level: 61, temperatureC: 34.1, charging: true });
  assert.equal(parseForeground('mCurrentFocus=Window{a u0 com.whatsapp/com.whatsapp.Main}'), 'com.whatsapp');
  assert.equal(encodeInputText('hello world'), 'hello%sworld');
});

test('read actions run, confirm actions refuse without approval', async () => {
  const { adb } = fakeAdb(); const c = createController({ adb });
  assert.equal((await c.execute('battery', {})).level, 61);
  assert.deepEqual(await c.execute('device_info', {}), { model: 'SM-S908U', android: '14' });
  const shot = await c.execute('screenshot', {});
  assert.equal(shot.mime, 'image/png');
  await assert.rejects(() => c.execute('tap', { x: 1, y: 2 }), /needs approval/);
  await assert.rejects(() => c.execute('shell', { command: 'id' }, { approved: true }), /switched off/);
  await assert.rejects(() => c.execute('delete', {}), /not allowed/);
});

test('approved actions run with safe arguments; sensitive foreground app blocks input', async () => {
  const ok = fakeAdb(); const c = createController({ adb: ok.adb });
  await c.execute('type_text', { text: 'hello there' }, { approved: true });
  const last = ok.calls.at(-1).args;
  assert.deepEqual(last.slice(-3), ['input', 'text', 'hello%sthere']);
  const bad = fakeAdb({ focus: 'com.mtn.momo/com.mtn.Main' });
  const c2 = createController({ adb: bad.adb });
  await assert.rejects(() => c2.execute('tap', { x: 5, y: 5 }, { approved: true }), /blocked/);
  assert.ok(!bad.calls.some((x) => x.args.includes('tap')));
});

test('notifications return counts and hide sensitive packages', async () => {
  const { adb } = fakeAdb(); const c = createController({ adb });
  const r = await c.execute('notifications', {}, { approved: true });
  assert.equal(r.count, 2);
  assert.deepEqual(r.packages, ['com.whatsapp']);
});

test('audit log never contains typed text', async () => {
  const { adb } = fakeAdb(); const entries = [];
  const c = createController({ adb, audit: async (e) => entries.push(e) });
  await c.execute('type_text', { text: 'secret words' }, { approved: true });
  assert.ok(!JSON.stringify(entries).includes('secret'));
  assert.match(entries.at(-1).summary, /12 characters/);
});

test('approvals are single use and expire', () => {
  let t = 0; const a = createApprovals({ ttlMs: 1000, now: () => t });
  const { id } = a.request('tap', { x: 1, y: 2 }, 'x');
  assert.equal(a.take(id).action, 'tap');
  assert.equal(a.take(id), null);
  const { id: id2 } = a.request('tap', { x: 1, y: 2 }, 'x'); t = 2000;
  assert.equal(a.take(id2), null);
});

async function withServer(fn, opts = {}) {
  const { adb, calls } = fakeAdb();
  const server = createHelperServer({ adb, token: 'a'.repeat(32), audit: async () => {}, origins: ['https://zearn.example'], ...opts });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base, calls); } finally { await new Promise((r) => server.close(r)); }
}
const H = { Authorization: `Bearer ${'a'.repeat(32)}`, 'Content-Type': 'application/json' };
// fetch() drops the Origin and Host headers, so use raw http for header-sensitive checks.
const raw = (base, { method = 'GET', path = '/status', headers = {} } = {}) => new Promise((resolve, reject) => {
  const u = new URL(base);
  const r = http.request({ host: u.hostname, port: u.port, method, path, headers }, (res) => {
    res.resume(); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers }));
  });
  r.on('error', reject); r.end();
});
const post = (base, path, body, headers = H) => fetch(base + path, { method: 'POST', headers, body: JSON.stringify(body) });

test('server requires the token', async () => {
  await withServer(async (base) => {
    assert.equal((await fetch(base + '/status')).status, 401);
    assert.equal((await fetch(base + '/status', { headers: { Authorization: 'Bearer wrong' } })).status, 401);
    assert.equal((await fetch(base + '/status', { headers: H })).status, 200);
  });
});

test('server: read runs, confirm needs approval then runs once, blocked is refused', async () => {
  await withServer(async (base, calls) => {
    const b = await (await post(base, '/action', { action: 'battery' })).json();
    assert.equal(b.result.level, 61);
    const r = await post(base, '/action', { action: 'tap', params: { x: 3, y: 4 } });
    assert.equal(r.status, 202);
    const { id } = await r.json();
    assert.ok(!calls.some((c) => c.args.includes('tap')), 'must not tap before approval');
    assert.equal((await post(base, '/approve', { id })).status, 200);
    assert.ok(calls.some((c) => c.args.includes('tap')));
    assert.equal((await post(base, '/approve', { id })).status, 404, 'approval is single use');
    assert.equal((await post(base, '/action', { action: 'shell', params: { command: 'id' } })).status, 403, 'dangerous is off by default');
    assert.equal((await post(base, '/action', { action: 'delete', params: {} })).status, 403);
    assert.equal((await post(base, '/action', { action: 'tap', params: { x: 'bad' } })).status, 400);
    const d = await (await post(base, '/action', { action: 'key', params: { key: 'HOME' } })).json();
    assert.equal((await post(base, '/deny', { id: d.id })).status, 200);
    assert.equal((await post(base, '/approve', { id: d.id })).status, 404);
  });
});

test('server rejects foreign hosts and origins', async () => {
  await withServer(async (base) => {
    const port = new URL(base).port;
    assert.equal((await raw(base, { headers: { ...H, Host: `evil.example:${port}` } })).status, 403);
    assert.equal((await raw(base, { headers: { ...H, Origin: 'https://evil.example' } })).status, 403);
    const ok = await raw(base, { headers: { ...H, Origin: 'https://zearn.example' } });
    assert.equal(ok.status, 200);
    assert.equal(ok.headers['access-control-allow-origin'], 'https://zearn.example');
    const pre = await raw(base, { method: 'OPTIONS', path: '/action', headers: { Origin: 'https://zearn.example' } });
    assert.equal(pre.status, 204);
    assert.equal(pre.headers['access-control-allow-private-network'], 'true');
    const badPre = await raw(base, { method: 'OPTIONS', path: '/action', headers: { Origin: 'https://evil.example' } });
    assert.equal(badPre.status, 403);
  });
});

test('dangerous validation: emergency numbers, protected packages, redirected shell commands', () => {
  assert.throws(() => validateParams('call', { number: '999' }), PolicyError);
  assert.throws(() => validateParams('send_sms', { number: '112', text: 'hi' }), PolicyError);
  assert.throws(() => validateParams('send_sms', { number: '+256700000000', text: 'a"; reboot' }), PolicyError);
  assert.throws(() => validateParams('uninstall', { package: 'com.android.settings' }), PolicyError);
  assert.throws(() => validateParams('uninstall', { package: 'com.samsung.android.dialer' }), PolicyError);
  assert.throws(() => validateParams('shell', { command: 'reboot' }), PolicyError);
  assert.throws(() => validateParams('shell', { command: 'pm install /sdcard/x.apk' }), PolicyError);
  assert.throws(() => validateParams('shell', { command: 'ls\nid' }), PolicyError);
  assert.throws(() => validateParams('install', { apk: 'notes.txt' }), PolicyError);
  assert.equal(validateParams('shell', { command: 'ls /sdcard' }).command, 'ls /sdcard');
});

async function dangerServer(answer, fn) {
  const { adb, calls } = fakeAdb(); const asked = []; const entries = [];
  const server = createHelperServer({ adb, token: 'a'.repeat(32), audit: async (e) => entries.push(e), dangerousEnabled: true,
    consoleConfirm: async (d) => { asked.push(d); return answer; }, readApk: async () => Buffer.from('apk') });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try { await fn(`http://127.0.0.1:${server.address().port}`, calls, asked, entries); } finally { await new Promise((r) => server.close(r)); }
}

test('dangerous actions run only after the console says yes, and show the exact action', async () => {
  await dangerServer(true, async (base, calls, asked, entries) => {
    const r = await post(base, '/action', { action: 'call', params: { number: '+256700000000' } });
    assert.equal(r.status, 200);
    assert.ok(calls.some((c) => c.args.join(' ').includes('android.intent.action.CALL')));
    assert.match(asked[0], /PLACE A CALL to \+256700000000/);
    const s = await post(base, '/action', { action: 'send_sms', params: { number: '+256700000000', text: 'hello there' } });
    assert.equal(s.status, 200);
    assert.match(asked[1], /hello there/, 'owner sees the full message');
    assert.ok(!JSON.stringify(entries).includes('hello there'), 'but the log does not keep it');
    assert.equal((await post(base, '/action', { action: 'install', params: { apk: '/tmp/app.apk' } })).status, 200);
    assert.match(asked[2], /sha256 [0-9a-f]{16}/);
    assert.equal((await post(base, '/action', { action: 'reboot' })).status, 200);
    assert.equal((await post(base, '/action', { action: 'shell', params: { command: 'ls /sdcard' } })).status, 200);
  });
});

test('dangerous actions do nothing when the console refuses', async () => {
  await dangerServer(false, async (base, calls) => {
    const before = calls.length;
    for (const [action, params] of [['call', { number: '+256700000000' }], ['reboot', {}], ['shell', { command: 'ls' }], ['uninstall', { package: 'com.example.app' }]]) {
      assert.equal((await post(base, '/action', { action, params })).status, 403, action);
    }
    assert.equal(calls.length, before, 'nothing was sent to the phone');
  });
});

test('console confirm: right code approves, empty or wrong refuses, stray lines are ignored, timeout refuses', async () => {
  const input = new PassThrough(); const output = new PassThrough();
  const confirm = createConsoleConfirm({ input, output, timeoutMs: 200, makeCode: () => '4242' });
  input.write('\n'); // stray Enter before any prompt must not affect the next prompt
  let p = confirm('first'); input.write('4242\n'); assert.equal(await p, true);
  p = confirm('second'); input.write('\n'); assert.equal(await p, false);
  p = confirm('third'); input.write('1111\n'); assert.equal(await p, false);
  p = confirm('fourth'); assert.equal(await p, false); // times out
  p = confirm('fifth'); input.write('4242\n'); assert.equal(await p, true); // still works after all of that
  confirm.close();
});

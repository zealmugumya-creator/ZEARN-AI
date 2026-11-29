/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { levelOf, LEVEL, validateParams, describe, isSensitivePackage, PolicyError } from './policy.js';

export function parseBattery(text) {
  const num = (k) => { const m = new RegExp(`^\\s*${k}:\\s*(-?\\d+)`, 'm').exec(text); return m ? Number(m[1]) : null; };
  const charging = /(AC|USB|Wireless) powered: true/.test(text);
  return { level: num('level'), temperatureC: num('temperature') === null ? null : num('temperature') / 10, charging };
}

export function parseForeground(text) {
  const m = /([A-Za-z][\w]*(?:\.[A-Za-z][\w]*)+)\/[\w.$]+/.exec(text);
  return m ? m[1] : null;
}

// Text for `input text`: spaces must be %s. Characters were already limited by policy.
export const encodeInputText = (t) => t.replace(/ /g, '%s');

export function createController({ adb, audit = async () => {}, readApk = readFile, dangerousEnabled = false }) {
  async function foregroundPackage() {
    const out = await adb.shell(['dumpsys', 'window', 'windows']);
    const line = String(out).split('\n').find((l) => /mCurrentFocus|mFocusedApp/.test(l)) || '';
    return parseForeground(line);
  }

  // Taps and typing are refused while a money or password app is in front.
  async function assertSafeForeground() {
    const pkg = await foregroundPackage();
    if (isSensitivePackage(pkg)) throw new PolicyError(`blocked: ${pkg} is in the foreground`);
  }

  async function run(action, p) {
    switch (action) {
      case 'battery': return parseBattery(String(await adb.shell(['dumpsys', 'battery'])));
      case 'device_info': {
        const model = String(await adb.shell(['getprop', 'ro.product.model'])).trim();
        const android = String(await adb.shell(['getprop', 'ro.build.version.release'])).trim();
        return { model, android };
      }
      case 'foreground': return { package: await foregroundPackage() };
      case 'screenshot': {
        const png = await adb.screencap();
        return { mime: 'image/png', bytes: png.length, base64: Buffer.from(png).toString('base64') };
      }
      case 'notifications': {
        const out = String(await adb.shell(['dumpsys', 'notification', '--noredact']));
        const items = [...out.matchAll(/NotificationRecord\([^)]*pkg=([\w.]+)/g)].map((m) => m[1]);
        return { count: items.length, packages: [...new Set(items)].filter((x) => !isSensitivePackage(x)) };
      }
      case 'tap': await assertSafeForeground(); await adb.shell(['input', 'tap', String(p.x), String(p.y)]); return { done: true };
      case 'swipe':
        await assertSafeForeground();
        await adb.shell(['input', 'swipe', ...[p.x1, p.y1, p.x2, p.y2, p.duration].map(String)]); return { done: true };
      case 'key': await adb.shell(['input', 'keyevent', `KEYCODE_${p.key}`]); return { done: true };
      case 'type_text': await assertSafeForeground(); await adb.shell(['input', 'text', encodeInputText(p.text)]); return { done: true };
      case 'open_app':
        await adb.shell(['monkey', '-p', p.package, '-c', 'android.intent.category.LAUNCHER', '1']); return { done: true };
      case 'dial':
        await adb.shell(['am', 'start', '-a', 'android.intent.action.DIAL', '-d', `tel:${p.number}`]); return { done: true };
      case 'send_sms':
        // Opens the messaging app with the recipient and text filled in; a following approved tap on Send completes it.
        await adb.shell(['am', 'start', '-a', 'android.intent.action.SENDTO', '-d', `sms:${p.number}`, '--es', 'sms_body', `'${p.text}'`]);
        return { composed: true, note: 'Message is filled in. Confirm the Send button position with a screenshot, then tap it.' };
      case 'call':
        await adb.shell(['am', 'start', '-a', 'android.intent.action.CALL', '-d', `tel:${p.number}`]); return { dialed: true };
      case 'install': await adb.install(p.apk); return { installed: true };
      case 'uninstall': {
        const out = String(await adb.shell(['pm', 'uninstall', p.package]));
        return { uninstalled: /Success/i.test(out), output: out.trim().slice(0, 200) };
      }
      case 'shell': return { output: String(await adb.shell([p.command])).slice(0, 8000) };
      case 'reboot': await adb.shell(['reboot']); return { rebooting: true };
      case 'factory_reset': await adb.shell(['am', 'start', '-a', 'android.settings.PRIVACY_SETTINGS']); return { opened: 'settings' };
      default: throw new PolicyError(`action "${action}" is not allowed`);
    }
  }

  // For installs, fingerprint the file so the approval prompt shows exactly what will be installed.
  async function prepare(action, p) {
    if (action !== 'install') return p;
    if (!isAbsolute(p.apk)) throw new PolicyError('apk must be a full path');
    return { ...p, sha256: createHash('sha256').update(await readApk(p.apk)).digest('hex').slice(0, 16) };
  }

  return {
    // Validates, applies the level rule, runs. For "confirm" actions the caller must pass approved=true,
    // which only the approval flow in helper.js sets.
    prepare,
    async execute(action, params, { approved = false } = {}) {
      const level = levelOf(action);
      if (level === LEVEL.BLOCKED) {
        await audit({ action, outcome: 'blocked' });
        throw new PolicyError(`action "${action}" is not allowed through the phone helper`);
      }
      const p = validateParams(action, params);
      if (level === LEVEL.DANGEROUS && !dangerousEnabled) throw new PolicyError('dangerous actions are switched off; start the helper with ZEARN_PHONE_DANGEROUS=true');
      if (level !== LEVEL.READ && !approved) throw new PolicyError('this action needs approval first');
      // Audit: typed text and commands are logged only as length, recipients are logged, bodies never.
      const meta = { action, level, summary: action === 'shell' ? `shell command (${p.command.length} chars)` : action === 'send_sms' ? `SMS to ${p.number} (${p.text.length} chars)` : describe(action, p) };
      try {
        const result = await run(action, p);
        await audit({ ...meta, outcome: 'ok' });
        return result;
      } catch (e) {
        await audit({ ...meta, outcome: 'error', error: String(e.message).slice(0, 200) });
        throw e;
      }
    },
  };
}

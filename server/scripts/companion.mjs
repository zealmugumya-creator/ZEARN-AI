/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * ZEARN Windows companion.
 *   node scripts/companion.mjs pair <baseUrl> <CODE> [device name]
 *   node scripts/companion.mjs folders add <folder> | list | remove <folder>
 *   node scripts/companion.mjs commands on | off   (off by default)
 *   node scripts/companion.mjs phone on | off      (off by default; needs the phone helper installed)
 *   node scripts/companion.mjs orb                 (opens the small ZEARN orb window)
 *   node scripts/companion.mjs run
 *   node scripts/companion.mjs status
 */
import { hostname } from 'node:os';
import path from 'node:path';
import { loadState, saveState, defaultStatePath } from '../companion/state.js';
import { protectSecret, unprotectSecret } from '../companion/secretStore.js';
import { spawn } from 'node:child_process';
import { createCompanion } from '../companion/runner.js';
import { findBrowser, orbArgs, ORB_URL } from '../companion/orbLauncher.js';
import { createAdbClient } from '../phone/adbClient.js';
import { createController } from '../phone/controller.js';
import { readConfigFile, resolveHelperSettings } from '../phone/config.js';

const [, , cmd, ...args] = process.argv;
const state = await loadState();

async function pair() {
  const [base, code, name = `${hostname()} (Windows)`] = args;
  if (!/^https:\/\/[^\s/]+$/.test(base || '') && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base || '')) throw new Error('Base URL must be your https:// ZEARN server (e.g. https://zearn-backend.onrender.com).');
  if (!code) throw new Error('Usage: pair <baseUrl> <CODE> [device name]');
  const res = await fetch(`${base}/api/device/pair`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, name, platform: 'windows', app_version: 'companion-0.1' }) });
  const body = await res.json().catch(() => ({}));
  if (res.status !== 201) throw new Error(`Pairing failed (${res.status}): ${body.error || 'unknown'}`);
  await saveState({ ...state, base, device_id: body.device_id, refresh_secret: await protectSecret(body.refresh_secret), folders: state.folders || [] });
  console.log(`Paired as device ${body.device_id}. Credentials saved (protected) in ${defaultStatePath()}.`);
  console.log('Next: approve a folder, e.g.  node scripts/companion.mjs folders add C:\\dev\\ZEARN-AI');
}

async function folders() {
  const [sub, folder] = args;
  const list = state.folders || [];
  if (sub === 'add' && folder) { const p = path.resolve(folder); await saveState({ ...state, folders: [...new Set([...list, p])] }); console.log(`Approved: ${p}`); }
  else if (sub === 'remove' && folder) { const p = path.resolve(folder); await saveState({ ...state, folders: list.filter((f) => f !== p) }); console.log(`Removed: ${p}`); }
  else if (sub === 'list') console.log(list.length ? list.join('\n') : '(no approved folders)');
  else throw new Error('Usage: folders add <folder> | list | remove <folder>');
}

async function commands() {
  const [sub] = args;
  if (sub === 'on') { await saveState({ ...state, allow_commands: true }); console.log('Commands are ON. ZEARN can run a command here only after you approve it in ZEARN, and only inside approved folders.'); }
  else if (sub === 'off') { await saveState({ ...state, allow_commands: false }); console.log('Commands are OFF. This PC will refuse every command.'); }
  else console.log(`Commands are ${state.allow_commands ? 'ON' : 'OFF'}. Use: commands on | off`);
}

async function orb() {
  const url = args[0] || ORB_URL; const browser = findBrowser();
  if (!browser) { console.log(`Could not find Edge or Chrome. Open this address yourself: ${url}`); return; }
  spawn(browser, orbArgs(url), { detached: true, stdio: 'ignore' }).unref();
  console.log('The ZEARN orb window is opening. Sign in there once if asked. It stays beside your work; it cannot float above other windows.');
}

async function phoneSwitch() {
  const [sub] = args;
  if (sub === 'on') { await saveState({ ...state, allow_phone: true }); console.log('Phone control via ZEARN is ON: read-only checks, and actions you approve in ZEARN. SMS, calls, installs and shell never go through ZEARN; they stay on the local helper.'); }
  else if (sub === 'off') { await saveState({ ...state, allow_phone: false }); console.log('Phone control via ZEARN is OFF.'); }
  else console.log(`Phone control via ZEARN is ${state.allow_phone ? 'ON' : 'OFF'}. Use: phone on | off`);
}

async function phoneController() {
  const settings = resolveHelperSettings(await readConfigFile(), process.env);
  if (!settings.serial) return null;
  return createController({ adb: createAdbClient({ serial: settings.serial, adbPath: settings.adbPath }), dangerousEnabled: false });
}

async function run() {
  if (!state.device_id) throw new Error('Not paired. Run: pair <baseUrl> <CODE>');
  const companion = createCompanion({
    base: state.base, deviceId: state.device_id,
    getRefreshSecret: () => unprotectSecret(state.refresh_secret),
    getApprovedFolders: async () => (await loadState()).folders || [],
    getAllowCommands: async () => (await loadState()).allow_commands === true,
    getAllowPhone: async () => (await loadState()).allow_phone === true,
    getPhoneController: phoneController,
  });
  process.on('SIGINT', () => { companion.stop(); process.exit(0); });
  console.log(`ZEARN companion running for ${state.base}. ${state.allow_commands ? 'Commands are ON (each one needs your approval in ZEARN).' : 'Read-only: commands are off.'} Ctrl+C to stop.`);
  const result = await companion.run();
  process.exit(result.revoked ? 3 : 0);
}

try {
  if (cmd === 'pair') await pair();
  else if (cmd === 'folders') await folders();
  else if (cmd === 'commands') await commands();
  else if (cmd === 'phone') await phoneSwitch();
  else if (cmd === 'orb') await orb();
  else if (cmd === 'run') await run();
  else if (cmd === 'status') console.log(JSON.stringify({ paired: Boolean(state.device_id), base: state.base, device_id: state.device_id, folders: state.folders || [], commands: state.allow_commands === true, phone: state.allow_phone === true }, null, 2));
  else { console.log('usage: pair <baseUrl> <CODE> [name] | folders add|list|remove | commands on|off | phone on|off | orb | run | status'); process.exit(2); }
} catch (e) { console.error(e.message); process.exit(1); }

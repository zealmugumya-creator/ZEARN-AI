/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

// Run on YOUR PC (not on Render):  set ZEARN_PHONE_SERIAL=192.168.1.6:44289  then  node scripts/phone-helper.mjs
import { randomBytes } from 'node:crypto';
import { appendFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { createAdbClient } from '../phone/adbClient.js';
import { createHelperServer } from '../phone/helper.js';
import { createConsoleConfirm } from '../phone/consoleConfirm.js';
import { createStdioConfirm } from '../phone/stdioConfirm.js';
import { readConfigFile, resolveHelperSettings } from '../phone/config.js';

const settings = resolveHelperSettings(await readConfigFile(), process.env);

const serial = settings.serial;
if (!serial) { console.error('Set ZEARN_PHONE_SERIAL (or run: node scripts/phone-helper-install.mjs --serial <address>)'); process.exit(2); }

const port = settings.port;
const savedToken = Boolean(settings.token);
const token = settings.token || randomBytes(24).toString('hex');
const origins = settings.origins;
const logFile = process.env.ZEARN_PHONE_LOG || join(homedir(), '.zearn', 'phone-audit.jsonl');

// The audit log records what ran and when, never typed text or screen contents.
const audit = async (entry) => {
  try {
    await mkdir(dirname(logFile), { recursive: true });
    await appendFile(logFile, JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n');
  } catch { /* logging must never break a command */ }
};

const dangerousEnabled = settings.dangerous;

// Hidden inside the desktop app: approvals are native Windows dialogs (stdio). Standalone: typed code in this console.
const consoleConfirm = process.env.ZEARN_PHONE_CONFIRM === 'stdio' ? createStdioConfirm() : createConsoleConfirm();

const adb = createAdbClient({ serial, adbPath: settings.adbPath });
createHelperServer({ adb, token, audit, origins, dangerousEnabled, consoleConfirm }).listen(port, '127.0.0.1', () => {
  console.log(`ZEARN phone helper listening on http://127.0.0.1:${port} for ${serial}`);
  if (!savedToken) console.log(`Helper token (paste into the HUD, keep it private): ${token}`);
  else console.log('Using your saved helper token (shown once by the installer).');
  console.log(dangerousEnabled ? 'DANGEROUS actions are ON (SMS, calls, install, uninstall, shell, reboot): each one needs your approval (typed code here, or a Windows dialog when run inside the ZEARN app).' : 'Dangerous actions are OFF. Start with ZEARN_PHONE_DANGEROUS=true to enable them.');
  console.log(`Audit log: ${logFile}`);
});

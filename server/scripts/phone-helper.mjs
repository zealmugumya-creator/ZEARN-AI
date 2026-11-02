/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

// Run on YOUR PC (not on Render):  set ZEARN_PHONE_SERIAL=192.168.1.6:44289  then  node scripts/phone-helper.mjs
import { randomBytes, randomInt } from 'node:crypto';
import { createInterface } from 'node:readline';
import { appendFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { createAdbClient } from '../phone/adbClient.js';
import { createHelperServer } from '../phone/helper.js';

const serial = process.env.ZEARN_PHONE_SERIAL;
if (!serial) { console.error('Set ZEARN_PHONE_SERIAL to your phone address, e.g. 192.168.1.6:44289'); process.exit(2); }

const port = Number(process.env.ZEARN_PHONE_PORT || 8765);
const token = process.env.ZEARN_PHONE_TOKEN || randomBytes(24).toString('hex');
const origins = (process.env.ZEARN_PHONE_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
const logFile = process.env.ZEARN_PHONE_LOG || join(homedir(), '.zearn', 'phone-audit.jsonl');

// The audit log records what ran and when, never typed text or screen contents.
const audit = async (entry) => {
  try {
    await mkdir(dirname(logFile), { recursive: true });
    await appendFile(logFile, JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n');
  } catch { /* logging must never break a command */ }
};

const dangerousEnabled = process.env.ZEARN_PHONE_DANGEROUS === 'true';

// Shows the exact action and asks for a fresh 4-digit code typed on this console. Times out as "no".
const consoleConfirm = (description) => new Promise((resolve) => {
  const code = String(randomInt(1000, 10000));
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  console.log(`\n=== APPROVAL NEEDED ===\n${description}\nType ${code} and press Enter to allow, or just press Enter to refuse (60s).`);
  const timer = setTimeout(() => { rl.close(); resolve(false); }, 60000);
  rl.question('> ', (answer) => { clearTimeout(timer); rl.close(); resolve(answer.trim() === code); });
});

const adb = createAdbClient({ serial, adbPath: process.env.ZEARN_ADB_PATH || 'adb' });
createHelperServer({ adb, token, audit, origins, dangerousEnabled, consoleConfirm }).listen(port, '127.0.0.1', () => {
  console.log(`ZEARN phone helper listening on http://127.0.0.1:${port} for ${serial}`);
  if (!process.env.ZEARN_PHONE_TOKEN) console.log(`Helper token (paste into the HUD, keep it private): ${token}`);
  console.log(dangerousEnabled ? 'DANGEROUS actions are ON (SMS, calls, install, uninstall, shell, reboot): each one needs a code typed here.' : 'Dangerous actions are OFF. Start with ZEARN_PHONE_DANGEROUS=true to enable them.');
  console.log(`Audit log: ${logFile}`);
});

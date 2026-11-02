/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Saved helper settings (~/.zearn/phone-helper.json) so the helper can start
 * on its own with the same token every time. Environment variables win.
 */
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export const defaultConfigPath = () => join(homedir(), '.zearn', 'phone-helper.json');

export async function readConfigFile(file = defaultConfigPath()) {
  try {
    const parsed = JSON.parse(await readFile(file, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}

export async function writeConfigFile(config, file = defaultConfigPath()) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(config, null, 2), { encoding: 'utf8', mode: 0o600 });
}

export function newToken() { return randomBytes(24).toString('hex'); }

/** Merge saved settings with env (env wins). Never invents a token: callers decide. */
export function resolveHelperSettings(saved = {}, env = process.env) {
  const list = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
  return {
    serial: env.ZEARN_PHONE_SERIAL || saved.serial || '',
    port: Number(env.ZEARN_PHONE_PORT || saved.port || 8765),
    token: env.ZEARN_PHONE_TOKEN || saved.token || '',
    origins: env.ZEARN_PHONE_ORIGINS ? list(env.ZEARN_PHONE_ORIGINS) : (Array.isArray(saved.origins) ? saved.origins : []),
    dangerous: env.ZEARN_PHONE_DANGEROUS ? env.ZEARN_PHONE_DANGEROUS === 'true' : saved.dangerous === true,
    adbPath: env.ZEARN_ADB_PATH || saved.adbPath || 'adb',
  };
}

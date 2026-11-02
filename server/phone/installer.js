/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Pure helpers for the Windows start-at-login installer.
 */
import { join } from 'node:path';

export const LAUNCHER_NAME = 'ZEARN Phone Helper.cmd';

export function startupFolder(env = process.env) {
  if (!env.APPDATA) throw new Error('APPDATA is not set; the installer only supports Windows.');
  return join(env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup');
}

const safe = (v) => /^[^"%&|<>^\r\n]*$/.test(v);

/** A visible console window is required so dangerous actions can be approved by typing the code. */
export function buildLauncher({ nodePath, scriptPath, workDir }) {
  for (const v of [nodePath, scriptPath, workDir]) if (!v || !safe(v)) throw new Error('Unsafe or empty path for the launcher.');
  return ['@echo off', 'title ZEARN Phone Helper', `cd /d "${workDir}"`, `"${nodePath}" "${scriptPath}"`, 'echo.', 'echo Helper stopped. Press any key to close.', 'pause >nul', ''].join('\r\n');
}

export function parseArgs(argv) {
  const out = { origins: [], dangerous: undefined, uninstall: false, rotate: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--serial') out.serial = argv[++i];
    else if (a === '--origin') out.origins.push(argv[++i]);
    else if (a === '--dangerous') out.dangerous = true;
    else if (a === '--no-dangerous') out.dangerous = false;
    else if (a === '--uninstall') out.uninstall = true;
    else if (a === '--rotate-token') out.rotate = true;
    else throw new Error(`Unknown option: ${a}`);
  }
  for (const o of out.origins) if (!/^https:\/\/[A-Za-z0-9.-]+(:\d+)?$/.test(o || '')) throw new Error('--origin must look like https://your-site.pages.dev');
  return out;
}

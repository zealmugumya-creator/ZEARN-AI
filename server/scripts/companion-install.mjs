/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Windows: start the ZEARN companion when you log in.   node scripts/companion-install.mjs [--uninstall]
 * Pair first (node scripts/companion.mjs pair ...). The window stays visible so you can see what it is doing.
 */
import { rm, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startupFolder } from '../phone/installer.js';
import { loadState } from '../companion/state.js';

const here = dirname(fileURLToPath(import.meta.url));
const launcher = join(startupFolder(), 'ZEARN Companion.cmd');
if (process.argv.includes('--uninstall')) { await rm(launcher, { force: true }); console.log('Removed the start-at-login entry.'); process.exit(0); }
if (!(await loadState()).device_id) { console.error('Not paired yet. Run: node scripts/companion.mjs pair <baseUrl> <CODE>'); process.exit(2); }
const safe = (v) => /^[^"%&|<>^\r\n]+$/.test(v);
const [node, script, work] = [process.execPath, resolve(here, 'companion.mjs'), resolve(here, '..')];
if (![node, script, work].every(safe)) { console.error('Unsafe characters in a path; move the project to a simpler folder.'); process.exit(2); }
await mkdir(dirname(launcher), { recursive: true });
await writeFile(launcher, ['@echo off', 'title ZEARN Companion', `cd /d "${work}"`, `"${node}" "${script}" run`, 'echo.', 'echo Companion stopped. Press any key to close.', 'pause >nul', ''].join('\r\n'), 'utf8');
console.log('Installed. The companion will open in a window at every login:', launcher);

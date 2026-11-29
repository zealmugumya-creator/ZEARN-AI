/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Windows: make the phone helper start when you log in, with a token that stays the same.
 *   node scripts/phone-helper-install.mjs --serial <phone address> --origin https://zearn-frontend.pages.dev [--dangerous]
 *   node scripts/phone-helper-install.mjs --uninstall
 */
import { rm, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readConfigFile, writeConfigFile, newToken, defaultConfigPath } from '../phone/config.js';
import { LAUNCHER_NAME, startupFolder, buildLauncher, parseArgs } from '../phone/installer.js';

const here = dirname(fileURLToPath(import.meta.url));
const args = parseArgs(process.argv.slice(2));
const launcher = join(startupFolder(), LAUNCHER_NAME);

if (args.uninstall) {
  await rm(launcher, { force: true });
  console.log('Removed the start-at-login entry. Your saved settings remain in', defaultConfigPath());
  process.exit(0);
}

const saved = await readConfigFile();
const config = {
  ...saved,
  serial: args.serial || saved.serial,
  origins: args.origins.length ? args.origins : (saved.origins || []),
  dangerous: args.dangerous ?? saved.dangerous ?? false,
  token: args.rotate || !saved.token ? newToken() : saved.token,
};
if (!config.serial) { console.error('Give your phone address: --serial <address>'); process.exit(2); }
await writeConfigFile(config);

await mkdir(dirname(launcher), { recursive: true });
await writeFile(launcher, buildLauncher({ nodePath: process.execPath, scriptPath: resolve(here, 'phone-helper.mjs'), workDir: resolve(here, '..') }), 'utf8');

console.log('Installed. The helper will open in a console window each time you log in.');
console.log('Startup entry:', launcher);
console.log('Settings file:', defaultConfigPath());
console.log('Dangerous actions:', config.dangerous ? 'ON (code typed in that window)' : 'OFF');
console.log(`Your helper token (paste into the TALK/HUD phone box once, keep private): ${config.token}`);
console.log('Note: wireless-debugging addresses can change; if the phone stops responding, re-run with the new --serial.');

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export const defaultStatePath = () => join(homedir(), '.zearn', 'companion.json');

export async function loadState(file = defaultStatePath()) {
  try { const s = JSON.parse(await readFile(file, 'utf8')); return s && typeof s === 'object' ? s : {}; } catch { return {}; }
}
export async function saveState(state, file = defaultStatePath()) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
}

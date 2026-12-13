/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Folder scope enforced ON THE PC. The server's scope field is advisory only.
 */
import { realpath } from 'node:fs/promises';
import path from 'node:path';

const fold = (p) => (process.platform === 'win32' ? p.toLowerCase() : p);

export async function resolveApproved(requested, approvedFolders) {
  if (typeof requested !== 'string' || !requested.trim() || requested.includes('\0')) throw new Error('A folder path is required.');
  if (!Array.isArray(approvedFolders) || approvedFolders.length === 0) {
    throw new Error('No folders are approved on this PC yet. Run: node scripts/companion.mjs folders add <folder>');
  }
  let real;
  try { real = await realpath(path.resolve(requested)); } catch { throw new Error('That folder does not exist on this PC.'); }
  for (const folder of approvedFolders) {
    let root;
    try { root = await realpath(path.resolve(folder)); } catch { continue; }
    const rel = path.relative(fold(root), fold(real));
    if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) return real;
  }
  throw new Error('That folder is outside the folders approved on this PC.');
}

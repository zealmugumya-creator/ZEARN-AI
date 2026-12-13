/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * On Windows the refresh secret is protected with DPAPI (readable only by this Windows user).
 * Elsewhere it is stored with 0600 permissions (documented weaker fallback).
 */
import { execFile } from 'node:child_process';

function ps(script, input) {
  return new Promise((resolve, reject) => {
    const child = execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, timeout: 15_000 }, (e, out) => (e ? reject(e) : resolve(String(out).trim())));
    child.stdin.end(input);
  });
}

export async function protectSecret(secret, { platform = process.platform, run = ps } = {}) {
  if (platform !== 'win32') return `plain:${Buffer.from(secret).toString('base64')}`;
  const blob = await run('$s = [Console]::In.ReadToEnd().Trim(); ConvertTo-SecureString $s -AsPlainText -Force | ConvertFrom-SecureString', secret);
  return `dpapi:${blob}`;
}

export async function unprotectSecret(stored, { platform = process.platform, run = ps } = {}) {
  if (typeof stored !== 'string') throw new Error('No stored secret.');
  if (stored.startsWith('plain:')) return Buffer.from(stored.slice(6), 'base64').toString('utf8');
  if (stored.startsWith('dpapi:')) {
    if (platform !== 'win32') throw new Error('This secret was protected by Windows and can only be read on that PC and user.');
    return run('$b = [Console]::In.ReadToEnd().Trim(); $s = ConvertTo-SecureString $b; [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))', stored.slice(6));
  }
  throw new Error('Unrecognised secret format.');
}

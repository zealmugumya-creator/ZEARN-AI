/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { execFile } from 'node:child_process';
import { validSerial } from './policy.js';

const DEFAULT_TIMEOUT_MS = 15000;

// Real runner: no shell is involved, so arguments cannot be re-interpreted by cmd/bash on the PC.
export function execRunner(file, args, { timeout = DEFAULT_TIMEOUT_MS, binary = false } = {}) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { timeout, maxBuffer: 32 * 1024 * 1024, encoding: binary ? 'buffer' : 'utf8', windowsHide: true },
      (err, stdout, stderr) => {
        if (err) { err.stderr = String(stderr || ''); return reject(err); }
        resolve(stdout);
      });
  });
}

export function createAdbClient({ serial, adbPath = 'adb', runner = execRunner } = {}) {
  if (!validSerial(serial)) throw new Error('A valid phone serial (like 192.168.1.6:44289) is required');
  const base = ['-s', serial];
  return {
    serial,
    // Arguments after "shell" are joined and re-parsed by the phone's shell, so callers must only pass validated values.
    shell: (args, opts) => runner(adbPath, [...base, 'shell', ...args], opts),
    screencap: () => runner(adbPath, [...base, 'exec-out', 'screencap', '-p'], { binary: true, timeout: 20000 }),
    install: (apk) => runner(adbPath, [...base, 'install', apk], { timeout: 120000 }),
    state: () => runner(adbPath, [...base, 'get-state']),
  };
}

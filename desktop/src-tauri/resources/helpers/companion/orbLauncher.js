/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Opens the ZEARN orb as a small app-style browser window (Edge or Chrome app mode). No always-on-top:
 * a browser window cannot do that; the honest alternative is a window you keep beside your work.
 */
import { existsSync } from 'node:fs';

export const ORB_URL = 'https://zearn-frontend.pages.dev/orb.html';

export function candidateBrowsers(env = process.env, platform = process.platform) {
  if (platform !== 'win32') return ['/usr/bin/microsoft-edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  const roots = [env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA].filter(Boolean);
  const rel = ['Microsoft\\Edge\\Application\\msedge.exe', 'Google\\Chrome\\Application\\chrome.exe'];
  return rel.flatMap((r) => roots.map((root) => `${root}\\${r}`));
}
export const findBrowser = ({ exists = existsSync, env = process.env, platform = process.platform } = {}) => candidateBrowsers(env, platform).find((p) => exists(p)) || null;

export function orbArgs(url = ORB_URL) {
  if (!/^https:\/\/[^\s]+$/.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) throw new Error('The orb URL must be https.');
  return [`--app=${url}`, '--window-size=400,640', '--window-position=40,40'];
}

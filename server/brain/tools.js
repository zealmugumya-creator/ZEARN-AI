/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN brain: tool schemas, path validation and command policy.
 *
 * SECURITY MODEL: the sandbox is the security boundary, not this file. The command policy below is a
 * second line of defence that catches obviously destructive or exfiltrating commands and routes
 * risky ones to a human approval step. A string blocklist alone is bypassable and must never be
 * relied on without an isolated sandbox.
 */
import { posix } from 'node:path';

export const TOOL_NAMES = Object.freeze(['read_file', 'write_file', 'list_files', 'run_command']);
export const WORKSPACE = '/workspace';
export const MAX_FILE_BYTES = 512 * 1024;

export const TOOL_DEFINITIONS = Object.freeze([
  { name: 'read_file', description: 'Read a file from the project.', args: { path: 'string' } },
  { name: 'write_file', description: 'Create or overwrite a file (parent directories are created).', args: { path: 'string', content: 'string' } },
  { name: 'list_files', description: 'List project files (max depth 3).', args: { path: 'string?' } },
  { name: 'run_command', description: 'Run a shell command in the sandbox (install, build, test, lint).', args: { command: 'string', timeout_s: 'number?' } },
]);

/** Returns a normalised relative path inside the workspace, or throws. */
export function safeRelativePath(input) {
  if (typeof input !== 'string' || !input.trim()) throw new Error('A path is required.');
  if (input.includes('\0')) throw new Error('Path contains a NUL byte.');
  if (!/^[\w.\-@+/\\ ]+$/.test(input)) throw new Error('Path contains unsupported characters.');
  const normal = posix.normalize(input.replace(/\\/g, '/'));
  if (normal.startsWith('/') || /^[a-zA-Z]:/.test(normal)) throw new Error('Absolute paths are not allowed.');
  if (normal === '..' || normal.startsWith('../') || normal.includes('/../')) throw new Error('Path escapes the project workspace.');
  const rel = normal === '.' ? '.' : normal.replace(/^\.\//, '');
  const segments = rel.split('/');
  if (segments.some(s => s === '.git' || s === 'node_modules')) throw new Error('Path targets a protected directory.');
  if (/(^|\/)\.env(\.|$)/.test(rel) && !/\.env\.example$/.test(rel)) throw new Error('Writing real environment files is not allowed; use .env.example.');
  return rel;
}

const BLOCKED = [
  [/\brm\s+(-[a-z]*[rf][a-z]*\s+)+(\/|~|\$HOME|\*)(\s|$)/i, 'recursive delete of root/home'],
  [/\bmkfs(\.|\s)/i, 'filesystem format'],
  [/\bdd\s+[^|;]*\bof=\/dev\//i, 'raw device write'],
  [/:\s*\(\s*\)\s*\{\s*:\s*\|\s*:/, 'fork bomb'],
  [/\b(shutdown|reboot|halt|poweroff)\b/i, 'machine power control'],
  [/\b(curl|wget)\b[^|;&]*\|\s*(sudo\s+)?(ba|z)?sh\b/i, 'pipe remote script into a shell'],
  [/\b(printenv|env)\b\s*($|[|;&>])/i, 'environment dump'],
  [/\bcat\s+[^|;&]*(\.env\b|id_rsa|\/etc\/shadow|\.aws\/credentials)/i, 'secret file read'],
  [/\bchmod\s+-R\s+0?777\s+\//i, 'world-writable root'],
];

const NEEDS_APPROVAL = [
  [/\brm\s+-[a-z]*r/i, 'recursive delete'],
  [/\bgit\s+(push|reset\s+--hard|clean\s+-[a-z]*f)/i, 'git history/remote change'],
  [/\b(npm|yarn|pnpm)\s+publish\b/i, 'package publish'],
  [/\b(vercel|netlify|wrangler|render|railway|flyctl|firebase)\b[^|;&]*\b(deploy|publish)\b/i, 'production deploy'],
  [/\b(drop\s+(table|database)|truncate\s+table)\b/i, 'destructive database statement'],
  [/\bsudo\b/i, 'privilege escalation'],
];

/** → { decision: 'allow'|'approve'|'block', reason } */
export function classifyCommand(command) {
  if (typeof command !== 'string' || !command.trim()) return { decision: 'block', reason: 'empty command' };
  if (command.length > 2000) return { decision: 'block', reason: 'command too long' };
  for (const [re, reason] of BLOCKED) if (re.test(command)) return { decision: 'block', reason };
  for (const [re, reason] of NEEDS_APPROVAL) if (re.test(command)) return { decision: 'approve', reason };
  return { decision: 'allow', reason: '' };
}

/** What kind of check does this command represent? Used by the verifier. */
export function commandKind(command) {
  const c = String(command);
  if (/\b(npm|yarn|pnpm)\s+(i|install|ci|add)\b|\bpip3?\s+install\b/.test(c)) return 'install';
  if (/\b(npm|yarn|pnpm)\s+(run\s+)?test\b|\b(vitest|jest|mocha|pytest|node\s+--test|go\s+test|cargo\s+test)\b/.test(c)) return 'test';
  if (/\b(npm|yarn|pnpm)\s+(run\s+)?build\b|\b(tsc|vite\s+build|next\s+build|webpack|cargo\s+build|go\s+build)\b/.test(c)) return 'build';
  if (/\b(eslint|prettier\s+--check|ruff|flake8|(npm|yarn|pnpm)\s+(run\s+)?lint)\b/.test(c)) return 'lint';
  return 'other';
}

export function validateStepArguments(tool, args) {
  const a = args && typeof args === 'object' ? args : {};
  switch (tool) {
    case 'read_file': return { path: safeRelativePath(a.path) };
    case 'write_file': {
      if (typeof a.content !== 'string') throw new Error('write_file requires string content.');
      if (Buffer.byteLength(a.content) > MAX_FILE_BYTES) throw new Error('File exceeds the size limit.');
      return { path: safeRelativePath(a.path), content: a.content };
    }
    case 'list_files': return { path: a.path ? safeRelativePath(a.path) : '.' };
    case 'run_command': {
      if (typeof a.command !== 'string') throw new Error('run_command requires a command string.');
      const t = Number(a.timeout_s);
      return { command: a.command, timeout_s: Number.isFinite(t) && t > 0 ? Math.min(Math.floor(t), 600) : undefined };
    }
    default: throw new Error(`Unknown tool: ${tool}`);
  }
}

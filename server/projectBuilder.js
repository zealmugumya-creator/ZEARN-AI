/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Validate model-produced project files without executing their contents.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const execFileAsync = promisify(execFile);
const MAX_FILES = 100;
const MAX_FILE_BYTES = 512 * 1024;
const MAX_TOTAL_BYTES = 5 * 1024 * 1024;
const BLOCKED_SEGMENTS = new Set(['.git', 'node_modules']);

export function normalizeProjectPath(input) {
  if (typeof input !== 'string' || !input.trim() || input.length > 240 || input.includes('\0')) {
    throw new Error('Project file path is missing or too long');
  }
  const normalized = input.trim().replaceAll('\\', '/');
  if (normalized.startsWith('/') || /^[a-z]:/i.test(normalized) || normalized.includes(':')) {
    throw new Error(`Unsafe absolute or special project path: ${input}`);
  }
  const parts = normalized.split('/');
  if (parts.some(part => !part || part === '.' || part === '..' || BLOCKED_SEGMENTS.has(part.toLowerCase()))) {
    throw new Error(`Unsafe project path segment: ${input}`);
  }
  const basename = parts.at(-1).toLowerCase();
  if (basename.startsWith('.env') && !['.env.example', '.env.sample', '.env.template'].includes(basename)) {
    throw new Error('Refusing to package a live environment/secrets file');
  }
  if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(basename)) {
    throw new Error(`Reserved device filename is not portable: ${input}`);
  }
  return parts.join('/');
}

export function parseProjectFiles(output) {
  const source = String(output || '');
  const markers = [...source.matchAll(/^###\s+FILE:\s*(.+?)\s*$/gm)];
  if (!markers.length) throw new Error('The builder did not return any files in the required ### FILE: path format');
  if (markers.length > MAX_FILES) throw new Error(`Project exceeds the ${MAX_FILES}-file limit`);

  const files = [];
  const seen = new Set();
  for (let i = 0; i < markers.length; i++) {
    const marker = markers[i];
    const end = markers[i + 1]?.index ?? source.length;
    const section = source.slice(marker.index + marker[0].length, end);
    const fence = section.match(/^\s*(`{3,})[^\r\n]*\r?\n/);
    if (!fence) throw new Error(`Missing a fenced file body for ${marker[1]}`);
    const bodyStart = fence[0].length;
    const fenceToken = fence[1];
    const closePattern = new RegExp(`(?:^|\\r?\\n)[ \\t]{0,3}${fenceToken}[ \\t]*(?:\\r?\\n|$)`, 'gm');
    const close = [...section.slice(bodyStart).matchAll(closePattern)].at(-1);
    if (!close) throw new Error(`Missing closing code fence for ${marker[1]}`);
    const content = section.slice(bodyStart, bodyStart + close.index).replace(/\r?\n$/, '');
    const filePath = normalizeProjectPath(marker[1]);
    if (seen.has(filePath.toLowerCase())) throw new Error(`Duplicate project file: ${filePath}`);
    seen.add(filePath.toLowerCase());
    files.push({ path: filePath, content });
  }
  return normalizeProjectFiles(files);
}

export function normalizeProjectFiles(files) {
  if (!Array.isArray(files) || files.length < 1 || files.length > MAX_FILES) {
    throw new Error(`Project must contain between 1 and ${MAX_FILES} files`);
  }
  let totalBytes = 0;
  const seen = new Set();
  return files.map(file => {
    const filePath = normalizeProjectPath(file?.path);
    const content = file?.content;
    if (typeof content !== 'string' || content.includes('\0')) throw new Error(`Invalid text content for ${filePath}`);
    if (/(?:sk-[A-Za-z0-9]{24,}|gh[pousr]_[A-Za-z0-9]{24,}|AKIA[0-9A-Z]{16}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/.test(content)) {
      throw new Error(`Potential hard-coded credential detected in ${filePath}; use environment variables instead`);
    }
    const bytes = Buffer.byteLength(content, 'utf8');
    if (bytes > MAX_FILE_BYTES) throw new Error(`Project file exceeds 512 KB: ${filePath}`);
    totalBytes += bytes;
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error('Project exceeds the 5 MB total size limit');
    if (seen.has(filePath.toLowerCase())) throw new Error(`Duplicate project file: ${filePath}`);
    seen.add(filePath.toLowerCase());
    return { path: filePath, content };
  });
}

/** Add a factual Zearn manifest; explicitly mark tests as unexecuted. */
export function addProjectManifest({ files, name, description = '', stack = [] }) {
  const normalized = normalizeProjectFiles(files).filter((file) => file.path.toLowerCase() !== 'zearn_project.json');
  const byPath = new Map(normalized.map((file) => [file.path.toLowerCase(), file]));
  let packageJson = {};
  try {
    const candidate = JSON.parse(byPath.get('package.json')?.content || '{}');
    if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) packageJson = candidate;
  } catch {}
  const scriptEntries = Object.entries(packageJson.scripts || {})
    .filter(([key, value]) => /^[a-z0-9:_-]{1,40}$/i.test(key) && typeof value === 'string' && value.length <= 160)
    .slice(0, 20);
  const dependencies = [packageJson.dependencies, packageJson.devDependencies]
    .filter((entries) => entries && typeof entries === 'object' && !Array.isArray(entries))
    .flatMap((entries) => Object.keys(entries)).filter((name, index, all) => all.indexOf(name) === index).slice(0, 100);
  const entryPoints = [packageJson.main, 'index.html', 'src/index.js', 'src/main.js']
    .filter((file, index, all) => typeof file === 'string' && byPath.has(file.toLowerCase()) && all.indexOf(file) === index);
  const manifest = {
    name: String(name || packageJson.name || 'zearn-project').slice(0, 100),
    version: typeof packageJson.version === 'string' ? packageJson.version.slice(0, 40) : '1.0.0',
    description: String(description || '').slice(0, 500),
    created_by: 'Zearn',
    stack: [...new Set([...(Array.isArray(stack) ? stack : []), packageJson.type].filter((value) => typeof value === 'string' && value.trim()).map((value) => value.trim().slice(0, 80)))].slice(0, 12),
    entry_points: entryPoints,
    commands: Object.fromEntries(scriptEntries),
    dependencies,
    tests: { command: typeof packageJson.scripts?.test === 'string' ? 'npm test' : null, status: 'not_run' },
    deployment: { status: 'not_configured' },
    generated_at: new Date().toISOString(),
    zearn_version: process.env.npm_package_version || '4.0.0',
  };
  return normalizeProjectFiles([...normalized, { path: 'ZEARN_PROJECT.json', content: JSON.stringify(manifest, null, 2) }]);
}

/** Parse JSON and JavaScript-family files; never run project code or install deps. */
export async function validateProjectFiles(files) {
  const normalized = normalizeProjectFiles(files);
  const issues = [];
  const byPath = new Map(normalized.map(file => [file.path.toLowerCase(), file]));
  if (!byPath.has('readme.md')) issues.push('Project is missing a root README.md with setup and usage instructions');
  if (!normalized.some(file => /(?:^|\/)(?:test|tests|__tests__)\/|\.(?:test|spec)\.[^.]+$/i.test(file.path))) {
    issues.push('Project is missing meaningful automated tests');
  }
  const packageFile = byPath.get('package.json');
  if (packageFile) {
    try {
      const manifest = JSON.parse(packageFile.content);
      if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw new Error('root must be an object');
    } catch (error) {
      issues.push(`package.json is invalid JSON: ${error.message}`);
    }
  }
  for (const file of normalized) {
    if (file.path.toLowerCase().endsWith('.json') && file.path.toLowerCase() !== 'package.json') {
      try { JSON.parse(file.content); } catch (error) { issues.push(`${file.path} is invalid JSON: ${error.message}`); }
    }
  }

  if (issues.length) return { ok: false, files: normalized, issues, checked: ['JSON'] };

  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'zearn-project-check-'));
  const syntaxFiles = normalized.filter(file => /\.(?:js|mjs|cjs)$/i.test(file.path));
  try {
    for (const file of normalized) {
      const destination = path.join(tempDir, ...file.path.split('/'));
      await mkdir(path.dirname(destination), { recursive: true });
      await writeFile(destination, file.content, { encoding: 'utf8', flag: 'wx' });
    }
    for (const file of syntaxFiles) {
      try {
        await execFileAsync(process.execPath, ['--check', path.join(tempDir, ...file.path.split('/'))], {
          cwd: tempDir, timeout: 8000, windowsHide: true, maxBuffer: 16 * 1024,
        });
      } catch (error) {
        issues.push(`${file.path} syntax check failed: ${String(error.stderr || error.message).slice(0, 500)}`);
      }
    }
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
  return { ok: issues.length === 0, files: normalized, issues, checked: ['JSON', ...(syntaxFiles.length ? ['JavaScript syntax (no code executed)'] : [])] };
}

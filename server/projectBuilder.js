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
import { createRequire } from 'node:module';
import { inspectZipArchive } from './archiveSafety.js';

const execFileAsync = promisify(execFile);
const require = createRequire(import.meta.url);
const MAX_FILES = 100;
const MAX_FILE_BYTES = 512 * 1024;
const MAX_TOTAL_BYTES = 5 * 1024 * 1024;
const BLOCKED_SEGMENTS = new Set(['.git', 'node_modules']);
const PROJECT_TEXT_EXTENSIONS = /\.(?:[cm]?js|jsx|tsx?|json|md|ya?ml|html?|css|scss|py|java|go|rs|php|rb|cs|cpp?|h|sql|xml|svg|toml|sh|gitignore|txt)$/i;

/** Safely recover the latest generated source files from a ZEARN project ZIP. */
export async function extractProjectArchive(content) {
  if (!Buffer.isBuffer(content) || content.length === 0 || content.length > 6 * 1024 * 1024) {
    throw new Error('Project archive is missing or exceeds the 6 MB limit');
  }
  inspectZipArchive(content, {
    maxEntries: 250,
    maxExpandedBytes: 16 * 1024 * 1024,
    maxEntryBytes: 6 * 1024 * 1024,
    maxCompressionRatio: 100,
  });
  const JSZip = require('jszip');
  const zip = await JSZip.loadAsync(content, { checkCRC32: false, createFolders: false });
  const entries = Object.values(zip.files).filter(file => !file.dir && PROJECT_TEXT_EXTENSIONS.test(file.name));
  if (!entries.length || entries.length > MAX_FILES) throw new Error(`Project archive must contain 1 to ${MAX_FILES} supported source files`);
  const files = [];
  let totalBytes = 0;
  for (const entry of entries) {
    const declaredBytes = entry._data?.uncompressedSize;
    if (!Number.isSafeInteger(declaredBytes) || declaredBytes < 0 || declaredBytes > MAX_FILE_BYTES) {
      throw new Error(`Project archive contains an oversized or invalid source entry: ${entry.name}`);
    }
    totalBytes += declaredBytes;
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error('Project archive source exceeds the 5 MB context limit');
    const bytes = await entry.async('uint8array');
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { continue; }
    const rawPath = normalizeProjectPath(entry.name.replaceAll('\\', '/'));
    const filePath = rawPath.includes('/') ? rawPath.slice(rawPath.indexOf('/') + 1) : rawPath;
    if (!filePath) continue;
    files.push({ path: normalizeProjectPath(filePath), content: text });
  }
  if (!files.length) throw new Error('Project archive contains no readable text source files');
  return normalizeProjectFiles(files);
}

/**
 * Compare two project file sets by path so the interface can mark what a build
 * actually changed instead of implying it. A missing baseline is reported as such
 * rather than counting every file as new.
 */
export function diffProjectFiles(previous, next) {
  const pairs = (list) => (Array.isArray(list) ? list : [])
    .filter((file) => file && typeof file.path === 'string' && typeof file.content === 'string')
    .map((file) => [file.path, file.content]);
  const before = new Map(pairs(previous));
  const after = pairs(next);
  if (!before.size) return { baseline: 'none', added: [], modified: [], removed: [] };
  const afterPaths = new Set(after.map(([filePath]) => filePath));
  const added = [], modified = [], removed = [];
  for (const [filePath, content] of after) {
    if (!before.has(filePath)) added.push(filePath);
    else if (before.get(filePath) !== content) modified.push(filePath);
  }
  for (const filePath of before.keys()) if (!afterPaths.has(filePath)) removed.push(filePath);
  return { baseline: before.size ? 'previous_archive' : 'none', added, modified, removed };
}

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
  if (!markers.length) {
    const trimmed = source.trim();
    const fencedJson = trimmed.match(/^```(?:json)?\s*\r?\n([\s\S]*?)\r?\n```$/i);
    const candidate = fencedJson ? fencedJson[1] : trimmed;
    if (candidate.startsWith('{') || candidate.startsWith('[')) {
      let payload;
      try { payload = JSON.parse(candidate); }
      catch (error) { throw new Error(`The builder returned malformed structured project JSON: ${error.message}`); }
      const entries = Array.isArray(payload) ? payload : (payload?.files ?? payload?.artifacts);
      let files = entries;
      if (entries && !Array.isArray(entries) && typeof entries === 'object') {
        files = Object.entries(entries).map(([filePath, content]) => ({ path: filePath, content }));
      }
      if (!Array.isArray(files)) throw new Error('Structured project output must contain a files array or path-to-content files object');
      return normalizeProjectFiles(files.map(file => ({ path: file?.path, content: file?.content })));
    }
    throw new Error('The builder returned no project files. Expected ### FILE blocks or a JSON {"files":[{"path":"...","content":"..."}]} contract.');
  }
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

/** Require a real model response before treating a planning/code stage as successful. */
export function requireProjectModelResponse(result, stage) {
  const response = typeof result === 'string' ? result : result?.response;
  const provider = typeof result === 'object' && result ? result.provider : null;
  if (provider === 'offline' || typeof response !== 'string' || !response.trim()) {
    const detail = typeof response === 'string' && response.trim() ? ` ${response.trim().slice(0, 800)}` : '';
    throw new Error(`Project build stopped during ${stage}: no working language model returned a response.${detail}`);
  }
  return response;
}

/** Convert reviewer output into an explicit safe action for the build pipeline. */
export function classifyProjectReview(evaluation) {
  if (evaluation?.approved === true) return { status: 'approved' };
  if (typeof evaluation?.improved === 'string' && evaluation.improved.trim()) {
    return { status: 'corrected', implementation: evaluation.improved.trim() };
  }
  if (typeof evaluation?.critique === 'string' && evaluation.critique.trim()) {
    return { status: 'repair', critique: evaluation.critique.trim().slice(0, 5000) };
  }
  return { status: 'invalid' };
}

/** Extract a bounded checklist from the planner's explicit Acceptance Criteria section. */
export function extractAcceptanceCriteria(plan) {
  if (typeof plan !== 'string') return [];
  const lines = plan.split(/\r?\n/);
  const headingIndex = lines.findIndex(line =>
    /^\s{0,3}#{0,6}\s*acceptance\s+criteria\s*:?[ \t]*$/i.test(line)
    || /^\s*acceptance\s+criteria\s*:\s*$/i.test(line)
  );
  if (headingIndex < 0) return [];
  const criteria = [];
  for (const line of lines.slice(headingIndex + 1)) {
    if (/^\s{0,3}#{1,6}\s+/.test(line)
      || /^\s*(?:test plan|architecture|assumptions|file tree|data[- ]flow(?:\/security)? notes|setup instructions)\s*:?\s*$/i.test(line)) break;
    const match = line.match(/^\s*(?:[-*+]\s+|\d+[.)]\s+)(.+?)\s*$/);
    if (!match) continue;
    const text = match[1].replace(/\s+/g, ' ').trim().slice(0, 280);
    if (text && !criteria.some(item => item.toLowerCase() === text.toLowerCase())) criteria.push(text);
    if (criteria.length >= 12) break;
  }
  return criteria;
}

function reportText(value, maxLength = 500) {
  return String(value || '').replace(/[\r\n]+/g, ' ').replace(/\|/g, '\\|').trim().slice(0, maxLength);
}

/** Create a user-facing verification record without treating static checks as proof of feature completion. */
export function buildProjectAcceptanceReport({ criteria = [], staticChecks = [], execution = null } = {}) {
  const safeCriteria = (Array.isArray(criteria) ? criteria : [])
    .filter(item => typeof item === 'string' && item.trim())
    .slice(0, 12)
    .map(item => reportText(item, 280));
  const checks = (Array.isArray(staticChecks) ? staticChecks : [])
    .filter(item => typeof item === 'string' && item.trim())
    .slice(0, 12)
    .map(item => reportText(item, 160));
  const status = ['passed', 'failed', 'blocked', 'not-run', 'not-requested', 'cancelled'].includes(execution?.status)
    ? execution.status : 'not-requested';
  const command = reportText(execution?.command, 120);
  const provider = reportText(execution?.provider, 80);
  const exitCode = Number.isInteger(execution?.exitCode) ? String(execution.exitCode) : 'not available';
  return [
    '# ZEARN project acceptance and verification',
    '',
    '> Acceptance criteria remain unverified until a person reviews the implementation against each item. Static checks and a passing test command do not by themselves prove every requested behavior.',
    '',
    '## User acceptance criteria',
    '',
    ...(safeCriteria.length
      ? safeCriteria.map((criterion, index) => `${index + 1}. **Not verified** — ${criterion}`)
      : ['No explicit acceptance criteria were extracted from the project brief. Review the brief and add concrete, testable criteria before sign-off.']),
    '',
    '## ZEARN static validation',
    '',
    ...(checks.length ? checks.map(check => `- ${check}`) : ['- No static validation details were recorded.']),
    '',
    '## Optional isolated execution',
    '',
    `- Status: **${status}**`,
    `- Provider: ${provider || 'none'}`,
    `- Command: ${command || 'none'}`,
    `- Exit code: ${exitCode}`,
    '',
    '## Before release',
    '',
    '- Review every acceptance criterion against the delivered behavior.',
    '- Run the project tests and build in the intended deployment environment.',
    '- Complete any criterion-level checks not covered by the project test suite.',
    '- Configure deployment secrets and production settings outside this archive.',
    '',
  ].join('\n');
}

export function addProjectAcceptanceReport({ files, criteria, staticChecks, execution } = {}) {
  const withoutOldReport = (Array.isArray(files) ? files : [])
    .filter(file => file?.path?.toLowerCase() !== 'zearn_acceptance.md');
  return normalizeProjectFiles([
    ...withoutOldReport,
    { path: 'ZEARN_ACCEPTANCE.md', content: buildProjectAcceptanceReport({ criteria, staticChecks, execution }) },
  ]);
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


const SOURCE_EXT = /\.(?:[cm]?js|jsx|tsx?|py|java|go|rs|php|rb|cs|cpp?|html)$/i;
const RESOLVE_EXT = ['', '.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.json', '.css', '/index.js', '/index.jsx', '/index.ts', '/index.tsx', '/index.mjs'];
// "...rest of the code", "// existing code unchanged": the model elided work instead of writing it.
const ELISION_MARKER = /(?:\.\.\.|…)\s*(?:the\s+)?(?:rest|remaining|existing|other|same|previous|more)\b[^\n]{0,40}|\b(?:rest of (?:the )?(?:code|file|implementation)|existing code (?:here|unchanged|remains)|same as (?:before|above)|code (?:goes|continues) here)\b/i;
const MAX_FILE_CHARS = 120000;

function joinProjectPath(fromFile, spec) {
  const parts = fromFile.split('/').slice(0, -1);
  for (const seg of spec.split('/')) {
    if (seg === '.' || seg === '') continue;
    if (seg === '..') parts.pop(); else parts.push(seg);
  }
  return parts.join('/').toLowerCase();
}

/** Completeness checks that need no execution: empty/elided/oversized files and relative imports to files that do not exist. */
export function findProjectCompletenessIssues(files) {
  const issues = [];
  const known = new Set(files.map(file => file.path.toLowerCase()));
  for (const file of files) {
    if (!SOURCE_EXT.test(file.path)) continue;
    const isTest = /(?:^|\/)(?:test|tests|__tests__)\//i.test(file.path) || /\.(?:test|spec)\.[^.]+$/i.test(file.path);
    if (file.content.trim().length < 2) { issues.push(`${file.path} is empty`); continue; }
    if (file.content.length > MAX_FILE_CHARS) issues.push(`${file.path} is over ${MAX_FILE_CHARS} characters; split it into smaller modules`);
    if (!isTest && ELISION_MARKER.test(file.content)) issues.push(`${file.path} elides code ("rest of the code"-style marker) instead of implementing it`);
    if (/\.(?:[cm]?js|jsx|tsx?)$/i.test(file.path)) {
      const code = file.content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      const specs = new Set();
      for (const m of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"](\.{1,2}\/[^'"\n]+)['"]/g)) specs.add(m[1]);
      for (const spec of specs) {
        const base = joinProjectPath(file.path, spec);
        if (!RESOLVE_EXT.some(ext => known.has(base + ext))) issues.push(`${file.path} imports ${spec}, but no such file exists in the project`);
      }
    }
  }
  return issues;
}

/** Parse JSON and JavaScript-family files; never run project code or install deps. */
export async function validateProjectFiles(files) {
  const normalized = normalizeProjectFiles(files);
  const issues = [];
  const byPath = new Map(normalized.map(file => [file.path.toLowerCase(), file]));
  const readme = byPath.get('readme.md');
  if (!readme || readme.content.trim().length < 80 || !/\b(run|start|install|test|setup|usage)\b/i.test(readme.content)) {
    issues.push('Project needs a useful root README.md with concrete setup/run instructions');
  }
  const testFiles = normalized.filter(file => /(?:^|\/)(?:test|tests|__tests__)\/|\.(?:test|spec)\.[^.]+$/i.test(file.path));
  if (!testFiles.length) {
    issues.push('Project is missing meaningful automated tests');
  } else if (testFiles.every(file => file.content.trim().length < 40
    || /\b(?:TODO|FIXME|placeholder|not implemented)\b/i.test(file.content)
    || /(?:expect|assert)\s*\(\s*true\s*\)/i.test(file.content)
    || /test\s*\([^\n]*,\s*\(\s*\)\s*=>\s*\{\s*\}\s*\)/i.test(file.content))) {
    issues.push('Project tests are placeholders; include assertions that exercise real behavior');
  }
  const packageFile = byPath.get('package.json');
  let packageManifest = null;
  if (packageFile) {
    try {
      packageManifest = JSON.parse(packageFile.content);
      if (!packageManifest || typeof packageManifest !== 'object' || Array.isArray(packageManifest)) throw new Error('root must be an object');
    } catch (error) {
      issues.push(`package.json is invalid JSON: ${error.message}`);
    }
  }
  if (packageManifest && (typeof packageManifest.scripts?.test !== 'string' || !packageManifest.scripts.test.trim())) {
    issues.push('package.json must define a non-empty scripts.test command so generated tests can be run');
  }
  const hasRuntimeManifest = ['package.json', 'pyproject.toml', 'requirements.txt', 'cargo.toml', 'go.mod', 'pom.xml', 'composer.json']
    .some(file => byPath.has(file)) || byPath.has('index.html');
  if (!hasRuntimeManifest) issues.push('Project is missing a recognizable runtime manifest or root index.html');
  const hasSource = normalized.some(file => /\.(?:[cm]?js|jsx|tsx?|py|java|go|rs|php|rb|cs|cpp?|html)$/i.test(file.path));
  if (!hasSource) issues.push('Project is missing application source or an HTML entry point');
  const declaredMain = typeof packageManifest?.main === 'string' ? packageManifest.main.replaceAll('\\', '/').toLowerCase() : '';
  if (declaredMain && !byPath.has(declaredMain)) issues.push(`package.json main entry does not exist: ${declaredMain}`);
  const sourceFiles = normalized.filter(file => /\.(?:[cm]?js|jsx|tsx?|py|java|go|rs|php|rb|cs|cpp?|html)$/i.test(file.path)
    && !/(?:^|\/)(?:test|tests|__tests__)\//i.test(file.path) && !/\.(?:test|spec)\.[^.]+$/i.test(file.path));
  const scaffoldMarker = /\b(?:TODO|FIXME|IMPLEMENT(?:\s+ME)?|NOT\s+IMPLEMENTED|PLACEHOLDER\s+IMPLEMENTATION)\b/i;
  for (const file of sourceFiles) {
    if (scaffoldMarker.test(file.content)) issues.push(`${file.path} still contains an unfinished implementation marker`);
  }
  issues.push(...findProjectCompletenessIssues(normalized));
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

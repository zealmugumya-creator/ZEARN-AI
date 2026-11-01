/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Bounded, ephemeral previews for dependency-free static web projects.
 * Generated project code runs only in a browser sandbox, never in Node.
 */

import { randomBytes } from 'node:crypto';
import { normalizeProjectFiles, normalizeProjectPath } from './projectBuilder.js';
import { assertNoSecretsForHosting } from './projectSecretScan.js';

export const PROJECT_PREVIEW_TTL_MS = 60 * 60 * 1000;
export const PROJECT_PREVIEW_MAX_FILES = 50;
export const PROJECT_PREVIEW_MAX_BYTES = 3 * 1024 * 1024;
export const PROJECT_PREVIEW_MAX_SESSIONS = 20;
export const PROJECT_PREVIEW_MAX_PER_OWNER = 3;
const previewSessions = new Map();
const PREVIEWABLE_EXTENSIONS = new Set(['.html', '.css', '.js', '.mjs', '.json', '.txt']);
const MIME_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.txt', 'text/plain; charset=utf-8'],
]);

function cleanupExpired(now) {
  for (const [id, session] of previewSessions) {
    if (session.expiresAt <= now) previewSessions.delete(id);
  }
}

export function createProjectPreview({ files, ownerKey, projectId = null, now = Date.now() }) {
  if (typeof ownerKey !== 'string' || !ownerKey.trim()) throw new TypeError('A preview owner is required');
  cleanupExpired(now);
  const normalized = normalizeProjectFiles(files);
  const packageFile = normalized.find(file => file.path.toLowerCase() === 'package.json');
  if (packageFile) {
    let manifest;
    try { manifest = JSON.parse(packageFile.content); } catch { return null; }
    const dependencies = { ...(manifest.dependencies || {}), ...(manifest.devDependencies || {}) };
    if (Object.keys(dependencies).length) return null;
  }

  const previewFiles = new Map();
  let totalBytes = 0;
  for (const file of normalized) {
    const safePath = normalizeProjectPath(file.path);
    const extension = safePath.slice(safePath.lastIndexOf('.')).toLowerCase();
    if (!PREVIEWABLE_EXTENSIONS.has(extension)) continue;
    totalBytes += Buffer.byteLength(file.content, 'utf8');
    if (totalBytes > PROJECT_PREVIEW_MAX_BYTES) throw new Error('Static preview exceeds the 3 MiB limit');
    previewFiles.set(safePath, file.content);
  }
  if (!previewFiles.has('index.html')) return null;
  if (previewFiles.size > PROJECT_PREVIEW_MAX_FILES) throw new Error('Static preview exceeds the 50-file limit');
  assertNoSecretsForHosting([...previewFiles].map(([path, content]) => ({ path, content })));

  const ownerCount = [...previewSessions.values()].filter(session => session.ownerKey === ownerKey).length;
  if (previewSessions.size >= PROJECT_PREVIEW_MAX_SESSIONS || ownerCount >= PROJECT_PREVIEW_MAX_PER_OWNER) {
    throw new Error('Preview capacity reached. Stop an existing preview or wait for one to expire.');
  }

  const id = `prev_${randomBytes(24).toString('hex')}`;
  const session = { id, ownerKey, projectId, files: previewFiles, createdAt: now, expiresAt: now + PROJECT_PREVIEW_TTL_MS };
  previewSessions.set(id, session);
  return { id, projectId, expiresAt: new Date(session.expiresAt).toISOString(), fileCount: previewFiles.size, sizeBytes: totalBytes };
}

export function getProjectPreview(id, now = Date.now()) {
  const session = previewSessions.get(id);
  if (!session) return null;
  if (session.expiresAt <= now) {
    previewSessions.delete(id);
    return null;
  }
  return session;
}

export function getProjectPreviewFile(session, requestedPath) {
  let safePath;
  try { safePath = normalizeProjectPath(requestedPath); } catch { return null; }
  const extension = safePath.slice(safePath.lastIndexOf('.')).toLowerCase();
  if (!PREVIEWABLE_EXTENSIONS.has(extension)) return null;
  const content = session.files.get(safePath);
  return typeof content === 'string' ? { path: safePath, content, mime: MIME_TYPES.get(extension) } : null;
}

export function removeProjectPreview(id, ownerKey) {
  const session = getProjectPreview(id);
  if (!session || session.ownerKey !== ownerKey) return false;
  return previewSessions.delete(id);
}

export function cleanupProjectPreviews(now = Date.now()) {
  const before = previewSessions.size;
  cleanupExpired(now);
  return before - previewSessions.size;
}

export function clearProjectPreviewsForTest() {
  previewSessions.clear();
}

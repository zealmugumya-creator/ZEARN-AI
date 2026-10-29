/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearProjectPreviewsForTest,
  createProjectPreview,
  getProjectPreview,
  getProjectPreviewFile,
  PROJECT_PREVIEW_MAX_FILES,
  PROJECT_PREVIEW_TTL_MS,
  removeProjectPreview,
} from '../projectPreview.js';

const files = [
  { path: 'index.html', content: '<!doctype html><title>Interactive sample</title><button id="b">Click</button><script>document.querySelector("#b").onclick=()=>document.querySelector("#b").textContent="Done"</script>' },
  { path: 'styles/site.css', content: 'body{color:teal}' },
  { path: 'app.js', content: 'console.log("preview")' },
  { path: 'README.md', content: 'Not served by preview' },
];

test.beforeEach(() => clearProjectPreviewsForTest());

test('creates an ephemeral preview from real static project files only', () => {
  const created = createProjectPreview({ files, ownerKey: 'user:one', now: 1000 });
  const session = getProjectPreview(created.id, 1001);
  assert.equal(created.fileCount, 3);
  assert.equal(created.expiresAt, new Date(1000 + PROJECT_PREVIEW_TTL_MS).toISOString());
  assert.equal(getProjectPreviewFile(session, 'index.html').content, files[0].content);
  assert.equal(getProjectPreviewFile(session, 'styles/site.css').mime, 'text/css; charset=utf-8');
  assert.equal(getProjectPreviewFile(session, 'README.md'), null);
});

test('does not offer a static preview for projects that require package dependencies', () => {
  const result = createProjectPreview({ files: [
    ...files,
    { path: 'package.json', content: JSON.stringify({ dependencies: { react: '^18.0.0' } }) },
  ], ownerKey: 'user:one' });
  assert.equal(result, null);
});

test('requires a root index.html and rejects unsafe paths', () => {
  assert.equal(createProjectPreview({ files: [{ path: 'README.md', content: 'No app' }], ownerKey: 'user:one' }), null);
  const created = createProjectPreview({ files, ownerKey: 'user:one' });
  const session = getProjectPreview(created.id);
  assert.equal(getProjectPreviewFile(session, '../index.html'), null);
  assert.equal(getProjectPreviewFile(session, '/etc/passwd'), null);
  assert.equal(getProjectPreviewFile(session, '.env'), null);
});

test('expires previews and permits only the owner to stop them', () => {
  const baseTime = Date.now() + 10_000;
  const created = createProjectPreview({ files, ownerKey: 'user:one', now: baseTime });
  assert.equal(removeProjectPreview(created.id, 'user:other'), false);
  assert.ok(getProjectPreview(created.id, baseTime + 1));
  assert.equal(removeProjectPreview(created.id, 'user:one'), true);
  assert.equal(getProjectPreview(created.id, baseTime + 1), null);

  const expiring = createProjectPreview({ files, ownerKey: 'user:one', now: baseTime + 2 });
  assert.equal(getProjectPreview(expiring.id, baseTime + 2 + PROJECT_PREVIEW_TTL_MS), null);
});

test('bounds owner concurrency, session count, file count and preview bytes', () => {
  for (let i = 0; i < 3; i++) createProjectPreview({ files, ownerKey: 'user:one' });
  assert.throws(() => createProjectPreview({ files, ownerKey: 'user:one' }), /capacity reached/);
  clearProjectPreviewsForTest();

  const tooManyFiles = [files[0], ...Array.from({ length: PROJECT_PREVIEW_MAX_FILES }, (_, i) => ({
    path: `asset-${i}.js`, content: 'void 0;',
  }))];
  assert.throws(() => createProjectPreview({ files: tooManyFiles, ownerKey: 'user:one' }), /50-file limit/);
  assert.throws(() => createProjectPreview({ files: [
    files[0], ...Array.from({ length: 7 }, (_, i) => ({ path: `big-${i}.js`, content: 'x'.repeat(500 * 1024) })),
  ], ownerKey: 'user:one' }), /3 MiB limit/);
});

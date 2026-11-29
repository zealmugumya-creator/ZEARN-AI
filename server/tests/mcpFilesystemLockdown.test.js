/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * The File System tool let any account choose any folder on the hosting server as its root, with read
 * tools that need no approval. It must stay off unless the operator deliberately enables it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { execFilesystem, filesystemToolEnabled, filesystemAllowedRoots, isInsidePath, MCP_SERVER_TYPES, FILESYSTEM_DISABLED_MESSAGE } from '../mcpGateway.js';

const saved = process.env.ZEARN_MCP_FILESYSTEM_ENABLED;
const restore = () => { if (saved === undefined) delete process.env.ZEARN_MCP_FILESYSTEM_ENABLED; else process.env.ZEARN_MCP_FILESYSTEM_ENABLED = saved; };

test('the file system tool is off by default and only the exact word true turns it on', () => {
  assert.equal(filesystemToolEnabled({}), false);
  for (const v of ['', 'false', '1', 'yes', 'TRUEISH', undefined]) assert.equal(filesystemToolEnabled({ ZEARN_MCP_FILESYSTEM_ENABLED: v }), false, String(v));
  assert.equal(filesystemToolEnabled({ ZEARN_MCP_FILESYSTEM_ENABLED: 'true' }), true);
  assert.equal(filesystemToolEnabled({ ZEARN_MCP_FILESYSTEM_ENABLED: ' TRUE ' }), true);
});

test('with the tool off, a root of / cannot read anything', async () => {
  delete process.env.ZEARN_MCP_FILESYSTEM_ENABLED;
  try {
    for (const target of ['/etc/hostname', '/proc/self/environ', '.']) {
      await assert.rejects(() => execFilesystem({ rootPath: '/' }, 'readFile', { path: target }), (e) => e.message === FILESYSTEM_DISABLED_MESSAGE);
    }
    await assert.rejects(() => execFilesystem({ rootPath: '/', allowWrite: true }, 'writeFile', { path: '/tmp/zearn-should-not-exist', content: 'x' }), /turned off/);
    await assert.rejects(() => fs.stat('/tmp/zearn-should-not-exist'));
  } finally { restore(); }
});

test('when an operator enables it, the tool still works inside its folder', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'zearn-fs-'));
  await fs.writeFile(path.join(dir, 'a.txt'), 'hello');
  process.env.ZEARN_MCP_FILESYSTEM_ENABLED = 'true';
  process.env.ZEARN_MCP_FILESYSTEM_ROOTS = os.tmpdir();
  try {
    const out = await execFilesystem({ rootPath: dir }, 'readFile', { path: 'a.txt' });
    assert.match(JSON.stringify(out), /hello/);
  } finally { restore(); delete process.env.ZEARN_MCP_FILESYSTEM_ROOTS; await fs.rm(dir, { recursive: true, force: true }); }
});

test('registering, running, listing and offering the tool are all guarded', async () => {
  const gateway = await readFile(new URL('../mcpGateway.js', import.meta.url), 'utf8');
  const index = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(gateway, /type === 'filesystem' && !filesystemToolEnabled\(\)\) throw new Error\(FILESYSTEM_DISABLED_MESSAGE\)/);
  assert.match(gateway, /server\.type === 'filesystem' && !filesystemToolEnabled\(\)\) \{\s*await logAudit/);
  assert.match(gateway, /server\.type === 'filesystem' && !filesystemToolEnabled\(\)\) continue/);
  assert.match(index, /id !== 'filesystem' \|\| filesystemToolEnabled\(\)/);
});


async function withEnabled(roots, fn) {
  process.env.ZEARN_MCP_FILESYSTEM_ENABLED = 'true';
  if (roots === undefined) delete process.env.ZEARN_MCP_FILESYSTEM_ROOTS; else process.env.ZEARN_MCP_FILESYSTEM_ROOTS = roots;
  try { await fn(); } finally { restore(); delete process.env.ZEARN_MCP_FILESYSTEM_ROOTS; }
}

test('enabled but with no allowed folders configured, nothing is reachable', async () => {
  await withEnabled(undefined, async () => {
    await assert.rejects(() => execFilesystem({ rootPath: '/' }, 'readFile', { path: '/etc/hostname' }), /no allowed folders/);
  });
});

test('a root outside the allowed folders is refused, including / and a sibling that shares a name prefix', async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'zearn-fsr-'));
  const allowed = path.join(base, 'ws');
  const sibling = path.join(base, 'ws-secret');
  await fs.mkdir(allowed); await fs.mkdir(sibling);
  await fs.writeFile(path.join(sibling, 's.txt'), 'secret');
  try {
    await withEnabled(allowed, async () => {
      await assert.rejects(() => execFilesystem({ rootPath: '/' }, 'readFile', { path: '/etc/hostname' }), /not inside a folder/);
      await assert.rejects(() => execFilesystem({ rootPath: sibling }, 'readFile', { path: 's.txt' }), /not inside a folder/);
      await assert.rejects(() => execFilesystem({ rootPath: path.join(allowed, '..', 'ws-secret') }, 'readFile', { path: 's.txt' }), /not inside a folder/);
    });
  } finally { await fs.rm(base, { recursive: true, force: true }); }
});

test('a symlink inside the root cannot lead out of it, for reads, listing, writes and deletes', async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'zearn-fsl-'));
  const root = path.join(base, 'ws'); const outside = path.join(base, 'outside');
  await fs.mkdir(root); await fs.mkdir(outside);
  await fs.writeFile(path.join(outside, 'secret.txt'), 'secret');
  await fs.symlink(outside, path.join(root, 'link'));
  await fs.symlink(path.join(outside, 'secret.txt'), path.join(root, 'file-link'));
  try {
    await withEnabled(base, async () => {
      const cfg = { rootPath: root, allowWrite: true };
      await assert.rejects(() => execFilesystem(cfg, 'readFile', { path: 'link/secret.txt' }), /traversal/);
      await assert.rejects(() => execFilesystem(cfg, 'readFile', { path: 'file-link' }), /traversal/);
      await assert.rejects(() => execFilesystem(cfg, 'listFiles', { path: 'link' }), /traversal/);
      await assert.rejects(() => execFilesystem(cfg, 'writeFile', { path: 'link/new.txt', content: 'x' }), /traversal/);
      await assert.rejects(() => execFilesystem(cfg, 'deleteFile', { path: 'file-link' }), /traversal/);
      await assert.rejects(() => execFilesystem(cfg, 'readFile', { path: '../outside/secret.txt' }), /traversal/);
      await assert.rejects(() => fs.stat(path.join(outside, 'new.txt')));
      assert.equal(await fs.readFile(path.join(outside, 'secret.txt'), 'utf8'), 'secret');
      // normal use inside the root still works, including creating a new file
      await execFilesystem(cfg, 'writeFile', { path: 'ok.txt', content: 'fine' });
      assert.match(JSON.stringify(await execFilesystem(cfg, 'readFile', { path: 'ok.txt' })), /fine/);
    });
  } finally { await fs.rm(base, { recursive: true, force: true }); }
});

test('path comparison uses whole segments and the read tools now need approval', () => {
  assert.equal(isInsidePath('/a/ws', '/a/ws'), true);
  assert.equal(isInsidePath('/a/ws', '/a/ws/x'), true);
  assert.equal(isInsidePath('/a/ws', '/a/ws-secret'), false);
  assert.equal(isInsidePath('/', '/etc'), true);
  assert.deepEqual(filesystemAllowedRoots({ ZEARN_MCP_FILESYSTEM_ROOTS: '/a, /b;/c' }), ['/a', '/b', '/c']);
  for (const t of ['listFiles', 'readFile', 'searchFiles', 'writeFile', 'deleteFile']) {
    assert.notEqual(MCP_SERVER_TYPES.filesystem.tools[t].risk, 'low', t);
  }
});

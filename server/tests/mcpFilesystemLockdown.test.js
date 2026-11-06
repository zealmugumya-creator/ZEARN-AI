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
import { execFilesystem, filesystemToolEnabled, FILESYSTEM_DISABLED_MESSAGE } from '../mcpGateway.js';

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
  try {
    const out = await execFilesystem({ rootPath: dir }, 'readFile', { path: 'a.txt' });
    assert.match(JSON.stringify(out), /hello/);
  } finally { restore(); await fs.rm(dir, { recursive: true, force: true }); }
});

test('registering, running, listing and offering the tool are all guarded', async () => {
  const gateway = await readFile(new URL('../mcpGateway.js', import.meta.url), 'utf8');
  const index = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(gateway, /type === 'filesystem' && !filesystemToolEnabled\(\)\) throw new Error\(FILESYSTEM_DISABLED_MESSAGE\)/);
  assert.match(gateway, /server\.type === 'filesystem' && !filesystemToolEnabled\(\)\) \{\s*await logAudit/);
  assert.match(gateway, /server\.type === 'filesystem' && !filesystemToolEnabled\(\)\) continue/);
  assert.match(index, /id !== 'filesystem' \|\| filesystemToolEnabled\(\)/);
});

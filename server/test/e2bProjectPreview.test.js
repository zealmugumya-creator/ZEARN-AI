/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { clearE2BProjectPreviewsForTest, createE2BProjectPreview } from '../e2bProjectPreview.js';

const readyEnv = {
  ZEARN_PROJECT_PREVIEW_ENABLED: 'true',
  ZEARN_PROJECT_EXECUTION_ENABLED: 'true',
  ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD: '5',
  ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY: '1',
  ZEARN_PROJECT_PREVIEW_TTL_SECONDS: '300',
  E2B_API_KEY: 'hidden-test-token',
  E2B_PROJECT_PREVIEW_TEMPLATE: 'reviewed-secret-free-node-template',
};
const projectFiles = [
  { path: 'package.json', content: JSON.stringify({ dependencies: { vite: '^5.0.0', react: '^18.0.0' } }) },
  { path: 'index.html', content: '<div id="root"></div>' },
  { path: 'src/main.jsx', content: 'console.log("generated project")' },
];

function fakeSdk({ commandResult = { exitCode: 0, stdout: 'ok', stderr: '' }, failAt } = {}) {
  const calls = [];
  const sandbox = {
    sandboxId: 'test-sandbox-id',
    files: { async write(...args) { calls.push(['write', ...args]); } },
    commands: { async run(...args) {
      calls.push(['run', ...args]);
      const commandIndex = calls.filter(call => call[0] === 'run').length;
      if (failAt === commandIndex) return { exitCode: 1, stdout: '', stderr: 'synthetic failure' };
      return commandIndex === 3 ? { pid: 10 } : commandResult;
    } },
    getHost(port) { calls.push(['getHost', port]); return `https://${port}-test-sandbox-id.e2b.app`; },
    async kill(...args) { calls.push(['kill', ...args]); },
  };
  return { calls, loadSdk: async () => ({ Sandbox: { async create(...args) { calls.push(['create', ...args]); return sandbox; } } }) };
}

test('E2B builds a Vite project in an isolated short-lived sandbox and confirms HTTP readiness', async () => {
  clearE2BProjectPreviewsForTest();
  const fake = fakeSdk();
  const runtime = createE2BProjectPreview({ env: readyEnv, loadSdk: fake.loadSdk, fetchImpl: async () => new Response('ok', { status: 200 }) });
  const preview = await runtime.start({ files: projectFiles, ownerKey: 'user:one', projectId: 'project-1' });
  const create = fake.calls.find(call => call[0] === 'create');
  assert.equal(create[1], readyEnv.E2B_PROJECT_PREVIEW_TEMPLATE);
  assert.equal(create[2].allowInternetAccess, false);
  assert.deepEqual(create[2].network.allowOut, ['registry.npmjs.org']);
  assert.deepEqual(create[2].network.denyOut, ['0.0.0.0/0', '::/0']);
  assert.equal(create[2].network.allowPublicTraffic, true);
  const writes = fake.calls.filter(call => call[0] === 'write');
  assert.equal(writes.length, projectFiles.length);
  const commands = fake.calls.filter(call => call[0] === 'run');
  assert.match(commands[0][1], /^npm install --ignore-scripts/);
  assert.equal(commands[0][2].cwd, '/home/user/zearn-project');
  assert.equal(commands[1][1], './node_modules/.bin/vite build --base=/');
  assert.match(commands[2][1], /^\.\/node_modules\/\.bin\/vite preview --host 0\.0\.0\.0 --port 4173 --strictPort$/);
  assert.equal(commands[2][2].background, true);
  assert.match(preview.url, /^https:\/\/4173-test-sandbox-id\.e2b\.app$/);
  assert.equal(preview.provider, 'e2b');
  assert.equal(runtime.inspect().available, true);
  assert.equal(await runtime.stop({ id: preview.id, ownerKey: 'user:other' }), false);
  assert.equal(await runtime.stop({ id: preview.id, ownerKey: 'user:one' }), true);
  assert.equal(fake.calls.at(-1)[0], 'kill');
  clearE2BProjectPreviewsForTest();
});

test('preview is disabled by default and rejects non-Vite, unsafe, and invalid projects before provider calls', async () => {
  clearE2BProjectPreviewsForTest();
  const fake = fakeSdk();
  const disabled = createE2BProjectPreview({ env: {}, loadSdk: fake.loadSdk });
  assert.equal(disabled.inspect().available, false);
  await assert.rejects(disabled.start({ files: projectFiles, ownerKey: 'user:one', projectId: 'project-1' }), /disabled/);
  const runtime = createE2BProjectPreview({ env: readyEnv, loadSdk: fake.loadSdk });
  const noDedicatedTemplate = createE2BProjectPreview({ env: { ...readyEnv, E2B_PROJECT_PREVIEW_TEMPLATE: '' }, loadSdk: fake.loadSdk });
  await assert.rejects(noDedicatedTemplate.start({ files: projectFiles, ownerKey: 'user:one', projectId: 'project-1' }), /separate reviewed, secret-free preview template/);
  await assert.rejects(runtime.start({ files: [{ path: 'index.html', content: '<h1>no package</h1>' }], ownerKey: 'user:one', projectId: 'project-1' }), /package.json and Vite/);
  const nextFiles = [
    { path: 'package.json', content: JSON.stringify({ dependencies: { next: '^15.0.0', react: '^19.0.0' }, scripts: { dev: 'next dev' } }) },
    { path: 'app/page.jsx', content: 'export default function Page() { return null }' },
  ];
  await assert.rejects(runtime.start({ files: nextFiles, ownerKey: 'user:one', projectId: 'project-1' }), /detected a Next\.js application \(package\.json declares "next"\)/);
  await assert.rejects(runtime.start({ files: [...projectFiles, { path: '../escape', content: 'x' }], ownerKey: 'user:one', projectId: 'project-1' }), /unsafe file path/);
  await assert.rejects(runtime.start({ files: projectFiles, ownerKey: 'user:one', projectId: 'project-1', signal: AbortSignal.abort() }), /cancelled/);
  assert.equal(fake.calls.length, 0);
});

test('the isolated preview refuses to host a project whose files carry a credential', async () => {
  clearE2BProjectPreviewsForTest();
  const fake = fakeSdk();
  const runtime = createE2BProjectPreview({ env: readyEnv, loadSdk: fake.loadSdk });
  const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dQw4w9WgXcQ4hZk2';
  await assert.rejects(runtime.start({
    files: [...projectFiles, { path: 'src/session.js', content: `export const session = "${jwt}";` }],
    ownerKey: 'user:one', projectId: 'project-1',
  }), /Secret scan refused public hosting for 1 file\(s\): src\/session\.js/);
  assert.equal(fake.calls.length, 0, 'no provider call may happen for a refused project');
});

test('preview sessions are reused per project and respect the configured active concurrency limit', async () => {
  clearE2BProjectPreviewsForTest();
  const fake = fakeSdk();
  const runtime = createE2BProjectPreview({ env: readyEnv, loadSdk: fake.loadSdk, fetchImpl: async () => new Response('ok') });
  const first = await runtime.start({ files: projectFiles, ownerKey: 'user:one', projectId: 'project-1' });
  const reused = await runtime.start({ files: projectFiles, ownerKey: 'user:one', projectId: 'project-1' });
  assert.equal(reused.id, first.id);
  await assert.rejects(runtime.start({ files: projectFiles, ownerKey: 'user:one', projectId: 'project-2' }), /concurrency limit/);
  assert.equal(fake.calls.filter(call => call[0] === 'create').length, 1);
  await runtime.stop({ id: first.id, ownerKey: 'user:one' });
  clearE2BProjectPreviewsForTest();
});

test('failed dependency install or health check kills the sandbox and exposes no preview session', async () => {
  clearE2BProjectPreviewsForTest();
  const installFailure = fakeSdk({ failAt: 1 });
  const runtime = createE2BProjectPreview({ env: readyEnv, loadSdk: installFailure.loadSdk, fetchImpl: async () => new Response('not ready', { status: 503 }) });
  await assert.rejects(runtime.start({ files: projectFiles, ownerKey: 'user:one', projectId: 'project-1' }), /Dependency installation failed/);
  assert.equal(installFailure.calls.at(-1)[0], 'kill');

  const healthFailure = fakeSdk();
  const unhealthy = createE2BProjectPreview({ env: readyEnv, loadSdk: healthFailure.loadSdk, fetchImpl: async () => new Response('not ready', { status: 503 }), readinessTimeoutMs: 10 });
  await assert.rejects(unhealthy.start({ files: projectFiles, ownerKey: 'user:two', projectId: 'project-2' }), /did not become healthy/);
  assert.equal(healthFailure.calls.at(-1)[0], 'kill');
  clearE2BProjectPreviewsForTest();
});

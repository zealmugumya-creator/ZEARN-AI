/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { detectProjectStack, describePreviewFailure } from '../projectPreviewRouting.js';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const STATIC_ONLY_RULE = 'A dependency-free project with a root index.html is required for this preview runtime.';
const STATIC_ONLY_PATTERN = new RegExp(STATIC_ONLY_RULE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

const at = (filePath, content = '') => ({ path: filePath, content });
const manifest = (dependencies, extra = {}) => at('package.json', JSON.stringify({ dependencies, ...extra }));
const inspectUnavailable = reason => ({ available: false, ttlSeconds: null, maxConcurrency: null, provider: null, reason });
const inspectAvailable = () => ({ available: true, ttlSeconds: 300, maxConcurrency: 1, provider: 'e2b' });

test('detects every supported stack from its own declared marker', () => {
  const cases = [
    [[manifest({ next: '^15.0.0' }), at('app/page.jsx')], 'next'],
    [[manifest({ vite: '^5.0.0' }), at('index.html')], 'vite'],
    [[manifest({ react: '^18.0.0' }), at('vite.config.js', 'export default {}')], 'vite'],
    [[at('requirements.txt', 'fastapi'), at('main.py')], 'python'],
    [[manifest({ express: '^4.0.0' }, { scripts: { start: 'node index.js' } })], 'node'],
    [[at('index.html', '<h1>hi</h1>'), at('app.js')], 'static'],
    [[at('notes.txt', 'no build tool anywhere')], 'unrecognized'],
  ];
  for (const [projectFiles, expected] of cases) {
    assert.equal(detectProjectStack(projectFiles).kind, expected, `expected ${expected} for ${projectFiles.map(file => file.path).join(', ')}`);
  }
});

test('the most specific build tool wins over a generic start script', () => {
  assert.equal(detectProjectStack([manifest({ vite: '^5.0.0' }, { scripts: { start: 'vite preview' } })]).kind, 'vite');
  assert.equal(detectProjectStack([manifest({ next: '^15.0.0' }, { devDependencies: { vite: '^5.0.0' } })]).kind, 'next');
  assert.equal(detectProjectStack([manifest({}, { scripts: { start: 'node server.js' } })]).kind, 'node');
});

test('detection cites the marker it matched and survives malformed input', () => {
  assert.deepEqual(detectProjectStack([manifest({ next: '^15.0.0' })]).evidence, ['package.json declares "next"']);
  assert.equal(detectProjectStack([manifest({ vite: '^5.0.0' })]).evidence.length, 1);
  assert.equal(detectProjectStack([]).kind, 'unrecognized');
  assert.equal(detectProjectStack(undefined).kind, 'unrecognized');
  assert.equal(detectProjectStack([at('./src/App.jsx')]).kind, 'unrecognized');
  assert.equal(detectProjectStack([at('frontend/requirements.txt', 'x')]).kind, 'unrecognized');
  assert.equal(detectProjectStack([at('main.py')]).kind, 'python');
  const broken = detectProjectStack([at('package.json', 'not json {')]);
  assert.equal(broken.kind, 'unrecognized');
  assert.match(broken.label, /package\.json is not valid JSON/);
});

test('a failed preview is explained by the isolated runtime gate, never by the static-only rule', () => {
  const reason = describePreviewFailure({
    stack: detectProjectStack([manifest({ vite: '^5.0.0', react: '^18.0.0' }), at('index.html')]),
    staticError: null,
    isolated: inspectUnavailable('Interactive project previews are disabled by the operator.'),
  });
  assert.match(reason, /ZEARN detected a Vite project \(package\.json declares "vite"\)/);
  assert.match(reason, /Interactive project previews are disabled by the operator\./);
  assert.match(reason, /never installs packages or runs server code/);
  assert.doesNotMatch(reason, STATIC_ONLY_PATTERN);
});

test('a configured isolated runtime is offered, never started silently', () => {
  const reason = describePreviewFailure({
    stack: detectProjectStack([manifest({ vite: '^5.0.0' }), at('index.html')]),
    isolated: inspectAvailable(),
  });
  assert.match(reason, /configured and can build this project/);
  assert.match(reason, /never starts it automatically because it consumes paid provider seconds/);
  assert.match(reason, /Preview pane to start one for 300 seconds/);
  const next = describePreviewFailure({ stack: detectProjectStack([manifest({ next: '^15.0.0' })]), isolated: inspectAvailable() });
  assert.match(next, /only builds Vite projects, so it cannot start this stack either/);
  assert.doesNotMatch(next, /can build this project/);
});

test('a browser-only static site gets no sandbox promise', () => {
  const reason = describePreviewFailure({
    stack: detectProjectStack([at('index.html', '<h1>hi</h1>')]),
    staticError: 'Static preview exceeds the 50-file limit',
    isolated: inspectUnavailable('A positive project execution budget declaration and concurrency limit are required.'),
  });
  assert.match(reason, /browser-only preview rejected it: Static preview exceeds the 50-file limit/);
  assert.doesNotMatch(reason, /isolated/);
});

test('a gate reason that already ends in a full stop is not punctuated twice', () => {
  const reason = describePreviewFailure({
    stack: detectProjectStack([manifest({ react: '^18.0.0' }), at('index.html')]),
    staticError: 'Static preview exceeds the 3 MiB limit.',
    isolated: inspectUnavailable('Interactive project previews are disabled by the operator.'),
  });
  assert.doesNotMatch(reason, /\.\./, 'a doubled full stop would show up in the delivered message');
  assert.match(reason, /rejected it: Static preview exceeds the 3 MiB limit\. The isolated/);
  assert.match(reason, /disabled by the operator\.$/);
});

test('unidentified layouts are reported as unidentified instead of blamed on dependencies', () => {
  const reason = describePreviewFailure({
    stack: detectProjectStack([at('README.md', 'x')]),
    isolated: inspectUnavailable('E2B preview credentials or a separate reviewed, secret-free preview template are not configured.'),
  });
  assert.match(reason, /could not identify the project stack/);
  assert.match(reason, /secret-free preview template are not configured/);
  assert.ok(reason.length < 1200, 'the delivery reason must stay readable');
});

test('the delivery path composes the reason from the live runtime inspector', async () => {
  const index = await readFile(path.resolve(testDir, '../index.js'), 'utf8');
  const start = index.indexOf('const validationSummary = validation.checked.join');
  const buildBlock = index.slice(start, index.indexOf('const previewSummary', start));
  assert.ok(start > -1 && buildBlock.includes('detectProjectStack(projectFiles)'), 'stack detection must run before the preview decision');
  assert.match(buildBlock, /archive\.preview_stack = previewStack\.kind/);
  assert.match(buildBlock, /archive\.preview_reason = describePreviewFailure\(\{/);
  assert.match(buildBlock, /isolated: e2bProjectPreviewRuntime\.inspect\(\)/);
  assert.doesNotMatch(buildBlock, STATIC_ONLY_PATTERN);
});

test('the client surfaces the detected stack and both HTML copies stay identical', async () => {
  const client = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const serverCopy = await readFile(path.resolve(testDir, '../index.html'), 'utf8');
  assert.equal(client, serverCopy, 'fix.cjs copies server/index.html over client/index.html, so the two must match byte for byte');
  const marker = "p.preview_status==='unsupported'";
  const noteSlice = client.slice(client.indexOf(marker), client.indexOf(marker) + 700);
  assert.ok(client.includes('detected stack: ') && noteSlice.includes('detected stack: '), 'the stack field must be rendered, not only declared');
  assert.match(noteSlice, /preview_reason/, 'the composed reason must be rendered');
  assert.doesNotMatch(client, STATIC_ONLY_PATTERN);
});

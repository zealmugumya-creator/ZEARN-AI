/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * End-to-end browser acceptance for a generated ZEARN static project.
 * Uses the locally installed Chrome executable; generated files are never
 * executed in Node or sent to a hosted sandbox.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import docAgent from '../docAgent.js';
import { addProjectAcceptanceReport, extractProjectArchive, validateProjectFiles } from '../projectBuilder.js';
import { clearProjectPreviewsForTest, createProjectPreview, removeProjectPreview } from '../projectPreview.js';
import { registerPatchRoutes } from '../serverPatch.js';

// Chrome lives in a different place on each platform; probe the usual ones
// instead of shipping a Windows-only path (F-11).
function resolveChrome() {
  if (process.env.ZEARN_CHROME_PATH) return process.env.ZEARN_CHROME_PATH;
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      ]
    : process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Chromium.app/Contents/MacOS/Chromium',
        ]
      : [
          '/usr/bin/google-chrome',
          '/usr/bin/google-chrome-stable',
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
          '/snap/bin/chromium',
        ];
  return candidates.find(candidate => candidate && existsSync(candidate)) || candidates[0];
}

const CHROME = resolveChrome();

function dumpDomWithChrome(url, profile, width, height) {
  return new Promise((resolve, reject) => {
    const child = spawn(CHROME, [
      '--headless', '--disable-gpu',
      '--disable-background-networking', '--disable-extensions', '--no-proxy-server', '--no-first-run',
      '--no-default-browser-check', `--user-data-dir=${profile}`,
      `--window-size=${width},${height}`, '--virtual-time-budget=3000', '--dump-dom', url,
    ], { windowsHide: true });
    const stdout = [];
    const stderr = [];
    const timer = setTimeout(() => child.kill(), 20_000);
    child.stdout.on('data', chunk => stdout.push(chunk));
    child.stderr.on('data', chunk => stderr.push(chunk));
    child.once('error', error => { clearTimeout(timer); reject(error); });
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') });
    });
  });
}

test('generated static project builds, previews, and works in a real browser', async t => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'zearn-chrome-acceptance-'));
  const previousBackendUrl = process.env.BACKEND_URL;
  const previousRenderUrl = process.env.RENDER_EXTERNAL_URL;
  let archive;
  let server;
  let previewId;
  clearProjectPreviewsForTest();

  t.after(async () => {
    if (previewId) removeProjectPreview(previewId, 'browser-acceptance');
    clearProjectPreviewsForTest();
    if (previousBackendUrl === undefined) delete process.env.BACKEND_URL;
    else process.env.BACKEND_URL = previousBackendUrl;
    if (previousRenderUrl === undefined) delete process.env.RENDER_EXTERNAL_URL;
    else process.env.RENDER_EXTERNAL_URL = previousRenderUrl;
    if (server) await new Promise(resolve => server.close(resolve));
    await rm(profile, { recursive: true, force: true });
    if (archive) docAgent.removeFile(archive.filename, archive.user_id);
  });

  const executable = spawnSync(CHROME, ['--version'], { encoding: 'utf8', timeout: 10_000 });
  if (executable.error?.code === 'ENOENT') {
    t.skip(`No Chrome/Chromium executable found at ${CHROME} (${process.platform}); set ZEARN_CHROME_PATH to a local Chrome executable`);
    return;
  }
  assert.equal(executable.status, 0, executable.stderr || executable.error?.message);

  const files = [
    {
      path: 'index.html',
      content: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ZEARN acceptance app</title><style>body{font:16px system-ui;margin:2rem;color:#102030}main{max-width:36rem;margin:auto}input,button{padding:.6rem}#result{font-weight:700}@media(max-width:600px){main{max-width:100%;margin:0}}</style></head>
<body><main><h1>Project preview works</h1><label for="name">Your name</label><input id="name"><button id="greet" type="button">Say hello</button><a id="details-link" href="#details">Details</a><section id="details"><h2>Details</h2></section><p id="result" aria-live="polite"></p><output id="acceptance" data-acceptance="waiting">Waiting for browser check</output><output id="responsive" data-responsive="waiting">Waiting for viewport check</output><output id="navigation" data-navigation="waiting">Waiting for navigation check</output></main><script>
document.querySelector('#greet').addEventListener('click', () => { const name = document.querySelector('#name').value.trim(); document.querySelector('#result').textContent = name ? 'Hello, ' + name + '!' : 'Enter your name'; });
window.addEventListener('load', () => { document.querySelector('#name').value = 'ZEARN'; document.querySelector('#greet').click(); const result = document.querySelector('#result').textContent; const marker = document.querySelector('#acceptance'); const passed = result === 'Hello, ZEARN!'; marker.dataset.acceptance = passed ? 'passed' : 'failed'; marker.textContent = passed ? 'Browser interaction passed' : 'Browser interaction failed: ' + result; const mobile = window.matchMedia('(max-width: 600px)').matches; const responsive = document.querySelector('#responsive'); const layoutPassed = mobile ? getComputedStyle(document.querySelector('main')).marginLeft === '0px' : getComputedStyle(document.querySelector('main')).maxWidth === '576px'; responsive.dataset.responsive = layoutPassed ? 'passed' : 'failed'; responsive.dataset.viewport = window.innerWidth + 'x' + window.innerHeight; document.querySelector('#details-link').click(); const navigation = document.querySelector('#navigation'); navigation.dataset.navigation = location.hash === '#details' ? 'passed' : 'failed'; });
</script></body></html>`,
    },
    { path: 'README.md', content: '# ZEARN synthetic browser acceptance\n\nOpen index.html in a browser, enter a name, and select Say hello to see the greeting. This static project has no install step or external dependencies. The ZEARN browser acceptance test packages and validates it, opens the isolated preview, and checks the form interaction.' },
    { path: 'tests/app.test.js', content: 'test("greeting behavior", () => { const greeting = name => `Hello, ${name}!`; assert.equal(greeting("ZEARN"), "Hello, ZEARN!"); });' },
  ];

  const initialValidation = await validateProjectFiles(files);
  assert.equal(initialValidation.ok, true, initialValidation.issues.join('; '));
  const acceptanceCriteria = ['The greeting form responds to the entered name.', 'The page remains usable on a mobile viewport.'];
  const packagedFiles = addProjectAcceptanceReport({
    files,
    criteria: acceptanceCriteria,
    staticChecks: initialValidation.checked,
    execution: { status: 'not-requested' },
  });
  archive = await docAgent.generateProjectArchive({ title: 'ZEARN browser acceptance', files: packagedFiles, userId: 'browser-acceptance' });
  const recovered = await extractProjectArchive(await (await import('node:fs/promises')).readFile(archive.path));
  assert.deepEqual(recovered.map(file => file.path).sort(), packagedFiles.map(file => file.path).sort());
  const acceptanceReport = recovered.find(file => file.path === 'ZEARN_ACCEPTANCE.md')?.content || '';
  assert.match(acceptanceReport, /The greeting form responds to the entered name/);
  assert.match(acceptanceReport, /The page remains usable on a mobile viewport/);
  assert.equal((acceptanceReport.match(/\*\*Not verified\*\*/g) || []).length, acceptanceCriteria.length);
  assert.match(acceptanceReport, /Status: \*\*not-requested\*\*/);
  const validation = await validateProjectFiles(recovered);
  assert.equal(validation.ok, true, validation.issues.join('; '));

  const app = express();
  app.use(express.json());
  const resolveIdentity = (req, _res, next) => { req.conversationOwnerKey = 'browser-acceptance'; next(); };
  registerPatchRoutes(app, null, async () => '', resolveIdentity, (_req, _res, next) => next());
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  process.env.BACKEND_URL = origin;
  const preview = createProjectPreview({ files: recovered, ownerKey: 'browser-acceptance', projectId: 'synthetic-acceptance' });
  previewId = preview.id;
  const previewUrl = `${origin}/preview/${preview.id}`;

  const response = await fetch(`${origin}/preview/${preview.id}/index.html`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-security-policy'), /sandbox allow-scripts/);
  assert.match(response.headers.get('content-security-policy'), /connect-src 'none'/);
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');

  for (const viewport of [{ width: 1280, height: 900, mode: 'desktop' }, { width: 390, height: 844, mode: 'mobile' }]) {
    const browser = await dumpDomWithChrome(previewUrl, profile, viewport.width, viewport.height);
    assert.equal(browser.code, 0, `${viewport.mode}: ${browser.stderr || `Chrome exited with ${browser.code ?? browser.signal}`}`);
    assert.match(browser.stdout, /<h1>Project preview works<\/h1>/);
    assert.match(browser.stdout, /data-acceptance="passed"/, `${viewport.mode}: ${browser.stdout}`);
    assert.match(browser.stdout, /data-navigation="passed"/, `${viewport.mode}: ${browser.stdout}`);
    assert.match(browser.stdout, /data-responsive="passed"/, `${viewport.mode}: ${browser.stdout}`);
    const measuredViewport = browser.stdout.match(/data-viewport="(\d+)x(\d+)"/);
    assert.ok(measuredViewport, `${viewport.mode}: Chrome did not report its viewport size`);
    assert.equal(Number(measuredViewport[1]) <= 600, viewport.mode === 'mobile', `${viewport.mode}: unexpected viewport ${measuredViewport[1]}x${measuredViewport[2]}`);
    assert.match(browser.stdout, /Hello, ZEARN!/);
    assert.match(browser.stdout, /<title>ZEARN acceptance app<\/title>/);
  }
});

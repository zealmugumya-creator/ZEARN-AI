/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { assertNoSecretsForHosting, scanProjectFilesForSecrets } from '../projectSecretScan.js';
import { createProjectPreview, clearProjectPreviewsForTest } from '../projectPreview.js';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const at = (filePath, content = '') => ({ path: filePath, content });

const GITHUB_TOKEN = 'ghp_16CharactersOrMoreHere0123456789';
const OPENAI_TOKEN = 'sk-AbCdEfGhIjKlMnOpQrStUvWx';
const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dQw4w9WgXcQ4hZk2';
const PRIVATE_KEY = ['-----BEGIN RSA PRIVATE KEY-----', 'MIIEowIBAAKCAQEA7bq9', '-----END RSA PRIVATE KEY-----'].join('\n');

test('a clean dependency-free project scans clean and says how much it read', () => {
  const report = scanProjectFilesForSecrets([
    at('index.html', '<h1>Hello</h1>'),
    at('app.js', 'document.querySelector("h1").textContent = "hi";'),
    at('styles.css', 'body { margin: 0; }'),
  ]);
  assert.equal(report.clean, true);
  assert.equal(report.counts.blocking, 0);
  assert.equal(report.counts.files, 0);
  assert.match(report.summary, /no credential-shaped content in 3 file\(s\)/);
});

test('secret filenames are blocking findings that name the file', () => {
  for (const [filePath, rule] of [['.env', 'dot-env-file'], ['.env.production', 'dot-env-file'], ['deploy/id_ed25519', 'private-key-file'], ['certs/server.pem', 'key-material-file'], ['config/credentials.json', 'credential-file-name']]) {
    const report = scanProjectFilesForSecrets([at(filePath, 'placeholder')]);
    const finding = report.findings.find(item => item.rule === rule);
    assert.ok(finding, `${filePath} should be reported as ${rule}`);
    assert.equal(finding.severity, 'blocking');
    assert.equal(report.affectedPaths[0], filePath);
  }
});

test('provider tokens, private keys and JWTs are found at the right line', () => {
  const report = scanProjectFilesForSecrets([
    at('src/api.js', `const first = 1;\nconst token = "${GITHUB_TOKEN}";\nconst key = "${OPENAI_TOKEN}";`),
    at('src/jwt.js', `const session = "${JWT}";`),
    at('src/key.js', PRIVATE_KEY),
  ]);
  const github = report.findings.find(item => item.rule === 'provider-token-prefix' && item.path === 'src/api.js');
  assert.equal(github.line, 2);
  assert.equal(report.findings.filter(item => item.path === 'src/key.js').length, 1, 'a private key is one finding, not also an assignment');
  assert.equal(report.findings.find(item => item.path === 'src/key.js').rule, 'private-key-block');
  assert.ok(report.findings.some(item => item.rule === 'json-web-token'));
  assert.ok(report.counts.blocking === 3, `expected three blocking files, saw ${JSON.stringify(report.findings.map(item => item.path))}`);
});

test('no finding, summary or refusal message ever contains the value', () => {
  const files = [at('src/api.js', `const token = "${GITHUB_TOKEN}";\nconst key = "${OPENAI_TOKEN}";`), at('src/jwt.js', JWT), at('src/key.js', PRIVATE_KEY), at('.env', 'API_KEY=super-secret-value-1234')];
  const report = scanProjectFilesForSecrets(files);
  const serialized = JSON.stringify(report);
  for (const secret of [GITHUB_TOKEN, OPENAI_TOKEN, JWT, 'MIIEowIBAAKCAQEA7bq9', 'super-secret-value-1234']) {
    assert.equal(serialized.includes(secret), false, `the scan report must not echo ${secret.slice(0, 6)}…`);
  }
  assert.match(serialized, /<masked, \d+ characters>/);
  let refusal = '';
  try { assertNoSecretsForHosting(files); } catch (error) { refusal = error.message; }
  assert.match(refusal, /Secret scan refused public hosting for 4 file\(s\): src\/api\.js/);
  assert.equal(refusal.includes(GITHUB_TOKEN), false);
});

test('review-only findings do not block hosting but are still reported', () => {
  const blob = `const sample = "${'A'.repeat(48)}";`;
  const report = scanProjectFilesForSecrets([at('app.js', blob)]);
  assert.equal(report.counts.blocking, 0);
  assert.equal(report.counts.review, 1);
  assert.equal(report.findings[0].rule, 'long-encoded-blob');
  assert.doesNotThrow(() => assertNoSecretsForHosting([at('app.js', blob)]));
});

test('an assignment is reported with its key name and a mask, at review severity', () => {
  const report = scanProjectFilesForSecrets([at('src/config.js', 'const apiKey = "abc12345def67890";')]);
  assert.equal(report.findings[0].rule, 'credential-assignment');
  assert.equal(report.findings[0].severity, 'review');
  assert.match(report.findings[0].masked, /^apiKey = <masked, \d+ characters>$/);
});

test('findings are capped and the cap is declared', () => {
  const files = Array.from({ length: 70 }, (_, index) => at(`src/file${index}.js`, `const token = "${OPENAI_TOKEN}";`));
  const report = scanProjectFilesForSecrets(files);
  assert.equal(report.findings.length, 60);
  assert.equal(report.truncated, true);
  assert.equal(report.scannedFiles, 70);
});

test('the static preview refuses to publish a project with a blocking secret', () => {
  clearProjectPreviewsForTest();
  assert.throws(() => createProjectPreview({
    files: [at('index.html', '<h1>hi</h1>'), at('app.js', `const session = "${JWT}";`)],
    ownerKey: 'user:scan',
  }), /Secret scan refused public hosting for 1 file\(s\): app\.js/);
  const safe = createProjectPreview({ files: [at('index.html', '<h1>hi</h1>')], ownerKey: 'user:scan' });
  assert.ok(safe?.id, 'a clean project must still be previewable');
  clearProjectPreviewsForTest();
});

test('the runtime validator and the scanner share one rule set', async () => {
  const runtime = await readFile(path.resolve(testDir, '../e2bProjectRuntime.js'), 'utf8');
  assert.match(runtime, /import \{ SECRET_CONTENT, SECRET_PATH \} from '\.\/projectSecretScan\.js';/);
  assert.doesNotMatch(runtime, /^const SECRET_CONTENT = /m, 'the runtime must not keep a second copy of the content rule');
  assert.doesNotMatch(runtime, /^const SECRET_PATH = /m, 'the runtime must not keep a second copy of the path rule');
});

test('the export path scans before packaging and records the result', async () => {
  const index = await readFile(path.resolve(testDir, '../index.js'), 'utf8');
  const scanAt = index.indexOf('const secretScan = scanProjectFilesForSecrets(projectFiles);');
  const packageAt = index.indexOf('docAgent.generateProjectArchive({ title: deriveDocTitle(safeTaskSummary)', scanAt);
  assert.ok(scanAt > -1, 'the delivery path must scan the generated files');
  assert.ok(packageAt > scanAt, 'the scan must run before the ZIP is generated');
  const block = index.slice(scanAt, index.indexOf('const reviewSummary', scanAt));
  assert.match(block, /archive\.secret_scan = \{/);
  assert.match(block, /status: secretScan\.clean \? 'clean' : 'findings'/);
  assert.match(block, /secretScan\.affectedPaths\.join\(', '\)/);
  assert.match(block, /\$\{secretSentence\}\$\{previewSummary\}/, 'the scan must be told to the user');
});

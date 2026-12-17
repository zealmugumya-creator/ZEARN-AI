import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BLUEPRINTS, buildBlueprintProject, deriveName, selectBlueprint, serializeProjectFiles } from '../blueprintBuilder.js';
import { parseProjectFiles, validateProjectFiles, extractAcceptanceCriteria } from '../projectBuilder.js';

const dir = path.dirname(fileURLToPath(import.meta.url));

test('requests map to the right blueprint, and unrelated ones to none', () => {
  assert.equal(selectBlueprint('Build a website for farmers with all the backend ready'), 'farm-marketplace');
  assert.equal(selectBlueprint('make an agricultural marketplace app'), 'farm-marketplace');
  assert.equal(selectBlueprint('Build a to-do web app with local storage'), 'todo-app');
  assert.equal(selectBlueprint('create a landing page for my bakery'), 'business-site');
  assert.equal(selectBlueprint('how do I bake bread?'), null);
  assert.equal(selectBlueprint('write a trading bot in rust'), null);
  assert.equal(buildBlueprintProject('write a trading bot in rust'), null);
});

test('project names are taken from the request but only keep safe characters', () => {
  assert.equal(deriveName('Build a website called Kampala Bakers for my bakery', 'X'), 'Kampala Bakers');
  assert.equal(deriveName('site named "Green & Co".', 'X'), 'Green & Co');
  assert.equal(deriveName('called <script>alert(1)</script>', 'Fallback'), 'Fallback');
  assert.equal(deriveName('no name here', 'Fallback'), 'Fallback');
});

test('every blueprint passes ZEARN static validation and lists acceptance criteria', async () => {
  for (const id of Object.keys(BLUEPRINTS)) {
    const request = { 'farm-marketplace': 'Build a farmers marketplace app', 'todo-app': 'Build a to-do app', 'business-site': 'Build a business website' }[id];
    const built = buildBlueprintProject(request);
    assert.equal(built.id, id);
    assert.ok(!built.files.some(f => /\{\{[A-Z_]+\}\}/.test(f.content)), `${id}: no unfilled tokens`);
    const files = parseProjectFiles(serializeProjectFiles(built.files));
    assert.deepEqual(files.map(f => f.content.replace(/\n+$/, "")), built.files.map(f => f.content.replace(/\n+$/, "")), `${id}: serialising and parsing loses nothing`);
    const validation = await validateProjectFiles(files);
    assert.deepEqual(validation.issues, [], `${id}: ${validation.issues?.join('; ')}`);
    assert.equal(extractAcceptanceCriteria(built.brief).length, BLUEPRINTS[id].criteria.length);
  }
});

test('the generated projects really pass their own tests (run for real, no install needed)', () => {
  for (const request of ['Build a farmers marketplace app', 'Build a to-do app', 'Build a business website']) {
    const built = buildBlueprintProject(request);
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'zearn-blueprint-'));
    try {
      for (const f of built.files) {
        const target = path.join(out, f.path);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, f.content);
      }
      const run = spawnSync(process.execPath, ['--test'], { cwd: out, encoding: 'utf8', timeout: 90000, env: { PATH: process.env.PATH } });
      assert.equal(run.status, 0, `${built.id} tests failed:\n${run.stdout}\n${run.stderr}`);
      assert.match(run.stdout, /# fail 0/);
    } finally { fs.rmSync(out, { recursive: true, force: true }); }
  }
});

test('the build route falls back to a blueprint when no model answers, and says so', () => {
  const source = fs.readFileSync(path.join(dir, '../index.js'), 'utf8');
  const route = source.slice(source.indexOf("app.post('/api/agent/build'"));
  assert.match(route, /const blueprint = buildBlueprintProject\(task\)/);
  assert.match(route, /if \(!persistedBrief && blueprint && modelOffline\(planResult\)\) useBlueprint\(/);
  assert.match(route, /if \(!savedDraft && !blueprintMode && blueprint && modelOffline\(codeResult\)\) useBlueprint\(/);
  assert.match(route, /if \(modelOffline\(repair\) && blueprint && !blueprintMode\)/);
  assert.match(route, /no AI model, no API key/, 'the user is told a blueprint was used');
  assert.match(route, /blueprintMode \? \{ provider: 'offline', response: '' \}/, 'a blueprint is never rewritten by the model review');
});

test('the no-model message names each provider and why it is paused', () => {
  const providers = fs.readFileSync(path.join(dir, '../aiProviders.js'), 'utf8');
  assert.equal((providers.match(/noteFailure\(/g) || []).length, 7, 'every cooldown site records the failure category');
  assert.match(providers, /\$\{lastFailure\[n\] \|\| 'failed'\}, \$\{sec\}s/);
  const diagnostics = fs.readFileSync(path.join(dir, '../aiDiagnostics.js'), 'utf8');
  for (const code of ['402', '408', '413', '422']) assert.match(diagnostics, new RegExp(`status === ${code}`));
});

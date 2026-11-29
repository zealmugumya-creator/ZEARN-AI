/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { comparePair } from '../pagePairs.js';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { shouldCopyServerPage } = require('../buildPolicy.cjs');

// Which pages does the deploy step copy? Read it from fix.cjs so this test cannot drift from the script.
const fixSource = readFileSync(new URL('../fix.cjs', import.meta.url), 'utf8');
const COPIED = [...fixSource.matchAll(/\[\s*'([\w.-]+\.html)'\s*,\s*'\.\.\/client\/[\w.-]+\.html'\s*\]/g)].map(m => m[1]);

// Pages that were reconciled and must now stay byte-identical. Add a page here once it is fixed.
const RECONCILED = ['index.html', 'mcp-panel.html', 'zearn-living.html', 'admin.html', 'vision-panel.html', 'zearn-monitor.html', 'network.html', 'zearn-console.html', 'zearn-home.html', 'command-center.html'];

// notebook.html is intentionally protected: the client copy contains substantial UI
// absent from the server copy, and fix.cjs must preserve it until manual reconciliation.
const KNOWN_DRIFT = ['notebook.html'];

const state = name => {
  const s = new URL(`../${name}`, import.meta.url), c = new URL(`../../client/${name}`, import.meta.url);
  return comparePair(existsSync(s) ? readFileSync(s) : null, existsSync(c) ? readFileSync(c) : null);
};

test('the deploy step copies the pages this test expects', () => {
  assert.ok(COPIED.length >= 10, `parsed only ${COPIED.length} pages from fix.cjs`);
  for (const name of [...RECONCILED, ...KNOWN_DRIFT]) assert.ok(COPIED.includes(name), `${name} is not copied by fix.cjs any more; update this test`);
});

for (const name of RECONCILED) {
  test(`${name}: server and client copies are identical (a deploy cannot change the live page)`, () => {
    assert.equal(state(name).state, 'same');
  });
}

test('no copied page has started to drift unnoticed', () => {
  const drifting = COPIED.filter(n => !RECONCILED.includes(n) && state(n).state === 'differs');
  const unexpected = drifting.filter(n => !KNOWN_DRIFT.includes(n));
  assert.deepEqual(unexpected, [], `New drift: ${unexpected.join(', ')}. Make the copies identical, do not add to KNOWN_DRIFT.`);
});

test('known-drift pages that were fixed must move to RECONCILED (the list only shrinks)', () => {
  const fixed = KNOWN_DRIFT.filter(n => state(n).state === 'same');
  assert.deepEqual(fixed, [], `${fixed.join(', ')} now identical: move to RECONCILED.`);
});

test('the high-risk notebook remains protected from server overwrite', () => {
  const highRisk = COPIED.filter(n => state(n).risk === 'high');
  assert.deepEqual(highRisk, ['notebook.html']);
  const notebook = state('notebook.html');
  assert.equal(shouldCopyServerPage(notebook.serverBytes, notebook.clientBytes, false), false);
});

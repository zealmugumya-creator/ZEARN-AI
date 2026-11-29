/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { floatSupported, copyStyles, FLOAT_SIZE, NO_FLOAT_HELP } from '../../client/ultron/orb.js';

test('floating is offered only where Document Picture-in-Picture exists, with an honest fallback', () => {
  assert.equal(floatSupported({ documentPictureInPicture: {} }), true);
  assert.equal(floatSupported({}), false);
  assert.equal(floatSupported(undefined), false);
  assert.match(NO_FLOAT_HELP, /Chrome or Edge/);
  assert.match(NO_FLOAT_HELP, /PowerToys/);
  assert.ok(FLOAT_SIZE.width >= 300 && FLOAT_SIZE.height >= 400);
});

test('copyStyles clones every style block into the empty floating document', () => {
  const appended = [];
  const from = { documentElement: { lang: 'en-GB' }, querySelectorAll: () => [{ cloneNode: () => ({ tag: 'style1' }) }, { cloneNode: () => ({ tag: 'style2' }) }] };
  const to = { documentElement: {}, head: { append: (n) => appended.push(n) }, createElement: () => ({}) };
  copyStyles(from, to);
  assert.deepEqual(appended.slice(0, 2), [{ tag: 'style1' }, { tag: 'style2' }]);
  assert.equal(to.documentElement.lang, 'en-GB');
  assert.equal(appended.length, 3, 'two styles plus a viewport meta');
});

test('orb page wiring: float button, lookups inside the floating window, state on both bodies, polling while floating', async () => {
  const js = await readFile(new URL('../../client/ultron/orb.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../../client/orb.html', import.meta.url), 'utf8');
  assert.match(html, /id="float"/);
  assert.doesNotMatch(html, /cannot stay above other windows/, 'the old "cannot float" note must be gone');
  assert.match(js, /floatWin\?\.document\.getElementById\(id\) \|\| document\.getElementById\(id\)/);
  assert.match(js, /bodies\(\)\.forEach\(\(b\) => \{ b\.dataset\.s = st; \}\)/);
  assert.match(js, /!document\.hidden \|\| floatWin/);
  assert.match(js, /requestWindow\(\{ \.\.\.FLOAT_SIZE \}\)/);
  assert.doesNotMatch(js, /innerHTML/);
  const ultron = await readFile(new URL('../../client/ultron.html', import.meta.url), 'utf8');
  assert.match(ultron, /href="orb\.html"[^>]*>FLOATING ORB/);
});

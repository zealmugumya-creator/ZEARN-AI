import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const nn = await import(pathToFileURL(path.resolve(here, '../../client/labs/nn.js')).href);

test('same seed gives the same network, different seeds differ', () => {
  const a = nn.createNet({ hidden: 2, seed: 18 }), b = nn.createNet({ hidden: 2, seed: 18 }), c = nn.createNet({ hidden: 2, seed: 19 });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.W, c.W);
});

test('analytic gradients match numerical gradients (backprop is correct)', () => {
  const net = nn.createNet({ hidden: 3, seed: 5 });
  const { gW, gb, gV, gc } = nn.gradients(net);
  const eps = 1e-6;
  const num = (get, set) => { const v = get(); set(v + eps); const hi = nn.loss(net); set(v - eps); const lo = nn.loss(net); set(v); return (hi - lo) / (2 * eps); };
  for (let j = 0; j < 3; j++) {
    for (const i of [0, 1]) assert.ok(Math.abs(num(() => net.W[i][j], v => { net.W[i][j] = v; }) - gW[i][j]) < 1e-6, `W[${i}][${j}]`);
    assert.ok(Math.abs(num(() => net.b[j], v => { net.b[j] = v; }) - gb[j]) < 1e-6, 'b');
    assert.ok(Math.abs(num(() => net.V[j], v => { net.V[j] = v; }) - gV[j]) < 1e-6, 'V');
  }
  assert.ok(Math.abs(num(() => net.c, v => { net.c = v; }) - gc) < 1e-6, 'c');
});

test('lesson seed: starts wrong, improves after one update, solves XOR in 5000 steps', () => {
  const net = nn.createNet({ hidden: 2, seed: nn.LESSON_SEED });
  const p0 = nn.forward(net, [1, 0]).p;
  assert.ok(p0 < 0.5, 'untrained network says OFF for (1,0), target is ON');
  const before = nn.loss(net);
  nn.trainStep(net, 1);
  assert.ok(nn.forward(net, [1, 0]).p > p0 && nn.loss(net) < before, 'one update helps');
  nn.train(net, 4999, 1);
  assert.equal(nn.correctCount(net), 4, 'all four switch combinations right');
  assert.ok(nn.loss(net) < 0.01);
});

test('one hidden neuron can never solve XOR; four always can (what the lab teaches)', () => {
  for (let s = 1; s <= 6; s++) assert.ok(nn.correctCount(nn.train(nn.createNet({ hidden: 1, seed: s }), 4000, 1)) < 4, 'H=1 seed ' + s);
  for (let s = 1; s <= 6; s++) assert.equal(nn.correctCount(nn.train(nn.createNet({ hidden: 4, seed: s }), 4000, 1)), 4, 'H=4 seed ' + s);
});

test('hidden size is clamped and the labs pages exist without external script hosts', async () => {
  assert.equal(nn.createNet({ hidden: 99 }).H, 8);
  assert.equal(nn.createNet({ hidden: 0 }).H, 1);
  const html = await readFile(path.resolve(here, '../../client/labs.html'), 'utf8');
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html), 'labs page loads nothing from other hosts');
  assert.match(html, /labs\/neural-lab\.js/);
});

test('the ZEARN menu opens the Labs page', async () => {
  const html = await readFile(path.resolve(here, '../../client/index.html'), 'utf8');
  assert.match(html, /openEmbedded\('\/labs\.html','ZEARN Labs'\)/);
  assert.equal(html, await readFile(path.resolve(here, '../index.html'), 'utf8'), 'client and server copies match');
});

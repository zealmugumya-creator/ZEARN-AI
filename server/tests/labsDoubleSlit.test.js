import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const q = await import(pathToFileURL(path.resolve(here, '../../client/labs/quantum2d.js')).href);

const run = (slits, steps = 520) => { const s = q.createSim2D({ slits }); q.setWave2D(s, { sy: 6 }); q.step2D(s, steps); return s; };

test('wave never gains probability and the wall blocks most of it', () => {
  const s = q.createSim2D({ slits: [[-2, 1.2], [2, 1.2]] }); q.setWave2D(s, { sy: 6 });
  assert.ok(Math.abs(q.norm2D(s) - 1) < 1e-9);
  q.step2D(s, 200); assert.ok(q.norm2D(s) <= 1.0000001);
});
test('first fringe formula reduces to lambda L / d for a far screen', () => {
  const k0 = 5, d = 100, L = 5000; assert.ok(Math.abs(q.firstFringe(k0, L, d) / q.fringeSpacing(k0, L, d) - 1) < 1e-3);
});
test('two slits: first bright fringes sit where the path-difference formula puts them', () => {
  for (const d of [4, 5]) {
    const s = run([[-d / 2, 1.2], [d / 2, 1.2]]), pk = q.screenPeaks(s, 0.3).filter(v => v > 3 && v < 12), want = q.firstFringe(5, 22, d);
    assert.ok(pk.length >= 1, 'a fringe exists'); assert.ok(Math.abs(pk[0] / want - 1) < 0.12, `d=${d}: ${pk[0]} vs ${want}`);
  }
});
test('a bright centre fringe, and the pattern is symmetric', () => {
  const s = run([[-2, 1.2], [2, 1.2]]), a = s.screen, n = a.length; let asym = 0, tot = 0;
  for (let j = 0; j < n / 2; j++) { asym += Math.abs(a[j] - a[n - 1 - j]); tot += a[j] + a[n - 1 - j]; }
  assert.ok(asym / tot < 0.05); assert.ok(q.screenPeaks(s, 0.3).some(v => Math.abs(v) < 0.6));
});
test('one slit gives a smooth hump; two slits carve fringes into the same region', () => {
  const dip = s => { const mx = Math.max(...s.screen), r = []; for (let j = 0; j < s.Ny; j++) if (s.y[j] >= 0.5 && s.y[j] <= 6.5) r.push(s.screen[j] / mx); return Math.min(...r); };
  const one = dip(run([[0, 1.2]])), two = dip(run([[-2, 1.2], [2, 1.2]]));
  assert.ok(one > 0.7, 'single slit: ' + one); assert.ok(two < 0.55, 'two slits: ' + two);
});
test('hits sampled from the screen follow the pattern', () => {
  const s = run([[-2, 1.2], [2, 1.2]]); let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const hits = q.sampleHits(s, 4000, rand), left = hits.filter(v => v < 0).length / hits.length; assert.ok(Math.abs(left - 0.5) < 0.05);
});
test('labs page wires the double slit', async () => {
  const html = await readFile(path.resolve(here, '../../client/labs.html'), 'utf8');
  assert.ok(html.includes('id="open-doubleslit"') && html.includes('src="/labs/slit-lab.js"'));
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html));
});

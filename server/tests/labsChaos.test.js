import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ch = await import(pathToFileURL(path.resolve(here, '../../client/labs/chaos.js')).href);

test('the fixed points of the Lorenz equations have zero velocity', () => {
  for (const f of ch.fixedPoints()) for (const v of ch.deriv(f)) assert.ok(Math.abs(v) < 1e-9);
  assert.equal(ch.fixedPoints({ ...ch.DEFAULTS, rho: 0.5 }).length, 1, 'only the origin when rho <= 1');
});

test('RK4 error falls at least fourth-order when the step is halved', () => {
  let ref = [1, 1, 1]; for (let i = 0; i < 2000; i++) ref = ch.rk4(ref, 0.0005);
  const err = dt => { let x = [1, 1, 1]; for (let i = 0; i < Math.round(1 / dt); i++) x = ch.rk4(x, dt); return ch.dist(x, ref); };
  assert.ok(err(0.02) / err(0.01) > 12);
});

test('a billionth of a difference grows until the paths are completely different', () => {
  const p = ch.createPair({ epsilon: 1e-9 });
  assert.equal(ch.dist(p.a, p.b).toExponential(0), '1e-9');
  ch.stepPair(p, Math.round(45 / 0.005));
  assert.ok(ch.dist(p.a, p.b) > 1, 'the gap became larger than 1 (the attractor is about 50 wide)');
  const lam = ch.estimateLyapunov(p.log, 1e-9);
  assert.ok(lam > 0.6 && lam < 1.2, `growth rate ${lam} is near the published value 0.906`);
});

test('a smaller nudge delays the split; no nudge never splits', () => {
  const split = e => { const p = ch.createPair({ epsilon: e }); ch.stepPair(p, Math.round(50 / 0.005)); return ch.splitTime(p.log); };
  const [a, b, c] = [split(1e-3), split(1e-6), split(1e-9)];
  assert.ok(a < b && b < c, `${a} < ${b} < ${c}`);
  const same = ch.createPair({ epsilon: 0 }); ch.stepPair(same, 4000);
  assert.equal(ch.dist(same.a, same.b), 0);
});

test('below rho = 1 the system is not chaotic: two paths come together', () => {
  const p = ch.createPair({ epsilon: 1e-3, params: { ...ch.DEFAULTS, rho: 0.5 } });
  ch.stepPair(p, 8000); // 40 time units; the slowest decay rate here is about 0.48 per unit
  assert.ok(ch.dist(p.a, p.b) < 1e-9);
});

test('the Labs page offers the chaos lab and loads only its own scripts', async () => {
  const html = await readFile(path.resolve(here, '../../client/labs.html'), 'utf8');
  assert.match(html, /id="open-chaos"/);
  assert.match(html, /src="\/labs\/chaos-lab\.js"/);
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html), 'nothing is loaded from other hosts');
  const lab = await readFile(path.resolve(here, '../../client/labs/chaos-lab.js'), 'utf8');
  assert.match(lab, /from '\.\/chaos\.js'/);
});

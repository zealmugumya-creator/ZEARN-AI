import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const q = await import(pathToFileURL(path.resolve(here, '../../client/labs/quantum.js')).href);

test('FFT: a round trip returns the input and a single wave lands in one bin', () => {
  const n = 64, re = Float64Array.from({ length: n }, (_, i) => Math.cos((2 * Math.PI * 5 * i) / n)), im = new Float64Array(n), orig = Float64Array.from(re);
  q.fft(re, im);
  const power = Array.from(re, (r, i) => r * r + im[i] * im[i]); assert.ok(power[5] > 900 && power[n - 5] > 900 && power[6] < 1e-18);
  q.fft(re, im, true); for (let i = 0; i < n; i++) assert.ok(Math.abs(re[i] - orig[i]) < 1e-12);
});

test('a free packet keeps total probability 1 and spreads exactly as the formula says', () => {
  const s = q.createSim({ absorb: false }); q.setWave(s, q.gaussian(0, 0, 1.5));
  assert.ok(Math.abs(q.stdX(s) * q.stdK(s) - 0.5) < 1e-3, 'starts at the minimum uncertainty, sigma_x * sigma_k = 1/2');
  q.step(s, 500);
  assert.ok(Math.abs(q.norm(s) - 1) < 1e-9);
  const exact = 1.5 * Math.sqrt(1 + (s.t / (2 * 1.5 * 1.5)) ** 2);
  assert.ok(Math.abs(q.stdX(s) / exact - 1) < 1e-4, `${q.stdX(s)} vs ${exact}`);
  assert.ok(q.stdX(s) * q.stdK(s) > 0.5, 'and the uncertainty product only grows');
});

test('tunnelling: the simulated transmitted probability matches the exact barrier formula averaged over the packet', () => {
  const V0 = 2, a = 1.5;
  for (const E of [1, 2.5]) {
    const k0 = Math.sqrt(2 * E), s = q.createSim({ V: q.barrier(V0, a) }); q.setWave(s, q.gaussian(-12, k0, 1.5));
    const predicted = q.packetTransmission(s, V0, a), e0 = q.energy(s);
    q.step(s, Math.round(20 / k0 / s.dt));
    const right = q.probability(s, a / 2 + 0.5, 30), left = q.probability(s, -30, -a / 2 - 0.5), inside = q.probability(s, -a / 2 - 0.5, a / 2 + 0.5);
    assert.ok(Math.abs(right - predicted) < 0.03, `E=${E}: simulated ${right}, predicted ${predicted}`);
    assert.ok(Math.abs(left + inside + right - q.norm(s)) < 1e-9);
    assert.ok(Math.abs(q.energy(s) / e0 - 1) < 0.01, 'energy is conserved through the collision');
    if (E < V0) assert.ok(right > 0.05, 'a particle with less energy than the barrier still gets through');
  }
});

test('transmission formula: exactly 1 at a resonance, falls with barrier width, and a packet beats its central energy', () => {
  const V0 = 2, a = 1.5, kRes = Math.sqrt(2 * (V0 + (Math.PI / a) ** 2 / 2)); // q a = pi
  assert.ok(Math.abs(q.transmission(kRes, V0, a) - 1) < 1e-12);
  assert.ok(q.transmission(1, V0, 2) < q.transmission(1, V0, 1));
  const s = q.createSim({ V: q.barrier(V0, a) }); q.setWave(s, q.gaussian(-12, 1.4142, 1.5));
  assert.ok(q.packetTransmission(s, V0, a) > q.transmission(1.4142, V0, a), 'higher-energy parts of the packet tunnel more');
});

test('harmonic oscillator: eigenstates are normalised, stay put, and turn with phase exp(-i E t)', () => {
  const dx = 0.001; let n2 = 0, cross = 0; for (let x = -10; x < 10; x += dx) { n2 += q.oscillatorState(3)(x) ** 2 * dx; cross += q.oscillatorState(1)(x) * q.oscillatorState(3)(x) * dx; }
  assert.ok(Math.abs(n2 - 1) < 1e-6 && Math.abs(cross) < 1e-6);
  for (const n of [0, 2, 3]) {
    const o = q.createSim({ V: q.oscillatorPotential, absorb: false }); q.setWave(o, x => [q.oscillatorState(n)(x), 0]);
    const d0 = Float64Array.from(o.re, (r, i) => r * r + o.im[i] ** 2); q.step(o, 500); // t = 10
    let dev = 0, ovR = 0, ovI = 0; for (let i = 0; i < o.N; i++) { dev = Math.max(dev, Math.abs(o.re[i] ** 2 + o.im[i] ** 2 - d0[i])); const f = q.oscillatorState(n)(o.x[i]); ovR += f * o.re[i] * o.dx; ovI += f * o.im[i] * o.dx; }
    assert.ok(dev < 1e-4, `n=${n} density moved by ${dev}`);
    const err = Math.atan2(ovI, ovR) + q.oscillatorEnergy(n) * 10; assert.ok(Math.abs(Math.atan2(Math.sin(err), Math.cos(err))) < 2e-3, `n=${n} phase error ${err}`);
    assert.ok(Math.abs(q.energy(o) - q.oscillatorEnergy(n)) < 1e-3);
  }
});

test('a displaced ground state swings like a ball on a spring (Ehrenfest) without changing shape', () => {
  const c = q.createSim({ V: q.oscillatorPotential, absorb: false }); q.setWave(c, q.coherentState(3));
  for (let i = 0; i < 6; i++) { q.step(c, 150); assert.ok(Math.abs(q.meanX(c) - 3 * Math.cos(c.t)) < 2e-3, `t=${c.t}`); assert.ok(Math.abs(q.stdX(c) - Math.SQRT1_2) < 2e-3); }
});

test('the Labs page offers the quantum lab and loads only its own scripts', async () => {
  const html = await readFile(path.resolve(here, '../../client/labs.html'), 'utf8');
  assert.match(html, /id="open-quantum"/);
  assert.match(html, /src="\/labs\/quantum-lab\.js"/);
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html));
});

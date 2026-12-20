import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const bh = await import(pathToFileURL(path.resolve(here, '../../client/labs/bh.js')).href);

test('Schwarzschild radius is 2.953 km per solar mass; capture threshold is 3*sqrt(3)/2 r_s', () => {
  assert.ok(Math.abs(bh.RS_KM_PER_SOLAR_MASS - 2.9533) < 1e-3);
  assert.ok(Math.abs(bh.schwarzschildRadiusKm(4.0e6) - 1.181e7) < 1e5, 'Sagittarius A*, about 12 million km');
  assert.ok(Math.abs(bh.B_CRIT - 2.598076) < 1e-5);
});

test('light grazing the Sun bends 1.75 arcseconds (Eddington 1919), and the exact integral agrees', () => {
  const b = 695700 / bh.RS_KM_PER_SOLAR_MASS; // solar radius in units of r_s
  const exact = bh.deflection(b) / bh.ARCSEC, weak = bh.weakDeflection(b) / bh.ARCSEC;
  assert.ok(Math.abs(weak - 1.75) < 0.01, `weak-field ${weak}`);
  assert.ok(Math.abs(exact - weak) < 0.001, `exact ${exact}`);
});

test('far from the hole the exact deflection approaches 2 r_s / b; the first correction is 15*pi/16 (r_s/b)^2', () => {
  assert.ok(Math.abs(bh.deflection(1e4) / bh.weakDeflection(1e4) - 1) < 5e-4);
  const b = 50, corr = (15 * Math.PI / 16) / (b * b);
  assert.ok(Math.abs(bh.deflection(b) - (2 / b + corr)) < 2e-4);
});

test('rays with b below 2.598 r_s are captured, above it they escape, and near it they wind round the photon sphere', () => {
  assert.equal(bh.traceRay(bh.B_CRIT * 0.995).captured, true);
  assert.equal(bh.traceRay(bh.B_CRIT * 1.005).captured, false);
  assert.equal(bh.traceRay(-1.5).captured, true, 'works below the axis too');
  assert.equal(bh.turningU(2), null);
  const near = bh.totalSweepFromInfinity(bh.B_CRIT * (1 + 1e-6));
  assert.ok(near > 16, `sweep ${near} rad is more than two and a half full turns`);
  let last = Infinity; for (const b of [2.7, 3, 4, 6, 10, 30]) { const d = bh.deflection(b); assert.ok(d < last); last = d; }
});

test('the step-by-step ray tracer agrees with the integral', () => {
  for (const b of [3, 5, 8]) {
    const r = bh.traceRay(b, { R0: 400 }), psi0 = Math.asin(b / 400);
    const measured = r.outAngle + psi0 - Math.PI;
    assert.ok(Math.abs(measured / bh.deflection(b) - 1) < 0.015, `b=${b}: ${measured} vs ${bh.deflection(b)}`);
  }
});

test('clocks: 45.7 microseconds a day for GPS, sqrt(1 - r_s/r) elsewhere', () => {
  const gps = bh.clockDifferencePerDay(5.9722e24, 6.371e6, 2.6571e7);
  assert.ok(Math.abs(gps - 45.7) < 0.2, `GPS ${gps}`);
  assert.ok(Math.abs(bh.timeRate(2) - Math.SQRT1_2) < 1e-12);
  assert.equal(bh.timeRate(1), 0);
  assert.ok(Math.abs(bh.redshift(1.5) - (Math.sqrt(3) - 1)) < 1e-12);
});

test('seen from far away the shadow is B_CRIT / distance and the Einstein ring is sqrt(2 r_s / distance)', () => {
  assert.ok(Math.abs(bh.shadowAngle(1e4) * 1e4 / bh.B_CRIT - 1) < 1e-3);
  const ring = bh.einsteinRing(1e5);
  assert.ok(Math.abs(ring.psi / Math.sqrt(2 / 1e5) - 1) < 0.005, `ring ${ring.psi}`);
  // closer in, the next-order term (15 pi / 16)(r_s / b)^2 pushes the ring out by about 1%
  const mid = bh.einsteinRing(2000);
  assert.ok(mid.psi > Math.sqrt(2 / 2000) && mid.psi / Math.sqrt(2 / 2000) < 1.02);
  const near = bh.einsteinRing(20);
  assert.ok(near.psi > bh.shadowAngle(20), 'the ring lies outside the shadow');
});

test('shadow sizes match what the Event Horizon Telescope saw (about 52 and 42 microarcseconds)', () => {
  const [, sgra, m87] = bh.PRESETS;
  const a = bh.shadowDiameterMicroarcsec(sgra.mass, sgra.distanceKm), m = bh.shadowDiameterMicroarcsec(m87.mass, m87.distanceKm);
  assert.ok(Math.abs(a - 52) < 6, `Sgr A* ${a}`);
  assert.ok(Math.abs(m - 42) < 6, `M87* ${m}`);
});

test('the sweep table matches direct integration and reports the shadow', () => {
  const t = bh.makeSweepTable(20);
  for (const b of [2.62, 3.4, 7, 15]) assert.ok(Math.abs(t.sweep(b) / bh.totalSweep(b, 20) - 1) < 2e-3, `b=${b}`);
  assert.equal(t.sweep(2.5), null);
});

test('labs page offers the black hole lab and still loads only its own scripts', async () => {
  const html = await readFile(path.resolve(here, '../../client/labs.html'), 'utf8');
  assert.match(html, /id="open-bh"/);
  assert.match(html, /src="\/labs\/bh-lab\.js"/);
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html));
});

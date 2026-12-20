// ZEARN Labs — one particle in two dimensions (the double slit), hbar = mass = 1.
// Same split-operator method as quantum.js, with a 2D FFT. A wall with slits is a hard mask
// (the wave is set to zero inside the wall), so nothing leaks through the solid part.
// Pure functions, no DOM.
import { fft } from './quantum.js';

export function createSim2D({ Nx = 256, Ny = 128, Lx = 64, Ly = 48, dt = 0.02, wallX = -6, wallT = 0.5, slits = [], screenX = 16 } = {}) {
  const dx = Lx / Nx, dy = Ly / Ny;
  const x = Float64Array.from({ length: Nx }, (_, i) => -Lx / 2 + (i + 0.5) * dx);
  const y = Float64Array.from({ length: Ny }, (_, j) => -Ly / 2 + (j + 0.5) * dy);
  const kx = Float64Array.from({ length: Nx }, (_, i) => ((i < Nx / 2 ? i : i - Nx) * 2 * Math.PI) / Lx);
  const ky = Float64Array.from({ length: Ny }, (_, j) => ((j < Ny / 2 ? j : j - Ny) * 2 * Math.PI) / Ly);
  const sim = { Nx, Ny, Lx, Ly, dx, dy, dt, x, y, kx, ky, re: new Float64Array(Nx * Ny), im: new Float64Array(Nx * Ny), t: 0, wallX, wallT, slits, screenX };
  sim.screenI = Math.min(Nx - 1, Math.max(0, Math.round((screenX + Lx / 2) / dx - 0.5)));
  sim.screen = new Float64Array(Ny); // time-integrated probability flux through the screen line
  // mask: 1 = free, 0 = solid wall. Slits are [centre, width].
  sim.mask = new Float64Array(Nx * Ny).fill(1);
  for (let i = 0; i < Nx; i++) if (Math.abs(x[i] - wallX) <= wallT / 2) for (let j = 0; j < Ny; j++) {
    const open = slits.some(([c, w]) => Math.abs(y[j] - c) <= w / 2);
    if (!open) sim.mask[i * Ny + j] = 0;
  }
  // absorbing layer at all four edges
  const edge = 4, g = (v, L) => { const d = Math.abs(v) - (L / 2 - edge); return d > 0 ? 0.6 * (d / edge) ** 2 : 0; };
  sim.damp = new Float64Array(Nx * Ny);
  for (let i = 0; i < Nx; i++) for (let j = 0; j < Ny; j++) sim.damp[i * Ny + j] = Math.exp(-(g(x[i], Lx) + g(y[j], Ly)) * dt / 2);
  sim.kin = { c: new Float64Array(Nx * Ny), s: new Float64Array(Nx * Ny) };
  for (let i = 0; i < Nx; i++) for (let j = 0; j < Ny; j++) { const a = -(kx[i] ** 2 + ky[j] ** 2) * dt / 2; sim.kin.c[i * Ny + j] = Math.cos(a); sim.kin.s[i * Ny + j] = Math.sin(a); }
  sim._r = new Float64Array(Math.max(Nx, Ny)); sim._i = new Float64Array(Math.max(Nx, Ny));
  return sim;
}

function fft2(sim, inverse) {
  const { Nx, Ny, re, im } = sim, r = sim._r.subarray(0, Ny), m = sim._i.subarray(0, Ny);
  for (let i = 0; i < Nx; i++) { const o = i * Ny; r.set(re.subarray(o, o + Ny)); m.set(im.subarray(o, o + Ny)); fft(r, m, inverse); re.set(r, o); im.set(m, o); }
  const c = sim._r.subarray(0, Nx), d = sim._i.subarray(0, Nx);
  for (let j = 0; j < Ny; j++) { for (let i = 0; i < Nx; i++) { c[i] = re[i * Ny + j]; d[i] = im[i * Ny + j]; } fft(c, d, inverse); for (let i = 0; i < Nx; i++) { re[i * Ny + j] = c[i]; im[i * Ny + j] = d[i]; } }
}

export function step2D(sim, n = 1) {
  const { re, im, mask, damp, kin } = sim, M = re.length;
  for (let s = 0; s < n; s++) {
    for (let p = 0; p < M; p++) { const f = mask[p] * damp[p]; re[p] *= f; im[p] *= f; }
    fft2(sim, false);
    for (let p = 0; p < M; p++) { const a = re[p] * kin.c[p] - im[p] * kin.s[p]; im[p] = re[p] * kin.s[p] + im[p] * kin.c[p]; re[p] = a; }
    // full kinetic step = two half-steps worth: apply twice (kin holds dt/2)
    for (let p = 0; p < M; p++) { const a = re[p] * kin.c[p] - im[p] * kin.s[p]; im[p] = re[p] * kin.s[p] + im[p] * kin.c[p]; re[p] = a; }
    fft2(sim, true);
    for (let p = 0; p < M; p++) { const f = mask[p] * damp[p]; re[p] *= f; im[p] *= f; }
    sim.t += sim.dt;
    const o = sim.screenI * sim.Ny; // flux through the screen: |psi|^2 * speed dt, right-movers (speed ≈ k0)
    for (let j = 0; j < sim.Ny; j++) sim.screen[j] += (re[o + j] ** 2 + im[o + j] ** 2) * (sim.k0 || 1) * sim.dt;
  }
}

export function setWave2D(sim, { x0 = -24, y0 = 0, k0 = 5, sx = 2, sy = 12 } = {}) {
  sim.k0 = k0; sim.screen.fill(0);
  const { Nx, Ny, x, y, re, im } = sim; let tot = 0;
  for (let i = 0; i < Nx; i++) for (let j = 0; j < Ny; j++) {
    const e = Math.exp(-((x[i] - x0) ** 2) / (4 * sx * sx) - ((y[j] - y0) ** 2) / (4 * sy * sy)), p = i * Ny + j;
    re[p] = e * Math.cos(k0 * x[i]); im[p] = e * Math.sin(k0 * x[i]); tot += e * e;
  }
  const f = 1 / Math.sqrt(tot * sim.dx * sim.dy); for (let p = 0; p < re.length; p++) { re[p] *= f; im[p] *= f; }
  sim.t = 0;
}

export const density2D = (sim, p) => sim.re[p] * sim.re[p] + sim.im[p] * sim.im[p];
export function norm2D(sim) { let s = 0; for (let p = 0; p < sim.re.length; p++) s += density2D(sim, p); return s * sim.dx * sim.dy; }

export const fringeSpacing = (k0, L, d) => (2 * Math.PI * L) / (k0 * d); // lambda L / d
// local maxima of the accumulated screen pattern (smoothed a little), returned as y positions
export function screenPeaks(sim, minFrac = 0.15) {
  const s = sim.screen, n = s.length, sm = Float64Array.from(s, (_, j) => (s[Math.max(0, j - 1)] + 2 * s[j] + s[Math.min(n - 1, j + 1)]) / 4);
  const mx = Math.max(...sm), out = [];
  for (let j = 2; j < n - 2; j++) if (sm[j] > sm[j - 1] && sm[j] >= sm[j + 1] && sm[j] > minFrac * mx) {
    // parabolic refinement
    const a = sm[j - 1], b = sm[j], c = sm[j + 1], off = 0.5 * (a - c) / (a - 2 * b + c || 1);
    out.push(sim.y[j] + off * sim.dy);
  }
  return out;
}

// First bright fringe either side of the centre, from the exact path difference of two point sources:
// k (r2 - r1) = 2 pi, with r = sqrt(L^2 + u^2). For L >> d it reduces to lambda L / d.
export function firstFringe(k0, L, d) {
  const dr = y => Math.hypot(L, y + d / 2) - Math.hypot(L, y - d / 2), target = (2 * Math.PI) / k0;
  let a = 0, b = 10 * L; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; (dr(m) < target ? (a = m) : (b = m)); } return (a + b) / 2;
}
// draw n hit positions (y) from the accumulated screen pattern, one electron each
export function sampleHits(sim, n, rand = Math.random) {
  const s = sim.screen, cdf = new Float64Array(s.length); let t = 0; for (let j = 0; j < s.length; j++) cdf[j] = t += s[j];
  const out = []; for (let k = 0; k < n; k++) { const u = rand() * t; let lo = 0, hi = s.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; cdf[m] < u ? (lo = m + 1) : (hi = m); } out.push(sim.y[lo] + (rand() - 0.5) * sim.dy); }
  return out;
}

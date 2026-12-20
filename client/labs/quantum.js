// ZEARN Labs — one particle in one dimension, from the time-dependent Schrödinger equation
//   i dψ/dt = [ -1/2 d²/dx² + V(x) ] ψ        (units: hbar = mass = 1)
// Solved with the split-operator Fourier method: half a step of the potential, a full step of the
// kinetic energy in momentum space (FFT), half a step of the potential. That step is exactly
// unitary, so the total probability stays 1 (apart from deliberate absorbing edges).
// Pure functions, no DOM.

export function fft(re, im, inverse = false) { // in place, length must be a power of two
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

export function createSim({ N = 1024, L = 48, dt = 0.02, V = () => 0, absorb = true } = {}) {
  const dx = L / N, x = Float64Array.from({ length: N }, (_, i) => -L / 2 + (i + 0.5) * dx);
  const k = Float64Array.from({ length: N }, (_, i) => ((i < N / 2 ? i : i - N) * 2 * Math.PI) / L);
  const sim = { N, L, dx, dt, x, k, V: Float64Array.from(x, V), re: new Float64Array(N), im: new Float64Array(N), t: 0, absorb };
  // absorbing layer: amplitude damping near the edges, so nothing wraps round
  const edge = 4, gamma = Float64Array.from(x, xi => { const d = Math.abs(xi) - (L / 2 - edge); return absorb && d > 0 ? 0.6 * (d / edge) ** 2 : 0; });
  sim.potHalf = { c: new Float64Array(N), s: new Float64Array(N) };
  for (let i = 0; i < N; i++) { const a = -sim.V[i] * dt / 2, d = Math.exp(-gamma[i] * dt / 2); sim.potHalf.c[i] = Math.cos(a) * d; sim.potHalf.s[i] = Math.sin(a) * d; }
  sim.kin = { c: Float64Array.from(k, kk => Math.cos(-kk * kk * dt / 2)), s: Float64Array.from(k, kk => Math.sin(-kk * kk * dt / 2)) };
  return sim;
}

const mul = (re, im, c, s) => { for (let i = 0; i < re.length; i++) { const r = re[i] * c[i] - im[i] * s[i]; im[i] = re[i] * s[i] + im[i] * c[i]; re[i] = r; } };
export function step(sim, n = 1) {
  for (let q = 0; q < n; q++) {
    mul(sim.re, sim.im, sim.potHalf.c, sim.potHalf.s);
    fft(sim.re, sim.im); mul(sim.re, sim.im, sim.kin.c, sim.kin.s); fft(sim.re, sim.im, true);
    mul(sim.re, sim.im, sim.potHalf.c, sim.potHalf.s);
    sim.t += sim.dt;
  }
  return sim;
}

export function setWave(sim, fn) { // fn(x) -> [re, im]; normalised to total probability 1
  for (let i = 0; i < sim.N; i++) { const [a, b] = fn(sim.x[i]); sim.re[i] = a; sim.im[i] = b; }
  const n = norm(sim); for (let i = 0; i < sim.N; i++) { sim.re[i] /= Math.sqrt(n); sim.im[i] /= Math.sqrt(n); }
  sim.t = 0; return sim;
}
export const gaussian = (x0, k0, sigma) => x => { const e = Math.exp(-((x - x0) ** 2) / (4 * sigma * sigma)); return [e * Math.cos(k0 * x), e * Math.sin(k0 * x)]; }; // sigma = std of |psi|^2

export const density = (sim, i) => sim.re[i] * sim.re[i] + sim.im[i] * sim.im[i];
export function norm(sim) { let s = 0; for (let i = 0; i < sim.N; i++) s += density(sim, i); return s * sim.dx; }
export function probability(sim, a, b) { let s = 0; for (let i = 0; i < sim.N; i++) if (sim.x[i] >= a && sim.x[i] < b) s += density(sim, i); return s * sim.dx; }
export function meanX(sim) { let s = 0; for (let i = 0; i < sim.N; i++) s += sim.x[i] * density(sim, i); return (s * sim.dx) / norm(sim); }
export function stdX(sim) { const m = meanX(sim); let s = 0; for (let i = 0; i < sim.N; i++) s += (sim.x[i] - m) ** 2 * density(sim, i); return Math.sqrt((s * sim.dx) / norm(sim)); }
function momentumSpectrum(sim) { const re = Float64Array.from(sim.re), im = Float64Array.from(sim.im); fft(re, im); return { re, im }; }
export function meanK(sim) { const { re, im } = momentumSpectrum(sim); let s = 0, n = 0; for (let i = 0; i < sim.N; i++) { const p = re[i] * re[i] + im[i] * im[i]; s += sim.k[i] * p; n += p; } return s / n; }
export function stdK(sim) { const m = meanK(sim), { re, im } = momentumSpectrum(sim); let s = 0, n = 0; for (let i = 0; i < sim.N; i++) { const p = re[i] * re[i] + im[i] * im[i]; s += (sim.k[i] - m) ** 2 * p; n += p; } return Math.sqrt(s / n); }
export function energy(sim) { // <T> + <V>
  const { re, im } = momentumSpectrum(sim); let t = 0, n = 0; for (let i = 0; i < sim.N; i++) { const p = re[i] * re[i] + im[i] * im[i]; t += 0.5 * sim.k[i] * sim.k[i] * p; n += p; }
  let v = 0; for (let i = 0; i < sim.N; i++) v += sim.V[i] * density(sim, i); return t / n + (v * sim.dx) / norm(sim);
}
// probability weight of each wave number in the current state (for the packet-averaged tunnelling prediction)
export function momentumWeights(sim) { const { re, im } = momentumSpectrum(sim); let n = 0; const w = Float64Array.from(sim.k, (_, i) => { const p = re[i] * re[i] + im[i] * im[i]; n += p; return p; }); return Float64Array.from(w, p => p / n); }

/* ---------- barrier ---------- */
export const barrier = (V0, a, smooth = 0.12) => x => V0 * 0.5 * (Math.tanh((x + a / 2) / smooth) - Math.tanh((x - a / 2) / smooth));
// Exact transmission probability of a plane wave of energy E = k^2/2 through a rectangular barrier (height V0, width a).
export function transmission(k, V0, a) {
  const E = k * k / 2; if (E <= 0) return 0;
  if (Math.abs(E - V0) < 1e-9) return 1 / (1 + (a * a * V0) / 2);
  if (E < V0) { const kap = Math.sqrt(2 * (V0 - E)); return 1 / (1 + (V0 * V0 * Math.sinh(kap * a) ** 2) / (4 * E * (V0 - E))); }
  const q = Math.sqrt(2 * (E - V0)); return 1 / (1 + (V0 * V0 * Math.sin(q * a) ** 2) / (4 * E * (E - V0)));
}
export function packetTransmission(sim, V0, a) { // average of T(k) over the packet's momentum distribution (right-movers only)
  const w = momentumWeights(sim); let s = 0, n = 0; for (let i = 0; i < sim.N; i++) if (sim.k[i] > 0) { s += w[i] * transmission(sim.k[i], V0, a); n += w[i]; } return s / n;
}

/* ---------- harmonic oscillator, omega = 1 ---------- */
export const oscillatorPotential = x => 0.5 * x * x;
export const oscillatorEnergy = n => n + 0.5;
export function oscillatorState(n) { // Hermite functions by the stable recurrence; returns fn(x) -> value
  return x => {
    let a = Math.pow(Math.PI, -0.25) * Math.exp(-x * x / 2); if (n === 0) return a;
    let b = Math.SQRT2 * x * a;
    for (let m = 1; m < n; m++) { const c = Math.sqrt(2 / (m + 1)) * x * b - Math.sqrt(m / (m + 1)) * a; a = b; b = c; }
    return b;
  };
}
export const coherentState = x0 => x => [Math.pow(Math.PI, -0.25) * Math.exp(-((x - x0) ** 2) / 2), 0];

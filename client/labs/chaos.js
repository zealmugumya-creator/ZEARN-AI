// ZEARN Labs — the Lorenz system (Lorenz, 1963): a 3-variable model of convection.
//   dx/dt = sigma (y - x)   dy/dt = x (rho - z) - y   dz/dt = x y - beta z
// Integrated with fixed-step 4th-order Runge-Kutta. Pure functions, no DOM.

export const DEFAULTS = { sigma: 10, rho: 28, beta: 8 / 3 };

export function deriv(s, p = DEFAULTS) {
  return [p.sigma * (s[1] - s[0]), s[0] * (p.rho - s[2]) - s[1], s[0] * s[1] - p.beta * s[2]];
}

export function rk4(s, dt, p = DEFAULTS) {
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const k1 = deriv(s, p), k2 = deriv(add(s, k1, dt / 2), p), k3 = deriv(add(s, k2, dt / 2), p), k4 = deriv(add(s, k3, dt), p);
  return [0, 1, 2].map(i => s[i] + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
}

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function fixedPoints(p = DEFAULTS) {
  if (p.rho <= 1) return [[0, 0, 0]];
  const r = Math.sqrt(p.beta * (p.rho - 1));
  return [[0, 0, 0], [r, r, p.rho - 1], [-r, -r, p.rho - 1]];
}

// A point that is already on the attractor: run one path for 20 time units first, so the two
// paths below start where the motion really lives instead of spending time falling onto it.
export function warmStart(params = DEFAULTS, from = [1, 1, 1], time = 20) {
  let s = [...from]; for (let i = 0; i < Math.round(time / 0.005); i++) s = rk4(s, 0.005, params); return s;
}

// Two copies of the system; B starts epsilon away from A along x.
export function createPair({ epsilon = 1e-9, start, params = DEFAULTS } = {}) {
  const st = start ? [...start] : warmStart(params);
  return { a: [...st], b: [st[0] + epsilon, st[1], st[2]], t: 0, epsilon, params: { ...params }, dt: 0.005, log: [] };
}

export function stepPair(pair, n = 1) {
  for (let i = 0; i < n; i++) {
    pair.a = rk4(pair.a, pair.dt, pair.params); pair.b = rk4(pair.b, pair.dt, pair.params);
    pair.t += pair.dt;
    if (Math.round(pair.t / pair.dt) % 20 === 0) pair.log.push([pair.t, Math.max(dist(pair.a, pair.b), 1e-300)]);
  }
  return pair;
}

// Largest Lyapunov exponent estimate: slope of ln(separation) vs time, fitted only while the
// gap is far below the size of the attractor (before it saturates) and above float noise.
export function estimateLyapunov(log, epsilon) {
  const pts = log.filter(([, d]) => d > Math.max(epsilon * 20, 1e-11) && d < 0.5).map(([t, d]) => [t, Math.log(d)]);
  if (pts.length < 8) return null;
  const n = pts.length, mt = pts.reduce((s, p) => s + p[0], 0) / n, ml = pts.reduce((s, p) => s + p[1], 0) / n;
  let num = 0, den = 0; for (const [t, l] of pts) { num += (t - mt) * (l - ml); den += (t - mt) ** 2; }
  return den > 0 ? num / den : null;
}

// Rough time until the gap reaches `size`, if it grows at rate lambda: ln(size/epsilon)/lambda.
export function predictabilityHorizon(epsilon, lambda, size = 1) {
  return lambda > 0 && epsilon > 0 ? Math.log(size / epsilon) / lambda : Infinity;
}

export function splitTime(log, threshold = 1) { const hit = log.find(([, d]) => d >= threshold); return hit ? hit[0] : null; }

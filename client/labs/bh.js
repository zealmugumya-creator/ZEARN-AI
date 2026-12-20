// ZEARN Labs — light and time near a non-rotating black hole (Schwarzschild solution).
// Lengths are in units of the Schwarzschild radius r_s = 2GM/c^2 unless a name says otherwise.
// Light follows null geodesics. With u = 1/r (r_s = 1) the orbit equation is
//   (du/dphi)^2 = 1/b^2 - u^2 (1 - u),   i.e.  u'' = -u + 1.5 u^2
// where b is the impact parameter. Pure functions, no DOM.

export const G_M_SUN = 1.32712440018e20; // m^3 s^-2 (IAU)
export const C = 299792458;              // m/s
export const RS_KM_PER_SOLAR_MASS = (2 * G_M_SUN) / (C * C) / 1000; // 2.9532 km
export const B_CRIT = 1.5 * Math.sqrt(3); // photon capture threshold, 2.598 r_s (= 3 sqrt(3) GM/c^2)
export const PHOTON_SPHERE = 1.5;         // r = 1.5 r_s
export const ISCO = 3;                    // r = 3 r_s (6 GM/c^2), innermost stable circular orbit

export const schwarzschildRadiusKm = massSolar => RS_KM_PER_SOLAR_MASS * massSolar;

const PC_KM = 3.0857e13;
export const PRESETS = [
  { id: 'stellar', name: 'Stellar black hole · 10 Suns', mass: 10 },
  { id: 'sgra', name: 'Sagittarius A* · 4.0 million Suns', mass: 4.0e6, distanceKm: 8277 * PC_KM, distanceText: '27,000 light-years' },
  { id: 'm87', name: 'M87* · 6.5 billion Suns', mass: 6.5e9, distanceKm: 16.8e6 * PC_KM, distanceText: '55 million light-years' },
];

// Angular diameter of the black hole's shadow (the dark disc, 2 * b_crit * r_s) for a far observer, in microarcseconds.
export function shadowDiameterMicroarcsec(massSolar, distanceKm) {
  return ((2 * B_CRIT * schwarzschildRadiusKm(massSolar)) / distanceKm) * (180 / Math.PI) * 3600 * 1e6;
}

/* ---------- light bending ---------- */
const G = (u, b) => 1 / (b * b) - u * u + u * u * u;

// Turning point u1 = 1/r_min of a photon that escapes (b > B_CRIT): smallest positive root of G.
export function turningU(b) {
  if (!(b > B_CRIT)) return null;
  let lo = 0, hi = 2 / 3; // G(0) > 0, G(2/3) < 0 when b > B_CRIT
  for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; G(m, b) > 0 ? (lo = m) : (hi = m); }
  return (lo + hi) / 2;
}

// Integral of du / sqrt(G) from uLow to the turning point u1.
// G(u) = u^3 - u^2 + 1/b^2 has the root u1, so G(u) = (u1 - u) * (-Q(u)) with
// Q(u) = u^2 + (u1 - 1) u + u1^2 - u1. Substituting u = u1 (1 - s^2) gives u1 - u = u1 s^2 exactly,
// so the integrand 2 sqrt(u1) / sqrt(-Q(u)) is smooth and has no endpoint singularity.
function sweepIntegral(b, u1, uLow = 0) {
  const sLow = Math.sqrt(Math.max(0, 1 - uLow / u1)), N = 400, h = sLow / N;
  const f = s => { const u = u1 * (1 - s * s), q = -(u * u + (u1 - 1) * u + u1 * u1 - u1); return (2 * Math.sqrt(u1)) / Math.sqrt(Math.max(q, 1e-300)); };
  let sum = f(0) + f(sLow);
  for (let i = 1; i < N; i++) sum += f(i * h) * (i % 2 ? 4 : 2);
  return (sum * h) / 3;
}

// Angle swept around the hole by a photon that comes from infinity, turns at r_min and goes back out.
export function totalSweepFromInfinity(b) {
  const u1 = turningU(b); return u1 === null ? null : 2 * sweepIntegral(b, u1);
}
// Same but starting at an observer at radius rObs: observer -> r_min -> infinity.
export function totalSweep(b, rObs = Infinity) {
  const u1 = turningU(b); if (u1 === null) return null;
  const full = sweepIntegral(b, u1);
  if (!isFinite(rObs)) return 2 * full;
  const uo = 1 / rObs; if (uo >= u1) return null; // observer is inside the turning point
  return full + sweepIntegral(b, u1, uo); // outbound leg (turning point -> infinity) + inbound leg (observer -> turning point)
}
export const deflection = b => { const s = totalSweepFromInfinity(b); return s === null ? null : s - Math.PI; };
export const weakDeflection = b => 2 / b; // 4GM/(c^2 b) with r_s = 1
export const ARCSEC = Math.PI / 180 / 3600;

// Trace a ray that arrives from the left, parallel to the x axis, at height b. Returns path in (x, y).
export function traceRay(b, { R0 = 60, dpsi = 0.002, maxSteps = 200000 } = {}) {
  const sgn = b < 0 ? -1 : 1, bb = Math.abs(b), u0 = 1 / R0;
  let psi = Math.asin(Math.min(1, bb * u0)), u = u0, du = Math.sqrt(Math.max(0, 1 / (bb * bb) - u0 * u0 * (1 - u0)));
  const pts = [], pos = () => [-Math.cos(psi) / u, sgn * Math.sin(psi) / u];
  pts.push(pos());
  const acc = uu => -uu + 1.5 * uu * uu;
  for (let i = 0; i < maxSteps; i++) {
    // RK4 on (u, du) with respect to psi
    const k1u = du, k1d = acc(u);
    const k2u = du + k1d * dpsi / 2, k2d = acc(u + k1u * dpsi / 2);
    const k3u = du + k2d * dpsi / 2, k3d = acc(u + k2u * dpsi / 2);
    const k4u = du + k3d * dpsi, k4d = acc(u + k3u * dpsi);
    u += (dpsi / 6) * (k1u + 2 * k2u + 2 * k3u + k4u); du += (dpsi / 6) * (k1d + 2 * k2d + 2 * k3d + k4d); psi += dpsi;
    if (u >= 1) { pts.push(pos()); return { pts, captured: true }; } // reached the event horizon
    if (i % 3 === 0) pts.push(pos());
    if (u <= u0 && du < 0) { pts.push(pos()); return { pts, captured: false, outAngle: psi }; }
  }
  return { pts, captured: false };
}

/* ---------- seeing it: table of sweep angle vs impact parameter for one observer distance ---------- */
export function shadowAngle(rObs) { return Math.asin(Math.min(1, (B_CRIT / rObs) * Math.sqrt(1 - 1 / rObs))); }
export const impactFromAngle = (psi, rObs) => (rObs * Math.sin(psi)) / Math.sqrt(1 - 1 / rObs); // static observer

export function makeSweepTable(rObs, count = 700) {
  const bMax = rObs / Math.sqrt(1 - 1 / rObs); // directly sideways at the observer
  const eMax = Math.log(bMax / B_CRIT - 1), eMin = Math.log(1e-9);
  const xs = [], ys = [];
  for (let i = 0; i <= count; i++) {
    const e = eMin + (eMax - eMin) * (i / count), b = B_CRIT * (1 + Math.exp(e));
    const sw = totalSweep(b, rObs);
    if (sw !== null) { xs.push(e); ys.push(sw); }
  }
  return {
    bMax,
    sweep(b) { // linear interpolation in log(b/B_CRIT - 1); null inside the shadow
      if (!(b > B_CRIT * (1 + 1e-9))) return null;
      const e = Math.log(b / B_CRIT - 1); if (e >= xs[xs.length - 1]) return ys[ys.length - 1];
      let lo = 0, hi = xs.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; xs[m] <= e ? (lo = m) : (hi = m); }
      const t = (e - xs[lo]) / (xs[hi] - xs[lo]); return ys[lo] + (ys[hi] - ys[lo]) * t;
    },
  };
}

// Angle on the sky, measured from the point straight behind the hole, that a ray with impact parameter b shows.
export const skyAngle = sweep => Math.PI - sweep;

// The Einstein ring: the b whose ray comes from straight behind the hole (sweep = pi).
export function einsteinRing(rObs) {
  let lo = B_CRIT * (1 + 1e-9), hi = rObs / Math.sqrt(1 - 1 / rObs) * 0.999;
  const f = b => totalSweep(b, rObs); const fl = f(lo), fh = f(hi);
  if (fl === null || fh === null || !(fl > Math.PI && fh < Math.PI)) return null;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; f(m) > Math.PI ? (lo = m) : (hi = m); }
  const b = (lo + hi) / 2; return { b, psi: Math.asin(Math.min(1, (b * Math.sqrt(1 - 1 / rObs)) / rObs)) };
}

/* ---------- time ---------- */
// Clock of an observer held at rest at radius r, relative to a clock far away.
export const timeRate = r => (r > 1 ? Math.sqrt(1 - 1 / r) : 0);
export const redshift = r => (r > 1 ? 1 / Math.sqrt(1 - 1 / r) - 1 : Infinity);
// Weak-field gravitational clock difference between radius rLow and rHigh around mass M (metres), per day, in microseconds.
export function clockDifferencePerDay(massKg, rLowM, rHighM) {
  const GM = 6.6743e-11 * massKg, a = GM / (C * C);
  return (Math.sqrt(1 - (2 * a) / rHighM) - Math.sqrt(1 - (2 * a) / rLowM)) * 86400 * 1e6;
}

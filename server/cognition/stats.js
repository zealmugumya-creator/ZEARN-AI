/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/** Small, dependency-free statistics used by the self-knowledge layer. */
export function wilson(successes, n, z = 1.96) {
  if (!n) return { low: 0, high: 1, mean: null };
  const p = successes / n, d = 1 + z * z / n;
  const c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return { low: Math.max(0, (c - m) / d), high: Math.min(1, (c + m) / d), mean: p };
}
export const laplace = (s, n) => (s + 1) / (n + 2);
export function brier(pairs) { return pairs.length ? pairs.reduce((a, [p, y]) => a + (p - y) ** 2, 0) / pairs.length : null; }
/** Expected calibration error with equal-width bins; also returns the reliability table. */
export function calibration(pairs, bins = 5) {
  const table = Array.from({ length: bins }, (_, i) => ({ lo: i / bins, hi: (i + 1) / bins, n: 0, meanPred: 0, observed: 0 }));
  for (const [p, y] of pairs) { const b = table[Math.min(bins - 1, Math.floor(p * bins))]; b.n++; b.meanPred += p; b.observed += y; }
  let ece = 0;
  for (const b of table) if (b.n) { b.meanPred /= b.n; b.observed /= b.n; ece += (b.n / pairs.length) * Math.abs(b.meanPred - b.observed); }
  return { ece: pairs.length ? ece : null, table };
}

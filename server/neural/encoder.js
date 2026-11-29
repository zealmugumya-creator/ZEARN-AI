/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Feature-hashing text encoder (unigrams + bigrams, signed buckets, L2-normalised).
 * Deterministic, dependency-free, ~microseconds per query. Lower quality than a sentence-transformer
 * but always available on a free Render instance. Swap in a dense encoder later via the same interface:
 * { dim, encode(text) → Float64Array }.
 */
function fnv1a(str, seed = 0x811c9dc5) {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

export function tokenize(text) {
  return String(text ?? '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}_#+.]+/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 256);
}

export function createHashingEncoder({ dim = 512 } = {}) {
  return {
    dim,
    name: `hashing-${dim}`,
    encode(text) {
      const v = new Float64Array(dim);
      const toks = tokenize(text);
      const add = (feat, w) => {
        const h = fnv1a(feat);
        v[h % dim] += (fnv1a(feat, 0x9747b28c) & 1 ? 1 : -1) * w; // sign hash reduces collision bias
      };
      for (let i = 0; i < toks.length; i++) {
        add(toks[i], 1);
        if (i + 1 < toks.length) add(`${toks[i]}_${toks[i + 1]}`, 0.7);
      }
      let norm = 0; for (let i = 0; i < dim; i++) norm += v[i] * v[i];
      norm = Math.sqrt(norm) || 1;
      for (let i = 0; i < dim; i++) v[i] /= norm;
      return v;
    },
  };
}

export function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

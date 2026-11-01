/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Small trainable neural network in pure JavaScript: input → ReLU hidden → softmax, with real
 * backpropagation, Adam, L2 weight decay, dropout-free early stopping and a seeded PRNG so training is
 * reproducible. Exists so ZEARN can learn its own routing without PyTorch on a free-tier server.
 * Weights serialise to JSON (a few hundred KB).
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function gaussian(rand) { return Math.sqrt(-2 * Math.log(rand() || 1e-12)) * Math.cos(2 * Math.PI * rand()); }

export class MLP {
  constructor({ inputDim, hiddenDim = 64, outputDim, seed = 1337 }) {
    Object.assign(this, { inputDim, hiddenDim, outputDim });
    const r = mulberry32(seed);
    const he = fan => Math.sqrt(2 / fan);
    this.W1 = Float64Array.from({ length: inputDim * hiddenDim }, () => gaussian(r) * he(inputDim));
    this.b1 = new Float64Array(hiddenDim);
    this.W2 = Float64Array.from({ length: hiddenDim * outputDim }, () => gaussian(r) * he(hiddenDim));
    this.b2 = new Float64Array(outputDim);
  }

  /** x: Float64Array(inputDim) → { h, z, p } */
  forward(x) {
    const { inputDim: I, hiddenDim: H, outputDim: O } = this;
    const h = new Float64Array(H);
    for (let j = 0; j < H; j++) {
      let s = this.b1[j];
      for (let i = 0; i < I; i++) s += x[i] * this.W1[i * H + j];
      h[j] = s > 0 ? s : 0;
    }
    const z = new Float64Array(O);
    let max = -Infinity;
    for (let k = 0; k < O; k++) {
      let s = this.b2[k];
      for (let j = 0; j < H; j++) s += h[j] * this.W2[j * O + k];
      z[k] = s; if (s > max) max = s;
    }
    const p = new Float64Array(O);
    let sum = 0;
    for (let k = 0; k < O; k++) { p[k] = Math.exp(z[k] - max); sum += p[k]; }
    for (let k = 0; k < O; k++) p[k] /= sum;
    return { h, z, p };
  }

  predict(x) { return this.forward(x).p; }

  /** Gradients of mean cross-entropy over a batch. Returns { loss, grads }. */
  gradients(X, y) {
    const { inputDim: I, hiddenDim: H, outputDim: O } = this;
    const gW1 = new Float64Array(I * H), gb1 = new Float64Array(H), gW2 = new Float64Array(H * O), gb2 = new Float64Array(O);
    let loss = 0;
    const n = X.length;
    for (let s = 0; s < n; s++) {
      const x = X[s], { h, p } = this.forward(x);
      loss -= Math.log(p[y[s]] + 1e-12);
      const dz = Float64Array.from(p); dz[y[s]] -= 1;
      const dh = new Float64Array(H);
      for (let j = 0; j < H; j++) {
        for (let k = 0; k < O; k++) { gW2[j * O + k] += h[j] * dz[k]; dh[j] += this.W2[j * O + k] * dz[k]; }
        if (h[j] <= 0) dh[j] = 0;
      }
      for (let k = 0; k < O; k++) gb2[k] += dz[k];
      for (let j = 0; j < H; j++) {
        if (dh[j] === 0) continue;
        gb1[j] += dh[j];
        for (let i = 0; i < I; i++) { const xi = x[i]; if (xi !== 0) gW1[i * H + j] += xi * dh[j]; }
      }
    }
    for (const g of [gW1, gb1, gW2, gb2]) for (let i = 0; i < g.length; i++) g[i] /= n;
    return { loss: loss / n, grads: { W1: gW1, b1: gb1, W2: gW2, b2: gb2 } };
  }

  /** Train with Adam. Keeps the best-validation weights (early stopping). */
  fit(X, y, { valX = [], valY = [], epochs = 80, batchSize = 16, lr = 0.01, weightDecay = 1e-4, patience = 15, seed = 7, onEpoch = null } = {}) {
    const r = mulberry32(seed);
    const params = ['W1', 'b1', 'W2', 'b2'];
    const m = {}, v = {};
    for (const k of params) { m[k] = new Float64Array(this[k].length); v[k] = new Float64Array(this[k].length); }
    let t = 0, best = { score: -Infinity, state: this.toJSON() }, stale = 0;
    const history = [];
    const idx = Array.from({ length: X.length }, (_, i) => i);
    for (let epoch = 1; epoch <= epochs; epoch++) {
      for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
      let epochLoss = 0, batches = 0;
      for (let b = 0; b < idx.length; b += batchSize) {
        const ids = idx.slice(b, b + batchSize);
        const { loss, grads } = this.gradients(ids.map(i => X[i]), ids.map(i => y[i]));
        epochLoss += loss; batches++; t++;
        for (const k of params) {
          const w = this[k], g = grads[k], mk = m[k], vk = v[k];
          for (let i = 0; i < w.length; i++) {
            const gi = g[i] + (k[0] === 'W' ? weightDecay * w[i] : 0);
            mk[i] = 0.9 * mk[i] + 0.1 * gi; vk[i] = 0.999 * vk[i] + 0.001 * gi * gi;
            w[i] -= lr * (mk[i] / (1 - 0.9 ** t)) / (Math.sqrt(vk[i] / (1 - 0.999 ** t)) + 1e-8);
          }
        }
      }
      const trainAcc = this.accuracy(X, y);
      const valAcc = valX.length ? this.accuracy(valX, valY) : trainAcc;
      history.push({ epoch, loss: epochLoss / batches, trainAcc, valAcc });
      onEpoch?.(history.at(-1));
      if (valAcc > best.score) { best = { score: valAcc, state: this.toJSON() }; stale = 0; } else if (++stale >= patience) break;
    }
    this.load(best.state);
    return { history, bestValAcc: best.score };
  }

  accuracy(X, y) {
    if (!X.length) return 0;
    let ok = 0;
    for (let i = 0; i < X.length; i++) { const p = this.predict(X[i]); let a = 0; for (let k = 1; k < p.length; k++) if (p[k] > p[a]) a = k; if (a === y[i]) ok++; }
    return ok / X.length;
  }

  toJSON() {
    return { inputDim: this.inputDim, hiddenDim: this.hiddenDim, outputDim: this.outputDim,
      W1: Array.from(this.W1), b1: Array.from(this.b1), W2: Array.from(this.W2), b2: Array.from(this.b2) };
  }
  load(s) {
    if (s.inputDim !== this.inputDim || s.hiddenDim !== this.hiddenDim || s.outputDim !== this.outputDim) throw new Error('Model shape mismatch.');
    this.W1.set(s.W1); this.b1.set(s.b1); this.W2.set(s.W2); this.b2.set(s.b2);
    return this;
  }
  static fromJSON(s) {
    for (const k of ['inputDim', 'hiddenDim', 'outputDim']) if (!Number.isInteger(s?.[k]) || s[k] < 1) throw new Error('Invalid model file.');
    if (s.W1?.length !== s.inputDim * s.hiddenDim || s.W2?.length !== s.hiddenDim * s.outputDim) throw new Error('Invalid model file: weight size mismatch.');
    return new MLP(s).load(s);
  }
}

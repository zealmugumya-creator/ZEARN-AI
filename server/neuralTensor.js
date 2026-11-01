/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Minimal row-major linear algebra for the neural routing gate and working
 * memory. Float64 keeps the gate's gradients stable without a native
 * dependency; nothing here allocates per token during inference.
 */

export function createSeededRandom(seed = 20261031) {
  let state = (Number(seed) >>> 0) || 1;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeMatrix(rows, cols, data) {
  if (rows < 1 || cols < 1) throw new RangeError('Matrix dimensions must be positive.');
  const values = data instanceof Float64Array ? data : Float64Array.from(data ?? new Float64Array(rows * cols));
  if (values.length !== rows * cols) throw new RangeError(`Matrix of ${rows}x${cols} needs ${rows * cols} values.`);
  return { rows, cols, data: values };
}

export function zerosMatrix(rows, cols) {
  return makeMatrix(rows, cols, new Float64Array(rows * cols));
}

export function randomMatrix(rows, cols, random, scale) {
  const data = new Float64Array(rows * cols);
  for (let i = 0; i < data.length; i++) data[i] = (random() * 2 - 1) * scale;
  return makeMatrix(rows, cols, data);
}

export function toVector(values) {
  if (values instanceof Float64Array) return values;
  if (Array.isArray(values)) return Float64Array.from(values, Number);
  throw new TypeError('Expected a Float64Array or an array of numbers.');
}

/** matrix (rows x cols) times vector (cols) into a new vector (rows). */
export function matvec(matrix, vector) {
  const { rows, cols, data } = matrix;
  const input = toVector(vector);
  if (input.length !== cols) throw new RangeError(`Vector length ${input.length} does not match matrix columns ${cols}.`);
  const out = new Float64Array(rows);
  for (let row = 0; row < rows; row++) {
    let sum = 0;
    const offset = row * cols;
    for (let col = 0; col < cols; col++) sum += data[offset + col] * input[col];
    out[row] = sum;
  }
  return out;
}

/** Transposed product: matrixᵀ (cols x rows) times vector (rows) into a vector (cols). */
export function transposedMatvec(matrix, vector) {
  const { rows, cols, data } = matrix;
  const input = toVector(vector);
  if (input.length !== rows) throw new RangeError(`Vector length ${input.length} does not match matrix rows ${rows}.`);
  const out = new Float64Array(cols);
  for (let row = 0; row < rows; row++) {
    const factor = input[row];
    if (factor === 0) continue;
    const offset = row * cols;
    for (let col = 0; col < cols; col++) out[col] += data[offset + col] * factor;
  }
  return out;
}

/** Outer product accumulated into `target` (rows x cols). */
export function accumulateOuter(target, left, right, scale = 1) {
  const { rows, cols, data } = target;
  const a = toVector(left);
  const b = toVector(right);
  if (a.length !== rows || b.length !== cols) throw new RangeError('Outer product shape mismatch.');
  for (let row = 0; row < rows; row++) {
    const av = a[row] * scale;
    if (av === 0) continue;
    const offset = row * cols;
    for (let col = 0; col < cols; col++) data[offset + col] += av * b[col];
  }
  return target;
}

export function addInPlace(target, addend, scale = 1) {
  const a = toVector(addend);
  const t = toVector(target);
  if (a.length !== t.length) throw new RangeError('Cannot add vectors of different length.');
  for (let i = 0; i < t.length; i++) t[i] += a[i] * scale;
  return t;
}

export function gelu(value) {
  const x = toVector(value);
  const out = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    out[i] = 0.5 * v * (1 + Math.tanh(Math.SQRT2 * (v + 0.044715 * v * v * v) / Math.PI));
  }
  return out;
}

/** Derivative of `gelu`, taken against the pre-activation values. */
export function geluDerivative(preActivation) {
  const pre = toVector(preActivation);
  const out = new Float64Array(pre.length);
  for (let i = 0; i < pre.length; i++) {
    const v = pre[i];
    const inner = Math.SQRT2 * (v + 0.044715 * v * v * v) / Math.PI;
    const tanh = Math.tanh(inner);
    out[i] = 0.5 * (1 + tanh) + 0.5 * v * (1 - tanh * tanh) * (Math.SQRT2 / Math.PI) * (1 + 3 * 0.044715 * v * v);
  }
  return out;
}

export function softmax(logits, temperature = 1) {
  const x = toVector(logits);
  const scale = temperature > 0 ? temperature : 1;
  let max = -Infinity;
  for (const value of x) if (value > max) max = value;
  const out = new Float64Array(x.length);
  let sum = 0;
  for (let i = 0; i < x.length; i++) {
    const exp = Math.exp((x[i] - max) / scale);
    out[i] = exp;
    sum += exp;
  }
  if (!Number.isFinite(sum) || sum === 0) return new Float64Array(x.length).fill(1 / x.length);
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

export function l2normalize(vector) {
  const x = toVector(vector);
  let sum = 0;
  for (const value of x) sum += value * value;
  const norm = Math.sqrt(sum);
  if (!Number.isFinite(norm) || norm === 0) return new Float64Array(x.length);
  const out = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = x[i] / norm;
  return out;
}

export function cosine(left, right) {
  const a = toVector(left);
  const b = toVector(right);
  if (a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function vectorToArray(vector, precision = 6) {
  const x = toVector(vector);
  const factor = 10 ** precision;
  return Array.from(x, value => Math.round((Number.isFinite(value) ? value : 0) * factor) / factor);
}

export function arrayToVector(values, length) {
  if (!Array.isArray(values)) throw new TypeError('Stored vectors must be arrays.');
  const out = new Float64Array(values.length);
  for (let i = 0; i < values.length; i++) {
    const value = Number(values[i]);
    out[i] = Number.isFinite(value) ? value : 0;
  }
  if (length && out.length !== length) throw new RangeError(`Expected a stored vector of length ${length}.`);
  return out;
}

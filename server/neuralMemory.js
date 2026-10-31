/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Fixed-capacity working memory for a sequence of feature vectors.
 *
 * This is a frozen GRU reservoir: seeded random recurrences, no training, no
 * downloads, and no per-request growth. The same sequence always compresses to
 * the same vector on any machine, which is what makes a memory summary safe to
 * store, compare and replay. Order matters, because the recurrence is the model.
 */

import { createHash } from 'node:crypto';
import {
  cosine, createSeededRandom, l2normalize, matvec, randomMatrix, toVector,
} from './neuralTensor.js';

export const MEMORY_VERSION = 'gru-reservoir-v1';

const DEFAULT_HIDDEN = 64;
const DEFAULT_MEMORY_DIM = 32;
const MAX_STEPS = 256;

function sigmoid(values) {
  const out = new Float64Array(values.length);
  for (let index = 0; index < values.length; index++) out[index] = 1 / (1 + Math.exp(-Math.max(-60, Math.min(60, values[index]))));
  return out;
}

function tanhVector(values) {
  const out = new Float64Array(values.length);
  for (let index = 0; index < values.length; index++) out[index] = Math.tanh(values[index]);
  return out;
}

function gated(previous, candidate, update) {
  const out = new Float64Array(previous.length);
  for (let index = 0; index < previous.length; index++) {
    out[index] = (1 - update[index]) * previous[index] + update[index] * candidate[index];
  }
  return out;
}

/**
 * Build the fixed recurrences. Every matrix comes from one seeded stream, so
 * `seed` alone reproduces the network exactly; nothing is learned at runtime.
 */
function createRecurrences(inputDim, hiddenDim, memoryDim, seed) {
  const random = createSeededRandom(seed);
  const inputScale = Math.sqrt(1 / inputDim);
  const hiddenScale = Math.sqrt(1 / hiddenDim);
  const spectralRadius = 0.85;
  return {
    toInput: randomMatrix(hiddenDim, inputDim, random, inputScale),
    resetInput: randomMatrix(hiddenDim, inputDim, random, inputScale),
    resetHidden: randomMatrix(hiddenDim, hiddenDim, random, hiddenScale * spectralRadius),
    updateInput: randomMatrix(hiddenDim, inputDim, random, inputScale),
    updateHidden: randomMatrix(hiddenDim, hiddenDim, random, hiddenScale * spectralRadius),
    candidateInput: randomMatrix(hiddenDim, inputDim, random, inputScale),
    candidateHidden: randomMatrix(hiddenDim, hiddenDim, random, hiddenScale * spectralRadius),
    readout: randomMatrix(memoryDim, hiddenDim, random, Math.sqrt(1 / hiddenDim)),
  };
}

function validateVectors(vectors, inputDim) {
  if (!Array.isArray(vectors)) throw new TypeError('Working memory needs an array of vectors.');
  return vectors.map((raw, position) => {
    if (raw && raw.vector !== undefined) {
      return { vector: l2normalize(toVector(raw.vector)), meta: raw };
    }
    const vector = toVector(raw);
    if (vector.length !== inputDim) throw new RangeError(`Step ${position} has ${vector.length} features, expected ${inputDim}.`);
    if (!vector.every(value => Number.isFinite(value))) throw new RangeError(`Step ${position} holds non-finite features.`);
    return { vector: l2normalize(vector), meta: null };
  });
}

export function createWorkingMemory({
  inputDim, hiddenDim = DEFAULT_HIDDEN, memoryDim = DEFAULT_MEMORY_DIM, seed = 20261031,
} = {}) {
  if (!Number.isInteger(inputDim) || inputDim < 8) throw new RangeError('inputDim must be an integer of at least 8.');
  if (!Number.isInteger(hiddenDim) || hiddenDim < 8) throw new RangeError('hiddenDim must be an integer of at least 8.');
  if (!Number.isInteger(memoryDim) || memoryDim < 4) throw new RangeError('memoryDim must be an integer of at least 4.');
  const numericSeed = Number(seed) || 0;
  const weights = createRecurrences(inputDim, hiddenDim, memoryDim, numericSeed);
  const signature = {
    version: MEMORY_VERSION, inputDim, hiddenDim, memoryDim, seed: numericSeed,
  };
  const fingerprint = createHash('sha256').update(JSON.stringify(signature)).digest('hex').slice(0, 16);

  function step(hidden, input) {
    const reset = sigmoid(addVectors(matvec(weights.resetInput, input), matvec(weights.resetHidden, hidden)));
    const update = sigmoid(addVectors(matvec(weights.updateInput, input), matvec(weights.updateHidden, hidden)));
    const mixed = new Float64Array(hidden.length);
    for (let index = 0; index < hidden.length; index++) mixed[index] = reset[index] * hidden[index];
    const candidate = tanhVector(addVectors(matvec(weights.candidateInput, input), matvec(weights.candidateHidden, mixed)));
    return gated(hidden, candidate, update);
  }

  function compress(vectors, { maxSteps = MAX_STEPS } = {}) {
    let source;
    try {
      source = validateVectors(vectors, inputDim);
    } catch (error) {
      throw new RangeError(`Working memory rejected the sequence: ${error.message}`);
    }
    const limit = Math.max(1, Math.min(Math.trunc(Number(maxSteps) || MAX_STEPS), MAX_STEPS));
    const truncated = source.length > limit;
    const window = truncated ? source.slice(source.length - limit) : source;
    let hidden = new Float64Array(hiddenDim);
    for (const item of window) hidden = step(hidden, item.vector);
    const summary = l2normalize(tanhVector(matvec(weights.readout, hidden)));
    return {
      vector: summary,
      steps: window.length,
      saw: source.length,
      truncated,
      fingerprint,
    };
  }

  /** Rank stored memories against a query vector by cosine similarity. */
  function nearest(query, items = [], { limit = 5 } = {}) {
    const needle = l2normalize(toVector(query));
    if (needle.length !== memoryDim) throw new RangeError(`A working-memory query must be ${memoryDim}-dimensional.`);
    const bound = Math.max(1, Math.min(Math.trunc(Number(limit) || 5), 50));
    return items
      .map((item, index) => ({ index, item, score: cosine(needle, toVector(item?.vector ?? item)) }))
      .filter(candidate => Number.isFinite(candidate.score))
      .sort((a, b) => b.score - a.score)
      .slice(0, bound)
      .map(candidate => ({ ...candidate, score: Math.round(candidate.score * 1e6) / 1e6 }));
  }

  return Object.freeze({
    ...signature,
    fingerprint,
    compress,
    nearest,
    describe: () => ({ ...signature, fingerprint, deterministic: true, trained: false, maxSteps: MAX_STEPS }),
  });
}

function addVectors(left, right) {
  const out = new Float64Array(left.length);
  for (let index = 0; index < left.length; index++) out[index] = left[index] + (right[index] ?? 0);
  return out;
}

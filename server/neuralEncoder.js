/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Feature-hashing text encoder. It is deterministic, needs no model weights,
 * no network and no native dependency, and produces a unit-length vector, so
 * the routing gate can be trained on the owner's laptop and in CI identically.
 *
 * Quality is below a transformer embedding; that trade is deliberate. When an
 * embedding endpoint is configured, `encodeWith` prefers it and this encoder
 * stays as the declared fallback rather than silently replacing it.
 */

import { createHash } from 'node:crypto';
import { l2normalize, toVector } from './neuralTensor.js';

export const ENCODER_DIM = 256;
export const ENCODER_NAME = 'hashing-v1';

function hash32(text, seed) {
  const digest = createHash('sha256').update(`${seed}:${text}`).digest();
  return digest.readUInt32BE(0);
}

function tokens(text) {
  const words = String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9_./-]+/g, ' ')
    .split(' ')
    .filter(Boolean);
  const phrases = [];
  for (let i = 0; i < words.length; i++) {
    phrases.push(words[i]);
    if (i + 1 < words.length) phrases.push(`${words[i]}_${words[i + 1]}`);
  }
  return phrases;
}

/** Signed feature hashing (Hashfeats): two independent hashes per token give an index and a sign. */
export function encodeText(text, { dim = ENCODER_DIM } = {}) {
  if (!Number.isInteger(dim) || dim < 16 || dim > 4096) throw new RangeError('Encoder dimension must be an integer between 16 and 4096.');
  const vector = new Float64Array(dim);
  const list = tokens(text);
  for (const token of list) {
    const index = hash32(token, 'idx') % dim;
    const sign = hash32(token, 'sign') % 2 === 0 ? 1 : -1;
    vector[index] += sign * (1 + Math.min(token.length, 24) / 24);
  }
  return l2normalize(vector);
}

/** A short, stable description of the encoding for diagnostics. */
export function encoderInfo({ dim = ENCODER_DIM } = {}) {
  return Object.freeze({ name: ENCODER_NAME, dim, deterministic: true, weightsDownloaded: false });
}

/**
 * Wrap an optional embedding endpoint. `delegate` must return numbers or throw;
 * a failure is reported in the result so a caller cannot mistake the fallback
 * for the preferred encoder.
 */
export function createEncoder({ dim = ENCODER_DIM, delegate = null } = {}) {
  return {
    dim,
    info: { ...encoderInfo({ dim }), external: typeof delegate === 'function' },
    async encode(text) {
      if (delegate) {
        try {
          const values = await delegate(text);
          const vector = toVector(values);
          if (vector.length === dim) return { vector, encoder: 'external', degraded: false };
          return { vector: l2normalize(encodeText(text, { dim })), encoder: 'hashing', degraded: true, reason: `external encoder returned ${vector.length} values, expected ${dim}` };
        } catch (error) {
          return { vector: l2normalize(encodeText(text, { dim })), encoder: 'hashing', degraded: true, reason: String(error?.message || error).slice(0, 200) };
        }
      }
      return { vector: encodeText(text, { dim }), encoder: ENCODER_NAME, degraded: false };
    },
  };
}

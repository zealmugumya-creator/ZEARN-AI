/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Learned task router for ZEARN's model ecosystem: a two-layer mixture-of-
 * experts gate trained by hand-written backpropagation on logged outcomes.
 *
 * Two rules matter more than the math. First, an untrained gate never pretends
 * to have learned: it returns `policy:'not-learned'` and hands the decision
 * back to the existing provider order. Second, it can only choose among
 * experts the caller says are available, so it can never route work to a
 * provider whose credentials or health checks failed.
 */

import {
  accumulateOuter, addInPlace, arrayToVector, createSeededRandom, gelu, geluDerivative, l2normalize,
  matvec, randomMatrix, softmax, toVector, transposedMatvec, vectorToArray, zerosMatrix,
} from './neuralTensor.js';

export const GATE_VERSION = 'moe-gate-v1';

const DEFAULT_HIDDEN = 64;
const DEFAULT_LOAD_BALANCE = 0.01;
const MAX_EXAMPLES = 4000;
const MAX_EPOCHS = 2000;

function assertExperts(experts) {
  if (!Array.isArray(experts) || experts.length < 2) throw new TypeError('The routing gate needs at least two experts.');
  return experts.map((expert, index) => {
    if (!expert || typeof expert !== 'object') throw new TypeError(`Expert ${index} must be an object.`);
    const name = String(expert.name ?? '').trim();
    if (!name) throw new TypeError(`Expert ${index} needs a name.`);
    return {
      index,
      name,
      provider: String(expert.provider ?? '').trim() || 'unknown',
      model: String(expert.model ?? '').trim() || 'unknown',
      capabilities: Array.isArray(expert.capabilities) ? expert.capabilities.map(String) : [],
    };
  });
}

function createLayers(inputDim, hiddenDim, expertCount, random) {
  return {
    w1: randomMatrix(hiddenDim, inputDim, random, Math.sqrt(2 / inputDim)),
    b1: zerosMatrix(1, hiddenDim),
    w2: randomMatrix(expertCount, hiddenDim, random, Math.sqrt(2 / hiddenDim)),
    b2: zerosMatrix(1, expertCount),
  };
}

function forward(layer, vector) {
  const pre = addInPlace(matvec(layer.w1, vector), layer.b1.data);
  const hidden = gelu(pre);
  const logits = addInPlace(matvec(layer.w2, hidden), layer.b2.data);
  return { pre, hidden, logits, probs: softmax(logits) };
}

/** Mean-probability load-balancing term. It is negative entropy, so minimising it spreads usage. */
function loadBalance(meanProbs) {
  let value = 0;
  const gradient = new Float64Array(meanProbs.length);
  for (let index = 0; index < meanProbs.length; index++) {
    const probability = meanProbs[index];
    if (probability > 0) {
      value += probability * Math.log(probability);
      gradient[index] = Math.log(probability) + 1;
    } else {
      gradient[index] = 1;
    }
  }
  return { value, gradient };
}

function shuffle(indices, random) {
  for (let index = indices.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    const held = indices[index];
    indices[index] = indices[swap];
    indices[swap] = held;
  }
  return indices;
}

function round6(value) {
  return Math.round((Number.isFinite(value) ? value : 0) * 1e6) / 1e6;
}

export function validateCheckpoint(raw, { inputDim, hiddenDim, expertCount }) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new TypeError('A gate checkpoint must be an object.');
  if (raw.version !== GATE_VERSION) throw new RangeError(`Gate checkpoint version must be ${GATE_VERSION}.`);
  if (raw.inputDim !== inputDim || raw.hiddenDim !== hiddenDim) {
    throw new RangeError('Gate checkpoint dimensions do not match the requested gate.');
  }
  const shapes = { w1: hiddenDim * inputDim, b1: hiddenDim, w2: expertCount * hiddenDim, b2: expertCount };
  const parsed = {};
  for (const [key, length] of Object.entries(shapes)) {
    if (!Array.isArray(raw[key])) throw new TypeError(`Gate checkpoint is missing ${key}.`);
    if (raw[key].length !== length) throw new RangeError(`Gate checkpoint ${key} has ${raw[key].length} values, expected ${length}.`);
    const vector = arrayToVector(raw[key], length);
    if (!vector.every(value => Number.isFinite(value))) throw new RangeError(`Gate checkpoint ${key} holds non-finite weights.`);
    parsed[key] = vector;
  }
  const trainedSteps = Number(raw.trainedSteps);
  if (!Number.isInteger(trainedSteps) || trainedSteps < 0) throw new RangeError('Gate checkpoint trainedSteps is invalid.');
  return {
    ...parsed,
    trainedSteps,
    seed: Number(raw.seed) || 0,
    loadBalanceWeight: Number.isFinite(Number(raw.loadBalanceWeight)) ? Number(raw.loadBalanceWeight) : DEFAULT_LOAD_BALANCE,
    metrics: raw.metrics && typeof raw.metrics === 'object' ? JSON.parse(JSON.stringify(raw.metrics)) : null,
  };
}

export function normaliseExamples(examples, { inputDim, expertCount }) {
  if (!Array.isArray(examples)) throw new TypeError('Training examples must be an array.');
  if (examples.length > MAX_EXAMPLES) throw new RangeError(`A training batch is limited to ${MAX_EXAMPLES} examples.`);
  return examples.map((example, position) => {
    if (!example || typeof example !== 'object') throw new TypeError(`Example ${position} must be an object.`);
    const label = Number(example.label ?? example.expertIndex);
    if (!Number.isInteger(label) || label < 0 || label >= expertCount) {
      throw new RangeError(`Example ${position} has a label outside the expert roster.`);
    }
    const vector = toVector(example.vector);
    if (vector.length !== inputDim) throw new RangeError(`Example ${position} has ${vector.length} features, expected ${inputDim}.`);
    if (!vector.every(value => Number.isFinite(value))) throw new RangeError(`Example ${position} holds non-finite features.`);
    return { vector: l2normalize(vector), label };
  });
}

function zeroAdam(matrix) {
  return { m: new Float64Array(matrix.data.length), v: new Float64Array(matrix.data.length) };
}

function adamApply(matrix, gradients, state, {
  lr, beta1, beta2, eps, step,
}) {
  const correction1 = 1 - beta1 ** step;
  const correction2 = 1 - beta2 ** step;
  for (let index = 0; index < matrix.data.length; index++) {
    const gradient = gradients[index] ?? 0;
    state.m[index] = beta1 * state.m[index] + (1 - beta1) * gradient;
    state.v[index] = beta2 * state.v[index] + (1 - beta2) * gradient * gradient;
    const updated = matrix.data[index]
      - (lr / correction1) * state.m[index] / (Math.sqrt(state.v[index] / correction2) + eps);
    matrix.data[index] = Number.isFinite(updated) ? updated : 0;
  }
}

export function createMoEGate({
  inputDim, experts, hiddenDim = DEFAULT_HIDDEN, seed = 20261031,
  loadBalanceWeight = DEFAULT_LOAD_BALANCE, checkpoint = null,
} = {}) {
  if (!Number.isInteger(inputDim) || inputDim < 8) throw new RangeError('inputDim must be an integer of at least 8.');
  if (!Number.isInteger(hiddenDim) || hiddenDim < 4) throw new RangeError('hiddenDim must be an integer of at least 4.');
  const roster = assertExperts(experts);
  const random = createSeededRandom(seed);
  const layer = createLayers(inputDim, hiddenDim, roster.length, random);
  const training = {
    trainedSteps: 0,
    metrics: null,
    seed: Number(seed) || 0,
    loadBalanceWeight: Number(loadBalanceWeight) || 0,
  };

  if (checkpoint) {
    const loaded = validateCheckpoint(checkpoint, { inputDim, hiddenDim, expertCount: roster.length });
    layer.w1.data.set(loaded.w1);
    layer.b1.data.set(loaded.b1);
    layer.w2.data.set(loaded.w2);
    layer.b2.data.set(loaded.b2);
    training.trainedSteps = loaded.trainedSteps;
    training.metrics = loaded.metrics;
    training.seed = loaded.seed;
    training.loadBalanceWeight = loaded.loadBalanceWeight;
  }

  const adam = { w1: zeroAdam(layer.w1), b1: zeroAdam(layer.b1), w2: zeroAdam(layer.w2), b2: zeroAdam(layer.b2) };

  function predict(vector) {
    const input = l2normalize(toVector(vector));
    const activation = forward(layer, input);
    const probabilities = vectorToArray(activation.probs);
    let expertIndex = 0;
    for (let index = 1; index < probabilities.length; index++) if (probabilities[index] > probabilities[expertIndex]) expertIndex = index;
    return { expertIndex, probabilities };
  }

  /**
   * Choose an expert. `availability` is a map, array or predicate of experts the
   * caller can actually use; everything else is removed and the remaining
   * probabilities are renormalised so confidence stays comparable.
   */
  function route(vector, { availability = null, fallbackOrder = null, topK = 3 } = {}) {
    const { expertIndex, probabilities } = predict(vector);
    const ordered = [...probabilities.entries()]
      .sort(([, a], [, b]) => b - a)
      .map(([index, probability]) => ({ index, probability }));
    const usable = typeof availability === 'function'
      ? roster.filter(expert => availability(expert) !== false)
      : Array.isArray(availability)
        ? roster.filter(expert => availability.includes(expert.name))
        : availability && typeof availability === 'object'
          ? roster.filter(expert => {
            const flag = availability instanceof Map ? availability.get(expert.name) : availability[expert.name];
            return flag === undefined ? true : flag !== false;
          })
          : roster;

    const learned = training.trainedSteps > 0;
    const summary = {
      policy: learned ? 'learned' : 'not-learned',
      learned,
      trainedSteps: training.trainedSteps,
      preferredExpert: roster[expertIndex].name,
      expertsConsidered: roster.length,
      availableExperts: usable.length,
      metrics: training.metrics,
    };

    if (!usable.length) {
      return { ok: false, reason: 'No expert is currently available; nothing was routed.', ...summary, selected: null, alternatives: [] };
    }

    if (!learned) {
      const rank = new Map((Array.isArray(fallbackOrder) ? fallbackOrder : []).map((name, position) => [name, position]));
      const orderedByCaller = [...usable].sort((left, right) =>
        (rank.has(left.name) ? rank.get(left.name) : Number.MAX_SAFE_INTEGER)
        - (rank.has(right.name) ? rank.get(right.name) : Number.MAX_SAFE_INTEGER));
      const [first, ...rest] = orderedByCaller;
      return {
        ok: true,
        ...summary,
        confidence: 0,
        selected: { ...first, probability: null, source: 'caller-order' },
        alternatives: rest.slice(0, Math.max(0, topK - 1)).map(expert => ({ ...expert, probability: null, source: 'caller-order' })),
        reason: 'The routing gate has not been trained yet, so the existing provider order decided. Nothing was invented.',
      };
    }

    const allowed = new Set(usable.map(expert => expert.index));
    const ranked = ordered.filter(candidate => allowed.has(candidate.index));
    const total = ranked.reduce((sum, candidate) => sum + candidate.probability, 0) || 1;
    const selections = ranked.slice(0, Math.max(1, topK)).map(candidate => ({
      ...roster[candidate.index],
      probability: round6(candidate.probability / total),
      source: 'learned-gate',
    }));
    const renormalised = usable.length !== roster.length;
    return {
      ok: true,
      ...summary,
      confidence: selections[0]?.probability ?? 0,
      renormalised,
      excludedUnavailable: renormalised ? roster.length - usable.length : 0,
      selected: selections[0] ?? null,
      alternatives: selections.slice(1),
    };
  }

  /** One optimiser step over a batch. Returns the batch's mean loss. */
  function applyBatch(batch, lr) {
    const count = batch.length;
    const dw1 = zerosMatrix(hiddenDim, inputDim);
    const db1 = zerosMatrix(1, hiddenDim);
    const dw2 = zerosMatrix(roster.length, hiddenDim);
    const db2 = zerosMatrix(1, roster.length);
    const meanProbs = new Float64Array(roster.length);
    const activations = [];
    let loss = 0;

    for (const example of batch) {
      const activation = forward(layer, example.vector);
      activations.push({ activation, example });
      for (let index = 0; index < roster.length; index++) meanProbs[index] += activation.probs[index];
      loss += -Math.log(Math.max(activation.probs[example.label], 1e-12));
    }
    for (let index = 0; index < roster.length; index++) meanProbs[index] /= count;

    const balance = loadBalance(meanProbs);
    const balanceScale = training.loadBalanceWeight / count;

    for (const { activation, example } of activations) {
      const logitsGradient = new Float64Array(roster.length);
      for (let index = 0; index < roster.length; index++) {
        logitsGradient[index] = activation.probs[index] - (index === example.label ? 1 : 0)
          + balanceScale * balance.gradient[index];
      }
      addInPlace(db2.data, logitsGradient);
      accumulateOuter(dw2, logitsGradient, activation.hidden);
      const hiddenGradient = transposedMatvec(layer.w2, logitsGradient);
      const derivative = geluDerivative(activation.pre);
      const preGradient = new Float64Array(hiddenDim);
      for (let index = 0; index < hiddenDim; index++) preGradient[index] = hiddenGradient[index] * derivative[index];
      addInPlace(db1.data, preGradient);
      accumulateOuter(dw1, preGradient, example.vector);
    }

    for (const gradient of [dw1.data, db1.data, dw2.data, db2.data]) {
      for (let index = 0; index < gradient.length; index++) gradient[index] /= count;
    }
    const step = { lr, beta1: 0.9, beta2: 0.999, eps: 1e-8, step: training.trainedSteps + 1 };
    adamApply(layer.w1, dw1.data, adam.w1, step);
    adamApply(layer.b1, db1.data, adam.b1, step);
    adamApply(layer.w2, dw2.data, adam.w2, step);
    adamApply(layer.b2, db2.data, adam.b2, step);
    training.trainedSteps += 1;
    return { loss: loss / count, balance: balance.value };
  }

  function measure(dataset) {
    let loss = 0;
    let correct = 0;
    for (const example of dataset) {
      const { probs } = forward(layer, example.vector);
      loss += -Math.log(Math.max(probs[example.label], 1e-12));
      if (probs.indexOf(Math.max(...probs)) === example.label) correct += 1;
    }
    return { count: dataset.length, loss: round6(loss / dataset.length), accuracy: round6(correct / dataset.length) };
  }

  function train(examples, { epochs = 40, lr = 0.02, batchSize = 16, holdout = null } = {}) {
    let dataset;
    try {
      dataset = normaliseExamples(examples, { inputDim, expertCount: roster.length });
    } catch (error) {
      return { ok: false, reason: String(error.message || 'Invalid training examples.').slice(0, 500) };
    }
    if (dataset.length < roster.length) {
      return { ok: false, reason: `Need at least ${roster.length} labelled examples to train this gate; received ${dataset.length}.` };
    }
    if (!Number.isInteger(epochs) || epochs < 1 || epochs > MAX_EPOCHS) {
      return { ok: false, reason: `epochs must be an integer between 1 and ${MAX_EPOCHS}.` };
    }
    if (!(lr > 0) || lr > 1) return { ok: false, reason: 'lr must be between 0 and 1.' };
    let evaluatedHoldout = null;
    if (holdout !== null && holdout !== undefined) {
      try {
        evaluatedHoldout = normaliseExamples(holdout, { inputDim, expertCount: roster.length });
      } catch (error) {
        return { ok: false, reason: String(error.message || 'Invalid holdout examples.').slice(0, 500) };
      }
    }

    const size = Math.max(1, Math.min(Math.trunc(Number(batchSize) || 16), dataset.length));
    const batches = Math.ceil(dataset.length / size);
    const history = [];
    for (let epoch = 1; epoch <= epochs; epoch++) {
      const order = shuffle(dataset.map((_, index) => index), random);
      let epochLoss = 0;
      let epochBalance = 0;
      for (let start = 0; start < order.length; start += size) {
        const step = applyBatch(order.slice(start, start + size).map(index => dataset[index]), lr);
        epochLoss += step.loss;
        epochBalance += step.balance;
      }
      history.push({
        epoch,
        loss: round6(epochLoss / batches),
        balance: round6(epochBalance / batches),
        accuracy: measure(dataset).accuracy,
      });
    }

    const final = measure(dataset);
    training.metrics = {
      examples: dataset.length,
      epochs,
      learningRate: lr,
      batchSize: size,
      loss: final.loss,
      accuracy: final.accuracy,
      holdout: evaluatedHoldout?.length ? measure(evaluatedHoldout) : null,
      trainedAt: new Date().toISOString(),
    };
    return { ok: true, metrics: training.metrics, history, checkpoint: toJSON() };
  }

  function evaluate(examples) {
    try {
      return { ok: true, ...measure(normaliseExamples(examples, { inputDim, expertCount: roster.length })) };
    } catch (error) {
      return { ok: false, reason: String(error.message || 'Invalid examples.').slice(0, 500) };
    }
  }

  function toJSON() {
    return {
      version: GATE_VERSION,
      inputDim,
      hiddenDim,
      seed: training.seed,
      loadBalanceWeight: training.loadBalanceWeight,
      trainedSteps: training.trainedSteps,
      metrics: training.metrics,
      experts: roster.map(expert => expert.name),
      w1: vectorToArray(layer.w1.data),
      b1: vectorToArray(layer.b1.data),
      w2: vectorToArray(layer.w2.data),
      b2: vectorToArray(layer.b2.data),
    };
  }

  function state() {
    return {
      version: GATE_VERSION,
      inputDim,
      hiddenDim,
      trainedSteps: training.trainedSteps,
      learned: training.trainedSteps > 0,
      loadBalanceWeight: training.loadBalanceWeight,
      metrics: training.metrics,
      experts: roster.map(expert => ({ name: expert.name, provider: expert.provider, model: expert.model })),
    };
  }

  return Object.freeze({ inputDim, hiddenDim, experts: roster, predict, route, train, evaluate, state, toJSON });
}

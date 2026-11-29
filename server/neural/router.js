/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Learned task → expert router. A small MLP over hashed text features picks which configured expert
 * (provider/model) should handle a task. It never hides what it did:
 *   - unavailable experts are masked out and probabilities renormalised;
 *   - if confidence is below the threshold, or no model is loaded, the result says `fallback: true`
 *     with a reason and returns the default expert instead of a guess dressed up as a decision.
 */
import { MLP } from './mlp.js';
import { createHashingEncoder } from './encoder.js';

export const DEFAULT_EXPERTS = Object.freeze([
  { name: 'code', capabilities: ['code', 'refactor', 'debug'] },
  { name: 'reasoning', capabilities: ['reasoning', 'planning', 'math'] },
  { name: 'research', capabilities: ['research', 'web', 'summarize-sources'] },
  { name: 'fast', capabilities: ['chat', 'greeting', 'short-answer'] },
]);

export function createNeuralRouter({ experts = DEFAULT_EXPERTS, encoder = createHashingEncoder(), model = null, minConfidence = 0.5, defaultExpert = null } = {}) {
  if (!experts.length) throw new Error('At least one expert is required.');
  const fallbackName = defaultExpert || experts[0].name;
  const usable = model && model.outputDim === experts.length && model.inputDim === encoder.dim;

  return {
    experts,
    hasModel: !!usable,
    /** available: optional Set/array of expert names currently healthy. */
    route(task, { available = null, topK = 3 } = {}) {
      const avail = available ? new Set(available) : null;
      const candidates = experts.map((e, i) => ({ ...e, i })).filter(e => !avail || avail.has(e.name));
      if (!candidates.length) return { selected: null, alternatives: [], confidence: 0, fallback: true, reason: 'no expert is available' };
      const dflt = candidates.find(e => e.name === fallbackName) || candidates[0];
      if (!usable) return { selected: dflt.name, alternatives: [], confidence: 0, fallback: true, reason: 'no trained router model loaded' };

      const p = model.predict(encoder.encode(task));
      const total = candidates.reduce((s, e) => s + p[e.i], 0) || 1;
      const ranked = candidates.map(e => ({ expert: e.name, probability: p[e.i] / total })).sort((a, b) => b.probability - a.probability);
      const top = ranked[0];
      if (top.probability < minConfidence) {
        return { selected: dflt.name, alternatives: ranked.slice(0, topK), confidence: top.probability, fallback: true, reason: `confidence ${top.probability.toFixed(2)} below ${minConfidence}` };
      }
      return { selected: top.expert, alternatives: ranked.slice(1, topK), confidence: top.probability, fallback: false, reason: '' };
    },
  };
}

export function loadRouterModel(json) {
  const m = MLP.fromJSON(json.model);
  return { model: m, experts: json.experts, encoderName: json.encoder };
}

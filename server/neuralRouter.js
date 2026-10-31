/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Advisory model selection for the brain.
 *
 * The learned gate can only choose among models ZEARN can actually use right
 * now: a provider whose key is missing, whose slot is cooling down, or whose
 * health score has collapsed is removed before the gate votes and the remaining
 * probabilities are renormalised. Before enough outcomes have been logged the
 * gate says `policy:'not-learned'` and the existing capability+health order
 * decides, unchanged. This layer never overrides `callAI`; it reports a
 * preference that callers may honour.
 */

import { MODEL_REGISTRY, getModelHealthScore, selectOptimalModel } from './modelRouter.js';
import { classifyTask } from './taskRouter.js';
import { getProviderStatus } from './aiProviders.js';
import { createMoEGate, GATE_VERSION } from './neuralGate.js';
import { ENCODER_DIM, encodeText, encoderInfo } from './neuralEncoder.js';

const USABLE_STATUS = new Set(['configured', 'tested-ok']);

export function buildExpertRoster() {
  return Object.entries(MODEL_REGISTRY).map(([modelId, spec]) => ({
    name: modelId,
    provider: spec.provider,
    model: modelId.split('/').at(-1) || modelId,
    capabilities: [...(spec.strengths || []), ...(spec.costTier ? [`cost:${spec.costTier}`] : [])],
  }));
}

export function createNeuralRouter({
  env = process.env,
  roster = buildExpertRoster(),
  checkpoint = null,
  inputDim = ENCODER_DIM,
  hiddenDim = 64,
  healthFloor = 0.5,
  providerStatus = null,
  logger = console,
} = {}) {
  if (!Array.isArray(roster) || roster.length < 2) throw new TypeError('Routing needs at least two registered models.');
  const experts = roster.map(expert => ({ ...expert, index: expert.index ?? roster.indexOf(expert) }));
  const gate = createMoEGate({ inputDim, hiddenDim, experts, checkpoint });
  const encoder = encoderInfo({ dim: inputDim });

  function configuredProviders() {
    const rows = typeof providerStatus === 'function' ? providerStatus() : providerStatus;
    if (Array.isArray(rows)) {
      return new Set(rows.filter(row => row?.configured && USABLE_STATUS.has(row.status ?? 'configured')).map(row => row.id));
    }
    try {
      return new Set(getProviderStatus().filter(row => row.configured && USABLE_STATUS.has(row.status)).map(row => row.id));
    } catch (error) {
      logger.warn('[Neural] provider status unavailable:', String(error?.message || error).slice(0, 160));
      return null;
    }
  }

  function availability() {
    const providers = configuredProviders();
    const order = [];
    const usable = Object.create(null);
    for (const expert of experts) {
      const providerOk = providers === null ? true : providers.has(expert.provider);
      const score = getModelHealthScore(expert.name);
      const healthy = score >= healthFloor;
      usable[expert.name] = providerOk && healthy;
      if (!usable[expert.name]) order.push({ name: expert.name, why: !providerOk ? 'provider not configured or cooling down' : `health score ${Math.round(score * 100)}%` });
    }
    return { usable, excluded: order };
  }

  function callerOrder(taskType) {
    try {
      return selectOptimalModel(taskType).map(entry => entry.modelId);
    } catch {
      return experts.map(expert => expert.name);
    }
  }

  function select({ goal = '', taskType = null, requireVision = false } = {}) {
    const text = String(goal || '').slice(0, 6000);
    const type = taskType || safeClassify(text, requireVision);
    const vector = encodeText(`${type} ${text}`, { dim: inputDim });
    const { usable, excluded } = availability();
    const decision = gate.route(vector, { availability: usable, fallbackOrder: callerOrder(type) });
    return {
      ok: decision.ok,
      policy: decision.policy,
      learned: decision.learned,
      model: decision.selected?.name ?? null,
      source: decision.selected?.source ?? null,
      confidence: decision.confidence ?? 0,
      taskType: type,
      encoder,
      gate: { version: GATE_VERSION, trainedSteps: decision.trainedSteps, metrics: decision.metrics },
      alternatives: decision.alternatives.map(expert => expert.name),
      excludedUnavailable: decision.excludedUnavailable ?? excluded.length,
      exclusions: excluded.slice(0, 8),
      reason: decision.reason ?? (decision.selected?.source === 'learned-gate'
        ? `The learned gate preferred ${decision.selected.name} at ${Math.round((decision.confidence || 0) * 100)}% of the available probability.`
        : `The gate deferred to ZEARN's existing capability and health order.`),
    };
  }

  function describe() {
    return {
      gate: gate.state(),
      encoder,
      experts: experts.map(expert => expert.name),
      advisoryOnly: true,
      learningEnabled: env.ZEARN_NEURAL_LEARNING_ENABLED === 'true',
    };
  }

  function safeClassify(text, vision) {
    try {
      return classifyTask(text, { image: vision === true });
    } catch {
      return 'general';
    }
  }

  return Object.freeze({ select, describe, experts });
}

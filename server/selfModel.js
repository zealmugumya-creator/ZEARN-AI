/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — self-model.
 * A record of what the system can currently do, derived only from observable
 * telemetry: provider status, configured model capabilities, knowledge
 * provenance and the retrieval benchmark. It cannot claim a capability that the
 * data does not support.
 */

export const SELF_MODEL_TARGETS = Object.freeze({
  recallAtK: 0.9,
  falseReturnRate: 0.25,
});

function modelCapabilities(models = []) {
  const counts = {};
  for (const model of Array.isArray(models) ? models : []) {
    if (model?.available === false) continue;
    for (const capability of Array.isArray(model?.capabilities) ? model.capabilities : []) {
      counts[capability] = (counts[capability] || 0) + 1;
    }
  }
  return counts;
}

export function buildSelfModel({
  providers = [],
  models = [],
  knowledge = {},
  benchmark = null,
  holdout = null,
  uptimeSeconds = 0,
  now = new Date(),
} = {}) {
  const providerList = Array.isArray(providers) ? providers : [];
  const configured = providerList.filter(p => p.configured);
  // aiProviders reports 'configured'/'tested-ok'; tests and future adapters may
  // report 'ready'. All three mean the provider can serve a request now.
  const READY_STATUSES = new Set(['ready', 'configured', 'tested-ok']);
  const ready = configured.filter(p => READY_STATUSES.has(p.status));
  const cooling = configured.filter(p => p.status === 'cooldown').map(p => p.name);
  const failing = configured.filter(p => p.status === 'test-failed').map(p => p.name);
  const missing = providerList.filter(p => !p.configured).map(p => p.name);
  const capabilities = modelCapabilities(models);

  const limitations = [];
  if (ready.length === 0) {
    limitations.push({
      code: 'no-ready-provider',
      severity: 'critical',
      detail: 'No configured model provider is currently ready.',
    });
  }
  if (missing.length > 0) {
    limitations.push({
      code: 'unconfigured-providers',
      severity: 'info',
      detail: `No key configured for: ${missing.join(', ')}.`,
    });
  }
  if (cooling.length > 0) {
    limitations.push({
      code: 'providers-cooling',
      severity: 'warning',
      detail: `Temporarily cooling down: ${cooling.join(', ')}.`,
    });
  }
  if (failing.length > 0) {
    limitations.push({
      code: 'providers-failing-tests',
      severity: 'warning',
      detail: `Configured but failing their last test: ${failing.join(', ')}.`,
    });
  }
  if (!capabilities.vision) {
    limitations.push({
      code: 'no-vision-model',
      severity: 'warning',
      detail: 'No available model advertises vision capability.',
    });
  }

  let retrieval = null;
  if (benchmark) {
    const passesTargets =
      benchmark.recallAtK >= SELF_MODEL_TARGETS.recallAtK &&
      benchmark.falseReturnRate <= SELF_MODEL_TARGETS.falseReturnRate;
    retrieval = {
      ...benchmark,
      targets: { ...SELF_MODEL_TARGETS },
      passesTargets,
    };
    if (!passesTargets) {
      limitations.push({
        code: 'retrieval-below-target',
        severity: 'warning',
        detail: `Recall ${benchmark.recallAtK.toFixed(2)} / target ${SELF_MODEL_TARGETS.recallAtK}; false returns ${benchmark.falseReturnRate.toFixed(2)} / ceiling ${SELF_MODEL_TARGETS.falseReturnRate}.`,
      });
    }
  } else {
    limitations.push({
      code: 'retrieval-unmeasured',
      severity: 'warning',
      detail: 'No retrieval benchmark result is available.',
    });
  }

  // The frozen holdout is a promotion gate, so it is reported separately from
  // the development benchmark: passing one does not imply passing the other.
  let holdoutResult = null;
  if (holdout) {
    const passesTargets =
      holdout.recallAtK >= SELF_MODEL_TARGETS.recallAtK &&
      holdout.falseReturnRate <= SELF_MODEL_TARGETS.falseReturnRate;
    holdoutResult = {
      ...holdout,
      targets: { ...SELF_MODEL_TARGETS },
      passesTargets,
    };
    if (!passesTargets) {
      limitations.push({
        code: 'holdout-below-target',
        severity: 'warning',
        detail: `Holdout recall ${holdout.recallAtK.toFixed(2)} / target ${SELF_MODEL_TARGETS.recallAtK}; false returns ${holdout.falseReturnRate.toFixed(2)} / ceiling ${SELF_MODEL_TARGETS.falseReturnRate}.`,
      });
    }
  } else {
    limitations.push({
      code: 'holdout-unmeasured',
      severity: 'info',
      detail: 'The frozen retrieval holdout has not been scored.',
    });
  }

  const quarantined = Math.max(0, Number(knowledge.quarantined) || 0);
  if (quarantined > 0) {
    limitations.push({
      code: 'knowledge-quarantine',
      severity: 'info',
      detail: `${quarantined} machine-derived facts await review.`,
    });
  }

  return {
    generatedAt: new Date(now).toISOString(),
    uptimeSeconds: Math.max(0, Math.round(Number(uptimeSeconds) || 0)),
    healthy: !limitations.some(l => l.severity === 'critical'),
    providers: {
      total: providerList.length,
      configured: configured.length,
      ready: ready.length,
      detail: providerList,
    },
    models: {
      total: Array.isArray(models) ? models.length : 0,
      available: (Array.isArray(models) ? models : []).filter(m => m?.available !== false).length,
      capabilities,
    },
    knowledge: {
      total: Math.max(0, Number(knowledge.total) || 0),
      verified: Math.max(0, Number(knowledge.verified) || 0),
      quarantined,
    },
    retrieval,
    holdout: holdoutResult,
    limitations,
  };
}

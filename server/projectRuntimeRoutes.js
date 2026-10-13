/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { inspectProjectRuntimeConfig, selectProjectRuntime } from './projectRuntimeSelector.js';

export function registerProjectRuntimeStatusRoute(app, { resolveIdentity, env = process.env } = {}) {
  if (!app || typeof app.get !== 'function' || typeof resolveIdentity !== 'function') {
    throw new TypeError('Project runtime status requires an app and identity middleware.');
  }
  app.get('/api/project-runtime/status', resolveIdentity, (_req, res) => {
    const status = inspectProjectRuntimeConfig(env);
    const configuredDaytona = status.configured.daytona;
    const selection = selectProjectRuntime({ requestedProvider: configuredDaytona ? 'daytona' : 'auto', env });
    const adapterAvailable = selection.ok && selection.provider === 'daytona';
    return res.json({
      executionEnabled: status.enabled,
      configurationReady: status.enabled,
      executionMode: adapterAvailable ? 'daytona-opt-in-checks' : 'provider-selection-only',
      executionAdapterAvailable: adapterAvailable,
      budgetPolicy: 'Configured amount is an operator declaration, not a ZEARN-enforced hard billing cap; set provider account spending limits separately.',
      providers: status.configured,
      limits: status.limits,
      localIsolation: status.localIsolation,
      localCapabilities: status.localCapabilities,
      recommendedProvider: selection.ok ? selection.provider : null,
      reason: selection.ok
        ? adapterAvailable
          ? 'Daytona checks are available only when a project build explicitly requests execution.'
          : `The ${selection.provider} provider is selected, but its ZEARN execution adapter is not yet available.`
        : selection.reason,
      diagnostics: status.reasons,
    });
  });
}

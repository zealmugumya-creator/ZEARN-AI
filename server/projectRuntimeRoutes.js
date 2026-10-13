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
    const selection = selectProjectRuntime({ env });
    return res.json({
      executionEnabled: false,
      configurationReady: status.enabled,
      executionMode: 'provider-selection-only',
      providers: status.configured,
      limits: status.limits,
      localIsolation: status.localIsolation,
      localCapabilities: status.localCapabilities,
      recommendedProvider: selection.ok ? selection.provider : null,
      reason: selection.ok
        ? 'Selection policy is active, but provider execution adapters are not yet enabled.'
        : selection.reason,
      diagnostics: status.reasons,
    });
  });
}

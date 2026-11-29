/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Opt-in, bounded execution dispatch for generated project checks. This module
 * deliberately reports unsupported runtimes instead of falling back to the
 * ZEARN server process.
 */

import { selectProjectRuntime } from './projectRuntimeSelector.js';
import { assertActionAllowed } from './actionPolicy.js';

function chooseCheck(files) {
  const packageFile = files.find(file => file.path === 'package.json');
  if (packageFile) {
    try {
      const pkg = JSON.parse(packageFile.content);
      if (typeof pkg.scripts?.test === 'string' && pkg.scripts.test.trim()) return 'npm test';
    } catch {
      return null;
    }
  }
  if (files.some(file => file.path.endsWith('.py'))
    && (files.some(file => file.path.startsWith('test')) || files.some(file => file.path === 'pyproject.toml'))) {
    return 'python -m unittest';
  }
  return null;
}

export async function runRequestedProjectChecks({
  requested = false, files, requestedProvider = 'auto', requirements = {},
  env = process.env, adapters = {}, signal, query,
} = {}) {
  if (requested !== true) return { status: 'not-requested', provider: null, reason: 'Checks were not requested.' };
  if (!Array.isArray(files) || files.length === 0) {
    return { status: 'not-run', provider: null, reason: 'No validated project files were supplied.' };
  }
  const command = chooseCheck(files);
  if (!command) return { status: 'not-run', provider: null, reason: 'No supported test command was found in the project manifest.' };

  const selection = selectProjectRuntime({ requestedProvider, requirements, env });
  if (!selection.ok) return { status: 'blocked', provider: null, reason: selection.reason };
  const adapter = adapters[selection.provider];
  if (!adapter || typeof adapter.run !== 'function') {
    return {
      status: 'blocked', provider: selection.provider,
      reason: `The ${selection.provider} runtime is configured but has no ZEARN execution adapter yet.`,
    };
  }

  try {
    await assertActionAllowed(query, 'sandbox');
  } catch (error) {
    return { status: 'blocked', provider: selection.provider, reason: error.message || 'ZEARN sandbox actions are unavailable.' };
  }

  try {
    const result = await adapter.run({ files, command, timeoutSeconds: 60, signal });
    return {
      status: result.exitCode === 0 ? 'passed' : 'failed',
      provider: selection.provider,
      command,
      exitCode: result.exitCode,
      output: typeof result.output === 'string' ? result.output.slice(0, 12000) : '',
      outputTruncated: result.outputTruncated === true,
    };
  } catch (error) {
    return {
      status: signal?.aborted ? 'cancelled' : 'failed',
      provider: selection.provider,
      command,
      reason: String(error?.message || 'Runtime execution failed').slice(0, 1000),
    };
  }
}

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * The brain's only doorway to running generated code. It reuses ZEARN's
 * existing provider selection and execution adapters, so a brain run obeys the
 * same opt-in flag, budget, concurrency, allow-listed commands and sandbox
 * rules as every other project check — and it fails closed when those are not
 * configured. Generated code never executes in this process.
 */

import { inspectProjectRuntimeConfig, selectProjectRuntime } from './projectRuntimeSelector.js';

export const APPROVED_CHECK_COMMANDS = Object.freeze(['npm test', 'npm run build', 'npm run lint', 'python -m unittest']);
const MAX_TIMEOUT_SECONDS = 90;

export function createBrainRuntime({ env = process.env, adapters = {}, logger = console } = {}) {
  if (!adapters || typeof adapters !== 'object') throw new TypeError('The brain runtime needs the project execution adapters.');

  function status() {
    const configuration = inspectProjectRuntimeConfig(env);
    const selection = selectProjectRuntime({ requestedProvider: 'auto', env });
    const ready = provider => typeof adapters[provider]?.run === 'function';
    return {
      executionEnabled: configuration.enabled,
      configured: configuration.configured,
      adaptersPresent: Object.fromEntries(Object.entries(configuration.configured).map(([provider, on]) => [provider, on && ready(provider)])),
      recommended: selection.ok ? selection.provider : null,
      recommendedReason: selection.ok
        ? `${selection.provider} checks run only inside the isolated sandbox, never in this process.`
        : selection.reason,
      limits: configuration.limits,
      allowedCommands: APPROVED_CHECK_COMMANDS,
      diagnostics: configuration.reasons,
    };
  }

  /**
   * Run one approved check. Every non-passing outcome is reported with the
   * reason it happened; nothing is downgraded to a silent skip.
   */
  async function check({ files, command, timeoutSeconds = 60, requestedProvider = 'auto', requirements = {}, signal } = {}) {
    if (!APPROVED_CHECK_COMMANDS.includes(command)) {
      return { status: 'rejected', provider: null, command: command ?? null, reason: `Only these checks may run: ${APPROVED_CHECK_COMMANDS.join(', ')}.` };
    }
    if (!Array.isArray(files) || !files.length) {
      return { status: 'not-run', provider: null, command, reason: 'The run produced no project files to check.' };
    }
    const seconds = Math.max(1, Math.min(Math.trunc(Number(timeoutSeconds) || 60), MAX_TIMEOUT_SECONDS));
    const selection = selectProjectRuntime({ requestedProvider, requirements, env });
    if (!selection.ok) return { status: 'blocked', provider: null, command, reason: selection.reason };

    const adapter = adapters[selection.provider];
    if (typeof adapter?.run !== 'function') {
      return {
        status: 'blocked',
        provider: selection.provider,
        command,
        reason: `The ${selection.provider} runtime is configured but no ZEARN execution adapter is attached to the brain.`,
      };
    }

    try {
      const result = await adapter.run({ files, command, timeoutSeconds: seconds, signal });
      const output = typeof result?.output === 'string' ? result.output.slice(0, 12000) : '';
      return {
        status: result?.exitCode === 0 ? 'passed' : 'failed',
        provider: selection.provider,
        command,
        exitCode: Number.isInteger(result?.exitCode) ? result.exitCode : null,
        output,
        outputTruncated: result?.outputTruncated === true,
        sandboxId: result?.sandboxId ?? null,
      };
    } catch (error) {
      const reason = String(error?.message || 'Sandbox execution failed').slice(0, 1000);
      logger.warn('[Brain] sandbox check failed:', reason);
      return { status: signal?.aborted ? 'cancelled' : 'error', provider: selection.provider, command, reason };
    }
  }

  return Object.freeze({ status, check });
}

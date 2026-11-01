/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * NOT WIRED INTO THE APP. ZEARN's live /api/brain/* surface is `server/brainRoutes.js`, which reaches the
 * sandbox through the audited `selectProjectRuntime` gate and its approved-command allow-list. This module is
 * the second loop that arrived on `main` while that one was being built; it is kept here, un-registered, so
 * its engine and its tests stay available, and it was never allowed to claim the same endpoints twice.
 *
 * POST /api/brain/runs   — start a bounded engineering run, streamed as server-sent events
 * GET  /api/brain/status — whether the brain is enabled and which sandbox/router are configured
 *
 * Opt-in: nothing runs unless ZEARN_BRAIN_ENABLED=true AND an isolated sandbox is configured. Generated
 * code never executes in this process.
 */
import { createBrain } from './orchestrator.js';
import { validateProjectRuntimeFiles } from '../e2bProjectRuntime.js';
import { classifyTask } from '../taskRouter.js';
import { createOutcomeLog } from '../cognition/outcomeLog.js';
import { forecastFor } from '../cognition/capabilityLedger.js';
import { buildSelfReport } from '../cognition/selfReport.js';

const MAX_TASK_CHARS = 4000;

export function registerBrainRoutes(app, {
  resolveIdentity, env = process.env, createSandbox, llmCall, router = null, memory = null, maxConcurrent = 1, outcomes = createOutcomeLog(),
} = {}) {
  if (!app || typeof resolveIdentity !== 'function') throw new TypeError('Brain routes require an app and identity middleware.');
  let active = 0;
  const enabled = () => env.ZEARN_BRAIN_ENABLED === 'true';

  app.get('/api/brain/status', resolveIdentity, (_req, res) => res.json({
    enabled: enabled(),
    sandboxConfigured: typeof createSandbox === 'function',
    routerLoaded: !!router?.hasModel,
    activeRuns: active,
    maxConcurrent,
    note: 'Generated code runs only inside an isolated sandbox; completion requires passing build/test evidence.',
  }));

  // Read-only self-knowledge: measured capabilities and forecast accuracy. No task text is returned.
  app.get('/api/brain/self', resolveIdentity, (_req, res) => res.json(buildSelfReport(outcomes.all())));

  app.post('/api/brain/runs', resolveIdentity, async (req, res) => {
    if (!enabled()) return res.status(503).json({ error: 'The ZEARN brain is disabled. Set ZEARN_BRAIN_ENABLED=true to opt in.' });
    if (typeof createSandbox !== 'function' || typeof llmCall !== 'function') return res.status(503).json({ error: 'The brain is not wired to a sandbox and model chain.' });

    const task = req.body?.task;
    if (typeof task !== 'string' || !task.trim() || task.length > MAX_TASK_CHARS) {
      return res.status(400).json({ error: `task must be a non-empty string up to ${MAX_TASK_CHARS} characters.` });
    }
    let seedFiles = [];
    try { if (req.body?.files !== undefined) seedFiles = validateProjectRuntimeFiles(req.body.files); }
    catch (e) { return res.status(400).json({ error: e.message }); }
    if (active >= maxConcurrent) return res.status(429).json({ error: 'The brain is at its concurrency limit. Try again shortly.' });

    active += 1;
    const abort = new AbortController();
    res.on('close', () => abort.abort());
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    try {
      const routing = router ? router.route(task) : null;
      const capability = classifyTask(task);
      const all = outcomes.all();
      const forecast = forecastFor(all, capability); // recorded BEFORE the attempt so it can be scored honestly
      const brain = createBrain({
        llmCall, sandbox: createSandbox(), memory, seedFiles,
        onOutcome: ({ success, repairs }) => outcomes.record({ capability, expert: routing?.selected ?? null, task: env.ZEARN_BRAIN_LOG_TASKS === 'true' ? task : '', success, forecast, repairs }),
      });
      for await (const event of brain.run(task, { signal: abort.signal, routing })) {
        if (res.writableEnded) break;
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
    } catch (error) {
      if (!res.writableEnded) res.write(`data: ${JSON.stringify({ event: 'error', message: 'The run could not be completed.' })}\n\n`);
      console.error('[brain] run error:', error.message);
    } finally {
      active -= 1;
      if (!res.writableEnded) res.end();
    }
  });
}

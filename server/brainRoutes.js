/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * The brain's HTTP surface. Everything is owner-scoped behind the same identity
 * middleware the rest of the API uses, streams real events, and refuses to
 * summarise a run as anything other than what its checks earned.
 */

import { BRAIN_LIMITS } from './brainState.js';
import { randomUUID } from 'node:crypto';
import { appendRunEvent } from './runEventStore.js';
import { ActionPolicyError, assertActionAllowed } from './actionPolicy.js';
import { buildExpertRoster } from './neuralRouter.js';
import { ENCODER_DIM, ENCODER_NAME } from './neuralEncoder.js';
import { GATE_VERSION } from './neuralGate.js';
import {
  ensureNeuralTables, listNeuralOutcomes, loadGateCheckpoint, neuralLearningEnabled,
  summariseNeuralOutcomes, trainGateFromOutcomes,
} from './neuralOutcomes.js';
import { buildSelfReport } from './cognition/selfReport.js';

const MAX_GOAL_CHARS = 8000;

function badRequest(res, message) {
  return res.status(400).json({ error: message });
}

function readGoal(value) {
  const goal = typeof value === 'string' ? value.trim() : '';
  if (!goal) return { error: 'A goal is required.' };
  if (goal.length > MAX_GOAL_CHARS) return { error: `The goal must be ${MAX_GOAL_CHARS} characters or fewer.` };
  return { goal };
}

export function registerBrainRoutes(app, {
  query, resolveIdentity, createBrain, runtime, env = process.env, logger = console,
  selfKnowledge = null, maxConcurrent = 1,
} = {}) {
  if (!app || typeof app.get !== 'function' || typeof app.post !== 'function') throw new TypeError('Brain routes need an Express app.');
  if (typeof resolveIdentity !== 'function') throw new TypeError('Brain routes need identity middleware.');
  if (typeof createBrain !== 'function') throw new TypeError('Brain routes need a brain factory.');
  if (!runtime || typeof runtime.status !== 'function') throw new TypeError('Brain routes need the sandbox runtime.');

  // A run holds a slot for as long as its sandbox call is open, so one Render process cannot be asked to
  // supervise an unbounded number of them. Raise ZEARN_BRAIN_MAX_CONCURRENT deliberately, never by accident.
  const maxSlots = Math.max(1, Math.trunc(Number(env.ZEARN_BRAIN_MAX_CONCURRENT) || Number(maxConcurrent) || 1));
  let activeRuns = 0;

  app.get('/api/brain/status', resolveIdentity, async (_req, res) => {
    const learning = neuralLearningEnabled(env);
    const execution = runtime.status();
    let outcomes = { rows: 0, latest: null, byExpert: [] };
    let gateLoaded = false;
    if (learning) {
      try {
        await ensureNeuralTables(query);
        outcomes = await summariseNeuralOutcomes({ query, ownerKey: _req.conversationOwnerKey });
        gateLoaded = Boolean(await loadGateCheckpoint({ query, ownerKey: _req.conversationOwnerKey }));
      } catch (error) {
        logger.warn('[Brain] outcome summary unavailable:', String(error?.message || error).slice(0, 200));
      }
    }
    return res.json({
      version: GATE_VERSION,
      // The four fields above this line are what the Brain pane reads. These last five describe the same
      // facts in the flatter shape client/ultron/hud.js prints, so that screen cannot show a stale "off".
      enabled: execution.executionEnabled === true,
      sandboxConfigured: Object.values(execution.adaptersPresent ?? {}).some(Boolean),
      routerLoaded: gateLoaded,
      activeRuns,
      maxConcurrent: maxSlots,
      note: 'Generated code runs only inside the reviewed project sandbox, never in this process. A run is called complete only when a check exited 0.',
      execution,
      learning: {
        enabled: learning,
        reason: learning ? 'Outcome recording is enabled; goal text is stored redacted for this owner only.'
          : 'ZEARN_NEURAL_LEARNING_ENABLED is not set to true, so no outcomes are recorded and the gate cannot learn yet.',
        recordedOutcomes: outcomes.rows,
        latestOutcomeAt: outcomes.latest,
        trainingMinimum: 12,
      },
      routing: { experts: buildExpertRoster(), encoderDim: ENCODER_DIM, advisoryOnly: true, gateLoaded },
      limits: BRAIN_LIMITS,
      guarantees: [
        'Generated code runs only in an opt-in isolated sandbox, never in this process.',
        'A run is called completed only when a check exited 0; anything else is blocked, failed or unverified with its reason.',
        'The learned gate can only choose providers that are configured and healthy right now.',
      ],
    });
  });

  // Measured self-knowledge: every sentence is generated from verified check results this process has
  // recorded, and the forecast each row carries was written down before the attempt, not after.
  app.get('/api/brain/self', resolveIdentity, async (_req, res) => {
    const rows = typeof selfKnowledge?.all === 'function' ? selfKnowledge.all() : [];
    return res.json({
      ...buildSelfReport(rows),
      scope: 'Only verified and failed check results from brain runs in this process. It resets on restart and holds no goal text.',
      recording: typeof selfKnowledge?.all === 'function' ? 'attached' : 'not attached — no ledger was wired at startup',
      gateVersion: GATE_VERSION,
    });
  });

  app.post('/api/brain/runs', resolveIdentity, async (req, res) => {
    const goal = readGoal(req.body?.goal);
    if (goal.error) return badRequest(res, goal.error);
    if (req.body?.files !== undefined && !Array.isArray(req.body.files)) return badRequest(res, 'files must be an array when supplied.');
    const projectId = typeof req.body?.projectId === 'string' && req.body.projectId.trim() ? req.body.projectId.trim().slice(0, 100) : null;

    if (activeRuns >= maxSlots) {
      return res.status(429).json({
        error: `${activeRuns} of ${maxSlots} allowed brain run(s) are already open in this process. Wait for one to finish, or raise ZEARN_BRAIN_MAX_CONCURRENT.`,
      });
    }
    activeRuns += 1;
    try {
      await assertActionAllowed(query, 'sandbox');
    } catch (error) {
      activeRuns -= 1;
      const status = error instanceof ActionPolicyError ? error.status : 503;
      return res.status(status).json({ error: error.message || 'ZEARN sandbox actions are unavailable.' });
    }
    let brain;
    try {
      brain = await createBrain({ ownerKey: req.conversationOwnerKey, projectId });
    } catch (error) {
      activeRuns -= 1;
      logger.warn('[Brain] run could not start:', String(error?.message || error).slice(0, 300));
      return res.status(503).json({ error: `The brain could not start: ${String(error?.message || error).slice(0, 300)}` });
    }

    const taskId = randomUUID();
    try {
      await appendRunEvent({
        query, taskId, ownerKey: req.conversationOwnerKey, scopeType: 'brain', scopeId: req.conversationOwnerKey,
        type: 'run.started', actor: 'brain', status: 'running',
        metadata: { surface: 'brain', provider: typeof req.body?.provider === 'string' ? req.body.provider : 'auto' },
      });
    } catch (error) {
      activeRuns -= 1;
      logger.error('[Brain] run event could not be recorded; sandbox was not started:', error.message);
      return res.status(503).json({ error: 'ZEARN could not create a secure run record. Please retry after the service is restored.' });
    }

    const controller = new AbortController();
    req.on('close', () => controller.abort());
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    res.write(`data: ${JSON.stringify({ type: 'run_record', taskId })}\n\n`);
    const heartbeat = setInterval(() => { if (!res.writableEnded) res.write(': hb\n\n'); }, 15000);

    let runStatus = 'running';
    try {
      for await (const event of brain.run({
        goal: goal.goal,
        projectId,
        files: Array.isArray(req.body?.files) ? req.body.files.slice(0, 100) : [],
        requestedProvider: typeof req.body?.provider === 'string' ? req.body.provider : 'auto',
        signal: controller.signal,
      })) {
        if (res.writableEnded) break;
        if (event?.type === 'summary') {
          runStatus = event.summary?.status === 'completed' ? 'succeeded'
            : event.summary?.status === 'cancelled' ? 'cancelled' : 'failed';
        } else if (event?.type === 'error') {
          runStatus = 'failed';
        }
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
      if (runStatus === 'running') runStatus = controller.signal.aborted ? 'cancelled' : 'failed';
    } catch (error) {
      runStatus = controller.signal.aborted ? 'cancelled' : 'failed';
      const reason = String(error?.message || error).slice(0, 500);
      logger.warn('[Brain] run stream failed:', reason);
      if (!res.writableEnded) res.write(`data: ${JSON.stringify({ type: 'error', reason })}\n\n`);
    } finally {
      const eventStatus = runStatus === 'succeeded' ? 'succeeded' : runStatus;
      const eventType = runStatus === 'succeeded' ? 'run.completed' : runStatus === 'cancelled' ? 'run.cancelled' : 'run.failed';
      await appendRunEvent({
        query, taskId, ownerKey: req.conversationOwnerKey, scopeType: 'brain', scopeId: req.conversationOwnerKey,
        type: eventType, actor: 'brain', status: eventStatus,
        metadata: { surface: 'brain', reasonCode: runStatus === 'failed' ? 'execution_failed' : undefined },
      }).catch(error => logger.error('[Brain] terminal run event write failed:', error.message));
      clearInterval(heartbeat);
      activeRuns -= 1;
      if (!res.writableEnded) res.end();
    }
    return undefined;
  });

  app.get('/api/brain/outcomes', resolveIdentity, async (_req, res) => {
    if (!neuralLearningEnabled(env)) {
      return res.json({ enabled: false, outcomes: [], reason: 'ZEARN_NEURAL_LEARNING_ENABLED is not true, so no outcomes exist.' });
    }
    try {
      await ensureNeuralTables(query);
      const outcomes = await listNeuralOutcomes({ query, ownerKey: _req.conversationOwnerKey, limit: 100 });
      return res.json({ enabled: true, outcomes, gateVersion: GATE_VERSION });
    } catch (error) {
      return res.status(500).json({ enabled: true, outcomes: [], error: `Outcomes could not be read: ${String(error?.message || error).slice(0, 200)}` });
    }
  });

  app.post('/api/brain/train', resolveIdentity, async (req, res) => {
    if (!neuralLearningEnabled(env)) {
      return res.status(409).json({ ok: false, reason: 'Learning is disabled, so there is nothing to train on. Set ZEARN_NEURAL_LEARNING_ENABLED=true to start recording outcomes.' });
    }
    try {
      await ensureNeuralTables(query);
      const ownerKey = req.conversationOwnerKey;
      const resume = req.body?.resume === true;
      const previous = resume ? await loadGateCheckpoint({ query, ownerKey }) : null;
      const result = await trainGateFromOutcomes({
        query,
        ownerKey,
        experts: buildExpertRoster(),
        inputDim: ENCODER_DIM,
        checkpoint: previous?.checkpoint ?? null,
      });
      return res.status(result.ok ? 200 : 409).json({ ...result, gateVersion: GATE_VERSION, encoder: ENCODER_NAME });
    } catch (error) {
      return res.status(500).json({ ok: false, reason: `Training failed: ${String(error?.message || error).slice(0, 300)}` });
    }
  });
}

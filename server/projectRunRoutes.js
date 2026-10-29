/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { getProjectRun, queueProjectRun, updateProjectRun } from './projectRunStore.js';

export function registerProjectRunActionRoutes(app, { query, resolveIdentity, logger = console }) {
  if (!app || typeof app.post !== 'function' || typeof query !== 'function' || typeof resolveIdentity !== 'function') {
    throw new TypeError('Project-run routes require an app, query function, and identity middleware.');
  }

  app.post('/api/projects/:projectId/runs/:runId/cancel', resolveIdentity, async (req, res) => {
    try {
      const ownerKey = req.conversationOwnerKey;
      const { projectId, runId } = req.params;
      const run = await getProjectRun({ query, ownerKey, projectId, runId });
      if (!run) return res.status(404).json({ error: 'Project run not found' });
      if (run.status === 'cancelled') return res.json({ run, cancelled: true });
      if (!['queued', 'running', 'paused', 'blocked'].includes(run.status)) {
        return res.status(409).json({ error: `This run is already ${run.status}.` });
      }
      const updated = await updateProjectRun({
        query, ownerKey, projectId, runId, expectedVersion: run.version,
        patch: { status: 'cancelled', checkpoint: { ...run.checkpoint, phase: 'cancelled', cancelled_at: new Date().toISOString() } },
      });
      if (!updated.ok) return res.status(updated.notFound ? 404 : 409).json({ error: updated.error || 'Run changed while cancellation was being requested. Refresh and try again.' });
      return res.json({ run: updated.run, cancelled: true });
    } catch (error) {
      logger.error('[ProjectRuns] cancel failed:', error.message);
      return res.status(500).json({ error: 'Could not cancel project run' });
    }
  });

  app.post('/api/projects/:projectId/runs/:runId/pause', resolveIdentity, async (req, res) => {
    try {
      const { projectId, runId } = req.params;
      const ownerKey = req.conversationOwnerKey;
      const run = await getProjectRun({ query, ownerKey, projectId, runId });
      if (!run) return res.status(404).json({ error: 'Project run not found' });
      if (run.status === 'paused') return res.json({ run, paused: true });
      if (run.status !== 'running') return res.status(409).json({ error: `This run cannot be paused while ${run.status}.` });
      const updated = await updateProjectRun({
        query, ownerKey, projectId, runId, expectedVersion: run.version,
        patch: { status: 'paused', checkpoint: { phase: 'paused', resume_from: run.checkpoint?.phase || 'planning', paused_at: new Date().toISOString() } },
      });
      if (!updated.ok) return res.status(updated.notFound ? 404 : 409).json({ error: updated.error || 'Run changed while pause was being requested. Refresh and try again.' });
      return res.json({ run: updated.run, paused: true });
    } catch (error) {
      logger.error('[ProjectRuns] pause failed:', error.message);
      return res.status(500).json({ error: 'Could not pause project run' });
    }
  });

  for (const action of ['resume', 'retry']) {
    app.post(`/api/projects/:projectId/runs/:runId/${action}`, resolveIdentity, async (req, res) => {
      try {
        const queued = await queueProjectRun({
          query, ownerKey: req.conversationOwnerKey, projectId: req.params.projectId, runId: req.params.runId, action,
        });
        if (queued.notFound) return res.status(404).json({ error: 'Project run not found' });
        if (!queued.ok) return res.status(queued.conflict ? 409 : 400).json({ error: queued.error });
        return res.json({ run: queued.run, queued: true });
      } catch (error) {
        logger.error(`[ProjectRuns] ${action} failed:`, error.message);
        return res.status(500).json({ error: `Could not ${action} project run` });
      }
    });
  }
}

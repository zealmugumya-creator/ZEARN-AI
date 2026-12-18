/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Owner-scoped source reader for the latest saved project ZIP.
 */

import { randomUUID, createHash } from 'node:crypto';
import { runRequestedProjectChecks } from './projectRuntimeExecution.js';
import { redactProjectRunText } from './projectRunStore.js';
import { ActionPolicyError, assertActionAllowed } from './actionPolicy.js';

export function registerProjectSourceRoute(app, {
  resolveIdentity, query, getProject, listArtifacts, getArtifact, extractProjectArchive, previewRuntime,
  adapters = {}, env = process.env, runChecks = runRequestedProjectChecks,
} = {}) {
  if (!app || typeof app.get !== 'function' || typeof resolveIdentity !== 'function') {
    throw new TypeError('Project source route requires an app and identity middleware.');
  }
  app.get('/api/projects/:projectId/source', resolveIdentity, async (req, res) => {
    const ownerKey = req.conversationOwnerKey;
    const projectId = req.params.projectId;
    if (typeof ownerKey !== 'string' || !ownerKey || typeof projectId !== 'string' || !projectId) {
      return res.status(400).json({ error: 'A verified project owner and project ID are required.' });
    }
    try {
      const source = await loadOwnerProjectSource({ query, ownerKey, projectId, getProject, listArtifacts, getArtifact, extractProjectArchive });
      if (!source) return res.status(404).json({ error: 'Project source archive not found.' });
      res.setHeader('Cache-Control', 'no-store');
      return res.json({ project: source.project, files: source.files });
    } catch (error) {
      console.error('[ProjectSource] source load failed:', error.message);
      return res.status(500).json({ error: 'Could not load project source.' });
    }
  });

  app.post('/api/projects/:projectId/interactive-preview', resolveIdentity, async (req, res) => {
    const ownerKey = req.conversationOwnerKey;
    const projectId = req.params.projectId;
    if (typeof ownerKey !== 'string' || !ownerKey || typeof projectId !== 'string' || !projectId) {
      return res.status(400).json({ error: 'A verified project owner and project ID are required.' });
    }
    if (!previewRuntime || typeof previewRuntime.start !== 'function') {
      return res.status(503).json({ error: 'Isolated interactive project preview is not configured.' });
    }
    try {
      await assertActionAllowed(query, 'sandbox');
      const source = await loadOwnerProjectSource({ query, ownerKey, projectId, getProject, listArtifacts, getArtifact, extractProjectArchive });
      if (!source) return res.status(404).json({ error: 'Project source archive not found.' });
      const preview = await previewRuntime.start({ files: source.files, ownerKey, projectId, signal: req.signal });
      res.setHeader('Cache-Control', 'no-store');
      return res.status(201).json({
        preview_id: preview.id,
        project_id: projectId,
        preview_url: preview.url,
        preview_expires_at: preview.expiresAt,
        preview_provider: preview.provider,
      });
    } catch (error) {
      console.warn('[ProjectPreview] isolated preview start failed:', String(error?.message || 'unknown').slice(0, 240));
      const message = String(error?.message || 'Interactive preview could not start.').slice(0, 500);
      const status = error instanceof ActionPolicyError ? error.status
        : /disabled|not configured|must be enabled|budget|concurrency limit|capacity/i.test(message) ? 503 : 422;
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/projects/:projectId/simulation-checks', resolveIdentity, async (req, res) => {
    const ownerKey = req.conversationOwnerKey;
    const projectId = req.params.projectId;
    if (!ownerKey || !projectId) return res.status(400).json({ error: 'A verified project owner and project ID are required.' });
    if (req.body?.execute !== true) return res.status(400).json({ error: 'Set execute=true to explicitly run the project test command in its configured isolated runtime.' });
    const controller = new AbortController();
    const abortWhenDisconnected = () => { if (!res.writableEnded) controller.abort(); };
    req.on?.('aborted', abortWhenDisconnected);
    res.on?.('close', abortWhenDisconnected);
    try {
      const source = await loadOwnerProjectSource({ query, ownerKey, projectId, getProject, listArtifacts, getArtifact, extractProjectArchive });
      if (!source) return res.status(404).json({ error: 'Project source archive not found.' });
      const started = performance.now();
      const checked = await runChecks({
        requested: true, files: source.files, requestedProvider: req.body.provider || 'auto',
        requirements: { os: 'linux', dataPolicy: 'standard' }, env, adapters, signal: controller.signal, query,
      });
      const durationMs = Math.max(0, Math.round(performance.now() - started));
      const outputExcerpt = redactProjectRunText(checked.output || checked.reason || '').slice(0, 2000);
      const result = {
        measurementType: 'isolated-software-test', projectId, sourceArtifactId: source.artifactId,
        measured: ['passed', 'failed'].includes(checked.status), status: checked.status,
        provider: checked.provider || null, command: checked.command || null,
        exitCode: Number.isInteger(checked.exitCode) ? checked.exitCode : null,
        durationMs, outputExcerpt, outputTruncated: checked.outputTruncated === true,
      };
      result.outputHash = createHash('sha256').update(outputExcerpt).digest('hex');
      const id = randomUUID();
      const saved = await query(
        `INSERT INTO zearn_simulation_measurements (id, owner_key, project_id, source_artifact_id, status, result)
         SELECT $1,$2,$3,$4,$5,$6::jsonb WHERE EXISTS (
           SELECT 1 FROM zearn_projects WHERE id=$3 AND owner_key=$2
         ) RETURNING id, project_id, source_artifact_id, status, result, created_at`,
        [id, ownerKey, projectId, source.artifactId, result.status, JSON.stringify(result)]
      );
      if (!saved.rowCount) return res.status(404).json({ error: 'Project source archive not found.' });
      res.setHeader?.('Cache-Control', 'no-store');
      return res.status(201).json(saved.rows[0]);
    } catch (error) {
      console.error('[ProjectSimulation] test execution failed:', String(error?.message || 'unknown').slice(0, 240));
      return res.status(500).json({ error: 'Could not execute or save the isolated project test measurement.' });
    } finally {
      req.off?.('aborted', abortWhenDisconnected);
      res.off?.('close', abortWhenDisconnected);
    }
  });

  app.get('/api/projects/:projectId/simulation-checks', resolveIdentity, async (req, res) => {
    const ownerKey = req.conversationOwnerKey;
    const projectId = req.params.projectId;
    if (!ownerKey || !projectId) return res.status(400).json({ error: 'A verified project owner and project ID are required.' });
    try {
      const project = await getProject({ query, ownerKey, projectId });
      if (!project) return res.status(404).json({ error: 'Project not found.' });
      const rows = await query(
        `SELECT id, project_id, source_artifact_id, status, result, created_at
         FROM zearn_simulation_measurements WHERE owner_key=$1 AND project_id=$2 ORDER BY created_at DESC LIMIT 20`,
        [ownerKey, projectId]
      );
      return res.json({ measurements: rows.rows });
    } catch (error) {
      console.error('[ProjectSimulation] measurement list failed:', String(error?.message || 'unknown').slice(0, 240));
      return res.status(500).json({ error: 'Could not load project test measurements.' });
    }
  });
}

export async function loadOwnerProjectSource({ query, ownerKey, projectId, getProject, listArtifacts, getArtifact, extractProjectArchive }) {
  const project = await getProject({ query, ownerKey, projectId });
  if (!project) return null;
  const artifacts = await listArtifacts({ query, ownerKey, projectId });
  const latestArchive = artifacts.find(item => item.format === 'zip' && item.project_id === projectId);
  if (!latestArchive) return null;
  const artifact = await getArtifact({ query, ownerKey, artifactId: latestArchive.id });
  if (!artifact || artifact.project_id !== projectId || artifact.format !== 'zip' || !Buffer.isBuffer(artifact.content)) return null;
  const files = await extractProjectArchive(artifact.content);
  return { project: { id: project.id, name: project.name }, artifactId: artifact.id, files };
}

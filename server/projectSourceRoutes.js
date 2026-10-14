/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Owner-scoped source reader for the latest saved project ZIP.
 */

export function registerProjectSourceRoute(app, {
  resolveIdentity, query, getProject, listArtifacts, getArtifact, extractProjectArchive, previewRuntime,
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
      const status = /disabled|not configured|must be enabled|budget|concurrency limit|capacity/i.test(message) ? 503 : 422;
      return res.status(status).json({ error: message });
    }
  });
}

async function loadOwnerProjectSource({ query, ownerKey, projectId, getProject, listArtifacts, getArtifact, extractProjectArchive }) {
  const project = await getProject({ query, ownerKey, projectId });
  if (!project) return null;
  const artifacts = await listArtifacts({ query, ownerKey, projectId });
  const latestArchive = artifacts.find(item => item.format === 'zip' && item.project_id === projectId);
  if (!latestArchive) return null;
  const artifact = await getArtifact({ query, ownerKey, artifactId: latestArchive.id });
  if (!artifact || artifact.project_id !== projectId || artifact.format !== 'zip' || !Buffer.isBuffer(artifact.content)) return null;
  const files = await extractProjectArchive(artifact.content);
  return { project: { id: project.id, name: project.name }, files };
}

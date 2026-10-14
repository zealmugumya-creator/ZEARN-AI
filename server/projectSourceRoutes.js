/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Owner-scoped source reader for the latest saved project ZIP.
 */

export function registerProjectSourceRoute(app, {
  resolveIdentity, query, getProject, listArtifacts, getArtifact, extractProjectArchive,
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
      const project = await getProject({ query, ownerKey, projectId });
      if (!project) return res.status(404).json({ error: 'Project not found.' });
      const artifacts = await listArtifacts({ query, ownerKey, projectId });
      const latestArchive = artifacts.find(item => item.format === 'zip' && item.project_id === projectId);
      if (!latestArchive) return res.status(404).json({ error: 'This project has no saved source archive yet.' });
      const artifact = await getArtifact({ query, ownerKey, artifactId: latestArchive.id });
      if (!artifact || artifact.project_id !== projectId || artifact.format !== 'zip' || !Buffer.isBuffer(artifact.content)) {
        return res.status(404).json({ error: 'Project source archive not found.' });
      }
      const files = await extractProjectArchive(artifact.content);
      res.setHeader('Cache-Control', 'no-store');
      return res.json({ project: { id: project.id, name: project.name }, files });
    } catch (error) {
      console.error('[ProjectSource] source load failed:', error.message);
      return res.status(500).json({ error: 'Could not load project source.' });
    }
  });
}

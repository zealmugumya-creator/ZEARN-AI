/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN AI â€” Server Patch
 * Add these routes to your server.js / index.js
 *
 * NEW ENDPOINTS:
 * POST /api/notebook/extract   â€” extract text from PDF/DOCX uploads
 * POST /api/notebook/teach     â€” learn facts from document conten
 * POST /api/vision/ask         â€” ask question about a camera frame
 * POST /api/fetch-url          â€” fetch and extract text from a URL
 * POST /api/build/preview      â€” generate and host HTML file temporarily
 * GET  /preview/:id            â€” serve a hosted preview file
 * POST /api/files/create       â€” create a downloadable file
 * GET  /api/files/:id          â€” download a created file
 *
 * INSTRUCTIONS:
 * 1. Copy this file to your server/ folder
 * 2. In your index.js / server.js, add at the top:
 *    import { registerPatchRoutes } from './serverPatch.js';
 * 3. After your app is created, before app.listen(), add:
 *    registerPatchRoutes(app, pool, callAI);
 *    (pass your express app, pg pool, and callAI function)
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { fetchPublicHttpsUrl } from './urlSafety.js';
import { isTextWithinByteLimit, readBoundedBody } from './uploadSafety.js';
import { parseMultipartFile, parseMultipartFiles } from './multipartUpload.js';
import { processFileIntelligence } from './fileIntelligenceService.js';
import { associateFile, deleteOwnedFile, getFileInContext, isMissingFileSchemaError, persistFileBatch } from './fileIntelligenceStore.js';
import {
  cleanupProjectPreviews, createProjectPreview, getProjectPreview,
  getProjectPreviewFile, removeProjectPreview,
} from './projectPreview.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Temp storage for previews and files (in-memory + /tmp)
const fileStore = new Map();      // id â†’ { content, filename, mime, created }
const MAX_NOTEBOOK_UPLOAD_BYTES = 12 * 1024 * 1024;
const MAX_SHARED_UPLOAD_BYTES = 24 * 1024 * 1024;
const MAX_SHARED_FILE_BYTES = 12 * 1024 * 1024;
const MAX_PREVIEW_BYTES = 1024 * 1024;
const MAX_GENERATED_FILE_BYTES = 2 * 1024 * 1024;

// Clean up old previews/files every hour
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  cleanupProjectPreviews(now);
  for (const [id, entry] of fileStore) {
    if (now - entry.created > 2 * 60 * 60 * 1000) fileStore.delete(id);
  }
}, 30 * 60 * 1000);
cleanupTimer.unref?.();

// â”€â”€ Helper: extract text from buffer by file type â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export function registerPatchRoutes(app, pool, callAI, resolveIdentity, requireAdmin, projectPreviewRuntime = null) {

  // â”€â”€ POST /api/notebook/extract â€” extract text from uploaded file â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const inspectUploads = async (req, res, { legacySingleFile = false } = {}) => {
    try {
      const body = await readBoundedBody(req, legacySingleFile ? MAX_NOTEBOOK_UPLOAD_BYTES : MAX_SHARED_UPLOAD_BYTES);
      const contentType = req.headers['content-type'] || '';
      const files = legacySingleFile
        ? [parseMultipartFile(body, contentType)]
        : parseMultipartFiles(body, contentType, { maxFiles: 10, preserveRelativePaths: true });
      let totalBytes = 0;
      const processed = [];
      for (const file of files) {
        if (file.fileBuffer.length > MAX_SHARED_FILE_BYTES) {
          const error = new Error(`${file.filename} exceeds the 12 MiB per-file limit.`);
          error.statusCode = 413;
          throw error;
        }
        totalBytes += file.fileBuffer.length;
        if (totalBytes > MAX_SHARED_UPLOAD_BYTES) {
          const error = new Error('Combined files exceed the 24 MiB batch limit.');
          error.statusCode = 413;
          throw error;
        }
        const result = await processFileIntelligence(file.fileBuffer, file.filename);
        result.filename = file.filename;
        result.relativePath = file.filename;
        processed.push(result);
      }
      let storageStatus = 'ephemeral';
      if (pool) {
        try {
          const stored = await persistFileBatch({
            pool,
            ownerKey: req.conversationOwnerKey,
            files: files.map((file, index) => ({ buffer: file.fileBuffer, processed: processed[index] })),
          });
          processed.forEach((file, index) => {
            file.fileId = stored.files[index]?.fileId || null;
            file.reused = Boolean(stored.files[index]?.reused);
          });
          storageStatus = stored.persisted ? 'stored' : 'ephemeral';
        } catch (storeError) {
          console.error('[FileIntelligence] storage failed:', storeError.code || 'database_error');
          // 42P01/42703: the file tables or columns are not in this database yet (migration
          // not applied). The text was already extracted, so use the files for this message
          // only instead of rejecting the upload. Every other failure still rejects.
          if (isMissingFileSchemaError(storeError)) {
            storageStatus = 'ephemeral';
            processed.forEach(file => { file.fileId = null; file.reused = false; });
            processed.forEach(file => {
              file.warnings = [...(file.warnings || []), 'Saving files to your account is not set up on the server yet, so this file is used for this message only.'];
            });
          } else {
            const error = new Error('File storage is temporarily unavailable; the upload was not accepted.');
            error.statusCode = storeError.statusCode || 503;
            throw error;
          }
        }
      }
      if (legacySingleFile) {
        const file = processed[0];
        return res.json({
          text: (file.text || file.warnings.join(' ')).slice(0, 60000),
          filename: file.filename, size: file.size, kind: file.kind, status: file.status,
          fileId: file.fileId || null, storageStatus,
        });
      }
      const text = processed.filter(file => file.text)
        .map(file => `[FILE: ${file.filename}]\n${file.text}`)
        .join('\n\n---\n\n').slice(0, 120000);
      return res.json({ files: processed, fileCount: processed.length, text, storageStatus });
    } catch (e) {
      return res.status(e.statusCode || 400).json({ text: '', files: [], error: e.message });
    }
  };
  app.post('/api/files/inspect', resolveIdentity, (req, res) => inspectUploads(req, res));
  app.post('/api/notebook/extract', resolveIdentity, (req, res) => inspectUploads(req, res, { legacySingleFile: true }));
  app.post('/api/files/:fileId/associations', resolveIdentity, async (req, res) => {
    try {
      const result = await associateFile({
        pool, ownerKey: req.conversationOwnerKey, fileId: req.params.fileId,
        contextType: req.body?.contextType, contextId: req.body?.contextId,
        relativePath: req.body?.relativePath || null,
      });
      if (!result.ok) return res.status(404).json({ error: 'File or context not found.' });
      return res.json(result);
    } catch (error) {
      return res.status(error.statusCode || 400).json({ error: error.message || 'Could not associate file.' });
    }
  });
  app.get('/api/files/:fileId/content', resolveIdentity, async (req, res) => {
    try {
      const file = await getFileInContext({
        query: (sql, params) => pool.query(sql, params), ownerKey: req.conversationOwnerKey,
        fileId: req.params.fileId, contextType: req.query?.contextType, contextId: req.query?.contextId,
      });
      if (!file) return res.status(404).json({ error: 'File or authorized context not found.' });
      res.setHeader('Cache-Control', 'no-store');
      return res.json({ file });
    } catch (error) {
      return res.status(503).json({ error: 'Could not load file content.' });
    }
  });
  app.delete('/api/files/:fileId', resolveIdentity, async (req, res) => {
    try {
      const deleted = await deleteOwnedFile({ query: (sql, params) => pool.query(sql, params), ownerKey: req.conversationOwnerKey, fileId: req.params.fileId });
      if (!deleted) return res.status(404).json({ error: 'File not found.' });
      return res.json({ deleted: true });
    } catch {
      return res.status(503).json({ error: 'Could not delete file.' });
    }
  });

  // â”€â”€ POST /api/notebook/teach â€” extract facts and save to knowledge base â”€â”€â”€â”€â”€
  // This endpoint writes to shared global RAG. Do not let ordinary users
  // poison the corpus with unreviewed facts.
  app.post('/api/notebook/teach', resolveIdentity, requireAdmin, async (req, res) => {
    try {
      const { content, sourceName, sourceType } = req.body;
      if (!content || content.length < 50) {
        return res.json({ factsAdded: 0, message: 'Content too short' });
      }

      // Use AI to extract facts
      let factsText = '';
      try {
        factsText = await callAI(
          `You are a knowledge extraction engine. Extract 8-15 specific, useful facts from this document.
Each fact must be self-contained, specific, and reusable as knowledge.
Return ONLY a JSON array, no other text:
[{"fact":"specific fact here","category":"coding/science/business/history/general","confidence":0.9}]

Document name: "${sourceName}"
Content: ${content.slice(0, 6000)}`,
          'Extract facts as JSON array only',
          []
        );
      } catch (aiErr) {
        return res.json({ factsAdded: 0, error: 'AI unavailable' });
      }

      // Parse the facts
      let facts = [];
      try {
        const match = factsText.match(/\[[\s\S]*\]/);
        if (match) facts = JSON.parse(match[0]);
      } catch {
        // Try to extract line by line
        const lines = factsText.split('\n').filter(l => l.trim().length > 20);
        facts = lines.map(l => ({ fact: l.replace(/^[-â€¢*]\s*/, '').trim(), category: 'general', confidence: 0.8 }));
      }

      if (!facts.length) return res.json({ factsAdded: 0 });

      // Save to database
      let factsAdded = 0;
      if (pool) {
        for (const f of facts.slice(0, 20)) {
          if (!f.fact || f.fact.length < 15) continue;
          try {
            const r = await pool.query(
              `INSERT INTO knowledge (fact, category, confidence, source)
               VALUES ($1, $2, $3, $4)
               ON CONFLICT ON CONSTRAINT knowledge_fact_unique DO NOTHING
               RETURNING id`,
              [f.fact.trim().slice(0, 2000), f.category || 'general', f.confidence || 0.85, sourceName || 'notebook']
            );
            if (r.rowCount > 0) factsAdded++;
          } catch { /* duplicate */ }
        }
      }

      res.json({ factsAdded, facts: facts.slice(0, 5), source: sourceName });

    } catch (e) {
      res.json({ factsAdded: 0, error: e.message });
    }
  });

  // â”€â”€ POST /api/fetch-url â€” fetch and extract text from URL â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  app.post('/api/fetch-url', resolveIdentity, async (req, res) => {
    try {
      const { url } = req.body;
      if (typeof url !== 'string') return res.status(400).json({ text: '', error: 'A valid HTTPS URL is required' });
      const resp = await fetchPublicHttpsUrl(url);
      if (resp.statusCode < 200 || resp.statusCode >= 300) throw new Error(`HTTP ${resp.statusCode}; redirects are not followed`);
      const html = resp.body;

      // Strip HTML tags
      const text = html
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/\s+/g, ' ').trim().slice(0, 50000);

      res.json({ text, url: resp.url });
    } catch (e) {
      res.json({ text: '', error: e.message });
    }
  });

  // â”€â”€ POST /api/build/preview â€” generate and host HTML temporarily â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  app.post('/api/build/preview', resolveIdentity, async (req, res) => {
    try {
      const { html, title } = req.body;
      if (typeof html !== 'string' || !html) return res.status(400).json({ error: 'No HTML provided' });
      if (!isTextWithinByteLimit(html, MAX_PREVIEW_BYTES)) {
        return res.status(413).json({ error: 'Preview exceeds the 1 MB limit' });
      }

      const preview = createProjectPreview({ files: [{ path: 'index.html', content: html }], ownerKey: req.conversationOwnerKey });
      const baseUrl = process.env.BACKEND_URL || process.env.RENDER_EXTERNAL_URL || 'https://zearn-backend.onrender.com';
      res.json({ id: preview.id, title: typeof title === 'string' ? title.slice(0, 100) : 'ZEARN Preview', url: `${baseUrl.replace(/\/$/, '')}/preview/${preview.id}`, expires_at: preview.expiresAt, message: 'Sandboxed static preview ready (expires in 1 hour)' });
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  });

  // â”€â”€ GET /preview/:id â€” serve hosted preview â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  app.delete('/api/project-previews/:id', resolveIdentity, async (req, res) => {
    if (projectPreviewRuntime && await projectPreviewRuntime.stop({ id: req.params.id, ownerKey: req.conversationOwnerKey })) {
      return res.status(204).end();
    }
    if (!removeProjectPreview(req.params.id, req.conversationOwnerKey)) {
      return res.status(404).json({ error: 'Preview not found or expired' });
    }
    res.status(204).end();
  });

  function serveProjectPreview(req, res) {
    const session = getProjectPreview(req.params.id);
    if (!session) return res.status(404).type('text/plain').send('Preview expired or not found');
    const requestedPath = req.params[0] || 'index.html';
    let asset = getProjectPreviewFile(session, requestedPath);
    if (!asset && !path.extname(requestedPath)) asset = getProjectPreviewFile(session, 'index.html');
    if (!asset) return res.status(404).type('text/plain').send('Preview file not found');

    const configuredBase = process.env.BACKEND_URL || process.env.RENDER_EXTERNAL_URL;
    let resourceOrigin;
    try { resourceOrigin = new URL(configuredBase || `${req.protocol}://${req.get('host')}`).origin; }
    catch { return res.status(503).type('text/plain').send('Preview origin is not configured'); }
    if (!['https:', 'http:'].includes(new URL(resourceOrigin).protocol)) {
      return res.status(503).type('text/plain').send('Preview origin is not configured');
    }
    res.setHeader('Content-Type', asset.mime);
    res.setHeader('Content-Security-Policy', `sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' ${resourceOrigin}; style-src 'unsafe-inline' ${resourceOrigin}; img-src data: blob: ${resourceOrigin}; font-src data: blob: ${resourceOrigin}; connect-src 'none'; media-src data: blob:; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(asset.content);
  }

  // Preview URLs are high-entropy bearer links. Embed them only in an iframe
  // with sandbox="allow-scripts"; never grant same-origin or top navigation.
  app.get('/preview/:id', (req, res) => {
    if (!getProjectPreview(req.params.id)) return res.status(404).type('text/plain').send('Preview expired or not found');
    res.redirect(302, `/preview/${encodeURIComponent(req.params.id)}/index.html`);
  });
  app.get('/preview/:id/*', serveProjectPreview);

  // â”€â”€ POST /api/files/create â€” create downloadable file â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  app.post('/api/files/create', resolveIdentity, async (req, res) => {
    try {
      const { content, filename, type } = req.body;
      if (typeof content !== 'string' || !content || !filename) return res.status(400).json({ error: 'content and filename required' });
      if (!isTextWithinByteLimit(content, MAX_GENERATED_FILE_BYTES)) {
        return res.status(413).json({ error: 'Generated file exceeds the 2 MB limit' });
      }
      if (typeof filename !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}$/.test(filename) || filename.includes('..')) {
        return res.status(400).json({ error: 'filename must use only letters, numbers, dots, underscores, and hyphens' });
      }

      const id = 'file_' + crypto.randomBytes(24).toString('hex');
      const mimeTypes = {
        html: 'text/html', css: 'text/css', js: 'application/javascript',
        json: 'application/json', txt: 'text/plain', md: 'text/markdown',
        py: 'text/x-python', csv: 'text/csv', xml: 'application/xml'
      };
      const ext = filename.split('.').pop().toLowerCase();
      const mime = mimeTypes[ext] || 'text/plain';

      fileStore.set(id, { content, filename, mime, owner: req.conversationOwnerKey, created: Date.now() });

      const baseUrl = process.env.BACKEND_URL || 'https://zearn-backend.onrender.com';
      res.json({ id, url: `${baseUrl}/api/files/${id}`, filename, size: content.length });
    } catch (e) {
      res.json({ error: e.message });
    }
  });

  // â”€â”€ GET /api/files/:id â€” download created file â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // Reserved sub-paths belong to the docAgent routes in index.js â€” pass through,
  // otherwise this wildcard (registered first) swallows /api/files/list etc.
  app.get('/api/files/:id', resolveIdentity, (req, res, next) => {
    if (['list', 'download', 'generate', 'create'].includes(req.params.id)) return next();
    const entry = fileStore.get(req.params.id);
    if (!entry) return res.status(404).json({ error: 'File not found or expired' });
    if (entry.owner !== req.conversationOwnerKey) return res.status(404).json({ error: 'File not found or expired' });
    res.setHeader('Content-Type', entry.mime);
    res.setHeader('Content-Disposition', `attachment; filename="${entry.filename}"`);
    res.send(entry.content);
  });

  console.log('âœ… Patch routes registered: notebook/extract, notebook/teach, vision/ask, fetch-url, build/preview, files/create');
}

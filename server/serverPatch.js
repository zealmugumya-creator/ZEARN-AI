/**
 * ZEARN AI — Server Patch
 * Add these routes to your server.js / index.js
 * 
 * NEW ENDPOINTS:
 * POST /api/notebook/extract   — extract text from PDF/DOCX uploads
 * POST /api/notebook/teach     — learn facts from document content  
 * POST /api/vision/ask         — ask question about a camera frame
 * POST /api/fetch-url          — fetch and extract text from a URL
 * POST /api/build/preview      — generate and host HTML file temporarily
 * GET  /preview/:id            — serve a hosted preview file
 * POST /api/files/create       — create a downloadable file
 * GET  /api/files/:id          — download a created file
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
import { analyzeFrame } from './zearnVision.js';
import { fetchPublicHttpsUrl } from './urlSafety.js';
import { isTextWithinByteLimit, readBoundedBody } from './uploadSafety.js';
import { parseMultipartFile } from './multipartUpload.js';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Temp storage for previews and files (in-memory + /tmp)
const previewStore = new Map();   // id → { html, created }
const fileStore = new Map();      // id → { content, filename, mime, created }
const MAX_NOTEBOOK_UPLOAD_BYTES = 12 * 1024 * 1024;
const MAX_PREVIEW_BYTES = 1024 * 1024;
const MAX_GENERATED_FILE_BYTES = 2 * 1024 * 1024;

// Clean up old previews/files every hour
setInterval(() => {
  const oneHour = 60 * 60 * 1000;
  const now = Date.now();
  for (const [id, entry] of previewStore) {
    if (now - entry.created > oneHour) previewStore.delete(id);
  }
  for (const [id, entry] of fileStore) {
    if (now - entry.created > 2 * oneHour) fileStore.delete(id);
  }
}, 30 * 60 * 1000);

// ── Helper: extract text from buffer by file type ────────────────────────────
async function extractTextFromBuffer(buffer, filename) {
  const ext = filename.split('.').pop().toLowerCase();
  
  if (['txt','md','js','ts','py','html','css','json','csv','xml','yaml','yml','sh','sql'].includes(ext)) {
    return buffer.toString('utf8');
  }
  
  if (ext === 'pdf') {
    const parsed = await pdfParse(buffer);
    const text = String(parsed.text || '').replace(/\s+/g, ' ').trim();
    if (text) return text;
    return `[PDF: ${filename} contains no extractable text. It may be a scanned document; upload page images to use vision.]`;
  }
  
  if (ext === 'docx') {
    const result = await mammoth.extractRawText({ buffer });
    return String(result.value || '').replace(/\s+/g, ' ').trim();
  }
  if (ext === 'doc') {
    return `[DOC: ${filename} is the legacy Word format; save it as .docx or .txt and upload again.]`;
  }
  
  // Try as text for anything else
  try {
    const text = buffer.toString('utf8');
    if (text.length > 0 && !/[\x00-\x08\x0E-\x1F]/.test(text.slice(0, 100))) {
      return text;
    }
  } catch {}
  
  return `[Binary file: ${filename} — ${Math.ceil(buffer.length/1024)}KB]`;
}

// ── Main registration function ────────────────────────────────────────────────
export function registerPatchRoutes(app, pool, callAI, resolveIdentity, requireAdmin) {
  
  // ── POST /api/notebook/extract — extract text from uploaded file ────────────
  app.post('/api/notebook/extract', resolveIdentity, async (req, res) => {
    try {
      // Handle multipart form data manually (basic implementation)
      const body = await readBoundedBody(req, MAX_NOTEBOOK_UPLOAD_BYTES);
      
      const contentType = req.headers['content-type'] || '';
      const { filename, fileBuffer } = parseMultipartFile(body, contentType);
      
      const text = await extractTextFromBuffer(fileBuffer, filename);
      res.json({ text: text.slice(0, 60000), filename, size: fileBuffer.length });
      
    } catch (e) {
      res.status(e.statusCode || 400).json({ text: '', error: e.message });
    }
  });

  // ── POST /api/notebook/teach — extract facts and save to knowledge base ─────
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
        facts = lines.map(l => ({ fact: l.replace(/^[-•*]\s*/, '').trim(), category: 'general', confidence: 0.8 }));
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

  // ── POST /api/vision/ask — ask question about a camera frame ────────────────
  app.post('/api/vision/ask', async (req, res) => {
    try {
      const { image, question, mode, mime } = req.body;
      if (!question?.trim()) return res.status(400).json({ error: 'Please enter a question about the image.' });
      const result = await analyzeFrame(image, mode || 'analysis', callAI, {
        mime: mime || 'image/jpeg', prompt: question.trim(),
      });
      if (result?.error) return res.status(502).json({ error: `Image analysis failed: ${result.error}` });
      const answer = result?.description || result?.full_description || result?.scene_summary
        || result?.answer || JSON.stringify(result);
      res.json({ answer, result });
    } catch (e) {
      console.error('[Vision ask]', e.message);
      res.status(500).json({ error: 'Could not answer about this image. Please try again.' });
    }
  });

  // ── POST /api/fetch-url — fetch and extract text from URL ───────────────────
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

  // ── POST /api/build/preview — generate and host HTML temporarily ─────────────
  app.post('/api/build/preview', resolveIdentity, async (req, res) => {
    try {
      const { html, title } = req.body;
      if (typeof html !== 'string' || !html) return res.status(400).json({ error: 'No HTML provided' });
      if (!isTextWithinByteLimit(html, MAX_PREVIEW_BYTES)) {
        return res.status(413).json({ error: 'Preview exceeds the 1 MB limit' });
      }
      
      const id = 'prev_' + crypto.randomBytes(24).toString('hex');
      previewStore.set(id, { html, title: title || 'ZEARN Preview', owner: req.conversationOwnerKey, created: Date.now() });
      
      const baseUrl = process.env.BACKEND_URL || process.env.RENDER_EXTERNAL_URL || 'https://zearn-backend.onrender.com';
      res.json({ id, url: `${baseUrl}/preview/${id}`, message: 'Preview ready (expires in 1 hour)' });
    } catch (e) {
      res.json({ error: e.message });
    }
  });

  // ── GET /preview/:id — serve hosted preview ──────────────────────────────────
  app.get('/preview/:id', (req, res) => {
    const entry = previewStore.get(req.params.id);
    if (!entry) return res.status(404).send('<h1>Preview expired or not found</h1>');
    res.setHeader('Content-Type', 'text/html');
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(entry.html);
  });

  // ── POST /api/files/create — create downloadable file ────────────────────────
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

  // ── GET /api/files/:id — download created file ───────────────────────────────
  // Reserved sub-paths belong to the docAgent routes in index.js — pass through,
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

  console.log('✅ Patch routes registered: notebook/extract, notebook/teach, vision/ask, fetch-url, build/preview, files/create');
}

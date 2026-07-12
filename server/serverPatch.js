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
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Temp storage for previews and files (in-memory + /tmp)
const previewStore = new Map();   // id → { html, created }
const fileStore = new Map();      // id → { content, filename, mime, created }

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
    // Basic PDF text extraction - look for text between BT/ET markers
    const str = buffer.toString('latin1');
    const texts = [];
    const btEtRegex = /BT([\s\S]*?)ET/g;
    let match;
    while ((match = btEtRegex.exec(str)) !== null) {
      const block = match[1];
      // Extract strings from Tj and TJ operators
      const tjRegex = /\(((?:[^\\)\\]|\\[\s\S])*)\)\s*Tj/g;
      const TJRegex = /\[((?:[^\[\]]|\[[\s\S]*?\])*)\]\s*TJ/g;
      let m2;
      while ((m2 = tjRegex.exec(block)) !== null) {
        const text = m2[1].replace(/\\n/g,'\n').replace(/\\r/g,'').replace(/\\\(/g,'(').replace(/\\\)/g,')').replace(/\\\\/g,'\\');
        if (text.trim()) texts.push(text);
      }
      while ((m2 = TJRegex.exec(block)) !== null) {
        const arr = m2[1];
        const strParts = arr.match(/\((?:[^\\)\\]|\\[\s\S])*\)/g) || [];
        strParts.forEach(s => {
          const t = s.slice(1,-1).replace(/\\n/g,'\n').replace(/\\\(/g,'(').replace(/\\\)/g,')');
          if (t.trim()) texts.push(t);
        });
      }
    }
    
    if (texts.length > 0) {
      return texts.join(' ').replace(/\s+/g, ' ').trim();
    }
    
    // Fallback: try to get readable ASCII from PDF
    const readable = str.replace(/[^\x20-\x7E\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim();
    const words = readable.split(' ').filter(w => w.length > 2 && /^[a-zA-Z]/.test(w));
    return words.length > 20 ? words.join(' ') : `[PDF: ${filename} — ${Math.ceil(buffer.length/1024)}KB — use a PDF reader for best results]`;
  }
  
  if (['docx','doc'].includes(ext)) {
    // Basic DOCX extraction - DOCX is a ZIP containing XML
    const str = buffer.toString('latin1');
    // Look for XML text content patterns
    const xmlTexts = [];
    const wRegex = /<w:t[^>]*>([\s\S]*?)<\/w:t>/g;
    let m;
    while ((m = wRegex.exec(str)) !== null) {
      if (m[1].trim()) xmlTexts.push(m[1]);
    }
    if (xmlTexts.length > 10) {
      return xmlTexts.join(' ').replace(/\s+/g, ' ').trim();
    }
    return `[DOCX: ${filename} — ${Math.ceil(buffer.length/1024)}KB — upload as TXT for full text extraction]`;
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
export function registerPatchRoutes(app, pool, callAI) {
  
  // ── POST /api/notebook/extract — extract text from uploaded file ────────────
  app.post('/api/notebook/extract', async (req, res) => {
    try {
      // Handle multipart form data manually (basic implementation)
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = Buffer.concat(chunks);
      
      // Try to find filename from content-disposition header
      const contentType = req.headers['content-type'] || '';
      const boundary = contentType.split('boundary=')[1];
      
      if (!boundary) {
        return res.json({ text: body.toString('utf8').slice(0, 50000) });
      }
      
      // Parse multipart
      const boundaryBuf = Buffer.from('--' + boundary);
      let fileBuffer = null;
      let filename = 'file.txt';
      
      // Simple multipart parser
      const bodyStr = body.toString('binary');
      const parts = bodyStr.split('--' + boundary);
      
      for (const part of parts) {
        if (part.includes('Content-Disposition') && part.includes('filename')) {
          const fnMatch = part.match(/filename="([^"]+)"/);
          if (fnMatch) filename = fnMatch[1];
          const headerEnd = part.indexOf('\r\n\r\n');
          if (headerEnd !== -1) {
            const content = part.slice(headerEnd + 4, part.endsWith('\r\n') ? -2 : undefined);
            fileBuffer = Buffer.from(content, 'binary');
          }
        }
      }
      
      if (!fileBuffer || fileBuffer.length < 10) {
        return res.json({ text: '', error: 'No file content found' });
      }
      
      const text = await extractTextFromBuffer(fileBuffer, filename);
      res.json({ text: text.slice(0, 60000), filename, size: fileBuffer.length });
      
    } catch (e) {
      res.json({ text: '', error: e.message });
    }
  });

  // ── POST /api/notebook/teach — extract facts and save to knowledge base ─────
  app.post('/api/notebook/teach', async (req, res) => {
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
      const { image, question, mode } = req.body;
      
      if (!question) return res.json({ answer: 'Please provide a question.' });
      
      // If no image, just answer the question
      if (!image || image.length < 100) {
        const answer = await callAI(
          `Answer this question about vision/camera analysis: ${question}`,
          question,
          []
        );
        return res.json({ answer });
      }
      
      // Route to Gemini vision with the question
      const geminiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_1;
      if (!geminiKey) {
        return res.json({ answer: 'Vision analysis requires GEMINI_API_KEY. Please add it to your Render environment.' });
      }
      
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [
                { inlineData: { mimeType: 'image/jpeg', data: image } },
                { text: `${question}\n\nMode context: ${mode || 'analysis'}. Be specific and helpful.` }
              ]
            }],
            generationConfig: { maxOutputTokens: 800, temperature: 0.3 }
          }),
          signal: AbortSignal.timeout(25000)
        }
      );
      
      if (!resp.ok) throw new Error('Gemini error ' + resp.status);
      const d = await resp.json();
      const answer = d.candidates?.[0]?.content?.parts?.[0]?.text || 'Could not analyse the image.';
      res.json({ answer });
      
    } catch (e) {
      res.json({ answer: 'Error: ' + e.message });
    }
  });

  // ── POST /api/fetch-url — fetch and extract text from URL ───────────────────
  app.post('/api/fetch-url', async (req, res) => {
    try {
      const { url } = req.body;
      if (!url || !url.startsWith('http')) return res.json({ text: '', error: 'Invalid URL' });
      
      const resp = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ZEARN-AI/1.0)' },
        signal: AbortSignal.timeout(10000)
      });
      
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const html = await resp.text();
      
      // Strip HTML tags
      const text = html
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/\s+/g, ' ').trim().slice(0, 50000);
      
      res.json({ text, url });
    } catch (e) {
      res.json({ text: '', error: e.message });
    }
  });

  // ── POST /api/build/preview — generate and host HTML temporarily ─────────────
  app.post('/api/build/preview', async (req, res) => {
    try {
      const { html, title } = req.body;
      if (!html) return res.json({ error: 'No HTML provided' });
      
      const id = 'prev_' + Date.now() + Math.random().toString(36).slice(2, 7);
      previewStore.set(id, { html, title: title || 'ZEARN Preview', created: Date.now() });
      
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
    res.send(entry.html);
  });

  // ── POST /api/files/create — create downloadable file ────────────────────────
  app.post('/api/files/create', async (req, res) => {
    try {
      const { content, filename, type } = req.body;
      if (!content || !filename) return res.json({ error: 'content and filename required' });
      
      const id = 'file_' + Date.now() + Math.random().toString(36).slice(2, 7);
      const mimeTypes = {
        html: 'text/html', css: 'text/css', js: 'application/javascript',
        json: 'application/json', txt: 'text/plain', md: 'text/markdown',
        py: 'text/x-python', csv: 'text/csv', xml: 'application/xml'
      };
      const ext = filename.split('.').pop().toLowerCase();
      const mime = mimeTypes[ext] || 'text/plain';
      
      fileStore.set(id, { content, filename, mime, created: Date.now() });
      
      const baseUrl = process.env.BACKEND_URL || 'https://zearn-backend.onrender.com';
      res.json({ id, url: `${baseUrl}/api/files/${id}`, filename, size: content.length });
    } catch (e) {
      res.json({ error: e.message });
    }
  });

  // ── GET /api/files/:id — download created file ───────────────────────────────
  // Reserved sub-paths belong to the docAgent routes in index.js — pass through,
  // otherwise this wildcard (registered first) swallows /api/files/list etc.
  app.get('/api/files/:id', (req, res, next) => {
    if (['list', 'download', 'generate', 'create'].includes(req.params.id)) return next();
    const entry = fileStore.get(req.params.id);
    if (!entry) return res.status(404).json({ error: 'File not found or expired' });
    res.setHeader('Content-Type', entry.mime);
    res.setHeader('Content-Disposition', `attachment; filename="${entry.filename}"`);
    res.send(entry.content);
  });

  console.log('✅ Patch routes registered: notebook/extract, notebook/teach, vision/ask, fetch-url, build/preview, files/create');
}

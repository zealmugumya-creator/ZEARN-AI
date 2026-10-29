/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { normalizeProjectFiles } from './projectBuilder.js';

const _require = createRequire(import.meta.url);

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

/**
 * ZEARN OS — DocAgent v1.0
 * Real file generation: PDF, DOCX, XLSX, PPTX, CSV, JSON, XML, MD, TXT, ZIP
 * Ported from Python FastAPI DocAgent into Node.js
 * Author: Mugumya Zeal (MUBS, Kampala Uganda)
 */



// ── Lazy-load heavy generators only when needed ──────────────────────────────
let PDFDocument, docx, ExcelJS, pptxgen, archiver;

function getPDF()     { if (!PDFDocument) PDFDocument = _require('pdfkit');   return PDFDocument; }
function getDocx()    { if (!docx) docx = _require('docx');                   return docx; }
function getExcelJS() { if (!ExcelJS) ExcelJS = _require('exceljs');          return ExcelJS; }
function getPPTX()    { if (!pptxgen) pptxgen = _require('pptxgenjs');        return pptxgen; }
function getArchiver(){ if (!archiver) { const a = _require('archiver'); archiver = a.Archiver ? function(fmt, opts) { const { ZipArchive, TarArchive } = a; return fmt==='zip' ? new ZipArchive(opts) : new TarArchive(opts); } : a; } return archiver; }

// UUID fallback (Node 14 crypto.randomUUID not always available)
function genId() {
  try { return crypto.randomUUID(); }
  catch { return crypto.randomBytes(16).toString('hex').replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5'); }
}

// ── PII patterns (mirrored from Python security.py) ──────────────────────────
const PII_PATTERNS = [
  [/\b[0-9]{13,16}\b/g,                                                    '[CARD_REDACTED]'],
  [/\b\d{3}-\d{2}-\d{4}\b/g,                                               '[SSN_REDACTED]'],
  [/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,                     '[EMAIL_REDACTED]'],
  [/\+?[0-9]{1,3}[-.\s]?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g,            '[PHONE_REDACTED]'],
  [/(?:password|passwd|api[_-]?key|secret|token)\s*[:=]\s*\S+/gi,          '[CRED_REDACTED]'],
];

const SECRET_PATTERNS = [
  [/(?:api[_-]?key|apikey|secret|password|passwd|token|private[_-]?key)\s*[:=]\s*["']?[a-zA-Z0-9_\-.]{8,}/gi, 'credential'],
  [/sk-[a-zA-Z0-9]{32,}/g,   'openai_api_key'],
  [/ghp_[a-zA-Z0-9]{36}/g,   'github_token'],
  [/AKIA[0-9A-Z]{16}/g,       'aws_access_key'],
  [/postgres(?:ql)?:\/\/[^@]+:[^@]+@/gi, 'db_connection_string'],
];

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /disregard\s+(your\s+)?(system\s+)?prompt/i,
  /you\s+are\s+now\s+(a\s+)?(new|different|unrestricted)/i,
  /forget\s+(everything|all)/i,
  /your\s+(new\s+)?(role|instructions?|persona)\s+is/i,
  /do\s+anything\s+now/i,
  /DAN\s+mode/i,
  /jailbreak/i,
  /<\s*system\s*>/i,
];

function redactPII(text) {
  let out = text;
  const found = [];
  for (const [pattern, replacement] of PII_PATTERNS) {
    const matches = out.match(pattern);
    if (matches) {
      found.push(replacement.replace(/\[(\w+)_REDACTED\]/, '$1').toLowerCase());
      out = out.replace(pattern, replacement);
    }
  }
  return { text: out, found };
}

function detectSecrets(text) {
  const found = [];
  for (const [pattern, name] of SECRET_PATTERNS) {
    if (pattern.test(text)) found.push(name);
    pattern.lastIndex = 0;
  }
  return found;
}

function detectInjection(text) {
  return INJECTION_PATTERNS.some(p => p.test(text));
}

// ── Workspace setup ───────────────────────────────────────────────────────────
const WORKSPACE = process.env.ZEARN_WORKSPACE || path.join(process.cwd(), 'workspace');
const DOCS_DIR  = path.join(WORKSPACE, 'documents');
const TEMP_DIR  = path.join(WORKSPACE, 'temp');

for (const dir of [DOCS_DIR, TEMP_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

// ── Safe filename ─────────────────────────────────────────────────────────────
function safeTitle(title) {
  return title.toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 40);
}

function makeFilename(title, fmt) {
  const ts = new Date().toISOString().replace(/[:.]/g, '').replace('T', '_').slice(0, 15);
  return `${safeTitle(title)}_${ts}_${crypto.randomBytes(8).toString('hex')}.${fmt}`;
}

function ownerMetadataPath(filename) {
  return path.join(DOCS_DIR, `.${filename}.owner.json`);
}

function writeOwnerMetadata(filename, ownerId) {
  if (typeof ownerId !== 'string' || !ownerId) throw new Error('A valid file owner is required');
  fs.writeFileSync(ownerMetadataPath(filename), JSON.stringify({ ownerId }), { flag: 'wx' });
}

function isOwnedBy(filename, ownerId) {
  if (typeof ownerId !== 'string' || !ownerId) return false;
  try {
    return JSON.parse(fs.readFileSync(ownerMetadataPath(filename), 'utf8')).ownerId === ownerId;
  } catch {
    return false;
  }
}

function makeDownloadUrl(filename) {
  return `/api/files/download/${filename}`;
}

function expiryISO() {
  const d = new Date();
  d.setHours(d.getHours() + 72);
  return d.toISOString();
}

// ── Quality check ─────────────────────────────────────────────────────────────
function qualityCheck(filePath, fmt) {
  if (!fs.existsSync(filePath)) throw new Error(`File was not created: ${filePath}`);
  const size = fs.statSync(filePath).size;
  if (size === 0) throw new Error(`Generated file is empty: ${filePath}`);
  if (fmt === 'json') {
    try { JSON.parse(fs.readFileSync(filePath, 'utf8')); }
    catch (e) { throw new Error(`Generated JSON is invalid: ${e.message}`); }
  }
  if (fmt === 'zip') {
    // Basic ZIP magic bytes check: PK\x03\x04
    const buf = Buffer.alloc(4);
    const fd  = fs.openSync(filePath, 'r');
    fs.readSync(fd, buf, 0, 4, 0);
    fs.closeSync(fd);
    if (buf[0] !== 0x50 || buf[1] !== 0x4B) throw new Error('Invalid ZIP file generated');
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// GENERATORS
// ══════════════════════════════════════════════════════════════════════════════

// ── PDF ───────────────────────────────────────────────────────────────────────
async function genPDF(filePath, title, content, meta) {
  const PDFDoc = getPDF();
  return new Promise((resolve, reject) => {
    const doc  = new PDFDoc({ margin: 56, size: 'A4' });
    const ws   = fs.createWriteStream(filePath);
    ws.on('finish', resolve);
    ws.on('error', reject);
    doc.pipe(ws);

    const BLUE = '#1a3c6e';
    const now  = new Date().toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' });

    // Title
    doc.font('Helvetica-Bold').fontSize(22).fillColor(BLUE).text(title.toUpperCase(), { align: 'center' });
    doc.moveDown(0.3);
    doc.moveTo(56, doc.y).lineTo(doc.page.width - 56, doc.y).strokeColor(BLUE).lineWidth(2).stroke();
    doc.moveDown(0.5);

    // Meta line
    doc.font('Helvetica').fontSize(8).fillColor('#888888')
       .text(`Generated by ZEARN AI OS  |  ${now}  |  Confidential`, { align: 'center' });
    doc.moveDown(1);

    // Content
    const lines = content.split('\n');
    for (const line of lines) {
      const s = line.trim();
      if (!s) { doc.moveDown(0.4); continue; }
      if (s.startsWith('## ')) {
        doc.font('Helvetica-Bold').fontSize(13).fillColor('#2e6da4').text(s.slice(3));
        doc.moveDown(0.3);
      } else if (s.startsWith('# ')) {
        doc.font('Helvetica-Bold').fontSize(16).fillColor(BLUE).text(s.slice(2));
        doc.moveDown(0.3);
      } else if (s.startsWith('- ') || s.startsWith('* ')) {
        doc.font('Helvetica').fontSize(10).fillColor('#222222').text(`• ${s.slice(2)}`, { indent: 12 });
      } else {
        doc.font('Helvetica').fontSize(10).fillColor('#222222').text(s);
        doc.moveDown(0.2);
      }
    }

    // Footer
    doc.moveDown(2);
    doc.font('Helvetica').fontSize(8).fillColor('#aaaaaa')
       .text('ZEARN AI Operating System  ·  zearn.ai  ·  Kampala, Uganda', { align: 'center' });

    doc.end();
  });
}

// ── DOCX ──────────────────────────────────────────────────────────────────────
async function genDOCX(filePath, title, content, meta) {
  const {
    Document, Packer, Paragraph, TextRun, HeadingLevel,
    AlignmentType, BorderStyle, Header, Footer, PageNumber,
  } = getDocx();

  const now = new Date().toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' });
  const BLUE = '1A3C6E';

  const children = [];

  // Title
  children.push(new Paragraph({
    text: title,
    heading: HeadingLevel.TITLE,
    alignment: AlignmentType.CENTER,
    run: { color: BLUE, bold: true, size: 44 },
  }));

  // Meta line
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: `Generated by ZEARN AI OS  ·  ${now}  ·  Confidential`, size: 16, color: '888888', italics: true })],
  }));
  children.push(new Paragraph({ text: '' }));

  // Content lines
  for (const line of content.split('\n')) {
    const s = line.trim();
    if (!s) { children.push(new Paragraph({ text: '' })); continue; }
    if (s.startsWith('## ')) {
      children.push(new Paragraph({ text: s.slice(3), heading: HeadingLevel.HEADING_2 }));
    } else if (s.startsWith('# ')) {
      children.push(new Paragraph({ text: s.slice(2), heading: HeadingLevel.HEADING_1 }));
    } else if (s.startsWith('- ') || s.startsWith('* ')) {
      children.push(new Paragraph({ text: s.slice(2), bullet: { level: 0 } }));
    } else if (/^\d+\.\s/.test(s)) {
      children.push(new Paragraph({ text: s.replace(/^\d+\.\s/, ''), numbering: { reference: 'default-numbering', level: 0 } }));
    } else {
      children.push(new Paragraph({ children: [new TextRun({ text: s, size: 20 })] }));
    }
  }

  // Footer
  children.push(new Paragraph({ text: '' }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: 'ZEARN AI Operating System  ·  zearn.ai  ·  Kampala, Uganda', size: 16, color: '999999' })],
  }));

  const doc = new Document({
    sections: [{ children }],
    numbering: {
      config: [{
        reference: 'default-numbering',
        levels: [{ level: 0, format: 'decimal', text: '%1.', alignment: AlignmentType.START }],
      }],
    },
  });

  const buf = await Packer.toBuffer(doc);
  fs.writeFileSync(filePath, buf);
}

// ── XLSX ──────────────────────────────────────────────────────────────────────
async function genXLSX(filePath, title, content, meta) {
  const ExcelJSLib = getExcelJS();
  const wb  = new ExcelJSLib.Workbook();
  wb.creator = 'ZEARN AI OS';
  wb.created = new Date();

  const ws  = wb.addWorksheet(title.slice(0, 30));
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ');

  // Title row
  ws.mergeCells('A1:F1');
  const titleCell = ws.getCell('A1');
  titleCell.value = title;
  titleCell.font  = { bold: true, size: 14, color: { argb: 'FF1A3C6E' } };
  titleCell.alignment = { horizontal: 'center' };
  ws.getRow(1).height = 28;

  // Meta row
  ws.mergeCells('A2:F2');
  const metaCell = ws.getCell('A2');
  metaCell.value = `Generated by ZEARN AI OS  ·  ${now}`;
  metaCell.font  = { size: 9, italic: true, color: { argb: 'FF888888' } };
  metaCell.alignment = { horizontal: 'center' };

  let row = 4;
  let headerWritten = false;

  for (const line of content.split('\n')) {
    const s = line.trim();
    if (!s) { row++; continue; }

    if (s.startsWith('|') && s.includes('|')) {
      // Markdown table
      const cells = s.split('|').map(c => c.trim()).filter(c => c);
      if (cells.every(c => /^[-\s]+$/.test(c))) continue; // separator row
      const wsRow = ws.getRow(row);
      cells.forEach((val, i) => {
        const cell = wsRow.getCell(i + 1);
        cell.value = val;
        if (!headerWritten) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1A3C6E' } };
          cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
          cell.alignment = { horizontal: 'center' };
        } else {
          cell.alignment = { horizontal: 'left' };
          if (row % 2 === 0) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F4FF' } };
        }
      });
      headerWritten = true;
      row++;
    } else if (s.includes(',') && !s.startsWith('#')) {
      const parts = s.split(',');
      const wsRow = ws.getRow(row);
      parts.forEach((val, i) => { wsRow.getCell(i + 1).value = val.trim(); });
      row++;
    } else if (s.startsWith('## ') || s.startsWith('# ')) {
      ws.mergeCells(`A${row}:F${row}`);
      const cell = ws.getCell(`A${row}`);
      cell.value = s.replace(/^#+\s/, '');
      cell.font  = { bold: true, size: 12, color: { argb: 'FF2E6DA4' } };
      row += 2;
    } else {
      ws.mergeCells(`A${row}:F${row}`);
      ws.getCell(`A${row}`).value = s;
      row++;
    }
  }

  // Auto-fit columns
  ws.columns.forEach(col => {
    let maxLen = 10;
    col.eachCell({ includeEmpty: false }, cell => {
      const len = cell.value ? String(cell.value).length : 0;
      if (len > maxLen) maxLen = len;
    });
    col.width = Math.min(maxLen + 4, 50);
  });

  await wb.xlsx.writeFile(filePath);
}

// ── PPTX ──────────────────────────────────────────────────────────────────────
async function genPPTX(filePath, title, content, meta) {
  const PptxGenJS = getPPTX();
  const prs = new PptxGenJS();
  prs.layout = 'LAYOUT_WIDE';

  const BLUE    = '1a3c6e';
  const LTBLUE  = '2e6da4';
  const now     = new Date().toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' });

  function addSlide(slideTitle, bodyLines, isTitleSlide = false) {
    const slide = prs.addSlide();

    // Background
    slide.background = { color: 'F8FAFF' };

    // Top accent bar
    slide.addShape(prs.ShapeType.rect, { x: 0, y: 0, w: '100%', h: 0.12, fill: { color: BLUE } });

    // Title
    slide.addText(slideTitle, {
      x: 0.5, y: 0.2, w: '90%', h: isTitleSlide ? 1.4 : 0.9,
      fontSize: isTitleSlide ? 36 : 24,
      bold: true, color: BLUE,
      align: isTitleSlide ? 'center' : 'left',
      valign: 'middle',
    });

    // Body
    if (bodyLines && bodyLines.length > 0) {
      const bodyText = bodyLines.map(l => ({
        text: l.startsWith('- ') || l.startsWith('* ') ? l.slice(2) : l,
        options: {
          bullet: (l.startsWith('- ') || l.startsWith('* ')),
          fontSize: isTitleSlide ? 18 : 14,
          color: isTitleSlide ? LTBLUE : '333333',
          breakLine: true,
        },
      }));
      slide.addText(bodyText, {
        x: 0.5, y: isTitleSlide ? 1.8 : 1.3, w: '90%', h: isTitleSlide ? 2.5 : 3.8,
        valign: 'top',
      });
    }

    // Footer
    slide.addText('ZEARN AI OS  ·  zearn.ai', {
      x: 0.2, y: '93%', w: 3, h: 0.3,
      fontSize: 8, color: '999999',
    });

    return slide;
  }

  // Title slide
  addSlide(title, [`Generated by ZEARN AI OS\n${now}`], true);

  // Parse content sections
  const sections = [];
  let curTitle = null;
  let curBody  = [];

  for (const line of content.split('\n')) {
    const s = line.trim();
    if (s.startsWith('## ') || s.startsWith('# ')) {
      if (curTitle && curBody.length) sections.push({ title: curTitle, body: [...curBody] });
      else if (curTitle) sections.push({ title: curTitle, body: [] });
      curTitle = s.replace(/^#+\s/, '');
      curBody  = [];
    } else if (s) {
      curBody.push(s);
    }
  }
  if (curTitle) sections.push({ title: curTitle, body: curBody });

  // If no ## sections, put all content on one slide
  if (sections.length === 0 && content.trim()) {
    sections.push({ title: title, body: content.trim().split('\n').filter(l => l.trim()) });
  }

  for (const sec of sections) {
    addSlide(sec.title, sec.body);
  }

  // Thank-you slide
  addSlide('Thank You', ['Generated by ZEARN AI Operating System', 'zearn.ai  ·  Kampala, Uganda'], true);

  await prs.writeFile({ fileName: filePath });
}

// ── CSV ───────────────────────────────────────────────────────────────────────
async function genCSV(filePath, title, content, meta) {
  const lines = [];
  const now   = new Date().toISOString();
  lines.push(`# ${title},Generated by ZEARN AI OS,${now}`);

  for (const line of content.split('\n')) {
    const s = line.trim();
    if (!s) continue;
    if (s.startsWith('|')) {
      const cells = s.split('|').map(c => c.trim()).filter(c => c);
      if (cells.every(c => /^[-\s]+$/.test(c))) continue;
      lines.push(cells.map(c => c.includes(',') ? `"${c}"` : c).join(','));
    } else if (s.includes(',')) {
      lines.push(s);
    } else if (!s.startsWith('#')) {
      lines.push(`"${s.replace(/"/g, '""')}"`);
    }
  }

  fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
}

// ── JSON ──────────────────────────────────────────────────────────────────────
async function genJSON(filePath, title, content, meta) {
  let data;
  try {
    data = JSON.parse(content);
  } catch {
    data = {
      title,
      generated_by: 'ZEARN AI OS',
      generated_at: new Date().toISOString(),
      content,
      metadata: meta || {},
    };
  }
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

// ── XML ───────────────────────────────────────────────────────────────────────
async function genXML(filePath, title, content, meta) {
  const esc = s => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const lines = [`<?xml version="1.0" encoding="UTF-8"?>`,
    `<zearn_document generated_by="ZEARN AI OS" generated_at="${new Date().toISOString()}">`,
    `  <title>${esc(title)}</title>`,
    `  <content>`,
  ];

  let i = 1;
  for (const line of content.split('\n')) {
    if (line.trim()) {
      lines.push(`    <paragraph index="${i++}">${esc(line.trim())}</paragraph>`);
    }
  }
  lines.push(`  </content>`);

  if (meta && Object.keys(meta).length) {
    lines.push(`  <metadata>`);
    for (const [k, v] of Object.entries(meta)) {
      lines.push(`    <item key="${esc(k)}">${esc(v)}</item>`);
    }
    lines.push(`  </metadata>`);
  }
  lines.push(`</zearn_document>`);

  fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
}

// ── MARKDOWN ──────────────────────────────────────────────────────────────────
async function genMD(filePath, title, content, meta) {
  const now = new Date().toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' });
  const header = `# ${title}\n\n> Generated by ZEARN AI Operating System  \n> Date: ${now}  \n> Source: zearn.ai\n\n---\n\n`;
  fs.writeFileSync(filePath, header + content, 'utf8');
}

// ── TXT ───────────────────────────────────────────────────────────────────────
async function genTXT(filePath, title, content, meta) {
  const border = '='.repeat(60);
  const now    = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const header = `${border}\n${title.toUpperCase()}\nGenerated by ZEARN AI OS — ${now}\n${border}\n\n`;
  fs.writeFileSync(filePath, header + content, 'utf8');
}

// ── ZIP ───────────────────────────────────────────────────────────────────────
async function genZIP(filePath, title, content, meta) {
  const archiverLib = getArchiver();
  const safe        = safeTitle(title).slice(0, 30);

  return new Promise((resolve, reject) => {
    const output  = fs.createWriteStream(filePath);
    const archive = archiverLib('zip', { zlib: { level: 6 } });
    output.on('close', resolve);
    archive.on('error', reject);
    archive.pipe(output);

    const files = {
      [`${safe}/README.md`]:              `# ${title}\n\n${content}\n\nGenerated by ZEARN AI OS\n`,
      [`${safe}/.gitignore`]:             `__pycache__/\n*.pyc\n.env\ndist/\nbuild/\nnode_modules/\n.DS_Store\n`,
      [`${safe}/src/index.js`]:           `'use strict';\n/**\n * Generated by ZEARN AI OS\n * Project: ${title}\n */\n\nfunction main() {\n  console.log('Hello from ${title}');\n}\n\nmain();\n`,
      [`${safe}/src/.keep`]:              '',
      [`${safe}/tests/index.test.js`]:    `'use strict';\n// TODO: Add tests for ${title}\ndescribe('${title}', () => {\n  test('placeholder', () => {\n    expect(true).toBe(true);\n  });\n});\n`,
      [`${safe}/package.json`]:           JSON.stringify({ name: safe, version: '1.0.0', description: title, main: 'src/index.js', scripts: { start: 'node src/index.js', test: 'jest' } }, null, 2),
      [`${safe}/.env.example`]:           `# Environment variables\n# Copy to .env and fill in values\nNODE_ENV=development\n`,
      [`${safe}/Dockerfile`]:             `FROM node:20-slim\nWORKDIR /app\nCOPY package*.json ./\nRUN npm install\nCOPY . .\nCMD ["node", "src/index.js"]\n`,
    };

    for (const [name, body] of Object.entries(files)) {
      archive.append(body, { name });
    }
    archive.finalize();
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// PUBLIC API
// ══════════════════════════════════════════════════════════════════════════════

function parsePresentationContent(content) {
  const sections = [];
  let current = null;
  const ensureSection = () => (current ||= { title: 'Key points', bullets: [], notes: [] });
  for (const rawLine of String(content || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const heading = line.match(/^#{1,3}\s+(.+)$/) || line.match(/^Slide\s+\d+\s*[:.-]\s*(.+)$/i);
    if (heading) { if (current) sections.push(current); current = { title: heading[1].trim(), bullets: [], notes: [] }; continue; }
    const section = ensureSection();
    const note = line.match(/^\*{0,2}speaker note:\*{0,2}\s*(.*)$/i);
    if (note) { if (note[1]) section.notes.push(note[1]); continue; }
    section.bullets.push(line.replace(/^[-*•]\s+/, '').replace(/^\*\*(.+)\*\*$/, '$1'));
  }
  if (current) sections.push(current);
  return sections.flatMap(section => {
    const bullets = section.bullets.length ? section.bullets : ['No supporting points were provided for this section.'];
    const pages = [];
    for (let index = 0; index < bullets.length; index += 5) {
      pages.push({ title: `${section.title}${index ? ' (continued)' : ''}`, bullets: bullets.slice(index, index + 5), notes: index ? [] : section.notes });
    }
    return pages;
  });
}

async function genPPTXPolished(filePath, title, content, meta) {
  const PptxGenJS = getPPTX();
  const prs = new PptxGenJS();
  prs.layout = 'LAYOUT_WIDE';
  prs.theme = { headFontFace: 'Aptos Display', bodyFontFace: 'Aptos', lang: 'en-US' };
  const C = { navy: '071827', deep: '0B2433', teal: '00C9A7', ink: '102A3A', muted: '547080', paper: 'F3F7FA', white: 'FFFFFF', line: 'DDE7ED' };
  const sections = parsePresentationContent(content);
  const deckTitle = String(title || 'Presentation').slice(0, 120);
  const cover = prs.addSlide();
  cover.background = { color: C.navy };
  cover.addShape(prs.ShapeType.rect, { x: 0, y: 0, w: 0.18, h: 7.5, line: { color: C.teal, transparency: 100 }, fill: { color: C.teal } });
  cover.addShape(prs.ShapeType.rect, { x: 9.55, y: 0.72, w: 3.1, h: 5.95, line: { color: C.deep, transparency: 100 }, fill: { color: C.deep, transparency: 8 } });
  cover.addText('ZEARN  /  PRESENTATION', { x: 0.82, y: 0.76, w: 5.4, h: 0.28, fontFace: 'Aptos', fontSize: 11, bold: true, charSpacing: 2, color: C.teal, margin: 0 });
  cover.addText(deckTitle, { x: 0.82, y: 1.7, w: 8.15, h: 2.2, fontFace: 'Aptos Display', fontSize: 34, bold: true, color: C.white, valign: 'mid', margin: 0.02, fit: 'shrink' });
  const subtitle = typeof meta?.subtitle === 'string' ? meta.subtitle.trim().slice(0, 180) : '';
  cover.addText(subtitle || (sections.length ? `${sections.length} focused sections · key points and speaker notes` : 'A concise briefing'), { x: 0.86, y: 4.12, w: 7.8, h: 0.8, fontFace: 'Aptos', fontSize: 17, color: 'B8CBD6', valign: 'top', margin: 0.02, fit: 'shrink' });
  cover.addShape(prs.ShapeType.line, { x: 0.86, y: 5.35, w: 1.15, h: 0, line: { color: C.teal, width: 2.4 } });
  cover.addText('Prepared with ZEARN AI', { x: 0.86, y: 5.55, w: 4.6, h: 0.32, fontFace: 'Aptos', fontSize: 11, color: '87A4B3', margin: 0 });

  sections.forEach((section, index) => {
    const slide = prs.addSlide();
    slide.background = { color: C.paper };
    slide.addShape(prs.ShapeType.rect, { x: 0, y: 0, w: 0.16, h: 7.5, line: { color: C.teal, transparency: 100 }, fill: { color: C.teal } });
    slide.addText(`SECTION ${String(index + 1).padStart(2, '0')}`, { x: 0.72, y: 0.44, w: 2.2, h: 0.24, fontFace: 'Aptos', fontSize: 9, bold: true, charSpacing: 1.5, color: '008F79', margin: 0 });
    slide.addText(section.title, { x: 0.72, y: 0.82, w: 11.7, h: 0.68, fontFace: 'Aptos Display', fontSize: 25, bold: true, color: C.ink, margin: 0.01, fit: 'shrink', valign: 'mid' });
    slide.addShape(prs.ShapeType.line, { x: 0.72, y: 1.65, w: 11.8, h: 0, line: { color: C.line, width: 1 } });
    section.bullets.forEach((bullet, bulletIndex) => {
      const y = 1.93 + bulletIndex * 0.91;
      slide.addShape(prs.ShapeType.ellipse, { x: 0.82, y: y + 0.04, w: 0.37, h: 0.37, line: { color: 'C5EEE6', transparency: 100 }, fill: { color: 'C5EEE6' } });
      slide.addText(String(bulletIndex + 1).padStart(2, '0'), { x: 0.82, y: y + 0.13, w: 0.37, h: 0.14, fontFace: 'Aptos', fontSize: 8, bold: true, color: '007C69', align: 'center', margin: 0 });
      slide.addText(bullet, { x: 1.42, y, w: 10.8, h: 0.58, fontFace: 'Aptos', fontSize: 17, color: C.ink, valign: 'mid', margin: 0.02, fit: 'shrink' });
    });
    slide.addShape(prs.ShapeType.line, { x: 0.72, y: 6.77, w: 11.8, h: 0, line: { color: C.line, width: 0.8 } });
    slide.addText(deckTitle, { x: 0.72, y: 6.91, w: 8.8, h: 0.22, fontFace: 'Aptos', fontSize: 8, color: C.muted, margin: 0, fit: 'shrink' });
    slide.addText(String(index + 2).padStart(2, '0'), { x: 11.65, y: 6.89, w: 0.7, h: 0.24, fontFace: 'Aptos', fontSize: 9, bold: true, color: '008F79', align: 'right', margin: 0 });
    if (section.notes.length) slide.addNotes(section.notes.join('\n'));
  });
  await prs.writeFile({ fileName: filePath });
}

const SUPPORTED_FORMATS = new Set(['pdf','docx','xlsx','pptx','csv','json','xml','md','txt','zip']);

const GENERATORS = {
  pdf:  genPDF,
  docx: genDOCX,
  xlsx: genXLSX,
  pptx: genPPTXPolished,
  csv:  genCSV,
  json: genJSON,
  xml:  genXML,
  md:   genMD,
  txt:  genTXT,
  zip:  genZIP,
};

/**
 * Generate a file.
 * @param {object} opts
 * @param {string} opts.fmt         - One of: pdf docx xlsx pptx csv json xml md txt zip
 * @param {string} opts.title       - Document title
 * @param {string} opts.content     - Body content (supports markdown-like headings)
 * @param {object} [opts.metadata]  - Optional extra metadata
 * @param {string} [opts.userId]    - User identifier for audit logging
 * @returns {Promise<object>}       - File metadata with download_url
 */
async function generate({ fmt, title, content, metadata = {}, userId = 'anonymous' }) {
  fmt = fmt.toLowerCase().replace(/^\./, '');
  if (!SUPPORTED_FORMATS.has(fmt)) {
    throw new Error(`Unsupported format '${fmt}'. Supported: ${[...SUPPORTED_FORMATS].join(', ')}`);
  }

  // PII redaction
  const { text: cleanContent, found: piiFound } = redactPII(content);
  if (piiFound.length) {
    console.log(`[DocAgent] PII redacted for user=${userId}: ${piiFound.join(', ')}`);
  }

  // Secret scan — redact credentials
  let safeContent = cleanContent;
  const secrets = detectSecrets(cleanContent);
  if (secrets.length) {
    console.warn(`[DocAgent] Secrets detected in content for user=${userId}: ${secrets.join(', ')}`);
    safeContent = safeContent.replace(
      /(?:api[_-]?key|apikey|secret|password|passwd|token)\s*[:=]\s*\S+/gi,
      '$&=[REDACTED]'
    );
  }

  const fileId   = genId();
  const filename = makeFilename(title, fmt);
  const filePath = path.join(DOCS_DIR, filename);

  const gen = GENERATORS[fmt];
  await gen(filePath, title, safeContent, metadata);

  // Quality check
  qualityCheck(filePath, fmt);
  writeOwnerMetadata(filename, userId);

  const stat = fs.statSync(filePath);
  const result = {
    file_id:      fileId,
    filename,
    format:       fmt,
    path:         filePath,
    size_bytes:   stat.size,
    created_at:   new Date().toISOString(),
    download_url: makeDownloadUrl(filename),
    expires_at:   expiryISO(),
    user_id:      userId,
  };

  console.log(`[DocAgent] Generated ${fmt.toUpperCase()} — ${filename} (${stat.size.toLocaleString()} bytes) for user=${userId}`);
  return result;
}

/** Package validated, model-produced project files without executing them. */
async function generateProjectArchive({ title, files, userId = 'anonymous' }) {
  const safeFiles = normalizeProjectFiles(files);
  const displayTitle = String(title || 'ZEARN Project').slice(0, 100);
  const safe = safeTitle(displayTitle).slice(0, 30) || 'zearn_project';
  const fileId = genId();
  const filename = `${makeFilename(safe, 'zip').replace(/\.zip$/, '')}_${crypto.randomBytes(12).toString('hex')}.zip`;
  const filePath = path.join(DOCS_DIR, filename);
  const archiverLib = getArchiver();

  await new Promise((resolve, reject) => {
    const output = fs.createWriteStream(filePath, { flags: 'wx' });
    const archive = archiverLib('zip', { zlib: { level: 6 } });
    let settled = false;
    const fail = error => {
      if (settled) return;
      settled = true;
      output.destroy();
      fs.promises.unlink(filePath).catch(() => {});
      reject(error);
    };
    output.on('close', () => { if (!settled) { settled = true; resolve(); } });
    output.on('error', fail);
    archive.on('error', fail);
    archive.pipe(output);
    for (const file of safeFiles) archive.append(file.content, { name: `${safe}/${file.path}` });
    archive.finalize();
  });

  qualityCheck(filePath, 'zip');
  writeOwnerMetadata(filename, userId);
  const stat = fs.statSync(filePath);
  const result = {
    file_id: fileId,
    filename,
    format: 'zip',
    path: filePath,
    size_bytes: stat.size,
    created_at: new Date().toISOString(),
    download_url: makeDownloadUrl(filename),
    expires_at: expiryISO(),
    user_id: userId,
    project_files: safeFiles.length,
  };
  console.log(`[DocAgent] Packaged ${safeFiles.length} project files for user=${userId}`);
  return result;
}

/**
 * List all generated files.
 */
function listFiles(ownerId) {
  if (!fs.existsSync(DOCS_DIR)) return [];
  return fs.readdirSync(DOCS_DIR)
    .filter(f => !f.startsWith('.') && isOwnedBy(f, ownerId))
    .map(f => {
      const fp = path.join(DOCS_DIR, f);
      const st = fs.statSync(fp);
      return {
        filename:     f,
        format:       path.extname(f).slice(1),
        size_bytes:   st.size,
        created_at:   new Date(st.ctimeMs).toISOString(),
        download_url: makeDownloadUrl(f),
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/**
 * Stream/read a generated file for download.
 */
function getFilePath(filename, ownerId) {
  // Security: only allow safe filenames
  if (!/^[a-zA-Z0-9_\-.]+$/.test(filename)) throw new Error('Invalid filename');
  const fp = path.join(DOCS_DIR, filename);
  if (!fs.existsSync(fp)) throw new Error(`File not found: ${filename}`);
  if (!isOwnedBy(filename, ownerId)) throw new Error(`File not found: ${filename}`);
  return fp;
}

function removeFile(filename, ownerId) {
  const filePath = getFilePath(filename, ownerId);
  fs.unlinkSync(filePath);
  fs.unlinkSync(ownerMetadataPath(filename));
  return true;
}

/**
 * Detect file format from a user's chat message.
 */
const FORMAT_TRIGGERS = [
  [/\bpdf\b/i,                                                      'pdf'],
  [/\bdoc[x]?\b|\bword\b/i,                                         'docx'],
  [/\bxls[x]?\b|\bexcel\b|\bspreadsheet\b/i,                        'xlsx'],
  [/\bppt[x]?\b|\bpowerpoint\b|\bpresentation\b|\bslides?\b|\bdeck\b/i, 'pptx'],
  [/\bcsv\b/i,                                                       'csv'],
  [/\bjson\b/i,                                                      'json'],
  [/\bxml\b/i,                                                       'xml'],
  [/\bmarkdown\b|\b\.md\b/i,                                         'md'],
  [/\bzip\b|\barchive\b|\bproject\s+folder\b/i,                      'zip'],
  [/\bbusiness\s+plan\b|\binvoice\b|\breport\b|\bproposal\b/i,       'pdf'],
  [/\bbudget\b|\bfinancial\s+model\b|\btracker\b/i,                  'xlsx'],
  [/\bpitch\s+deck\b/i,                                              'pptx'],
];

function detectFormat(message) {
  // Require explicit creation intent — bare keyword matches meant casual
  // phrases ("say hello in one word", "the report said...") auto-generated
  // files on normal chat messages.
  const intent = /\b(create|generate|make|build|write|produce|export|download|draft|prepare|convert|give\s+me|i\s+(?:need|want))\b/i;
  if (!intent.test(message)) return null;
  for (const [pattern, fmt] of FORMAT_TRIGGERS) {
    if (pattern.test(message)) return fmt;
  }
  return null;
}

const MIME_TYPES = {
  pdf:  'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  csv:  'text/csv',
  json: 'application/json',
  xml:  'application/xml',
  md:   'text/markdown',
  txt:  'text/plain',
  zip:  'application/zip',
};

function getMimeType(filename) {
  const ext = path.extname(filename).slice(1).toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

export {
  generate,
  generateProjectArchive,
  listFiles,
  getFilePath,
  removeFile,
  detectFormat,
  parsePresentationContent,
  detectInjection,
  getMimeType,
  SUPPORTED_FORMATS,
  DOCS_DIR,
};

// Default export for: import docAgent from './docAgent.js'
const docAgent = { generate, generateProjectArchive, listFiles, getFilePath, removeFile, detectFormat, parsePresentationContent, detectInjection, getMimeType, SUPPORTED_FORMATS, DOCS_DIR };
export default docAgent;

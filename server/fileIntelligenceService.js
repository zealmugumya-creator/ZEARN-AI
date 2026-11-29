/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Shared, synchronous intake/inspection pipeline. Durable ownership and
 * context associations are supplied by the file-store layer in a later step.
 */

import { createRequire } from 'node:module';
import { validateNotebookUpload } from './uploadValidation.js';

const require = createRequire(import.meta.url);

function normalizeExtractedText(text) {
  return String(text || '').replace(/\r\n?/g, '\n').trim();
}

/** Inspect a validated upload and return only capabilities actually run. */
export async function processFileIntelligence(buffer, filename) {
  const validation = validateNotebookUpload(buffer, filename);
  const result = {
    filename: validation.filename,
    size: buffer.length,
    kind: validation.kind,
    status: 'ready',
    processor: null,
    text: '',
    entries: [],
    warnings: [],
  };

  if (validation.kind === 'text') {
    result.processor = 'utf8-text-v1';
    result.text = normalizeExtractedText(new TextDecoder('utf-8', { fatal: true }).decode(buffer));
  } else if (validation.kind === 'pdf') {
    result.processor = 'pdf-parse';
    const parserModule = require('pdf-parse');
    const pdfParse = parserModule.default || parserModule;
    const parsed = await pdfParse(buffer);
    result.text = normalizeExtractedText(parsed.text);
    if (!result.text) {
      result.status = 'ocr_required';
      result.warnings.push('No embedded PDF text was found. ZEARN has not run OCR on this file.');
    }
    result.metadata = { pages: Number.isInteger(parsed.numpages) ? parsed.numpages : null };
  } else if (validation.kind === 'docx') {
    result.processor = 'mammoth';
    const mammothModule = require('mammoth');
    const mammoth = mammothModule.default || mammothModule;
    const parsed = await mammoth.extractRawText({ buffer });
    result.text = normalizeExtractedText(parsed.value);
    result.warnings = (parsed.messages || []).slice(0, 20).map(item => String(item.message || '').slice(0, 300));
    if (!result.text) result.status = 'no_text';
  } else if (validation.kind === 'archive') {
    result.processor = 'zip-central-directory-v1';
    result.status = 'inventory_only';
    result.entries = validation.archive.files.map(name => name.slice(0, 240));
    result.metadata = {
      entryCount: validation.archive.entries,
      expandedBytes: validation.archive.expandedBytes,
    };
    result.warnings.push('Archive contents were inventoried safely; files were not extracted or executed.');
  } else if (validation.kind === 'legacy-doc') {
    result.processor = null;
    result.status = 'unsupported';
    result.warnings.push('Legacy .doc parsing is not enabled. Convert the document to DOCX or PDF.');
  }

  if (result.text.length > 120_000) {
    result.text = result.text.slice(0, 120_000);
    result.warnings.push('Extracted text was capped at 120,000 characters.');
  }
  return result;
}


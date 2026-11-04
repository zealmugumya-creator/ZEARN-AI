/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { TextDecoder } from 'node:util';
import { inspectZipArchive } from './archiveSafety.js';

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'js', 'ts', 'jsx', 'tsx', 'mjs', 'cjs', 'py', 'html', 'css',
  'json', 'csv', 'xml', 'yaml', 'yml', 'sh', 'sql', 'java', 'c', 'h', 'cpp',
  'go', 'rs', 'rb', 'php', 'toml', 'ini', 'log', 'vue', 'svelte', 'swift',
  'kt', 'kts', 'scala', 'ipynb', 'ps1', 'bat', 'tf', 'proto', 'graphql',
]);

function reject(message) {
  const error = new Error(message);
  error.statusCode = 415;
  throw error;
}

/** Validate supported notebook formats by extension and content signature. */
export function validateNotebookUpload(buffer, filename) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) reject('The uploaded file is empty.');
  const safeName = String(filename || '').split(/[\\/]/).pop().replace(/[\x00-\x1f\x7f]/g, '').trim();
  const extension = safeName.toLowerCase().split('.').pop();
  if (extension === 'pdf') {
    if (!buffer.subarray(0, 1024).includes(Buffer.from('%PDF-'))) reject('The file extension does not match PDF content.');
    return { kind: 'pdf', filename: safeName };
  }
  if (extension === 'docx') {
    const archive = inspectZipArchive(buffer);
    if (!archive.hasContentTypes || !archive.files.includes('word/document.xml')) {
      reject('The uploaded ZIP is not a valid DOCX document.');
    }
    return { kind: 'docx', filename: safeName, archive };
  }
  if (extension === 'doc') {
    const signature = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    if (!buffer.subarray(0, signature.length).equals(signature)) reject('The file extension does not match legacy Word content.');
    return { kind: 'legacy-doc', filename: safeName };
  }
  if (extension === 'zip') {
    const archive = inspectZipArchive(buffer);
    return { kind: 'archive', filename: safeName, archive };
  }
  if (!TEXT_EXTENSIONS.has(extension)) reject('Unsupported file type. Upload PDF, DOCX, or a supported text/code file.');
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    reject('The file is not valid UTF-8 text.');
  }
  if (buffer.includes(0)) reject('Binary content is not accepted as a text document.');
  return { kind: 'text', filename: safeName };
}


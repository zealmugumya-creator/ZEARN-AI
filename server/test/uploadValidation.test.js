/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectZipArchive } from '../archiveSafety.js';
import { validateNotebookUpload } from '../uploadValidation.js';

function makeZip(entries) {
  const local = [];
  const central = [];
  let offset = 0;
  for (const { name, data = '', expanded = Buffer.byteLength(data), mode = 0 } of entries) {
    const nameBytes = Buffer.from(name);
    const dataBytes = Buffer.from(data);
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(nameBytes.length, 26);
    localHeader.writeUInt32LE(dataBytes.length, 18);
    localHeader.writeUInt32LE(dataBytes.length, 22);
    local.push(localHeader, nameBytes, dataBytes);
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(0x0314, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(nameBytes.length, 28);
    centralHeader.writeUInt32LE(dataBytes.length, 20);
    centralHeader.writeUInt32LE(expanded, 24);
    centralHeader.writeUInt32LE((mode << 16) >>> 0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    central.push(centralHeader, nameBytes);
    offset += localHeader.length + nameBytes.length + dataBytes.length;
  }
  const localBuffer = Buffer.concat(local);
  const centralBuffer = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuffer.length, 12);
  eocd.writeUInt32LE(localBuffer.length, 16);
  return Buffer.concat([localBuffer, centralBuffer, eocd]);
}

test('accepts bounded PDF and UTF-8 text, rejects disguised binary and unknown formats', () => {
  assert.equal(validateNotebookUpload(Buffer.from('%PDF-1.7\nbody'), 'report.pdf').kind, 'pdf');
  assert.equal(validateNotebookUpload(Buffer.from('const x = 1;'), 'app.js').kind, 'text');
  assert.throws(() => validateNotebookUpload(Buffer.from('plain text'), 'report.pdf'), /does not match/);
  assert.throws(() => validateNotebookUpload(Buffer.from([0xff, 0x00]), 'data.exe'), /Unsupported file type/);
  assert.throws(() => validateNotebookUpload(Buffer.from([0xff]), 'code.js'), /UTF-8/);
});

test('preflights docx ZIP and rejects traversal, symlink, entry and expansion attacks', () => {
  const docx = makeZip([
    { name: '[Content_Types].xml', data: '<Types/>' },
    { name: 'word/document.xml', data: '<document/>' },
  ]);
  assert.equal(validateNotebookUpload(docx, 'notes.docx').kind, 'docx');
  assert.throws(() => inspectZipArchive(makeZip([{ name: '../escape.txt', data: 'x' }])), /path traversal/);
  assert.throws(() => inspectZipArchive(makeZip([{ name: 'link', data: 'target', mode: 0xa1ff }])), /symlink/);
  assert.throws(() => inspectZipArchive(makeZip([{ name: 'large.txt', data: 'x', expanded: 25 * 1024 * 1024 }])), /per-file limit/);
  assert.throws(() => inspectZipArchive(makeZip([{ name: 'bomb.txt', data: 'x', expanded: 500 }])), /compression ratio/);
});

test('rejects generic ZIP archives masquerading as DOCX', () => {
  assert.throws(() => validateNotebookUpload(makeZip([{ name: 'readme.txt', data: 'hello' }]), 'project.docx'), /not a valid DOCX/);
});


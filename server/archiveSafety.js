/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Lightweight ZIP central-directory preflight for untrusted Office uploads.
 */

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;

function invalid(message) {
  const error = new Error(message);
  error.statusCode = 415;
  return error;
}

/** Validate ZIP metadata before a downstream parser expands archive entries. */
export function inspectZipArchive(buffer, {
  maxEntries = 2000,
  maxExpandedBytes = 48 * 1024 * 1024,
  maxEntryBytes = 24 * 1024 * 1024,
  maxCompressionRatio = 100,
} = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 22) throw invalid('ZIP archive is truncated.');
  const min = Math.max(0, buffer.length - 22 - 0xffff);
  let eocd = -1;
  for (let i = buffer.length - 22; i >= min; i--) {
    if (buffer.readUInt32LE(i) === EOCD) { eocd = i; break; }
  }
  if (eocd < 0) throw invalid('ZIP central directory is missing.');
  const disk = buffer.readUInt16LE(eocd + 4);
  const centralDisk = buffer.readUInt16LE(eocd + 6);
  const diskEntries = buffer.readUInt16LE(eocd + 8);
  const entries = buffer.readUInt16LE(eocd + 10);
  const centralSize = buffer.readUInt32LE(eocd + 12);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  const commentLength = buffer.readUInt16LE(eocd + 20);
  if (disk !== 0 || centralDisk !== 0 || diskEntries !== entries
      || entries === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) {
    throw invalid('Multi-disk and ZIP64 archives are not accepted.');
  }
  if (entries > maxEntries || eocd + 22 + commentLength !== buffer.length
      || centralOffset + centralSize > eocd) {
    throw invalid('ZIP archive structure or entry count exceeds limits.');
  }

  let offset = centralOffset;
  let expandedTotal = 0;
  let hasContentTypes = false;
  const files = [];
  for (let index = 0; index < entries; index++) {
    if (offset + 46 > centralOffset + centralSize || buffer.readUInt32LE(offset) !== CENTRAL) {
      throw invalid('ZIP central directory entry is malformed.');
    }
    const flags = buffer.readUInt16LE(offset + 8);
    const compressed = buffer.readUInt32LE(offset + 20);
    const expanded = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const entryCommentLength = buffer.readUInt16LE(offset + 32);
    const diskStart = buffer.readUInt16LE(offset + 34);
    const externalAttributes = buffer.readUInt32LE(offset + 38);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const end = offset + 46 + nameLength + extraLength + entryCommentLength;
    if (end > centralOffset + centralSize || diskStart !== 0 || localOffset >= centralOffset) {
      throw invalid('ZIP entry has invalid bounds.');
    }
    if (flags & 0x1) throw invalid('Encrypted ZIP entries are not accepted.');
    const rawName = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);
    if (rawName.includes('\uFFFD') || rawName.includes('\0')) throw invalid('ZIP entry name is invalid.');
    const name = rawName.replace(/\\/g, '/');
    const unixMode = externalAttributes >>> 16;
    const unixType = unixMode & 0xf000;
    if (name.startsWith('/') || /^[a-z]:/i.test(name)
        || name.split('/').some(part => part === '..') || unixType === 0xa000) {
      throw invalid('ZIP path traversal and symlink entries are not accepted.');
    }
    if (expanded > maxEntryBytes) throw invalid('ZIP entry expands beyond the per-file limit.');
    if (expanded > 0 && (compressed === 0 || expanded / compressed > maxCompressionRatio)) {
      throw invalid('ZIP compression ratio exceeds the allowed limit.');
    }
    expandedTotal += expanded;
    if (expandedTotal > maxExpandedBytes) throw invalid('ZIP expanded size exceeds the allowed limit.');
    if (!name.endsWith('/')) files.push(name);
    if (name === '[Content_Types].xml') hasContentTypes = true;
    offset = end;
  }
  if (offset !== centralOffset + centralSize) throw invalid('ZIP central directory size is inconsistent.');
  return { entries, expandedBytes: expandedTotal, files, hasContentTypes };
}


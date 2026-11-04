/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { extractProjectArchive } from '../projectBuilder.js';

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

test('project archive intake preflights traversal, symlink and compression metadata', async () => {
  for (const hostile of [
    [
      { name: '../escape.js', data: 'malicious' },
    ],
    [
      { name: 'src/link.js', data: 'target', mode: 0xa1ff },
    ],
    [
      { name: 'src/huge.js', data: 'x', expanded: 6 * 1024 * 1024 + 1 },
    ],
  ]) {
    await assert.rejects(extractProjectArchive(makeZip(hostile)));
  }
});


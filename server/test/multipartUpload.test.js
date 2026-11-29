/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMultipartFile } from '../multipartUpload.js';

function multipart(boundary, name, contents) {
  return Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: text/plain\r\n\r\n${contents}\r\n--${boundary}--\r\n`,
    'binary'
  );
}

test('parses browser multipart upload and preserves short code files', () => {
  const result = parseMultipartFile(multipart('Boundary-42', 'src/app.js', 'ok();'), 'multipart/form-data; boundary=Boundary-42');
  assert.equal(result.filename, 'app.js');
  assert.equal(result.fileBuffer.toString(), 'ok();');
});

test('accepts quoted boundaries and rejects a missing boundary clearly', () => {
  const result = parseMultipartFile(multipart('B-1', 'note.txt', 'read me'), 'multipart/form-data; boundary="B-1"');
  assert.equal(result.fileBuffer.toString(), 'read me');
  assert.throws(() => parseMultipartFile(Buffer.from('raw text'), 'application/json'), /multipart\/form-data/);
});

test('rejects empty file parts', () => {
  assert.throws(() => parseMultipartFile(multipart('B-2', 'empty.js', ''), 'multipart/form-data; boundary=B-2'), /empty/);
});

test('preserves binary bytes and strips client supplied directory names', () => {
  const boundary = 'B-3';
  const header = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="..\\folder\\scan.pdf"\r\nContent-Type: application/pdf\r\n\r\n`, 'binary');
  const content = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0xff]);
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`, 'binary');
  const result = parseMultipartFile(Buffer.concat([header, content, tail]), `multipart/form-data; boundary=${boundary}`);
  assert.equal(result.filename, 'scan.pdf');
  assert.deepEqual(result.fileBuffer, content);
});

test('rejects multiple file parts instead of silently processing only the first', () => {
  const boundary = 'B-4';
  const part = name => `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: text/plain\r\n\r\n${name}\r\n`;
  const body = Buffer.from(`${part('one.txt')}${part('two.txt')}--${boundary}--\r\n`, 'binary');
  assert.throws(
    () => parseMultipartFile(body, `multipart/form-data; boundary=${boundary}`),
    /one file per request/,
  );
});

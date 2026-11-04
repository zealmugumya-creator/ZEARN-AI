/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { registerPatchRoutes } from '../serverPatch.js';

function buildMultipart(boundary, files) {
  const parts = [];
  for (const file of files) {
    parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${file.path}"\r\nContent-Type: application/octet-stream\r\n\r\n`, 'binary'));
    parts.push(Buffer.from(file.content));
    parts.push(Buffer.from('\r\n'));
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`, 'binary'));
  return Buffer.concat(parts);
}

function setupRoutes() {
  const routes = new Map();
  const app = new Proxy({}, { get: (_target, method) => (path, ...handlers) => routes.set(`${method} ${path}`, handlers) });
  const identity = (_req, _res, next) => next();
  registerPatchRoutes(app, null, async () => '', identity, identity);
  return routes;
}

async function request(route, body, boundary) {
  const handlers = route;
  const handler = handlers.at(-1);
  const req = Readable.from([body]);
  req.headers = { 'content-type': `multipart/form-data; boundary=${boundary}` };
  let status = 200;
  let payload;
  const res = {
    status(code) { status = code; return this; },
    json(value) { payload = value; return this; },
  };
  await handler(req, res);
  return { status, payload };
}

test('shared inspection endpoint processes multiple files and preserves safe relative paths', async () => {
  const routes = setupRoutes();
  const boundary = 'shared-files-1';
  const result = await request(routes.get('post /api/files/inspect'), buildMultipart(boundary, [
    { path: 'demo/src/index.js', content: 'export const ok = true;' },
    { path: 'demo/README.md', content: '# Demo project' },
  ]), boundary);
  assert.equal(result.status, 200);
  assert.equal(result.payload.fileCount, 2);
  assert.deepEqual(result.payload.files.map(file => file.relativePath), ['demo/src/index.js', 'demo/README.md']);
  assert.match(result.payload.text, /FILE: demo\/src\/index\.js/);
  assert.match(result.payload.text, /export const ok = true/);
});

test('legacy Notebook extraction adapter keeps the existing response fields', async () => {
  const routes = setupRoutes();
  const boundary = 'shared-files-2';
  const result = await request(routes.get('post /api/notebook/extract'), buildMultipart(boundary, [
    { path: 'notes.txt', content: 'Notebook text remains readable through the compatibility endpoint.' },
  ]), boundary);
  assert.equal(result.status, 200);
  assert.equal(result.payload.filename, 'notes.txt');
  assert.match(result.payload.text, /Notebook text remains readable/);
  assert.equal(result.payload.size, Buffer.byteLength('Notebook text remains readable through the compatibility endpoint.'));
});

test('shared and Notebook entry points reject invalid formats through the same processor', async () => {
  const routes = setupRoutes();
  for (const route of [routes.get('post /api/files/inspect'), routes.get('post /api/notebook/extract')]) {
    const boundary = 'shared-files-3';
    const result = await request(route, buildMultipart(boundary, [
      { path: 'payload.exe', content: 'MZ\0not-a-supported-document' },
    ]), boundary);
    assert.equal(result.status, 415);
    assert.match(result.payload.error, /Unsupported file type/);
  }
});


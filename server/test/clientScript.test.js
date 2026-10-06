/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

test('the main inline browser script remains a single valid HTML script block', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const opening = html.indexOf('<script>');
  const closing = html.lastIndexOf('</script>');
  assert.notEqual(opening, -1, 'main script start exists');
  assert.ok(closing > opening, 'main script closing tag exists after its start');
  const script = html.slice(opening + '<script>'.length, closing);
  assert.doesNotThrow(() => new Function(script));
  assert.match(script, /retryButton\.onclick=\(\)=>sendText\(text,\{body:submittedBody,requestUrl:submittedUrl\}\)/,
    'chat retry reuses the original payload and request URL so the server can replay its idempotency key');
  assert.match(script, /requestId:crypto\.randomUUID\(\)/,
    'new chat sends create a fresh idempotency key');
});

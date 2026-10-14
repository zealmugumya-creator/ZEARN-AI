/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { clearProjectPreviewsForTest } from '../projectPreview.js';

test('preview HTTP routes serve the static app safely and only its owner can stop it', async t => {
  let express;
  let registerPatchRoutes;
  try {
    ({ default: express } = await import('express'));
    ({ registerPatchRoutes } = await import('../serverPatch.js'));
  } catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND') {
      t.skip('Install server dependencies to run the Express route integration test');
      return;
    }
    throw error;
  }

  clearProjectPreviewsForTest();
  const app = express();
  app.use(express.json());
  const identity = (req, _res, next) => {
    req.conversationOwnerKey = req.get('x-test-owner') || 'user:one';
    next();
  };
  const runtimeStops = [];
  registerPatchRoutes(app, null, async () => '', identity, (_req, _res, next) => next(), {
    async stop({ id, ownerKey }) {
      runtimeStops.push({ id, ownerKey });
      return id === 'e2b-preview-id' && ownerKey === 'user:one';
    },
  });

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const previousBackendUrl = process.env.BACKEND_URL;
  const previousRenderUrl = process.env.RENDER_EXTERNAL_URL;
  const origin = `http://127.0.0.1:${server.address().port}`;
  process.env.BACKEND_URL = origin;
  t.after(async () => {
    clearProjectPreviewsForTest();
    if (previousBackendUrl === undefined) delete process.env.BACKEND_URL;
    else process.env.BACKEND_URL = previousBackendUrl;
    if (previousRenderUrl === undefined) delete process.env.RENDER_EXTERNAL_URL;
    else process.env.RENDER_EXTERNAL_URL = previousRenderUrl;
    await new Promise(resolve => server.close(resolve));
  });

  const createdResponse = await fetch(`${origin}/api/build/preview`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: 'Route test',
      html: '<!doctype html><title>Real page</title><script>document.body.dataset.ready="yes"</script>',
    }),
  });
  assert.equal(createdResponse.status, 200);
  const preview = await createdResponse.json();
  assert.match(preview.url, /\/preview\/prev_[a-f0-9]{48}$/);

  const page = await fetch(preview.url);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.match(page.headers.get('content-security-policy'), /sandbox allow-scripts/);
  assert.match(page.headers.get('content-security-policy'), /connect-src 'none'/);
  assert.equal(page.headers.get('referrer-policy'), 'no-referrer');
  assert.match(await page.text(), /dataset\.ready/);

  const missing = await fetch(`${origin}/preview/${preview.id}/missing.js`);
  assert.equal(missing.status, 404);
  const stoppedByOtherOwner = await fetch(`${origin}/api/project-previews/${preview.id}`, {
    method: 'DELETE', headers: { 'x-test-owner': 'user:other' },
  });
  assert.equal(stoppedByOtherOwner.status, 404);

  const stopped = await fetch(`${origin}/api/project-previews/${preview.id}`, { method: 'DELETE' });
  assert.equal(stopped.status, 204);
  const expired = await fetch(preview.url);
  assert.equal(expired.status, 404);

  const deniedRuntimeStop = await fetch(`${origin}/api/project-previews/e2b-preview-id`, {
    method: 'DELETE', headers: { 'x-test-owner': 'user:other' },
  });
  assert.equal(deniedRuntimeStop.status, 404);
  const runtimeStopped = await fetch(`${origin}/api/project-previews/e2b-preview-id`, { method: 'DELETE' });
  assert.equal(runtimeStopped.status, 204);
  assert.deepEqual(runtimeStops.filter(stop => stop.id === 'e2b-preview-id'), [
    { id: 'e2b-preview-id', ownerKey: 'user:other' },
    { id: 'e2b-preview-id', ownerKey: 'user:one' },
  ]);
});

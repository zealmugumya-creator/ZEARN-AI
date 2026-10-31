/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { planDeploy, suspiciousFiles } from '../safeDeploy.js';

test('never allows pushing main or master', () => {
  for (const branch of ['main', 'master']) {
    const plan = planDeploy({ branch });
    assert.equal(plan.ok, false);
    assert.match(plan.problems[0], /pull request/);
  }
});

test('allows a clean feature branch', () => {
  assert.deepEqual(planDeploy({ branch: 'claude/feature' }), { ok: true, problems: [], branch: 'claude/feature' });
});

test('blocks a dirty tree and a detached HEAD', () => {
  assert.equal(planDeploy({ branch: 'x', dirtyFiles: ['a.js'] }).ok, false);
  assert.equal(planDeploy({ branch: 'HEAD' }).ok, false);
  assert.equal(planDeploy({ branch: '' }).ok, false);
  assert.equal(planDeploy({ branch: 'x', dirtyFiles: ['a.js'], allowDirty: true }).ok, true);
});

test('flags secret-looking files but not examples', () => {
  const hit = suspiciousFiles(['.env', 'server/.env.production', 'keys/server.pem', 'src/app.js', '.env.example', 'a/credentials.json']);
  assert.deepEqual(hit, ['.env', 'server/.env.production', 'keys/server.pem', 'a/credentials.json']);
});

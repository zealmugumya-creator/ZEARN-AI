/** Copyright (C) 2026 Mugumya Zeal. All rights reserved. */

const FULL_GIT_SHA = /^[a-f0-9]{40}$/i;

/** Return only Render's standard full Git SHA; never reflect arbitrary env text. */
export function getReleaseRevision(env = process.env) {
  const revision = typeof env.RENDER_GIT_COMMIT === 'string'
    ? env.RENDER_GIT_COMMIT.trim()
    : '';
  return FULL_GIT_SHA.test(revision) ? revision.toLowerCase() : null;
}

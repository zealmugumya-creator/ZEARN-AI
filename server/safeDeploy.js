/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — safe "deploy" helper (roadmap P1-08).
 * Replaces `git add -A && git commit && git push origin main`, which could
 * commit secrets or scratch files and push untested code straight to production.
 *
 * It never stages files, never commits, and never pushes to main. It checks the
 * tree, runs the tests, runs the existing build step (fix.cjs), and pushes the
 * current *feature branch*. Merging to main stays a reviewed pull request.
 * Pure decision logic is exported so it can be tested without git.
 */

export const PROTECTED_BRANCHES = Object.freeze(['main', 'master']);

export function planDeploy({ branch, dirtyFiles = [], allowDirty = false } = {}) {
  const problems = [];
  const name = String(branch || '').trim();
  if (!name || name === 'HEAD') problems.push('Not on a named branch (detached HEAD).');
  if (PROTECTED_BRANCHES.includes(name)) {
    problems.push(`Refusing to push "${name}" directly. Push a feature branch and open a pull request.`);
  }
  if (!allowDirty && dirtyFiles.length > 0) {
    problems.push(`Working tree has ${dirtyFiles.length} uncommitted change(s). Commit or stash them deliberately first: ${dirtyFiles.slice(0, 5).join(', ')}${dirtyFiles.length > 5 ? ', …' : ''}`);
  }
  return { ok: problems.length === 0, problems, branch: name };
}

export function suspiciousFiles(files = []) {
  const pattern = /(^|\/)(\.env(\..*)?|.*\.pem|.*\.key|id_rsa.*|.*secret.*|.*credentials.*)$/i;
  return files.filter(f => pattern.test(f) && !/\.example$|\.sample$/i.test(f));
}

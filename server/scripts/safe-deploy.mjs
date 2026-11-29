/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

// Usage: npm run deploy   (from server/). Pushes the CURRENT feature branch after checks. Never pushes main.
import { execFileSync, spawnSync } from 'node:child_process';
import { planDeploy, suspiciousFiles } from '../safeDeploy.js';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const run = (cmd, args) => {
  console.log(`\n$ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { stdio: 'inherit' });
  if (r.status !== 0) { console.error(`\nStopped: "${cmd} ${args.join(' ')}" failed.`); process.exit(r.status || 1); }
};

const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
const dirtyFiles = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).split('\n').filter(Boolean).map(l => l.slice(3));
const plan = planDeploy({ branch, dirtyFiles });
if (!plan.ok) { console.error('Deploy blocked:\n- ' + plan.problems.join('\n- ')); process.exit(1); }

const tracked = git('diff', '--name-only', 'origin/main...HEAD').split('\n').filter(Boolean);
const risky = suspiciousFiles(tracked);
if (risky.length) { console.error('Deploy blocked: this branch changes files that look like secrets:\n- ' + risky.join('\n- ')); process.exit(1); }

run('npm', ['test']);
run('node', ['fix.cjs']);
const afterBuild = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trimEnd();
if (afterBuild) {
  console.error('\nThe build step changed files. Review and commit them yourself, then run deploy again:\n' + afterBuild);
  process.exit(1);
}
run('git', ['push', '-u', 'origin', branch]);
console.log(`\nPushed ${branch}. Open a pull request into main; merging it is what triggers the real deploy.`);

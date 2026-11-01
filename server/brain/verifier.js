/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN brain: deterministic verifier. Success is derived ONLY from real exit codes and the ordering of
 * events — never from model assertions. Rules:
 *  1. At least one build or test command must have run, otherwise there is no evidence (not "passed").
 *  2. The latest build and latest test result must have exit code 0 and must not have timed out.
 *  3. Evidence must be FRESH: a check that ran before the last file write does not count.
 *  4. Exit 0 with an explicit "N failed" summary is still a failure (some runners swallow exit codes).
 *  5. Files ZEARN wrote are scanned for placeholder endpoints / secrets.
 */
import { lastWriteSeq } from './state.js';

const PLACEHOLDERS = [
  [/https?:\/\/(?:www\.)?example\.(?:com|org|net)\/(?:api|v\d)/i, 'placeholder API endpoint (example.com)'],
  [/\b(?:YOUR|REPLACE_WITH|INSERT)_[A-Z_]*(?:KEY|TOKEN|SECRET)\b/, 'unfilled credential placeholder'],
  [/\b(?:sk|pk)-[A-Za-z0-9]{20,}\b/, 'possible hardcoded secret key'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'possible AWS access key'],
  [/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, 'private key material'],
];
const FAILED_COUNT = /\b[1-9]\d*\s+(?:failed|failing|failures?)\b/i;
const FAIL_LINE = /^\s*FAIL\s/m; // jest/vitest per-file failure marker (case-sensitive on purpose)
const FAILED_SUMMARY = { test: text => FAILED_COUNT.test(text) || FAIL_LINE.test(text) };

export function scanForPlaceholders(files) {
  const findings = [];
  for (const [path, { content }] of files) {
    if (/\.(md|txt|lock|json)$/i.test(path) && !/package\.json$/.test(path)) continue;
    for (const [re, label] of PLACEHOLDERS) if (re.test(content)) findings.push(`${label} in ${path}`);
  }
  return findings;
}

export function verify(state) {
  const writeSeq = lastWriteSeq(state);
  const latest = kind => [...state.commands].reverse().find(c => c.kind === kind);
  const build = latest('build'), test = latest('test'), lint = latest('lint');
  const failures = [];
  const checks = {};

  const judge = (name, cmd, { required }) => {
    if (!cmd) { checks[name] = { ran: false }; return; }
    const stale = cmd.seq < writeSeq;
    const summaryFail = FAILED_SUMMARY.test(`${cmd.stdout}\n${cmd.stderr}`);
    const passed = cmd.exitCode === 0 && !cmd.timedOut && !summaryFail && !stale;
    checks[name] = { ran: true, passed, exitCode: cmd.exitCode, timedOut: cmd.timedOut, stale, command: cmd.command };
    if (!passed && required !== false) {
      if (stale) failures.push(`${name} result is stale: files changed after \`${cmd.command}\` ran. Re-run it.`);
      else if (cmd.timedOut) failures.push(`${name} timed out: \`${cmd.command}\``);
      else if (cmd.exitCode !== 0) failures.push(`${name} failed (exit ${cmd.exitCode}): \`${cmd.command}\`\n${(cmd.stderr || cmd.stdout).slice(-1200)}`);
      else failures.push(`${name} output reports failures despite exit 0: \`${cmd.command}\``);
    }
  };
  judge('build', build, {});
  judge('test', test, {});
  judge('lint', lint, { required: false });

  if (!build && !test) failures.push('No build or test command was executed, so there is no evidence the work functions.');

  const placeholders = scanForPlaceholders(state.written);
  failures.push(...placeholders);

  const blocked = state.errors.filter(e => e.startsWith('Blocked command'));
  return {
    passed: failures.length === 0,
    checks,
    failures,
    placeholders,
    blockedCommands: blocked.length,
    evidenceFresh: !Object.values(checks).some(c => c.stale),
  };
}

/** Stable signature of a failure set, used to stop a repair loop that is making no progress. */
export function failureSignature(evidence) {
  return evidence.failures.map(f => f.split('\n')[0]).sort().join('|');
}

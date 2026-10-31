/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Decides what ZEARN is allowed to claim after a check.
 *
 * The supplied reference package treated the absence of the string "ERROR" in
 * output as success, which misreads a perfectly normal test report. This
 * verifier uses the process exit code as the primary signal, extracts real
 * counts from the output, and reserves a third verdict — `unverified` — for any
 * run that never reached a sandbox. Unverified is never reported as success.
 */

import { scanProjectFilesForSecrets } from './projectSecretScan.js';

export const BRAIN_VERDICTS = Object.freeze(['verified', 'failed', 'unverified']);

const COUNT_PATTERNS = [
  { key: 'testsPassed', pattern: /#\s*pass\s+(\d+)/i },
  { key: 'testsFailed', pattern: /#\s*fail\s+(\d+)/i },
  { key: 'testsTotal', pattern: /#\s*tests\s+(\d+)/i },
  { key: 'testsPassed', pattern: /Tests:\s*(\d+)\s+passed/i },
  { key: 'testsFailed', pattern: /Tests:\s*\d+\s+passed,\s*(\d+)\s+failed/i },
  { key: 'testsPassed', pattern: /Tests\s+(\d+)\s+passed/i },
  { key: 'testsFailed', pattern: /(\d+)\s+(?:tests?\s+)?failed/i },
  { key: 'suitesFailed', pattern: /(\d+)\s+fail(?:ed|ures?)\s*(?:\||$)/i },
];

const STUB_PATTERNS = [
  { key: 'todo', pattern: /\bTODO\b|\bFIXME\b|\bXXX\b/g },
  { key: 'unimplemented', pattern: /not\s+implemented|coming\s+soon|placeholder|stubped?\b/gi },
  { key: 'throwingStub', pattern: /throw\s+new\s+Error\s*\(\s*['"`](?:not\s+ready|todo|unimplemented)/gi },
];

function countMatches(text, pattern) {
  const flags = pattern.global ? pattern.flags : `${pattern.flags}g`;
  const global = new RegExp(pattern.source, flags);
  let count = 0;
  while (global.exec(text) !== null) count += 1;
  return count;
}

export function parseCheckOutput(output) {
  const text = String(output ?? '');
  const counts = {};
  for (const { key, pattern } of COUNT_PATTERNS) {
    const match = text.match(pattern);
    if (match && counts[key] === undefined) counts[key] = Number(match[1]);
  }
  const exitMatch = text.match(/exit(?:code)?\D{0,3}(\d+)/i);
  return {
    ...counts,
    exitCodeMentioned: exitMatch ? Number(exitMatch[1]) : null,
    outputChars: text.length,
  };
}

export function scanProjectForStubs(files) {
  const hits = [];
  for (const file of files) {
    const content = typeof file?.content === 'string' ? file.content : '';
    if (!content) continue;
    const found = {};
    let total = 0;
    for (const { key, pattern } of STUB_PATTERNS) {
      const count = countMatches(content, pattern);
      if (count) { found[key] = count; total += count; }
    }
    if (total) hits.push({ path: file.path, total, ...found });
  }
  return hits;
}

/**
 * One verdict per check. `repairHint` is the text fed back to the writer, so it
 * names the observed problem instead of a generic "it failed".
 */
export function verifyBrainCheck({ step, result, files = [] }) {
  const status = String(result?.status ?? 'unknown');
  const signals = parseCheckOutput(result?.output);
  const base = { command: result?.command ?? step?.check ?? null, provider: result?.provider ?? null, status, signals };

  if (status !== 'passed' && status !== 'failed') {
    const reason = result?.reason
      || `The check "${base.command ?? 'unknown'}" reported status "${status}", so nothing ran and nothing was verified.`;
    return { ...base, verdict: 'unverified', reasons: [reason], repairHint: null };
  }

  const secretScan = scanProjectFilesForSecrets(files);
  const blockingPaths = [...new Set((secretScan.findings ?? []).filter(finding => finding.severity === 'blocking').map(finding => finding.path))];
  if (blockingPaths.length) {
    return {
      ...base,
      verdict: 'unverified',
      reasons: [`The project still holds blocking credential-shaped content in ${blockingPaths.slice(0, 10).join(', ')}. ZEARN will not call that a pass.`],
      repairHint: `Replace the credential-shaped content in ${blockingPaths.slice(0, 6).join(', ')} with configuration read from the environment.`,
    };
  }
  const reviewPaths = [...new Set((secretScan.findings ?? []).map(finding => finding.path))];
  if (reviewPaths.length) {
    return {
      ...base,
      verdict: 'unverified',
      reasons: [`The check ${status === 'passed' ? 'passed' : 'failed'}, but the secret scan flagged ${reviewPaths.length} file(s) for review: ${reviewPaths.slice(0, 10).join(', ')}.`],
      caveats: [secretScan.summary],
      repairHint: null,
    };
  }

  if (status === 'failed') {
    const reasons = [`"${base.command}" exited ${result?.exitCode ?? 'non-zero'} in the ${base.provider ?? 'isolated'} sandbox.`];
    if (signals.testsFailed) reasons.push(`${signals.testsFailed} test(s) reported failed.`);
    if (signals.testsPassed !== undefined) reasons.push(`${signals.testsPassed} test(s) passed.`);
    const tail = String(result?.output ?? '').trim().split('\n').slice(-12).join('\n');
    return {
      ...base,
      verdict: 'failed',
      reasons,
      outputTail: tail.slice(0, 4000),
      repairHint: `The real sandbox output was:\n${tail.slice(0, 4000)}`,
    };
  }

  const stubs = scanProjectForStubs(files);
  const caveats = stubs.length
    ? [`The check passed, but ${stubs.length} file(s) still contain placeholder or unfinished markers: ${stubs.map(stub => stub.path).join(', ')}.`]
    : [];
  return {
    ...base,
    verdict: 'verified',
    exitCode: Number.isInteger(result?.exitCode) ? result.exitCode : 0,
    reasons: [`"${base.command}" exited 0 in the ${base.provider ?? 'isolated'} sandbox.`],
    caveats,
    stubs,
    repairHint: null,
  };
}

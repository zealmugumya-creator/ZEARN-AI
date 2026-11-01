/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Secret scanning for generated project files before they are exported or
 * hosted. The scanner reports where a credential-shaped value is, never what
 * it is: no finding carries the matched text, so a scan result can be stored,
 * streamed to the client and logged without widening the leak it detects.
 */

export const SECRET_PATH = /(^|\/)(\.env(?:\..*)?|id_(?:rsa|ed25519)|[^/]*(?:credential|secret|private[-_]?key)[^/]*)$/i;
export const SECRET_CONTENT = /(?:-----BEGIN ([A-Z ]*PRIVATE KEY)-----|["']?(api[_-]?key|access[_-]?token|client[_-]?secret|password)["']?\s*[:=]\s*["']?[^\s"']{8,})/i;

const FILE_RULES = [
  { rule: 'dot-env-file', severity: 'blocking', pattern: /(^|\/)\.env(\..*)?$/i },
  { rule: 'private-key-file', severity: 'blocking', pattern: /(^|\/)id_(rsa|ed25519|ecdsa|ec|dsa)$/i },
  { rule: 'key-material-file', severity: 'blocking', pattern: /\.(pem|crt|key|p12|pfx|jks|keystore)$/i },
  { rule: 'credential-file-name', severity: 'blocking', pattern: /(^|\/)[^/]*(credential|secret|service-account|private[-_]?key|token|api[-_]?key)[^/]*\.(json|ya?ml|env|txt|ini|cfg|plist)$/i },
];

const CONTENT_RULES = [
  { rule: 'private-key-block', severity: 'blocking', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/, prefixes: ['-----BEGIN '] },
  {
    rule: 'provider-token-prefix',
    severity: 'blocking',
    pattern: /\bsk-[A-Za-z0-9_-]{16,}\b|\bgh[pousr]_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b|\bxox[baprs]-[A-Za-z0-9-]{10,}\b|\bAKIA[0-9A-Z]{16}\b|\bAIza[0-9A-Za-z_-]{30,}\b|\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\b|\bnpm_[A-Za-z0-9]{20,}\b|\bdop_v1_[a-f0-9]{40,}\b|\bEAAB[A-Za-z0-9-]{20,}\b/,
    prefixes: ['sk-', 'ghp_', 'gho_', 'ghu_', 'ghs_', 'ghr_', 'github_pat_', 'xox', 'AKIA', 'AIza', 'SG.', 'npm_', 'dop_v1_', 'EAAB'],
  },
  { rule: 'json-web-token', severity: 'blocking', pattern: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/, prefixes: ['eyJ'] },
  { rule: 'credential-assignment', severity: 'review', pattern: SECRET_CONTENT, prefixes: [] },
  { rule: 'long-encoded-blob', severity: 'review', pattern: /["'][A-Za-z0-9+/]{40,}={0,2}["']|["'][0-9a-f]{32,}["']/i, prefixes: [] },
];

const MAX_FINDINGS = 60;

function maskedFor(rule, match) {
  const keyName = match[2];
  const known = rule.prefixes.concat(keyName ? [] : ['-----BEGIN '])
    .find(prefix => match[0].toLowerCase().includes(prefix.toLowerCase()));
  const head = keyName ? `${keyName} = ` : known || '';
  return `${head}<masked, ${match[0].length} characters>`;
}

function lineOf(content, index) {
  return content.slice(0, index).split('\n').length;
}

function scanFile(filePath, content) {
  const found = [];
  for (const rule of FILE_RULES) {
    if (rule.pattern.test(filePath)) found.push({ rule: rule.rule, severity: rule.severity, line: 0, masked: filePath });
  }
  if (!found.length && SECRET_PATH.test(filePath)) {
    found.push({ rule: 'credential-shaped-path', severity: 'blocking', line: 0, masked: filePath });
  }
  let hasPrivateKeyBlock = false;
  for (const rule of CONTENT_RULES) {
    if (rule.rule === 'credential-assignment' && hasPrivateKeyBlock) continue;
    const match = rule.pattern.exec(content);
    if (!match) continue;
    if (rule.rule === 'private-key-block') hasPrivateKeyBlock = true;
    found.push({ rule: rule.rule, severity: rule.severity, line: lineOf(content, match.index), masked: maskedFor(rule, match) });
  }
  return found;
}

export function scanProjectFilesForSecrets(files = []) {
  const list = Array.isArray(files) ? files.filter(file => typeof file?.path === 'string') : [];
  const findings = [];
  let truncated = false;
  for (const file of list) {
    for (const hit of scanFile(file.path.replace(/\\/g, '/'), String(file.content ?? ''))) {
      if (findings.length >= MAX_FINDINGS) { truncated = true; break; }
      findings.push({ path: file.path, ...hit });
    }
  }
  const blocking = findings.filter(finding => finding.severity === 'blocking');
  const affected = [...new Set(findings.map(finding => finding.path))];
  return {
    scannedFiles: list.length,
    findings,
    truncated,
    counts: { blocking: blocking.length, review: findings.length - blocking.length, files: affected.length },
    clean: findings.length === 0,
    affectedPaths: affected.slice(0, 10),
    summary: findings.length
      ? `${findings.length} credential-shaped item(s) in ${affected.length} file(s), ${blocking.length} blocking`
      : `no credential-shaped content in ${list.length} file(s)`,
  };
}

/**
 * Hosting publishes the files to a URL, so a blocking finding stops it.
 * File names are safe to state; values never are.
 */
export function assertNoSecretsForHosting(files = []) {
  const report = scanProjectFilesForSecrets(files);
  const blocking = report.findings.filter(finding => finding.severity === 'blocking');
  if (!blocking.length) return report;
  const paths = [...new Set(blocking.map(finding => finding.path))].slice(0, 6);
  throw new Error(`Secret scan refused public hosting for ${paths.length} file(s): ${paths.join(', ')}. Remove the credential-shaped content and build again.`);
}

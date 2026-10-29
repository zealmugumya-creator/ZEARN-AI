/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPool } from './db.js';

const execFileAsync = promisify(execFile);
const serverDir = path.dirname(fileURLToPath(import.meta.url));
const pool = getPool();
const AUDIT_FILES = [
  'index.js', 'aiProviders.js', 'taskRouter.js', 'modelRouter.js',
  'knowledgeLoader.js', 'curiosityEngine.js', 'learningSafety.js', 'webCrawler.js',
  'memorySystem.js', 'agentRouter.js', 'orchestrator.js', 'mcpGateway.js',
  'contextEngine.js', 'docAgent.js', 'projectBuilder.js',
];
let auditRunning = false;
let auditTimer = null;

export async function setupSelfAuditTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS zearn_self_audits (
      id BIGSERIAL PRIMARY KEY,
      passed BOOLEAN NOT NULL,
      checked_files INTEGER NOT NULL,
      failed_files TEXT[] NOT NULL DEFAULT '{}',
      report JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_zearn_self_audits_created ON zearn_self_audits(created_at DESC)
  `);
}

// Audits a fixed source allowlist and a fixed regression-test file.
// It never executes generated project code, edits production source, or deploys.
export async function runSelfAudit() {
  if (auditRunning) return { running: true };
  auditRunning = true;
  try {
    const checks = await Promise.all(AUDIT_FILES.map(async file => {
      try {
        await execFileAsync(process.execPath, ['--check', path.join(serverDir, file)], {
          cwd: serverDir, timeout: 10000, windowsHide: true, maxBuffer: 64 * 1024,
        });
        return { file, ok: true };
      } catch (error) {
        return { file, ok: false, detail: String(error.stderr || error.message).slice(0, 1200) };
      }
    }));
    try {
      await execFileAsync(process.execPath, ['--test', path.join(serverDir, 'test', 'taskRouter.test.js')], {
        cwd: serverDir, timeout: 30000, windowsHide: true, maxBuffer: 256 * 1024,
      });
      checks.push({ file: 'test/taskRouter.test.js', ok: true, detail: 'Router, project validation, and reviewer regression tests passed' });
    } catch (error) {
      checks.push({ file: 'test/taskRouter.test.js', ok: false, detail: String(error.stderr || error.stdout || error.message).slice(0, 1200) });
    }
    const failed = checks.filter(check => !check.ok);
    const report = {
      checkedAt: new Date().toISOString(),
      mode: 'read-only syntax and regression audit',
      passed: failed.length === 0,
      checkedFiles: checks.length,
      failedFiles: failed.map(check => check.file),
      checks,
      recommendations: failed.length
        ? ['Inspect the failed checks and relevant logs, repair in a reviewed change, then rerun this audit before deployment. This audit does not edit or deploy production code.']
        : ['Syntax and focused regression checks passed. Generated projects receive static parsing only; run their dependencies and full tests in a sandbox before deployment.'],
    };
    await pool.query(
      'INSERT INTO zearn_self_audits (passed, checked_files, failed_files, report) VALUES ($1, $2, $3, $4)',
      [report.passed, report.checkedFiles, report.failedFiles, JSON.stringify(report)]
    );
    return report;
  } finally {
    auditRunning = false;
  }
}

export async function getLatestSelfAudit() {
  const result = await pool.query('SELECT report FROM zearn_self_audits ORDER BY created_at DESC LIMIT 1');
  return result.rows[0]?.report || null;
}

export function startSelfAuditScheduler() {
  if (process.env.ZEARN_SELF_AUDIT_ENABLED === 'false' || auditTimer) return;
  const intervalMs = Math.max(60 * 60 * 1000, Number(process.env.ZEARN_SELF_AUDIT_INTERVAL_MS) || 6 * 60 * 60 * 1000);
  setImmediate(() => runSelfAudit().catch(error => console.error('[SelfAudit] Startup audit failed:', error.message)));
  auditTimer = setInterval(() => {
    runSelfAudit().catch(error => console.error('[SelfAudit] Scheduled audit failed:', error.message));
  }, intervalMs);
  auditTimer.unref?.();
  console.log(`[SelfAudit] Read-only source checks scheduled every ${Math.round(intervalMs / 3600000)} hours`);
}

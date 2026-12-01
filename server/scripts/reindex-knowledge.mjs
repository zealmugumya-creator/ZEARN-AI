/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import 'dotenv/config';
import { getPool, closePool } from '../db.js';
import { initKnowledgeLoader, reindexKnowledgeFiles } from '../knowledgeLoader.js';

const pool = getPool();
if (!pool) {
  console.error('[knowledge-reindex] DATABASE_URL is required.');
  process.exitCode = 1;
} else {
  initKnowledgeLoader(pool);
  try {
    const report = await reindexKnowledgeFiles();
    console.log(JSON.stringify(report, null, 2));
    if (report.failed) process.exitCode = 1;
  } catch (error) {
    console.error(`[knowledge-reindex] ${error.message}`);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { extractKnowledgeRecords, buildKnowledgeChunks, expandKnowledgeQuery } from '../knowledgeChunks.js';
import { formatKnowledgeBlock } from '../contextEngine.js';
import { composeTurnPrompt } from '../promptBudget.js';
import { formatKnowledge, fuseHybridKnowledge } from '../retrieval.js';
import { initKnowledgeLoader, reindexKnowledgeFiles } from '../knowledgeLoader.js';

test('extracts structured records with section paths and title provenance', () => {
  const result = extractKnowledgeRecords({ title: 'Database guide', sections: { postgres: [{ fact: 'PostgreSQL MVCC preserves row versions for concurrent readers and writers.' }] } }, 'db.json');
  assert.equal(result.records[0].sectionPath, 'sections.postgres.0');
  assert.equal(result.records[0].title, 'Database guide');
  assert.deepEqual(result.issues, []);
});

test('extracts supported category plus array-of-string JSON files', () => {
  const result = extractKnowledgeRecords({ category: 'algorithms', facts: ['Big O notation compares how algorithm time and memory grow with input size.'] }, 'algorithms.json');
  assert.equal(result.records[0].sectionPath, 'facts.0');
  assert.equal(result.records[0].title, 'algorithms');
  assert.equal(result.records[0].category, 'algorithms');
});

test('reports malformed schema entries and rejects unsupported roots', () => {
  assert.equal(extractKnowledgeRecords({ facts: [{ fact: 'short' }] }).issues.length, 1);
  assert.equal(extractKnowledgeRecords('unexpected').issues[0].reason, 'root must be an object or array');
});

test('does not misreport short metadata fields as invalid knowledge text', () => {
  const result = extractKnowledgeRecords({ status: 'active', created: '2026-01-01', facts: ['A fact long enough to be indexed safely in the knowledge store.'] });
  assert.equal(result.records.length, 1);
  assert.deepEqual(result.issues, []);
});

test('chunks long content with overlap and stable source identifiers', () => {
  const fact = Array.from({ length: 1600 }, (_, i) => `term${i}`).join(' ');
  const records = [{ fact, sectionPath: 'chapters.0', title: 'Chapter', confidence: 0.8 }];
  const first = buildKnowledgeChunks(records, { sourceFile: 'book.json', sourceHash: 'a'.repeat(64), maxTokens: 80 });
  const second = buildKnowledgeChunks(records, { sourceFile: 'book.json', sourceHash: 'b'.repeat(64), maxTokens: 80 });
  assert.ok(first.length > 1);
  assert.equal(first[0].chunkId, second[0].chunkId);
  assert.ok(first[0].chunkCount > 1);
  assert.ok(first[1].fact.includes('term'));
});

test('query expansion preserves symbols, camelCase, snake_case and numbers', () => {
  const tokens = expandKnowledgeQuery('ERR_MODULE_NOT_FOUND parseJsonV2 file.json HTTP-404');
  for (const token of ['err_module_not_found', 'err', 'module', 'not', 'found', 'parse', 'json', 'v2', 'file', '404']) assert.ok(tokens.includes(token), `${token} missing from ${tokens}`);
});

test('retrieval prompt formats expose stable IDs and an empty-knowledge policy', () => {
  const row = { id: 'chunk-abc', fact: 'PostgreSQL MVCC preserves concurrent row versions.', source: 'db.json', category: 'database' };
  assert.match(formatKnowledgeBlock([row]), /SOURCE_ID: chunk-abc/);
  assert.match(formatKnowledge([row]), /SOURCE_ID: chunk-abc/);
  assert.match(formatKnowledgeBlock([]), /not found in knowledge/);
  const final = composeTurnPrompt({ agentPrompt: 'Answer the user.', blocks: [{ name: 'knowledge', content: formatKnowledgeBlock([row]) }] });
  assert.match(final.prompt, /SOURCE_ID: chunk-abc/);
});

test('hybrid deduplication keeps the stable chunk ID and provenance over a legacy row ID', () => {
  const [row] = fuseHybridKnowledge(
    [{ id: 41, fact: 'PostgreSQL MVCC preserves concurrent row versions.', source: 'db.json' }],
    [{ id: 'chunk-abcd', sourceId: 'chunk-abcd', sectionPath: 'db.0', sourceHash: 'a'.repeat(64), fact: 'PostgreSQL MVCC preserves concurrent row versions.', source: 'db.json' }], 8,
  );
  assert.equal(row.id, 'chunk-abcd');
  assert.equal(row.sectionPath, 'db.0');
});

test('incremental reindex reports added, unchanged, updated, failed and removed sources', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'zearn-reindex-'));
  const chunks = new Map();
  const db = {
    async connect() { return this; }, release() {},
    async query(sql, values = []) {
      if (/^CREATE TABLE/i.test(sql) || /^(BEGIN|COMMIT|ROLLBACK)$/i.test(sql.trim())) return { rows: [], rowCount: 0 };
      if (/SELECT source_hash FROM knowledge_chunks/i.test(sql)) {
        const found = [...chunks.values()].find(row => row.source_file === values[0]);
        return { rows: found ? [{ source_hash: found.source_hash }] : [], rowCount: found ? 1 : 0 };
      }
      if (/DELETE FROM knowledge_chunks WHERE source_file/i.test(sql)) {
        let rowCount = 0;
        for (const [id, row] of chunks) if (row.source_file === values[0]) { chunks.delete(id); rowCount++; }
        return { rows: [], rowCount };
      }
      if (/INSERT INTO knowledge_chunks/i.test(sql)) {
        for (let i = 0; i < values.length; i += 11) chunks.set(values[i], { source_file: values[i + 2], source_hash: values[i + 3] });
        return { rows: [], rowCount: values.length / 11 };
      }
      if (/SELECT DISTINCT source_file FROM knowledge_chunks/i.test(sql)) return { rows: [...new Set([...chunks.values()].map(row => row.source_file))].map(source_file => ({ source_file })), rowCount: chunks.size };
      throw new Error(`Unexpected reindex SQL: ${sql}`);
    },
  };
  initKnowledgeLoader(db);
  const file = path.join(directory, 'guide.json');
  const write = value => fs.writeFileSync(file, JSON.stringify({ facts: [{ fact: value }] }));
  try {
    write('PostgreSQL MVCC preserves row versions during concurrent transactions.');
    assert.equal((await reindexKnowledgeFiles({ directory })).added, 1);
    assert.equal((await reindexKnowledgeFiles({ directory })).unchanged, 1);
    fs.writeFileSync(file, '{invalid json');
    const failed = await reindexKnowledgeFiles({ directory });
    assert.equal(failed.failed, 1);
    assert.equal(chunks.size, 1, 'failed parse retains last valid index');
    write('PostgreSQL WAL records changes to support crash recovery and replication.');
    assert.equal((await reindexKnowledgeFiles({ directory })).updated, 1);
    fs.unlinkSync(file);
    assert.ok((await reindexKnowledgeFiles({ directory })).removed > 0);
    assert.equal(chunks.size, 0);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  addEvidenceRefs,
  createExecutionEvent,
  createTaskContext,
  evidenceRefsFromWorkspaceClaims,
  serializeTaskContext,
  taskContextFromChatTurn,
  taskContextFromProjectRun,
} from '../cognitiveContracts.js';

test('chat and project run adapters correlate execution without changing persisted records', () => {
  const chat = taskContextFromChatTurn({
    ownerKey: 'owner-1', conversationId: 'conversation-1', requestId: 'request-1',
    objective: 'Inspect the authorized project',
  });
  const project = taskContextFromProjectRun({
    ownerKey: 'owner-1', taskId: chat.taskId,
    project: { id: 'project-1' },
    run: { id: 'run-1', project_id: 'project-1', request_summary: 'Inspect the authorized project', status: 'running' },
  });
  assert.equal(project.taskId, chat.taskId);
  assert.equal(project.executionId, 'run-1');
  assert.equal(project.scope.type, 'project');
  assert.equal(project.ownerKey, chat.ownerKey);
  assert.throws(() => taskContextFromProjectRun({
    ownerKey: 'owner-1', project: { id: 'project-1' },
    run: { id: 'run-1', project_id: 'project-2', request_summary: 'x', status: 'running' },
  }), /belong to the supplied project/);
});

test('workspace adapter carries provenance references without copying claim text', () => {
  const refs = evidenceRefsFromWorkspaceClaims([
    { id: 'c1', sourceId: 'knowledge:42', text: 'private claim text', source: 'Engineering handbook', confidence: 0.8 },
  ], { type: 'project', id: 'project-1' });
  assert.deepEqual(refs[0], {
    id: 'knowledge:42', kind: 'knowledge', scope: { type: 'project', id: 'project-1' },
    label: 'Engineering handbook', locator: '', trust: 'untrusted_data', confidence: 0.8, contentHash: null,
  });
  assert.equal(JSON.stringify(refs).includes('private claim text'), false);
});

test('task context keeps scope and evidence boundaries while adding references idempotently', () => {
  const context = createTaskContext({
    taskId: 'task-1', ownerKey: 'owner-1', scope: { type: 'conversation', id: 'conversation-1' },
    objective: 'Review source', evidence: [{
      id: 'file-1', kind: 'file', scope: { type: 'conversation', id: 'conversation-1' }, label: 'src/app.js', locator: 'src/app.js',
    }],
  });
  const extended = addEvidenceRefs(context, [
    { id: 'file-1', kind: 'file', scope: { type: 'conversation', id: 'conversation-1' }, label: 'src/app.js', locator: 'src/app.js' },
    { id: 'file-1', kind: 'file', scope: { type: 'project', id: 'project-1' }, label: 'src/app.js', locator: 'src/app.js' },
  ]);
  assert.equal(context.evidence.length, 1);
  assert.equal(extended.evidence.length, 2);
  assert.throws(() => createTaskContext({
    taskId: 'task-1', ownerKey: 'owner-1', scope: { type: 'global', id: 'all' }, objective: 'Review',
  }), /Unsupported cognitive scope/);
  assert.doesNotThrow(() => JSON.parse(serializeTaskContext(extended)));
});

test('execution events are typed, bounded, and redact credential-like text', () => {
  const event = createExecutionEvent({
    taskId: 'task-1', ownerKey: 'owner-1', scope: { type: 'task', id: 'task-1' },
    type: 'capability.requested', actor: 'executive', status: 'queued',
    details: { capability: 'terminal.test', note: 'api_key=hidden-value', nested: { ignored: true }, count: 2 },
  });
  assert.equal(event.details.note, 'api_key=[REDACTED]');
  assert.equal(event.details.nested, undefined);
  assert.equal(event.details.count, 2);
  assert.throws(() => createExecutionEvent({
    taskId: 'task-1', ownerKey: 'owner-1', scope: { type: 'task', id: 'task-1' },
    type: 'tool.done', actor: 'specialist', status: 'succeeded', details: { stack: 'x'.repeat(301) },
  }), /Unsupported cognitive execution event type/);
});

test('active chat and project build routes adapt their existing state into the shared contract', async () => {
  const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  const chatRoute = source.slice(source.indexOf("app.post('/api/chat/:conversationId'"), source.indexOf("app.get('/api/self'"));
  const buildRoute = source.slice(source.indexOf("app.post('/api/agent/build'"));
  assert.match(chatRoute, /taskContextFromChatTurn\(/);
  assert.match(chatRoute, /evidenceRefsFromWorkspaceClaims\(/);
  assert.match(chatRoute, /type: 'cognitive_context'/);
  assert.match(buildRoute, /taskContextFromProjectRun\(/);
  assert.match(buildRoute, /context_version: projectCognitiveContext\?\.schemaVersion/);
});

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { detectDocumentFormat, isDocumentInstruction, pickDocumentContent, cleanDocumentContent } from '../docRequest.js';

const PASTED = [
  'The platform keeps three stores: conversations, project runs and artifacts.',
  'Each turn is claimed before the model call, so a retried request cannot',
  'produce two assistant messages. Evidence is admitted under a budget and',
  'ungrounded claims are hedged rather than stated as fact.',
].join('\n');

test('a conversion phrased as "turn this into a document" is detected', () => {
  assert.equal(detectDocumentFormat('turn this into a document'), 'docx');
  assert.equal(detectDocumentFormat('Turn these notes into a Word file'), 'docx');
  assert.equal(detectDocumentFormat('convert this to PDF'), 'pdf');
  assert.equal(detectDocumentFormat('save this as a PDF'), 'pdf');
  assert.equal(detectDocumentFormat('make me an Excel spreadsheet of the budget'), 'xlsx');
  assert.equal(detectDocumentFormat('create a pitch deck for the launch'), 'pptx');
});

test('casual mentions and software requests do not become documents', () => {
  assert.equal(detectDocumentFormat('the report said the budget is late'), null);
  assert.equal(detectDocumentFormat('summarize this pdf'), null);
  assert.equal(detectDocumentFormat('write documentation for the API'), null);
  assert.equal(detectDocumentFormat('build a document generator app'), null);
  assert.equal(detectDocumentFormat('I like working in Word'), null);
});

test('a long pasted body wins over the model reply', () => {
  const content = pickDocumentContent(`${PASTED}\n\nturn this into a document`, 'Done — I created the document.');
  assert.equal(content, PASTED);
});

test('an instruction on the last line is stripped from the body', () => {
  const content = pickDocumentContent(`Please convert this to a PDF.\n${PASTED}`, 'Certainly.');
  assert.equal(content, PASTED);
});

test('a short prompt still uses the model reply', () => {
  const content = pickDocumentContent('write a report about Q3 sales', 'Q3 sales rose 12% against plan.');
  assert.equal(content, 'Q3 sales rose 12% against plan.');
});

test('a short follow-up under an instruction line still uses the model reply', () => {
  const content = pickDocumentContent('write a report about the deployment\nFocus on cost.', 'Deployment costs rose 8%.');
  assert.equal(content, 'Deployment costs rose 8%.');
});

test('a long single-line paste is kept as the document body', () => {
  const body = 'Architecture summary. '.repeat(80);
  assert.equal(pickDocumentContent(body, 'Here is a shortened version.'), body.trim());
});

test('instruction lines are recognised without swallowing prose', () => {
  assert.equal(isDocumentInstruction('turn this into a document'), true);
  assert.equal(isDocumentInstruction('The platform keeps three stores: conversations and artifacts.'), false);
  assert.equal(isDocumentInstruction('x'.repeat(300)), false);
});

test('the model preamble is removed from document content', () => {
  assert.equal(cleanDocumentContent("Sure! Here's the report:\n\n---\nBody text.\nLet me know if you need changes."), 'Body text.');
});

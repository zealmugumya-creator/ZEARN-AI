/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

// Document-request detection shared by DocAgent and the chat route. Kept free
// of filesystem and generator dependencies so the core suite can exercise it.

const FORMAT_TRIGGERS = [
  [/\bpdf\b/i,                                                      'pdf'],
  [/\bdoc[x]?\b|\bword\b|\bdocument\b(?!\s+(?:generator|builder|writer|creator|maker|tool|app|application|system|service|api|pipeline|parser|converter|editor))\b/i, 'docx'],
  [/\bxls[x]?\b|\bexcel\b|\bspreadsheet\b/i,                        'xlsx'],
  [/\bppt[x]?\b|\bpowerpoint\b|\bpresentation\b|\bslides?\b|\bdeck\b/i, 'pptx'],
  [/\bcsv\b/i,                                                       'csv'],
  [/\bjson\b/i,                                                      'json'],
  [/\bxml\b/i,                                                       'xml'],
  [/\bmarkdown\b|\b\.md\b/i,                                         'md'],
  [/\bzip\b|\barchive\b|\bproject\s+folder\b/i,                      'zip'],
  [/\bbusiness\s+plan\b|\binvoice\b|\breport\b|\bproposal\b/i,       'pdf'],
  [/\bbudget\b|\bfinancial\s+model\b|\btracker\b/i,                  'xlsx'],
  [/\bpitch\s+deck\b/i,                                              'pptx'],
];

// Explicit creation intent is required — bare keyword matches meant casual
// phrases ("say hello in one word", "the report said...") auto-generated
// files on normal chat messages. "turn"/"save" cover conversions such as
// "turn this into a document", which name no creation verb.
const CREATE_INTENT = /\b(create|generate|make|build|write|produce|export|download|draft|prepare|convert|turn|save|give\s+me|i\s+(?:need|want))\b/i;

function detectDocumentFormat(message) {
  const text = String(message || '');
  if (!CREATE_INTENT.test(text)) return null;
  for (const [pattern, fmt] of FORMAT_TRIGGERS) {
    if (pattern.test(text)) return fmt;
  }
  return null;
}

// Strip the model's conversational wrapper so the generated document
// contains only the substantive content, not "Sure! Here's the PDF…".
function cleanDocumentContent(text) {
  let t = String(text || '');
  // Drop a leading chatty preamble line ending in a colon
  t = t.replace(/^\s*(sure|certainly|absolutely|of course|okay|ok|here(?:'s| is)|i'?ll?|i will|i have|below is|as requested)[^\n]{0,160}:\s*\n+/i, '');
  // Drop a leading markdown horizontal rule the model adds after the preamble
  t = t.replace(/^\s*(-{3,}|\*{3,}|_{3,})\s*\n+/, '');
  // Drop a trailing "Let me know if…" style sign-off
  t = t.replace(/\n+\s*(let me know|feel free|i hope this|would you like|do you want)[^\n]*$/i, '');
  return t.trim() || text;
}

const INSTRUCTION_VERB = /\b(?:turn|convert|export|save|format|create|generate|make|write|draft|prepare|produce|give\s+me)\b/i;

function isDocumentInstruction(line) {
  const value = String(line || '').trim();
  if (!value || value.length > 240) return false;
  return INSTRUCTION_VERB.test(value) && detectDocumentFormat(value) !== null;
}

const MIN_PASTED_CONTENT = 1200;
const MIN_STRIPPED_BODY = 200;

// "Turn this into a document" means convert the pasted text itself. A body
// left after removing the instruction line wins once it is substantial;
// "write a report about X\nFocus on cost" still uses the model's reply.
function pickDocumentContent(message, response) {
  const text = String(message || '');
  const lines = text.split('\n');
  let from = 0;
  let to = lines.length;
  let stripped = false;
  if (lines.length > 1) {
    if (isDocumentInstruction(lines[0])) { from = 1; stripped = true; }
    else if (isDocumentInstruction(lines[to - 1])) { to -= 1; stripped = true; }
  }
  const body = lines.slice(from, to).join('\n').trim();
  if (body.length >= (stripped ? MIN_STRIPPED_BODY : MIN_PASTED_CONTENT)) return body;
  return cleanDocumentContent(response || text);
}

export { detectDocumentFormat, cleanDocumentContent, isDocumentInstruction, pickDocumentContent };

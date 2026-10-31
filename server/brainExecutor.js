/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Applies plan steps to an in-memory project file set.
 *
 * There is deliberately no filesystem import here. Generated content only ever
 * lives in a map that the execution adapters push into an isolated sandbox, so
 * a brain run cannot write to the ZEARN host, the repo or a preview directory.
 * Admission uses the same validator as the E2B adapter, so a file rejected for
 * the sandbox is rejected here too — one rule, two enforcement points.
 */

import { validateProjectRuntimeFiles } from './e2bProjectRuntime.js';
import { parseJsonObject } from './brainJson.js';

const MAX_CONTEXT_FILES = 12;
const MAX_CONTEXT_BYTES = 24_000;

const WRITER_SYSTEM = [
  'You are ZEARN\'s build writer. Reply with a JSON object and nothing else.',
  'Schema: {"files": [{"path": string, "content": string}], "notes": string}.',
  'Return complete file contents, not diffs or placeholders. Never emit secrets, API keys, tokens or passwords.',
  'Never leave a "TODO" or an unimplemented stub where the goal requires working behaviour.',
].join(' ');

export function toFileList(files) {
  const entries = files instanceof Map ? [...files.values()] : Array.from(files ?? []);
  return entries.map(file => ({ path: String(file.path), content: typeof file.content === 'string' ? file.content : String(file.content ?? '') }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

export function toFileMap(files) {
  const map = new Map();
  for (const file of toFileList(files)) map.set(file.path, file);
  return map;
}

function contextFor(files, paths) {
  const wanted = toFileList(files).filter(file => !paths?.length || paths.includes(file.path));
  const list = wanted.length ? wanted : toFileList(files);
  let budget = MAX_CONTEXT_BYTES;
  const blocks = [];
  for (const file of list.slice(0, MAX_CONTEXT_FILES)) {
    if (budget <= 0) break;
    const content = file.content.slice(0, budget);
    budget -= content.length;
    blocks.push(`--- ${file.path} ---\n${content}`);
  }
  return blocks.join('\n') || '(no files yet)';
}

function extractFiles(value) {
  if (!Array.isArray(value?.files)) {
    return { ok: false, error: 'the writer reply had no "files" array' };
  }
  if (!value.files.length) {
    return { ok: false, error: 'the writer reply produced zero files, so nothing was changed' };
  }
  const candidate = value.files.map(file => ({
    path: String(file?.path ?? '').trim(),
    content: typeof file?.content === 'string' ? file.content : '',
  }));
  if (candidate.some(file => !file.path)) return { ok: false, error: 'the writer reply had a file without a path' };
  return { ok: true, files: candidate, notes: String(value.notes ?? '').slice(0, 1000) };
}

export function createBrainExecutor({ callModel } = {}) {
  if (typeof callModel !== 'function') throw new TypeError('The brain executor needs a model call function.');

  /**
   * Validate a candidate file set with the sandbox rules. Returns the normalised
   * list, or the exact reason it was refused.
   */
  function admit(files) {
    try {
      return { ok: true, files: validateProjectRuntimeFiles(toFileList(files)) };
    } catch (error) {
      return { ok: false, reason: String(error?.message || error).slice(0, 500) };
    }
  }

  async function writeFiles({ goal, step, files, evidence = '', signal, extra = '' }) {
    const prompt = [
      `Goal:\n${String(goal).slice(0, 4000)}`,
      `Step (${step.action}): ${step.intent}`,
      step.paths?.length ? `Paths in scope: ${step.paths.join(', ')}` : 'Paths in scope: you choose the smallest set that satisfies the step.',
      `Current project:\n${contextFor(files, step.paths)}`,
      evidence ? `Real check output to fix:\n${String(evidence).slice(0, 6000)}` : '',
      extra ? `Additional instruction:\n${String(extra).slice(0, 1500)}` : '',
      'Return the JSON now.',
    ].filter(Boolean).join('\n\n');

    let raw;
    try {
      raw = await callModel({ messages: [{ role: 'system', content: WRITER_SYSTEM }, { role: 'user', content: prompt }], signal, purpose: 'brain-write' });
    } catch (error) {
      return { ok: false, reason: `the model call failed: ${String(error?.message || error).slice(0, 300)}` };
    }
    const parsed = parseJsonObject(raw);
    if (!parsed.ok) return { ok: false, reason: parsed.error };
    const extracted = extractFiles(parsed.value);
    if (!extracted.ok) return { ok: false, reason: extracted.error };

    const next = new Map(files);
    for (const file of extracted.files) next.set(file.path, file);
    const admitted = admit(next);
    if (!admitted.ok) {
      return { ok: false, reason: `the sandbox would refuse these files, so nothing was written: ${admitted.reason}`, refusedPaths: extracted.files.map(file => file.path) };
    }
    const written = new Set(extracted.files.map(file => file.path));
    const unexpected = step.paths?.length ? [...written].filter(path => !step.paths.includes(path)) : [];
    return {
      ok: true,
      files: toFileMap(admitted.files),
      changed: [...written].sort(),
      unexpectedPaths: unexpected,
      notes: extracted.notes,
    };
  }

  function inspect({ step, files }) {
    const list = toFileList(files);
    const scoped = step.paths?.length ? list.filter(file => step.paths.includes(file.path)) : list;
    return {
      ok: true,
      files,
      changed: [],
      findings: scoped.length
        ? `${scoped.length} file(s) in scope: ${scoped.map(file => `${file.path} (${file.content.length} chars)`).join(', ')}`
        : 'The workspace is empty; nothing exists yet.',
      unexpectedPaths: step.paths?.length ? step.paths.filter(path => !scoped.some(file => file.path === path)) : [],
    };
  }

  async function applyStep({ goal, plan, step, files, evidence = '', signal }) {
    if (step.action === 'check') return { ok: true, skipped: true, files, changed: [], reason: 'Checks are executed by the sandbox runtime, not the writer.' };
    if (step.action === 'inspect') return { ...inspect({ step, files }), plan };
    return writeFiles({ goal, step, files, evidence, signal });
  }

  return Object.freeze({ applyStep, writeFiles, inspect, admit, toFileList, toFileMap });
}

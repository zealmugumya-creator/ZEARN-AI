/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/** Structure-aware knowledge extraction, token chunking, and stable provenance. */
import { createHash } from 'node:crypto';

const hash = value => createHash('sha256').update(String(value)).digest('hex');
const textOf = row => typeof row === 'string' ? row : row?.fact ?? row?.content ?? row?.text ?? row?.statement;
const NON_KNOWLEDGE_KEYS = new Set(['title', 'name', 'category', 'confidence', 'description', 'version', 'metadata', 'status', 'created', 'updated', 'created_at', 'updated_at', 'personality', 'learning_drive']);

/** Validate and flatten supported JSON shapes while retaining their key path. */
export function extractKnowledgeRecords(parsed, filename = 'knowledge.json') {
  const records = [];
  const issues = [];
  const walk = (value, path = [], inheritedTitle = '', inheritedCategory = '') => {
    if (typeof value === 'string') {
      const clean = value.replace(/\s+/g, ' ').trim();
      const sectionPath = path.join('.') || '$';
      if (clean.length >= 20 && clean.length <= 20000) records.push({ fact: clean, sectionPath, title: inheritedTitle || filename, category: inheritedCategory, confidence: 0.75 });
      else if (clean) issues.push({ path: sectionPath, reason: clean.length < 20 ? 'text shorter than 20 characters' : 'text exceeds 20000 characters' });
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, [...path, String(index)], inheritedTitle, inheritedCategory));
      return;
    }
    if (!value || typeof value !== 'object') return;
    const fact = textOf(value);
    if (typeof fact === 'string') {
      const sectionPath = path.join('.') || '$';
      const clean = fact.replace(/\s+/g, ' ').trim();
      if (clean.length < 20) issues.push({ path: sectionPath, reason: 'text shorter than 20 characters' });
      else if (clean.length > 20000) issues.push({ path: sectionPath, reason: 'text exceeds 20000 characters' });
      else records.push({ fact: clean, sectionPath, title: String(value.title || value.name || inheritedTitle || filename).slice(0, 200), category: String(value.category || inheritedCategory || '').slice(0, 80), confidence: Number.isFinite(Number(value.confidence)) ? Math.max(0, Math.min(1, Number(value.confidence))) : 0.75 });
      return;
    }
    for (const [key, child] of Object.entries(value)) {
      if (NON_KNOWLEDGE_KEYS.has(key.toLowerCase())) continue;
      if (typeof child === 'string') {
        const clean = child.replace(/\s+/g, ' ').trim();
        if (clean.length >= 20) records.push({ fact: clean, sectionPath: [...path, key].join('.'), title: inheritedTitle || key, category: inheritedCategory, confidence: 0.75 });
        else if (clean) issues.push({ path: [...path, key].join('.'), reason: 'text shorter than 20 characters' });
      } else walk(child, [...path, key], value.title || value.name || inheritedTitle || key, value.category || inheritedCategory);
    }
  };
  const root = Array.isArray(parsed) ? parsed : parsed && typeof parsed === 'object' ? parsed : null;
  if (!root) return { records, issues: [{ path: '$', reason: 'root must be an object or array' }] };
  walk(root, [], typeof parsed?.title === 'string' ? parsed.title : typeof parsed?.category === 'string' ? parsed.category : '', typeof parsed?.category === 'string' ? parsed.category : '');
  if (!records.length && !issues.length) issues.push({ path: '$', reason: 'no supported knowledge text fields found' });
  return { records, issues };
}

function splitWords(text, maxTokens) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  const size = Math.max(32, Math.floor(maxTokens * 1.25));
  const overlap = Math.min(24, Math.floor(size * 0.08));
  const parts = [];
  for (let start = 0; start < words.length;) {
    const end = Math.min(words.length, start + size);
    parts.push(words.slice(start, end).join(' '));
    if (end === words.length) break;
    start = end - overlap;
  }
  return parts;
}

/** Deterministic chunk IDs remain stable when unrelated parts of a file change. */
export function buildKnowledgeChunks(records, { sourceFile, sourceHash, maxTokens = 400 } = {}) {
  const chunks = [];
  for (const record of records || []) {
    const pieces = splitWords(record.fact, maxTokens);
    pieces.forEach((fact, index) => {
      const sectionPath = pieces.length > 1 ? `${record.sectionPath}#${index + 1}` : record.sectionPath;
      const chunkId = hash(`${sourceFile}\0${sectionPath}\0${fact}`).slice(0, 40);
      chunks.push({ chunkId, fact, sourceFile, sourceHash, sectionPath, title: record.title, category: record.category || 'general', confidence: record.confidence, chunkIndex: index, chunkCount: pieces.length });
    });
  }
  return chunks;
}

/** Expand identifiers to searchable forms (camelCase, snake_case, filenames, numbers). */
export function expandKnowledgeQuery(query) {
  const raw = String(query || '');
  const pieces = raw.match(/[A-Za-z][A-Za-z0-9]*(?:[_./:-][A-Za-z0-9]+)*|\d+(?:\.\d+)?/g) || [];
  const expanded = new Set();
  for (const part of pieces) {
    const lower = part.toLowerCase();
    expanded.add(lower);
    for (const segment of part.split(/[_./:-]+/).filter(Boolean)) {
      expanded.add(segment.toLowerCase());
      segment.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/\s+/).forEach(token => expanded.add(token.toLowerCase()));
      segment.split(/(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])|(?<=\D)(?=\d)|(?<=\d)(?=\D)/).filter(Boolean).forEach(token => expanded.add(token.toLowerCase()));
    }
  }
  return [...expanded].filter(token => token.length >= 1).slice(0, 24);
}

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Model replies often wrap JSON in prose or fences. These helpers recover the
 * first complete object without inventing structure; a failure is returned as
 * null so callers can report it instead of guessing.
 */

export function stripFence(text) {
  const trimmed = String(text ?? '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return (fenced ? fenced[1] : trimmed).trim();
}

export function firstJsonObject(text) {
  const source = String(text ?? '');
  const start = source.indexOf('{');
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < source.length; index++) {
    const character = source[index];
    if (escaped) { escaped = false; continue; }
    if (character === '\\') { escaped = true; continue; }
    if (character === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (character === '{') depth += 1;
    if (character === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  return null;
}

export function parseJsonObject(raw) {
  const text = stripFence(typeof raw === 'string' ? raw : String(raw?.text ?? ''));
  const json = firstJsonObject(text);
  if (!json) return { ok: false, error: 'the reply contained no JSON object', text };
  try {
    return { ok: true, value: JSON.parse(json), text };
  } catch (error) {
    return { ok: false, error: `the reply was not valid JSON: ${error.message}`, text };
  }
}

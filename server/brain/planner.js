/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN brain: planner. The plan is structured, validated JSON — never prose — so it can be replayed,
 * audited and refused when unsafe. If the model returns garbage we fall back to a deterministic plan
 * derived from what is actually in the project, and we say so.
 */
import { TOOL_NAMES, validateStepArguments } from './tools.js';

export const PLANNER_PROMPT = ({ task, listing, hints, maxSteps }) => `You are the planning module of an autonomous software engineer.
Return ONLY a JSON array (no prose, no code fences). Each element: {"description": string, "tool": one of ${JSON.stringify(TOOL_NAMES)}, "arguments": object}.
Rules:
1. Begin by reading the files relevant to the task. Never assume file contents.
2. Make targeted edits. Do not rewrite files you did not need to change.
3. Never use placeholder endpoints (example.com), never hardcode secrets.
4. End with real verification commands (install if needed, then build and/or test).
5. At most ${maxSteps} steps.
${hints.length ? `\nLessons from similar earlier runs:\n- ${hints.join('\n- ')}\n` : ''}
Project files:
${listing || '(empty project)'}

Task: ${task}`;

/** Pull the first balanced JSON array out of a model reply (handles fences and surrounding prose). */
export function extractJsonArray(raw) {
  const text = String(raw ?? '');
  for (let start = text.indexOf('['); start !== -1; start = text.indexOf('[', start + 1)) {
    let depth = 0, inString = false, escaped = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === '[') depth++;
      else if (ch === ']' && --depth === 0) {
        try {
          const parsed = JSON.parse(text.slice(start, i + 1));
          if (Array.isArray(parsed)) return parsed;
        } catch { /* try the next '[' */ }
        break;
      }
    }
  }
  return null;
}

/** Validate every step; invalid steps are dropped and reported, never silently executed. */
export function parsePlan(raw, { maxSteps = 20 } = {}) {
  const arr = extractJsonArray(raw);
  if (!arr) return { steps: [], rejected: [{ reason: 'No JSON array found in model output.' }] };
  const steps = [], rejected = [];
  for (const [i, item] of arr.slice(0, maxSteps).entries()) {
    try {
      if (!item || typeof item !== 'object') throw new Error('Step is not an object.');
      if (!TOOL_NAMES.includes(item.tool)) throw new Error(`Unknown tool: ${item.tool}`);
      steps.push({
        id: steps.length,
        description: String(item.description || item.tool).slice(0, 300),
        tool: item.tool,
        arguments: validateStepArguments(item.tool, item.arguments),
        status: 'pending',
      });
    } catch (e) { rejected.push({ index: i, reason: e.message }); }
  }
  if (arr.length > maxSteps) rejected.push({ reason: `Plan truncated to ${maxSteps} steps.` });
  return { steps, rejected };
}

/** Deterministic plan from the real file listing. Used when the model gives nothing usable. */
export function fallbackPlan(listing = []) {
  const has = name => listing.some(f => f === name || f.endsWith(`/${name}`));
  const step = (description, tool, args) => ({ description, tool, arguments: validateStepArguments(tool, args), status: 'pending' });
  const steps = [step('Inspect project tree', 'list_files', { path: '.' })];
  if (has('package.json')) {
    steps.push(step('Read package manifest', 'read_file', { path: 'package.json' }));
    steps.push(step('Install dependencies', 'run_command', { command: 'npm install --no-audit --no-fund', timeout_s: 300 }));
    steps.push(step('Run build', 'run_command', { command: 'npm run build --if-present', timeout_s: 300 }));
    steps.push(step('Run tests', 'run_command', { command: 'npm test --if-present', timeout_s: 300 }));
  } else if (has('pyproject.toml') || has('requirements.txt') || listing.some(f => f.endsWith('.py'))) {
    steps.push(step('Run tests', 'run_command', { command: 'python -m pytest -q', timeout_s: 300 }));
  }
  return steps.map((s, id) => ({ ...s, id }));
}

export function createPlanner({ llmCall, maxSteps = 20 }) {
  return {
    async plan({ task, listing, hints = [] }) {
      try {
        const raw = await llmCall(PLANNER_PROMPT({ task, listing: listing.join('\n'), hints, maxSteps }), { purpose: 'plan' });
        const { steps, rejected } = parsePlan(raw, { maxSteps });
        if (steps.length) return { steps, rejected, source: 'model' };
        return { steps: fallbackPlan(listing), rejected, source: 'fallback', reason: 'model plan was empty or invalid' };
      } catch (error) {
        return { steps: fallbackPlan(listing), rejected: [], source: 'fallback', reason: `model unavailable: ${error.message}` };
      }
    },
  };
}

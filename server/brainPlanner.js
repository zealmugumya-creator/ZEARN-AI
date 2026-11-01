/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Turns a goal into an ordered, validated plan.
 *
 * The rule that matters: a plan that cannot be understood is reported, not
 * worked around. The supplied reference package quietly fell back to running
 * `npm install` whenever the model answer was unparseable; ZEARN returns
 * `{ ok: false, reason }` instead, because a hidden fallback is how an agent
 * ends up doing something nobody asked for.
 */

import { BRAIN_LIMITS } from './brainState.js';
import { APPROVED_CHECK_COMMANDS } from './brainRuntime.js';
import { parseJsonObject } from './brainJson.js';

export const PLANNER_ACTIONS = Object.freeze(['inspect', 'write', 'modify', 'check']);

const PLANNER_SYSTEM = [
  'You are ZEARN\'s build planner. Reply with a JSON object and nothing else.',
  'Schema: {"title": string, "rationale": string, "steps": [{"id": string, "action": "inspect|write|modify|check", "intent": string, "paths": string[], "check": string|null}]}.',
  `Allowed checks: ${APPROVED_CHECK_COMMANDS.join(', ')}.`,
  'Include at least one check step that runs a real test or build, because ZEARN only claims success from evidence.',
  'Never invent credentials, never plan commands outside the allowed list, never claim a step already ran.',
].join(' ');

function cleanStringList(value, limit) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) return null;
  const list = value.map(item => String(item ?? '').trim()).filter(Boolean).slice(0, limit);
  return list;
}

export function validatePlan(candidate, { maxSteps = BRAIN_LIMITS.maxPlanSteps } = {}) {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return { ok: false, error: 'The plan must be a JSON object.' };
  }
  if (!Array.isArray(candidate.steps) || !candidate.steps.length) {
    return { ok: false, error: 'The plan needs at least one step.' };
  }
  if (candidate.steps.length > maxSteps) {
    return { ok: false, error: `The plan has ${candidate.steps.length} steps; the limit is ${maxSteps}.` };
  }
  const seen = new Set();
  const steps = [];
  for (let index = 0; index < candidate.steps.length; index++) {
    const raw = candidate.steps[index];
    if (!raw || typeof raw !== 'object') return { ok: false, error: `Step ${index + 1} is not an object.` };
    const action = String(raw.action ?? '').trim().toLowerCase();
    if (!PLANNER_ACTIONS.includes(action)) {
      return { ok: false, error: `Step ${index + 1} action "${String(raw.action ?? '')}" is not one of ${PLANNER_ACTIONS.join(', ')}.` };
    }
    const intent = String(raw.intent ?? '').trim();
    if (!intent || intent.length > 600) return { ok: false, error: `Step ${index + 1} needs an intent of 1-600 characters.` };
    const id = String(raw.id ?? `step-${index + 1}`).trim().slice(0, 40) || `step-${index + 1}`;
    if (seen.has(id)) return { ok: false, error: `Step id "${id}" is used more than once.` };
    seen.add(id);
    const paths = cleanStringList(raw.paths, 40);
    if (paths === null) return { ok: false, error: `Step "${id}" paths must be an array of strings.` };
    let check = null;
    if (raw.check !== null && raw.check !== undefined && String(raw.check).trim()) {
      const wanted = String(raw.check).trim();
      if (!APPROVED_CHECK_COMMANDS.includes(wanted)) {
        return { ok: false, error: `Step "${id}" asks for "${wanted}", which is outside the approved check list.` };
      }
      check = wanted;
    }
    if (action === 'check' && !check) {
      return { ok: false, error: `Step "${id}" is a check but names no approved command.` };
    }
    steps.push({ id, action, intent, paths, check });
  }
  if (!steps.some(step => step.check)) {
    return { ok: false, error: 'The plan has no check step, so ZEARN could not verify any outcome. Add a test or build step.' };
  }
  return {
    ok: true,
    plan: {
      title: String(candidate.title ?? 'Build plan').trim().slice(0, 200) || 'Build plan',
      rationale: String(candidate.rationale ?? '').trim().slice(0, 2000),
      steps,
    },
  };
}

export function createBrainPlanner({ callModel, limits = {}, logger = console } = {}) {
  if (typeof callModel !== 'function') throw new TypeError('The brain planner needs a model call function.');
  const maxSteps = Number(limits.maxPlanSteps) || BRAIN_LIMITS.maxPlanSteps;

  async function attempt(messages, signal) {
    let raw;
    try {
      raw = await callModel({ messages, signal, purpose: 'brain-plan' });
    } catch (error) {
      return { ok: false, error: `the model call failed: ${String(error?.message || error).slice(0, 300)}`, text: '' };
    }
    const parsed = parseJsonObject(raw);
    if (!parsed.ok) return { ok: false, error: parsed.error, text: parsed.text };
    const validated = validatePlan(parsed.value, { maxSteps });
    if (!validated.ok) return { ok: false, error: validated.error, text: parsed.text };
    return { ok: true, plan: validated.plan, text: parsed.text };
  }

  async function plan({ goal, files = [], context = '', signal } = {}) {
    if (typeof goal !== 'string' || !goal.trim()) return { ok: false, reason: 'A goal is required before planning.' };
    const listing = files.slice(0, 60).map(file => `- ${file.path}`).join('\n') || '- (empty workspace)';
    const base = [
      { role: 'system', content: PLANNER_SYSTEM },
      { role: 'user', content: `Goal:\n${goal.trim().slice(0, 6000)}\n\nCurrent project files:\n${listing}${context ? `\n\nAdditional context:\n${String(context).slice(0, 4000)}` : ''}\n\nReturn the plan JSON now.` },
    ];

    let result = await attempt(base, signal);
    const attempts = [{ source: 'model', ok: result.ok, error: result.error ?? null }];
    if (!result.ok) {
      logger.warn('[Brain] planner reply rejected, asking once for a corrected plan:', result.error);
      const repaired = [...base, { role: 'assistant', content: String(result.text || '').slice(0, 4000) }, {
        role: 'user',
        content: `That plan was rejected: ${result.error}\nReturn a corrected plan JSON that satisfies the schema. Reply with JSON only.`,
      }];
      result = await attempt(repaired, signal);
      attempts.push({ source: 'model-repair', ok: result.ok, error: result.error ?? null });
    }
    if (!result.ok) {
      return {
        ok: false,
        reason: `No usable plan after ${attempts.length} model attempt(s): ${result.error}. ZEARN did not run anything instead, and did not substitute a fallback command.`,
        attempts,
      };
    }
    return { ok: true, plan: result.plan, source: attempts.at(-1).source, attempts };
  }

  return Object.freeze({ plan, validate: candidate => validatePlan(candidate, { maxSteps }) });
}

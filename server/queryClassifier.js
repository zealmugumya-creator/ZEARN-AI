/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — deterministic query signals.
 * Extracted from the multi-agent orchestrator so the router can reuse the same
 * rules without importing the agents (and their providers) on every request.
 */

/**
 * @param {string} query
 * @param {{defaults?: boolean}} options defaults=true keeps the orchestrator's
 *   behaviour (memory task, coder+researcher fallback). The router passes
 *   defaults=false so "no signal" stays null instead of becoming a guess.
 */
export function classifyQuery(query, { defaults = true } = {}) {
  const q = String(query || '').toLowerCase();
  const tasks = [];

  if (defaults) tasks.push('memory');

  if (/code|write|build|create|implement|function|class|script|program|develop|fix|debug|refactor|api|endpoint|component|app|website|bot|cli|tool/i.test(q))
    tasks.push('coder');

  if (/design|architect|system|schema|database|structure|scale|microservice|infrastructure|deploy|docker|kubernetes|pipeline|workflow|diagram|plan/i.test(q))
    tasks.push('architect');

  if (/secur|hack|vuln|exploit|pentest|audit|safe|protect|owasp|inject|xss|csrf|auth|jwt|encrypt|password|token/i.test(q))
    tasks.push('security');

  if (/latest|recent|2024|2025|news|trend|learn|research|paper|discover|what is|explain|how does|why|best practice/i.test(q))
    tasks.push('researcher');

  if (defaults && (query.length > 100 || tasks.length >= 3)) tasks.push('critic');

  if (defaults && tasks.filter(t => t !== 'memory').length === 0) {
    tasks.push('coder', 'researcher');
  }

  return [...new Set(tasks)];
}

/**
 * Collapse orchestrator tasks to the single specialist the chat route can run.
 * Specialist order matters: a security signal wins, then architecture, then
 * implementation, then research. Returns null when nothing is specific enough.
 */
export function intentFromTasks(tasks = []) {
  const set = new Set(tasks);
  if (set.has('security')) return 'security';
  if (set.has('architect')) return 'architect';
  if (set.has('coder')) return 'coder';
  if (set.has('researcher')) return 'researcher';
  return null;
}

export function intentForQuery(query) {
  return intentFromTasks(classifyQuery(query, { defaults: false }));
}

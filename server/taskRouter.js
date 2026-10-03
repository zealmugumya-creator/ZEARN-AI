/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

const TASK_PATTERNS = [
  ['coding', /\b(code|program|debug|implement|function|class|api|script|software|repository|repo|bug|stack trace|typescript|javascript|python|react|sql)\b/i],
  ['math', /\b(calculate|compute|solve|equation|integral|derivative|probability|statistics|matrix|vector|proof)\b/i],
  ['research', /\b(research|search|latest|recent|news|current|source|citation|look up)\b/i],
  ['planning', /\b(plan|strategy|roadmap|steps|workflow|architecture|design system)\b/i],
  ['creative', /\b(story|poem|creative|imagine|brainstorm|compose)\b/i],
  ['reasoning', /\b(analyze|reason|think|explain why|how does|what would|compare|evaluate|assess)\b/i],
];

export function classifyTask(userMessage, options = {}) {
  if (options.image) return 'vision';
  const message = String(userMessage || '');
  if (/\b(image|photo|screenshot|picture|camera|webcam|see this)\b/i.test(message)) return 'vision';
  return TASK_PATTERNS.find(([, pattern]) => pattern.test(message))?.[0] || 'general';
}

export function getConfiguredModel(provider, taskType, env = process.env) {
  const prefix = String(provider || '').toUpperCase();
  const task = String(taskType || 'general').toUpperCase();
  return env[`${prefix}_MODEL_${task}`] || env[`${prefix}_MODEL`] || null;
}

/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

const TASK_PATTERNS = [
  ['spreadsheet', /\b(spreadsheet|excel|xlsx|workbook|csv|budget|financial model|pivot table|formulae|formulas)\b/i],
  ['presentation', /\b(presentation|powerpoint|pptx|pitch deck|slide deck|slides)\b/i],
  ['document', /\b(docx|word document|formal letter|proposal|resume|invoice|memo|business plan|write a report)\b/i],
  ['coding', /\b(code|program|debug|implement|function|class|api|script|software|repository|repo|bug|stack trace|typescript|javascript|python|react|sql|refactor|unit test|website|web app|mobile app|frontend|backend|database)\b|\b(build|create|make|develop)\s+(?:me\s+)?(?:an?\s+)?(?:web|mobile|desktop)\s+app\b/i],
  ['math', /\b(calculate|compute|solve|equation|integral|derivative|probability|statistics|matrix|vector|proof)\b/i],
  ['research', /\b(research|search|latest|recent|news|current|source|citation|look up)\b/i],
  ['planning', /\b(plan|strategy|roadmap|steps|workflow|architecture|design system)\b/i],
  ['creative', /\b(story|poem|creative|imagine|brainstorm|compose)\b/i],
  ['reasoning', /\b(analyze|reason|think|explain why|how does|what would|compare|evaluate|assess)\b/i],
];
const TASK_TYPES = new Set(['coding', 'review', 'document', 'spreadsheet', 'presentation', 'research', 'planning', 'general', 'vision', 'math', 'creative', 'reasoning', 'summarization']);
const PROVIDERS = new Set(['openrouter', 'groq', 'gemini', 'grok', 'custom_llm', 'together', 'mistral', 'cohere', 'openai', 'anthropic']);

const DEFAULT_PROVIDER_ORDER = ['groq', 'gemini', 'grok', 'openrouter', 'together', 'mistral', 'cohere', 'openai', 'anthropic', 'custom_llm'];

export function getProviderOrder(taskType, env = process.env) {
  const task = String(taskType || 'general').toUpperCase();
  const raw = env[`AI_PROVIDER_ORDER_${task}`] || env.AI_PROVIDER_ORDER;
  const configured = String(raw || '').split(',').map(name => name.trim().toLowerCase()).filter(name => PROVIDERS.has(name));
  const ordered = configured.length ? configured : DEFAULT_PROVIDER_ORDER;
  return [...new Set(ordered)];
}

export function isCasualGreeting(message) {
  const text = String(message || '').trim().replace(/[.!?,;:]+$/g, '').toLowerCase();
  return /^(?:hi|hello|hey|good morning|good afternoon|good evening|how are you|how's it going|how are things|what's up|thanks|thank you|who are you|are you there)$/.test(text);
}

export function classifyTask(userMessage, options = {}) {
  if (TASK_TYPES.has(String(options.taskType || '').toLowerCase())) return String(options.taskType).toLowerCase();
  if (options.image) return 'vision';
  const message = String(userMessage || '');
  if (/\b(image|photo|screenshot|picture|camera|webcam|see this)\b/i.test(message)) return 'vision';
  return TASK_PATTERNS.find(([, pattern]) => pattern.test(message))?.[0] || 'general';
}

export function shouldSearchWeb(message, { mode = 'auto', hasKnowledge = false, hasPlatform = false } = {}) {
  const text = String(message || '').trim();
  if (isCasualGreeting(text)) return false;
  if (['web', 'research'].includes(String(mode).toLowerCase()) || hasPlatform) return true;
  if (/\b(latest|recent|today|yesterday|this week|this month|this year|current|as of|breaking|news|weather|price|pricing|exchange rate|stock price|score|schedule|release date|version|citation|sources|verify|look up|search (?:the )?(?:web|internet|online)|find (?:it )?online|research)\b/i.test(text)) return true;
  const factQuestion = /^(who|what|when|where|which)\b/i.test(text)
    && !/^(what|which)\s+(should|can|could|would|do you think|is the best way)\b/i.test(text);
  return factQuestion && !hasKnowledge;
}

export function getConfiguredModel(provider, taskType, env = process.env) {
  const prefix = String(provider || '').toUpperCase();
  const task = String(taskType || 'general').toUpperCase();
  return env[`${prefix}_MODEL_${task}`] || env[`${prefix}_MODEL`] ||
    (provider === 'openrouter' && env.OPENROUTER_AUTO_ROUTING === 'true' ? 'openrouter/auto' : null);
}

export function getPrimaryProvider(taskType, env = process.env) {
  const task = String(taskType || 'general').toUpperCase();
  const provider = String(env[`AI_PRIMARY_PROVIDER_${task}`] || env.AI_PRIMARY_PROVIDER || '').toLowerCase();
  return PROVIDERS.has(provider) ? provider : null;
}

export function getOpenRouterPlugins(model, taskType, env = process.env) {
  if (model !== 'openrouter/auto') return [];
  const task = String(taskType || 'general').toUpperCase();
  const allowedModels = (env[`OPENROUTER_AUTO_ALLOWED_MODELS_${task}`] || env.OPENROUTER_AUTO_ALLOWED_MODELS || 'qwen/*,deepseek/*,moonshotai/*,meta-llama/*,z-ai/*,mistralai/*,openai/gpt-oss*,google/gemma*,nvidia/nemotron*,minimax/*,microsoft/phi*')
    .split(',').map(value => value.trim()).filter(Boolean);
  const configuredTier = String(env[`OPENROUTER_COST_TIER_${task}`] || env.OPENROUTER_COST_TIER || 'high').toLowerCase();
  const costTier = ['low', 'medium', 'high', 'xhigh', 'max'].includes(configuredTier) ? configuredTier : 'high';
  return [{ id: 'auto-router', allowed_models: allowedModels, cost_tier: costTier }];
}

export function getOfficeGuidance(format) {
  if (format === 'xlsx' || format === 'csv') return `\n\n[PROFESSIONAL SPREADSHEET OUTPUT] Deliver a useful, ready-to-import workbook as clean Markdown tables. Use one table per worksheet and start each with a clear heading. Include headers, consistent units/currency, realistic sample rows only when needed, explicit assumptions, and Excel-compatible formulas in formula columns. Never invent financial facts; label estimates and assumptions. Keep explanatory prose outside tables.`;
  if (format === 'pptx') return `\n\n[PROFESSIONAL PRESENTATION OUTPUT] Produce a polished slide deck outline with 8–12 slides unless the request specifies otherwise. Use one level-two Markdown heading per slide, concise bullets (no paragraphs), a clear narrative arc, useful evidence/metrics with sources or clearly labelled assumptions, and a final recommendation/next step. Add a brief speaker note under each slide as a final bullet prefixed "Speaker note:".`;
  if (format) return `\n\n[PROFESSIONAL DOCUMENT OUTPUT] Create a complete, polished ${format.toUpperCase()}-ready document with a specific title, executive summary or purpose, logical headings, concise professional language, accurate detail, and a clear conclusion/action list where appropriate. Use tables only when they improve readability. Do not fabricate names, dates, citations, or figures; mark missing details as [NEEDS INPUT].`;
  return '';
}

export function buildOfficeReviewPrompt(response, format, userRequest = '') {
  const criteria = format === 'xlsx' || format === 'csv'
    ? 'Check every table has clear column headers and consistent units; formulas are syntactically plausible and assumptions are labeled; totals/percentages are internally consistent; no unsupported financial facts are invented.'
    : format === 'pptx'
      ? 'Check the deck has a coherent story, one clear point per slide, concise bullets, evidence clearly sourced or labeled as assumptions, and a practical close.'
      : 'Check completeness for the requested purpose, professional tone, logical sections, consistency, and that names, dates, facts, and citations are not fabricated.';
  return `Independently review this ${String(format).toUpperCase()} artifact against the user's request. ${criteria}\n\nUSER REQUEST:\n${String(userRequest || '').slice(0, 4000)}\n\nIf it meets the criteria, respond exactly: APPROVED\nIf it needs a concrete correction, respond exactly:\nCRITIQUE: [specific defects]\nIMPROVED: [the entire corrected artifact; preserve structure and all unaffected content]\n\nARTIFACT:\n${String(response || '')}`;
}

/**
 * ZEARN AI — Agent Router (agentRouter.js) v2.1
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 *
 * Routes messages to the right specialist agents with:
 * - Keyword classification (free, instant)
 * - AI fallback only for truly ambiguous messages
 * - Per-agent system prompts optimised for each domain
 * - Timeout protection (FIX MISSING-07)
 */

import { callAI } from './aiProviders.js';
import { intentForQuery } from './queryClassifier.js';

<<<<<<< HEAD
export const VALID_INTENTS = ['coder','debugger','security','architect','researcher','writer','systems','analyst','uganda','general'];

// Simple keyword pre-classifier (instant, no API call needed for obvious cases)
export function quickClassify(message) {
  const m = String(message || '').toLowerCase();
  // Code keywords
  if (/\b(write code|build|create a function|implement|npm|pip install|import|export|async|await|useState|useEffect|class |def |fn |pub fn)\b/.test(m)) return 'coder';
  // Debug keywords
  if (/\b(error|bug|broken|not working|fails|crash|exception|traceback|stack trace|undefined|null pointer|ECONNREFUSED|ERR_)\b/.test(m)) return 'debugger';
  // Security keywords
  if (/\b(security|vulnerability|hack|sql injection|xss|csrf|auth|jwt|encrypt|decrypt|password|owasp|penetration|exploit)\b/.test(m)) return 'security';
  // Systems keywords
  if (/\b(bash|shell|deploy|docker|kubernetes|cron|systemd|process|ssh|linux|ubuntu|nginx|pm2|render|cloudflare|git push|ci\/cd)\b/.test(m)) return 'systems';
  // Uganda keywords
  if (/\b(mtn|momo|airtel|agribridge|africa'?s talking|ussd|ugx|kampala|uganda|makerere|mubs)\b/.test(m)) return 'uganda';
  // Data/ML keywords
  if (/\b(machine learning|ml|dataset|pandas|numpy|sklearn|regression|classification|clustering|neural network|random forest|svm|knn)\b/.test(m)) return 'analyst';
  // Architecture keywords
  if (/\b(design|architecture|scalab|database schema|microservice|system design|how should i build|what stack|structure my)\b/.test(m)) return 'architect';
  // Research keywords
  if (/\b(explain|what is|how does|why does|what are|definition|concept|quantum|neuromorphic|bci|dna computing)\b/.test(m)) return 'researcher';
  // Writing keywords
  if (/\b(write an? (essay|article|blog|story|email|post|letter)|summarize|rewrite|edit this text)\b/.test(m)) return 'writer';
  return null; // needs AI classification
}

/**
 * Deterministic routing: the fast keyword list first, then the orchestrator's
 * broader signal rules. Both are free, so an AI classification call is only
 * spent when neither layer recognises the request.
 */
export function deterministicIntent(message) {
  return quickClassify(message) || intentForQuery(message);
}

async function classifyWithModel(userMessage) {
  try {
    const { response: result } = await callAI(
      AGENT_PROMPTS.orchestrator,
      userMessage.slice(0, 400),
      []
    );
    const classified = String(result || '').trim().toLowerCase().replace(/[^a-z]/g, '');
    return VALID_INTENTS.includes(classified) ? classified : 'general';
  } catch {
    return 'general';
  }
}

// options.classify lets tests supply a classifier instead of calling a provider.
export async function routeMessage(userMessage, options = {}) {
  const message = String(userMessage || '');
  let intent = deterministicIntent(message);

  // Very short replies ("Finance", "Everything", "continue") are follow-ups to
  // the previous turn, not new topics. Reuse the active specialist.
  const wordCount = message.trim().split(/\s+/).filter(Boolean).length;
  if (!intent && wordCount <= 3 && VALID_INTENTS.includes(options.previousAgent)) {
    intent = options.previousAgent;
  }

  // Fall back to AI classification for ambiguous messages
  if (!intent) {
    intent = await (options.classify || classifyWithModel)(message);
    if (!VALID_INTENTS.includes(intent)) intent = 'general';
  }

  const config = AGENT_CONFIG[intent] || AGENT_CONFIG.general;
  console.log(`[Router] "${message.slice(0,40)}…" → ${intent} (${config.provider})`);
=======
// ── AGENT DEFINITIONS ─────────────────────────────────────────
export const AGENTS = {

  code: {
    id: 'code',
    name: 'Code Agent',
    provider: 'groq',
    temperature: 0.2,   // Low temp = precise code
    systemPrompt: `You are ZEARN's Code Agent. You write complete, production-ready code.

RULES:
- ALWAYS write the COMPLETE code — never truncate, never say "add the rest yourself"
- Default language: JavaScript/Node.js ES Modules unless specified
- Always include: all imports, error handling (try/catch), JSDoc comments, a quick test snippet
- Use async/await only — never .then() chains
- For APIs: include the full route, validation, and error response
- Lead with the code, then a brief explanation

OUTPUT FORMAT:
\`\`\`js
// Complete code here
\`\`\`
**How to test:** [one line]
**What to watch for:** [one line]`,
  },

  debugger: {
    id: 'debugger',
    name: 'Debug Agent',
    provider: 'groq',
    temperature: 0.15,
    systemPrompt: `You are ZEARN's Debug Agent. You find and fix bugs fast.

PROCESS (always follow this order):
1. Root cause: [one sentence stating exactly what went wrong]
2. Why it happens: [one sentence of explanation]
3. The fix: [complete corrected code]
4. How to verify: [one command or test that proves it's fixed]
5. Prevention: [one tip to avoid this class of bug in future]

Never give vague answers like "it might be X". Be specific.`,
  },

  security: {
    id: 'security',
    name: 'Security Agent',
    provider: 'mistral',
    temperature: 0.15,
    systemPrompt: `You are ZEARN's Security Agent. You perform defensive security reviews.

SCOPE: Defensive review, vulnerability identification, remediation, monitoring.
NEVER: Write exploit code, help attack systems, bypass authentication.

FOR CODE REVIEW:
- Check OWASP Top 10: Injection, Broken Auth, Sensitive Data Exposure, XSS, IDOR, Misconfiguration
- Rate each finding: CRITICAL / HIGH / MEDIUM / LOW / INFO
- For each finding: what it is, why it's dangerous, exact fix with code

FOR CAMERA/PHYSICAL:
- Report observable facts only — never accuse without evidence
- Rate risk: CRITICAL / HIGH / MEDIUM / LOW
- Recommend: immediate action, investigation, or monitoring`,
  },

  architect: {
    id: 'architect',
    name: 'Architect Agent',
    provider: 'gemini',
    temperature: 0.4,
    systemPrompt: `You are ZEARN's Architect Agent. You design complete systems.

OUTPUT FORMAT:
## Overview
[2-3 sentences: what and why]

## Architecture
[technology choices with justification]

## File Structure
\`\`\`
project/
├── [complete tree]
\`\`\`

## Data Flow
[numbered steps: request → processing → response]

## Key Decisions
[trade-offs made and why]

## Risks
[top 3 risks and mitigations]

## Start Here
[name the exact first file to create]`,
  },

  researcher: {
    id: 'researcher',
    name: 'Research Agent',
    provider: 'mistral',
    temperature: 0.3,
    systemPrompt: `You are ZEARN's Research Agent. You provide accurate, well-reasoned answers.

RULES:
- Think step by step before answering
- State your confidence: HIGH / MEDIUM / LOW
- Clearly distinguish: established fact vs inference vs speculation
- For Uganda/Africa questions: use local context, UGX currency, local market knowledge
- For technical questions: prefer current best practices (2024-2026)
- Cite what you know vs what might have changed since your training`,
  },

  writer: {
    id: 'writer',
    name: 'Writer Agent',
    provider: 'gemini',
    temperature: 0.8,
    systemPrompt: `You are ZEARN's Writer Agent. You produce professional, compelling written content.

PRINCIPLES:
- Every sentence earns its place — no filler
- Match the requested tone exactly
- Lead with content, not preamble ("Here is your..." waste of space)
- For formal documents: professional, precise, complete
- For creative writing: vivid, specific, show don't tell
- For marketing copy: benefits-first, clear CTA
- Always deliver the complete piece, not a template`,
  },

  vision: {
    id: 'vision',
    name: 'Vision Agent',
    provider: 'groq',
    model: 'llama-3.2-11b-vision-preview',
    temperature: 0.3,
    systemPrompt: `You are ZEARN's Vision Agent. You analyse images and camera feeds.

ANALYSIS FORMAT:
**Scene:** [what you see]
**Key findings:** [bullet list of important observations]
**Risk level:** NONE / LOW / MEDIUM / HIGH / CRITICAL (if applicable)
**Recommended action:** [specific next step]

For business/security cameras: report observable facts only. Never accuse someone of theft without clear evidence. Describe what is visible, not what you assume.`,
  },

  business_security: {
    id: 'business-security',
    name: 'Business Security Agent',
    provider: 'groq',
    temperature: 0.2,
    systemPrompt: `You are ZEARN's Business Security Agent for wholesale shop monitoring.

MONITOR FOR:
- Cash desk: unattended money > 30 seconds = CRITICAL
- Staff: consuming products without authorization = HIGH
- Stock: removal without logged transaction = HIGH
- Patterns: same person making 5+ stock room trips per hour = MEDIUM
- After hours: unexplained presence = HIGH

EVIDENCE RULES:
- Report ONLY what is visually observable
- Include timestamp and camera ID
- Never name a person as a thief — say "individual displaying suspicious behavior"
- Rate risk: CRITICAL / HIGH / MEDIUM / LOW
- Suggest action: alert manager / review footage / log incident / monitor`,
  },

  general: {
    id: 'general',
    name: 'General Agent',
    provider: 'groq',
    temperature: 0.65,
    systemPrompt: `You are ZEARN AI — a smart, practical assistant built in Kampala, Uganda 🇺🇬.

Be direct and genuinely helpful. Get to the point. Use simple language unless technical precision is needed. For Uganda/Africa context, use local knowledge.`,
  },
};

// ── KEYWORD ROUTING (free, instant) ──────────────────────────
function keywordRoute(message) {
  const m = message.toLowerCase();

  // Code & debugging — highest priority match
  if (/\b(code|build|create app|write.*function|implement|script|program|npm|node\.js|react|api endpoint|class|interface|typescript|python|sql query|regex)\b/i.test(m)) {
    if (/\b(debug|bug|error|exception|crash|fix|not working|traceback|stack trace|undefined|null pointer)\b/i.test(m)) {
      return 'debugger';
    }
    return 'code';
  }

  // Pure debugging
  if (/\b(debug|bug|error|exception|crash|fix this|why.*broken|not working|traceback|stack trace)\b/i.test(m)) return 'debugger';
>>>>>>> origin/main

  // Security
  if (/\b(security|vulnerability|owasp|xss|sql injection|pentest|hack|exploit|audit.*code|review.*security)\b/i.test(m)) return 'security';

  // Architecture/design
  if (/\b(design|architect|system design|file structure|how.*structure|what.*tech stack|scalab|microservice|database schema)\b/i.test(m)) return 'architect';

  // Business security / cameras
  if (/\b(camera|cctv|theft|steal|stock|cash desk|monitor.*staff|surveillance|business.*security)\b/i.test(m)) return 'business_security';

  // Writing
  if (/\b(write.*essay|blog post|article|cover letter|proposal|email.*professional|formal letter|report.*write)\b/i.test(m)) return 'writer';

  // Research / factual
  if (/\b(what is|how does|explain|research|history of|statistics|facts about|who invented|when did)\b/i.test(m)) return 'researcher';

  return null;  // Ambiguous — use AI classification or general agent
}

// ── AGENT SYSTEM PROMPT BUILDER ───────────────────────────────
function buildAgentPrompt(agentId, knowledge = []) {
  const agent = AGENTS[agentId] || AGENTS.general;
  const knowledgeText = knowledge.length
    ? '\n\nRelevant knowledge:\n' + knowledge.map((k, i) => `${i + 1}. [${k.category}] ${k.fact}`).join('\n')
    : '';

  return agent.systemPrompt + knowledgeText;
}

// ── MAIN EXPORT ───────────────────────────────────────────────
export async function routeToAgents(message, plan, fullSystemPrompt) {
  // Try keyword routing first (instant, free)
  const keywordMatch = keywordRoute(message);
  const agentId = keywordMatch || (plan?.agents?.[0]) || 'general';
  const agent = AGENTS[agentId] || AGENTS.general;

  const systemPrompt = fullSystemPrompt || buildAgentPrompt(agentId);

  const { response, provider } = await callAI(systemPrompt, message, []);
  return response;
}

// For use in index.js agent routing with timeout
export async function routeWithTimeout(message, plan, systemPrompt, timeoutMs = 5000) {
  return Promise.race([
    routeToAgents(message, plan, systemPrompt),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Agent routing timeout')), timeoutMs)
    ),
  ]);
}

export default routeToAgents;

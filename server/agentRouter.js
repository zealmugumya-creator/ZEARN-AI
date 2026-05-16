/**
 * ZEARN AI — Agent Router
 * Classifies user intent and selects the right agent + provider
 */

import { AGENT_PROMPTS, AGENT_CONFIG } from './agentPrompts.js';
import { callAI } from './aiProviders.js';

const VALID_INTENTS = ['coder','debugger','security','architect','researcher','writer','systems','analyst','uganda','general'];

// Simple keyword pre-classifier (instant, no API call needed for obvious cases)
function quickClassify(message) {
  const m = message.toLowerCase();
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

export async function routeMessage(userMessage) {
  // Try quick keyword classify first (0ms)
  let intent = quickClassify(userMessage);

  // Fall back to AI classification for ambiguous messages
  if (!intent) {
    try {
      const result = await callAI(
        AGENT_PROMPTS.orchestrator,
        userMessage.slice(0, 400),
        []
      );
      const classified = result.trim().toLowerCase().replace(/[^a-z]/g, '');
      intent = VALID_INTENTS.includes(classified) ? classified : 'general';
    } catch {
      intent = 'general';
    }
  }

  const config = AGENT_CONFIG[intent] || AGENT_CONFIG.general;
  console.log(`[Router] "${userMessage.slice(0,40)}…" → ${intent} (${config.provider})`);

  return {
    intent,
    systemPrompt: AGENT_PROMPTS[intent] || AGENT_PROMPTS.general,
    preferredProvider: config.provider,
    fallbackProviders: config.fallback,
  };
}

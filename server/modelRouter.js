/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN OS — Intelligent Model Router
 * Analyzes tasks and selects the optimal AI model based on capability scoring.
 * 
 * Architecture:
 *   Task Analyzer → Capability Scorer → Model Selector → Provider Dispatcher
 */

// ── MODEL CAPABILITY REGISTRY ─────────────────────────────────────────────
export { classifyTask } from './taskRouter.js';

export const MODEL_REGISTRY = {
  'groq/llama-3.3-70b-versatile': {
    provider: 'groq',
    strengths: ['speed', 'reasoning', 'coding', 'general'],
    contextWindow: 128000,
    costTier: 'free',
    multimodal: false,
    scores: { coding: 0.85, reasoning: 0.88, speed: 0.98, creativity: 0.75, math: 0.82, research: 0.80, general: 0.88 },
  },
  'groq/llama-3.1-8b-instant': {
    provider: 'groq',
    strengths: ['speed', 'simple_tasks'],
    contextWindow: 128000,
    costTier: 'free',
    multimodal: false,
    scores: { coding: 0.70, reasoning: 0.72, speed: 0.99, creativity: 0.65, math: 0.68, research: 0.65, general: 0.72 },
  },
  'gemini/gemini-3.6-flash': {
    provider: 'gemini',
    strengths: ['vision', 'multimodal', 'long_context', 'coding', 'speed'],
    contextWindow: 1000000,
    costTier: 'free',
    multimodal: true,
    scores: { coding: 0.87, reasoning: 0.85, speed: 0.92, creativity: 0.85, math: 0.85, research: 0.88, vision: 0.95, general: 0.87 },
  },
  'groq/deepseek-r1-distill-llama-70b': {
    provider: 'groq',
    strengths: ['reasoning', 'math', 'coding'],
    contextWindow: 128000,
    costTier: 'free',
    multimodal: false,
    scores: { coding: 0.90, reasoning: 0.95, speed: 0.85, creativity: 0.70, math: 0.96, research: 0.88, general: 0.85 },
  },
  'together/meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo': {
    provider: 'together',
    strengths: ['coding', 'reasoning', 'long_output'],
    contextWindow: 128000,
    costTier: 'paid',
    multimodal: false,
    scores: { coding: 0.86, reasoning: 0.84, speed: 0.80, creativity: 0.80, math: 0.80, research: 0.82, general: 0.84 },
  },
  'mistral/mistral-small-latest': {
    provider: 'mistral',
    strengths: ['efficiency', 'european_languages'],
    contextWindow: 32000,
    costTier: 'paid',
    multimodal: false,
    scores: { coding: 0.78, reasoning: 0.78, speed: 0.82, creativity: 0.75, math: 0.75, research: 0.78, general: 0.78 },
  },
  'cohere/command-r-08-2024': {
    provider: 'cohere',
    strengths: ['retrieval', 'research', 'rag'],
    contextWindow: 128000,
    costTier: 'paid',
    multimodal: false,
    scores: { coding: 0.72, reasoning: 0.76, speed: 0.78, creativity: 0.74, math: 0.70, research: 0.88, general: 0.76 },
  },
};

// ── TASK CLASSIFIER ────────────────────────────────────────────────────────
const TASK_PATTERNS = {
  vision:    /image|photo|screenshot|picture|analyze.*(image|photo|pic)|what.*see|describe.*image/i,
  coding:    /(build|create|write|code|implement|function|class|api|script|program|debug|fix.*bug|error|exception).*(app|site|server|component|module|endpoint|sql|python|javascript|typescript|node|react)/i,
  math:      /(calculate|compute|solve|equation|integral|derivative|probability|statistics|matrix|vector|proof)/i,
  reasoning: /(analyze|reason|think|explain why|how does|what would|compare|evaluate|assess|think through)/i,
  research:  /(research|find|search|what is|who is|when did|where|latest|recent|news|current)/i,
  creative:  /(write|story|poem|creative|imagine|design|brainstorm|ideas|suggest)/i,
  planning:  /(plan|strategy|roadmap|steps|how to|process|workflow|architecture|design system)/i,
  general:   /.*/,
};

function legacyClassifyTask(userMessage, options = {}) {
  if (options.image) return 'vision';
  const msg = userMessage.toLowerCase();
  
  // Score each task type
  const scores = {};
  for (const [type, pattern] of Object.entries(TASK_PATTERNS)) {
    scores[type] = pattern.test(msg) ? 1 : 0;
  }
  
  // Weighted combination for complex tasks
  const taskType = Object.entries(scores)
    .filter(([t]) => t !== 'general')
    .sort((a, b) => b[1] - a[1])[0];
  
  return taskType?.[1] > 0 ? taskType[0] : 'general';
}

// ── MODEL HEALTH TRACKER ───────────────────────────────────────────────────
const modelHealth = new Map(); // modelId → {successes, failures, lastFailure, avgLatency}

export function recordModelSuccess(modelId, latencyMs) {
  const h = modelHealth.get(modelId) || { successes: 0, failures: 0, lastFailure: 0, avgLatency: 1000 };
  h.successes++;
  h.avgLatency = h.avgLatency * 0.8 + latencyMs * 0.2; // EMA
  modelHealth.set(modelId, h);
}

export function recordModelFailure(modelId) {
  const h = modelHealth.get(modelId) || { successes: 0, failures: 0, lastFailure: 0, avgLatency: 1000 };
  h.failures++;
  h.lastFailure = Date.now();
  modelHealth.set(modelId, h);
}

export function getModelHealthScore(modelId) {
  const h = modelHealth.get(modelId);
  if (!h) return 1.0; // Unknown → assume healthy
  const total = h.successes + h.failures;
  if (total === 0) return 1.0;
  const successRate = h.successes / total;
  const recencyPenalty = h.lastFailure > Date.now() - 60000 ? 0.3 : 0; // Penalize recent failures
  return Math.max(0, successRate - recencyPenalty);
}

// ── OPTIMAL MODEL SELECTOR ─────────────────────────────────────────────────
export function selectOptimalModel(taskType, options = {}) {
  const available = Object.entries(MODEL_REGISTRY);
  
  const scored = available.map(([modelId, spec]) => {
    const taskScore    = spec.scores[taskType] || spec.scores.general || 0.5;
    const healthScore  = getModelHealthScore(modelId);
    const speedBonus   = options.requireSpeed ? (spec.scores.speed || 0) * 0.2 : 0;
    const visionBonus  = taskType === 'vision' ? (spec.multimodal ? 0.5 : -1.0) : 0;
    const costPenalty  = spec.costTier === 'paid' ? 0.05 : 0;
    const finalScore   = (taskScore * 0.5) + (healthScore * 0.3) + speedBonus + visionBonus - costPenalty;
    
    return { modelId, spec, score: finalScore, taskScore, healthScore };
  });
  
  // Filter out models with recent failures (unless no alternatives)
  const healthy = scored.filter(m => getModelHealthScore(m.modelId) > 0.5);
  const candidates = healthy.length > 0 ? healthy : scored;
  
  return candidates.sort((a, b) => b.score - a.score);
}

// ── ROUTER STATS ───────────────────────────────────────────────────────────
export function getRouterStats() {
  const stats = {};
  for (const [modelId, h] of modelHealth.entries()) {
    const total = h.successes + h.failures;
    stats[modelId] = {
      successRate: total > 0 ? Math.round(h.successes / total * 100) : 100,
      calls: total,
      avgLatencyMs: Math.round(h.avgLatency),
      healthScore: Math.round(getModelHealthScore(modelId) * 100),
    };
  }
  return stats;
}

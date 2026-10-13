/**
 * ZEARN ORCHESTRATOR AGENT
 * The master brain. Analyzes every query, decides which agents
 * to spawn, runs them in parallel, then synthesizes the result.
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 */

import { callAI } from '../aiProviders.js';
import { CoderAgent } from './coderAgent.js';
import { ResearcherAgent } from './researcherAgent.js';
import { ArchitectAgent } from './architectAgent.js';
import { SecurityAgent } from './securityAgent.js';
import { CriticAgent } from './criticAgent.js';
import { MemoryAgent } from './memoryAgent.js';

// ── QUERY CLASSIFIER ───────────────────────────────────────────────
function classifyQuery(query) {
  const q = query.toLowerCase();
  const tasks = [];

  // Always run memory retrieval
  tasks.push('memory');

  // Code generation signals
  if (q.match(/code|write|build|create|implement|function|class|script|program|develop|fix|debug|refactor|api|endpoint|component|app|website|bot|cli|tool/i))
    tasks.push('coder');

  // Architecture signals
  if (q.match(/design|architect|system|schema|database|structure|scale|microservice|infrastructure|deploy|docker|kubernetes|pipeline|workflow|diagram|plan/i))
    tasks.push('architect');

  // Security signals
  if (q.match(/secur|hack|vuln|exploit|pentest|audit|safe|protect|owasp|inject|xss|csrf|auth|jwt|encrypt|password|token/i))
    tasks.push('security');

  // Research signals
  if (q.match(/latest|recent|2024|2025|news|trend|learn|research|paper|discover|what is|explain|how does|why|best practice/i))
    tasks.push('researcher');

  // Complex queries always get critic review
  if (query.length > 100 || tasks.length >= 3)
    tasks.push('critic');

  // If nothing specific matched, default to coder + researcher
  if (tasks.length === 1) {
    tasks.push('coder');
    tasks.push('researcher');
  }

  return [...new Set(tasks)]; // deduplicate
}

// ── AGENT RUNNER ───────────────────────────────────────────────────
async function runAgents(tasks, query, context, pool, sessionId) {
  const agentMap = {
    memory:     () => MemoryAgent.retrieve(query, pool, sessionId),
    coder:      (mem) => CoderAgent.run(query, context, mem),
    architect:  (mem) => ArchitectAgent.run(query, context, mem),
    security:   (mem) => SecurityAgent.run(query, context, mem),
    researcher: (mem) => ResearcherAgent.run(query, pool),
  };

  // Memory always runs first (other agents need it)
  const memory = await MemoryAgent.retrieve(query, pool, sessionId);

  // Run all other agents in PARALLEL
  const parallelTasks = tasks
    .filter(t => t !== 'memory' && t !== 'critic')
    .map(async t => {
      if (!agentMap[t]) return null;
      try {
        console.log(`🤖 Spawning ${t} agent...`);
        const start = Date.now();
        const result = await agentMap[t](memory);
        console.log(`✅ ${t} agent done in ${Date.now() - start}ms`);
        return { agent: t, result, success: true };
      } catch (e) {
        console.error(`❌ ${t} agent failed: ${e.message}`);
        return { agent: t, result: null, success: false };
      }
    });

  const agentOutputs = await Promise.all(parallelTasks);
  const validOutputs = agentOutputs.filter(o => o && o.success && o.result);

  return { memory, agentOutputs: validOutputs };
}

// ── SYNTHESIZER ────────────────────────────────────────────────────
async function synthesize(query, agentOutputs, memory, userModel) {
  if (agentOutputs.length === 0) return null;
  if (agentOutputs.length === 1) return agentOutputs[0].result;

  // Build synthesis prompt
  const outputSections = agentOutputs.map(o =>
    `[${o.agent.toUpperCase()} AGENT OUTPUT]\n${o.result}`
  ).join('\n\n---\n\n');

  const memoryContext = memory?.facts?.length
    ? `\n[RELEVANT KNOWLEDGE]\n${memory.facts.map(f => `• ${f}`).join('\n')}`
    : '';

  const synthesisPrompt = `You are the SYNTHESIS layer of ZEARN's multi-agent brain.
Multiple specialist agents have analyzed this query. Combine their outputs into ONE perfect, comprehensive response.

Rules:
- Keep ALL code from the coder agent (never truncate)
- Integrate security fixes from security agent INTO the code
- Include architecture diagrams/schemas from architect agent
- Do NOT repeat yourself or say "as mentioned above"
- Do NOT explain what you're doing — just do it
- The result should feel like ONE brilliant expert wrote everything
${memoryContext}

ORIGINAL QUERY: ${query}

AGENT OUTPUTS:
${outputSections}

Write the final synthesized response now:`;

  const { response } = await callAI(synthesisPrompt, query, []);
  return response;
}

// ── CRITIC LAYER ───────────────────────────────────────────────────
async function runCritic(query, response) {
  try {
    const { result } = await CriticAgent.run(query, response);
    return result;
  } catch {
    return response; // return original if critic fails
  }
}

// ── QUALITY SCORER ─────────────────────────────────────────────────
function scoreResponse(query, response, agentCount) {
  let score = 50;
  const words = response.split(' ').length;

  score += Math.min(words / 20, 20);                           // length
  score += (response.match(/```/g) || []).length * 5;          // code blocks
  score += (response.match(/##|###/g) || []).length * 2;       // structure
  score += agentCount * 10;                                    // agent coverage
  score -= response.match(/i think|maybe|not sure/gi)?.length * 5 || 0; // uncertainty

  return Math.min(100, Math.max(0, score));
}

// ── MAIN ORCHESTRATOR ──────────────────────────────────────────────
export async function orchestrate(query, conversationHistory = [], userModel = {}, pool, sessionId = null) {
  const startTime = Date.now();
  console.log(`\n🧠 ORCHESTRATOR: "${query.substring(0, 60)}..."`);

  // 1. Classify query → determine which agents to spawn
  const tasks = classifyQuery(query);
  console.log(`📋 Tasks: [${tasks.join(', ')}]`);

  // 2. Run agents in parallel
  const { memory, agentOutputs } = await runAgents(tasks, query, conversationHistory, pool, sessionId);

  let finalResponse;

  if (agentOutputs.length === 0) {
    // Fallback: direct AI call
    console.log('⚠️  No agents succeeded, using direct AI');
    const knowledgeContext = memory?.facts?.length
      ? `\nRelevant knowledge:\n${memory.facts.map(f => `• ${f}`).join('\n')}\n`
      : '';
    const { response } = await callAI(
      `You are ZEARN, superintelligent AI by Mugumya Zeal, Uganda.${knowledgeContext}`,
      query,
      conversationHistory
    );
    finalResponse = response;
  } else if (agentOutputs.length === 1) {
    finalResponse = agentOutputs[0].result;
  } else {
    // 3. Synthesize multiple agent outputs
    console.log('🔀 Synthesizing agent outputs...');
    finalResponse = await synthesize(query, agentOutputs, memory, userModel);
  }

  // 4. Critic review for complex queries
  if (tasks.includes('critic') && finalResponse) {
    console.log('🔍 Critic reviewing...');
    finalResponse = await runCritic(query, finalResponse);
  }

  // 5. Store this interaction in memory
  if (pool && finalResponse) {
    MemoryAgent.store(query, finalResponse, pool, sessionId).catch(() => {});
  }

  const score = scoreResponse(query, finalResponse || '', agentOutputs.length);
  const elapsed = Date.now() - startTime;

  console.log(`✨ Orchestration complete in ${elapsed}ms | Score: ${score}/100 | Agents: ${agentOutputs.length}`);

  return {
    response: finalResponse,
    metadata: {
      agents_used: tasks,
      agent_count: agentOutputs.length,
      quality_score: score,
      elapsed_ms: elapsed,
      memory_facts_used: memory?.facts?.length || 0,
    }
  };
}

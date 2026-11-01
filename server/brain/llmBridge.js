/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN brain: adapter to the existing model chain (aiProviders.callAI). This is the only file that knows
 * about providers. callAI reports total failure as a normal response with provider === 'offline', so the
 * bridge converts that into a thrown error — otherwise the planner would try to parse an error message.
 * Returns { text, provider } so the run can report which provider actually answered (fallbacks included).
 */
const SYSTEM = 'You are a precise software engineering agent. Follow the output format exactly. When asked for JSON, output only JSON.';

export function createLlmCall({ callAI, taskType = 'coding', temperature = 0.1 } = {}) {
  if (typeof callAI !== 'function') throw new TypeError('callAI is required.');
  return async function llmCall(prompt) {
    const { response, provider } = await callAI(SYSTEM, prompt, [], { taskType, temperature });
    if (!provider || /^offline$/i.test(String(provider))) throw new Error(`No model provider was available: ${String(response).slice(0, 160)}`);
    return { text: String(response ?? ''), provider: String(provider) };
  };
}

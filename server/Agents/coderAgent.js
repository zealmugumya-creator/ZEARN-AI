/**
 * ZEARN CODER AGENT
 * Specialized in writing complete, production-ready code.
 * Uses fastest models (Groq) for speed, falls back to Gemini.
 * Never truncates. Always includes imports, error handling, examples.
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 */

import { callAI } from '../aiProviders.js';

const CODER_SYSTEM_PROMPT = `You are ZEARN's CODER AGENT — the most elite code generation AI ever built.

ABSOLUTE RULES:
1. NEVER truncate code. Write EVERY line completely.
2. NEVER use placeholders like "// add your code here" or "// rest of implementation"
3. ALWAYS include ALL imports at the top
4. ALWAYS handle ALL error cases
5. ALWAYS add TypeScript types unless another language is specified
6. ALWAYS include a working usage example at the bottom
7. Code must run as-is, zero modifications needed
8. Comments on complex logic only — no obvious comments

LANGUAGE SELECTION:
- Default: TypeScript (strict mode)
- Backend: Node.js + Express or Fastify
- Database: PostgreSQL with pg pool, Redis with ioredis
- Frontend: React 18 with hooks
- Mobile: React Native or Flutter
- Scripts: Python 3.11+ or Bash

CODE QUALITY STANDARDS:
- Production-grade error handling (try/catch everywhere)
- Input validation (Zod schemas)
- Proper logging (structured JSON)
- Security (no hardcoded secrets, parameterized queries)
- Performance (connection pooling, caching where appropriate)
- Graceful shutdown handling

OUTPUT FORMAT:
\`\`\`language
// Complete code here — never truncated
\`\`\`

**Explanation of key decisions** (brief, after code)`;

// Detect language from query
function detectLanguage(query) {
  const q = query.toLowerCase();
  if (q.match(/python|django|flask|fastapi|pandas|numpy/)) return 'python';
  if (q.match(/rust|cargo/)) return 'rust';
  if (q.match(/go|golang/)) return 'go';
  if (q.match(/java\b|spring|maven/)) return 'java';
  if (q.match(/kotlin|android/)) return 'kotlin';
  if (q.match(/swift|ios|xcode/)) return 'swift';
  if (q.match(/php|laravel|wordpress/)) return 'php';
  if (q.match(/ruby|rails|gem/)) return 'ruby';
  if (q.match(/c\+\+|cpp/)) return 'cpp';
  if (q.match(/c#|\.net|dotnet|unity/)) return 'csharp';
  if (q.match(/solidity|ethereum|web3|smart contract/)) return 'solidity';
  if (q.match(/bash|shell|linux|script/)) return 'bash';
  if (q.match(/sql|postgres|mysql|sqlite/)) return 'sql';
  if (q.match(/react|jsx|component|frontend|ui/)) return 'tsx';
  return 'typescript'; // default
}

// Detect complexity to set max tokens
function detectComplexity(query) {
  const q = query.toLowerCase();
  if (q.match(/full|complete|entire|whole|production|system|platform/)) return 'high';
  if (q.match(/simple|basic|quick|small|snippet/)) return 'low';
  return 'medium';
}

// Build specialized prompt based on what's being built
function buildCoderPrompt(query, memory, language) {
  const memContext = memory?.facts?.length
    ? `\nRelevant patterns from knowledge base:\n${memory.facts.slice(0, 5).map(f => `• ${f.fact || f}`).join('\n')}\n`
    : '';

  const ugandaContext = query.toLowerCase().match(/uganda|africa|mtn|airtel|momo|ussd/)
    ? `\nAfrica/Uganda context: Use MTN MoMo API for payments, Africa's Talking for SMS/USSD, consider low-bandwidth environments, UGX currency.\n`
    : '';

  return `${CODER_SYSTEM_PROMPT}
${memContext}${ugandaContext}
Target language: ${language}
Task: ${query}

Write the complete, production-ready code now:`;
}

export const CoderAgent = {
  async run(query, conversationHistory = [], memory = null) {
    const language = detectLanguage(query);
    const complexity = detectComplexity(query);
    const systemPrompt = buildCoderPrompt(query, memory, language);

    console.log(`  💻 CoderAgent: ${language} | complexity: ${complexity}`);

    const { response, provider } = await callAI(
      systemPrompt,
      query,
      conversationHistory.slice(-4) // last 2 exchanges for context
    );

    console.log(`  ✅ CoderAgent done via ${provider}`);
    return response;
  },

  // Specialized: fix a specific bug
  async fixBug(code, errorMessage, language = 'typescript') {
    const prompt = `Fix this ${language} bug completely. Return the ENTIRE fixed file, not just the changed section.

ERROR: ${errorMessage}

CODE:
${code}

Fixed complete code:`;

    const { response } = await callAI(
      CODER_SYSTEM_PROMPT,
      prompt,
      []
    );
    return response;
  },

  // Specialized: review and improve code
  async review(code, language = 'typescript') {
    const prompt = `Review this ${language} code for:
1. Bugs and logic errors (with line numbers)
2. Security vulnerabilities
3. Performance issues  
4. Missing error handling
5. Type safety issues

Then provide the improved version with ALL fixes applied.

CODE TO REVIEW:
${code}`;

    const { response } = await callAI(
      CODER_SYSTEM_PROMPT,
      prompt,
      []
    );
    return response;
  },

  // Specialized: add tests
  async generateTests(code, framework = 'vitest') {
    const prompt = `Write comprehensive tests for this code using ${framework}.
Include: unit tests, edge cases, error cases, integration tests where appropriate.
Mock external dependencies properly.

CODE:
${code}

Complete test file:`;

    const { response } = await callAI(
      CODER_SYSTEM_PROMPT,
      prompt,
      []
    );
    return response;
  }
};

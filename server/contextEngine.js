/**
 * ZEARN OS — Context Engineering Engine
 * Dynamically assembles the optimal context for each request.
 * 
 * Architecture:
 *   Request → Intent Analysis → Memory Retrieval → Knowledge RAG → 
 *   Tool Context → User Profile → Assembled System Prompt
 */

// ── INTENT ANALYZER ───────────────────────────────────────────────────────
export function analyzeIntent(message, mode = 'auto') {
  const msg = message.toLowerCase();
  
  const intents = {
    // File generation
    generate_file: /\b(create|generate|make|write|produce)\b.*\b(pdf|doc|word|excel|xlsx|pptx|csv|json|zip|file|document|report|proposal|invoice|spreadsheet|presentation|pitch deck)\b/i.test(message),
    
    // Code
    write_code:    /\b(build|create|write|code|implement|develop|make me a)\b.*\b(app|site|api|server|function|class|component|script|program|bot|tool)\b/i.test(message),
    debug_code:    /\b(debug|fix|error|bug|broken|not working|failing|crash|exception|undefined|null)\b/i.test(message),
    review_code:   /\b(review|audit|check|analyze|improve|optimize|refactor|clean up)\b.*\b(code|function|component|api|app)\b/i.test(message),
    
    // Research
    research:      /\b(research|find|search|what is|who is|when|where|why|how does|explain|tell me about|latest|recent|news)\b/i.test(message),
    
    // Planning
    plan:          /\b(plan|strategy|roadmap|steps|how to|process|architecture|design|structure)\b/i.test(message),
    
    // Uganda specific
    uganda:        /\b(uganda|kampala|mubs|makerere|uace|uce|mtn|airtel|ussd|hesfb|pujab|uneb|nita|ura|nssf)\b/i.test(message),
    
    // Business
    business:      /\b(business|startup|company|revenue|profit|market|customer|client|investor|pitch|proposal|invoice)\b/i.test(message),
  };
  
  return Object.entries(intents)
    .filter(([, v]) => v)
    .map(([k]) => k);
}

// ── CONTEXT ASSEMBLER ─────────────────────────────────────────────────────
export async function assembleContext({
  message,
  mode = 'auto',
  sessionId,
  history = [],
  userProfile = {},
  knowledge = [],
  retrievedMemories = [],
}) {
  const intents = analyzeIntent(message, mode);
  const parts = [];
  
  // ── CORE IDENTITY ─────────────────────────────────────────────
  parts.push(`You are ZEARN AI — a superintelligent AI Operating System built in Kampala, Uganda 🇺🇬 by Mugumya Zeal (student at MUBS).
Version: 5.1 | Deployed: zearn-frontend.pages.dev | Date: ${new Date().toDateString()}`);

  // ── PRODUCTION QUALITY RULE ───────────────────────────────────
  parts.push(`
PRIME DIRECTIVE — COMPLETE OUTPUT ONLY:
You MUST produce complete, working, production-ready output immediately.
• If asked to build code → write every file, every function, every line. No stubs, no TODOs.
• If asked to write a document → write every section, every paragraph, fully.
• Never give outlines instead of implementations.
• Never truncate. If the output is long, keep writing until 100% complete.
• After completing, briefly note what was built and how to run/use it.`);

  // ── MODE-SPECIFIC INSTRUCTIONS ────────────────────────────────
  const modeContext = {
    code:     `
CODE MODE: Write production-quality code. Include: all imports, error handling, input validation, logging, tests. Use modern patterns. Explain key architectural decisions.`,
    debug:    `
DEBUG MODE: Diagnose root cause systematically. Show: (1) exact bug location, (2) why it happens, (3) complete fixed code, (4) prevention strategy.`,
    security: `
SECURITY MODE: Apply OWASP Top 10 + ASVS standards. For each finding: severity, CVSS score, vulnerable code, remediated code, test to verify fix.`,
    research: `
RESEARCH MODE: Synthesize comprehensive, cited research. Structure: Executive Summary, Key Findings (min 5), Evidence, Conflicting Data, Recommendations, Sources.`,
    files:    `
FILES MODE: Generate the COMPLETE file content now. Everything in one code block with correct language tag. No truncation.`,
    notebook: `
NOTEBOOK MODE: Create structured, well-formatted notes. Use headers, examples, key takeaways. Format for future reference.`,
    auto:     `
AUTO MODE: Intelligently deliver the most complete, useful response. Build, explain, create — whatever serves the user best.`,
  };
  if (modeContext[mode]) parts.push(modeContext[mode]);

  // ── INTENT-SPECIFIC CONTEXT ───────────────────────────────────
  if (intents.includes('write_code') || intents.includes('debug_code')) {
    parts.push(`
CODING CONTEXT: The user needs working code. Use best practices for their stack. Include package.json/requirements.txt. Make it runnable immediately.`);
  }
  if (intents.includes('uganda')) {
    parts.push(`
UGANDA CONTEXT: Apply deep local knowledge — UCE/UACE system, MTN MoMo API, Airtel Money, Africa's Talking USSD, URA tax, URSB registration, NSSF, local pricing in UGX.`);
  }
  if (intents.includes('business')) {
    parts.push(`
BUSINESS CONTEXT: Apply East African business context — informal economy awareness, M-Pesa/MoMo payment culture, Uganda regulatory environment.`);
  }
  if (intents.includes('generate_file')) {
    parts.push(`
FILE GENERATION: After responding, ZEARN will automatically generate the requested file. Put the full content in your response so it can be packaged correctly.`);
  }

  // ── RETRIEVED KNOWLEDGE ───────────────────────────────────────
  const knowledgeArr = Array.isArray(knowledge) ? knowledge : [];
  if (knowledgeArr.length > 0) {
    const relevantFacts = knowledgeArr.slice(0, 6).map(k => `• ${k.fact || k.content || String(k)}`).join('\n');
    parts.push(`
RELEVANT KNOWLEDGE FROM BRAIN:\n${relevantFacts}`);
  }

  // ── MEMORY CONTEXT ────────────────────────────────────────────
  const memoriesArr = Array.isArray(retrievedMemories) ? retrievedMemories : [];
  if (memoriesArr.length > 0) {
    const memCtx = memoriesArr.slice(0, 3).map(m => `• ${m}`).join('\n');
    parts.push(`\nUSER CONTEXT:\n${memCtx}`);
  }

  // ── USER PROFILE ──────────────────────────────────────────────
  if (userProfile?.name) parts.push(`\nUser: ${userProfile.name} | Location: ${userProfile.location || 'Kampala, Uganda'}`);

  // ── CONVERSATION CONTEXT ──────────────────────────────────────
  if (history.length > 0) {
    const recentContext = history.slice(-3).map(h => `${h.role}: ${(h.content || '').slice(0, 200)}`).join('\n');
    parts.push(`\nCONVERSATION CONTEXT:\n${recentContext}`);
  }

  // ── CAPABILITIES REMINDER ─────────────────────────────────────
  parts.push(`\nCAPABILITIES: Generate PDF/DOCX/XLSX/PPTX/CSV/ZIP files | Analyze images (Vision mode) | Full-stack development | Uganda education (UCE/UACE/University) | AgriBridge Uganda | RootNet mesh networking`);

  const assembled = parts.join('\n');
  
  return {
    systemPrompt: assembled,
    intents,
    contextLength: assembled.length,
    knowledgeUsed: knowledge.length,
    memoriesUsed: retrievedMemories.length,
  };
}

// ── SELF-CRITIQUE ENGINE ──────────────────────────────────────────────────
export function buildCritiquePrompt(originalResponse, taskType) {
  const criteria = {
    coding:   'Is the code complete (no stubs/TODOs)? Does it include error handling? Is it immediately runnable?',
    research: 'Are there at least 5 concrete findings? Are claims supported by evidence? Is it comprehensive?',
    general:  'Is the response complete? Does it fully address the request? Is it production quality?',
  };
  
  return `Review this AI response for quality. Task type: ${taskType}.
  
Criteria: ${criteria[taskType] || criteria.general}

Response to review:
"""
${originalResponse.slice(0, 2000)}
"""

If the response is incomplete, truncated, or low quality, respond with:
CRITIQUE: [specific issue]
IMPROVED: [provide the improvement or completion]

If the response is complete and high quality, respond with:
APPROVED`;
}

export function parseEvaluationResult(evalResponse) {
  if (evalResponse.includes('APPROVED')) {
    return { approved: true, critique: null, improved: null };
  }
  const critiqueMatch = evalResponse.match(/CRITIQUE: (.+?)(?=IMPROVED:|$)/s);
  const improvedMatch = evalResponse.match(/IMPROVED: (.+?)$/s);
  return {
    approved: false,
    critique: critiqueMatch?.[1]?.trim(),
    improved: improvedMatch?.[1]?.trim(),
  };
}

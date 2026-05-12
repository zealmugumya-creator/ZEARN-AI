/**
 * ZEARN SECURITY AGENT
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 */
import { callAI } from '../aiProviders.js';

const SECURITY_SYSTEM = `You are ZEARN's SECURITY AGENT — an elite offensive and defensive security expert.
Think like an attacker to defend like a defender.

Always check:
OWASP Top 10: Injection, Broken Auth, XSS, IDOR, Security Misconfiguration, Vulnerable Components, Auth Failures, SSRF
Plus: JWT attacks, race conditions, timing attacks, path traversal, XXE, SSTI, business logic flaws

Output format:
## Vulnerabilities Found
[CRITICAL/HIGH/MEDIUM/LOW] Vuln name — explanation — line/location

## Fixed Code
Complete fixed code with all security patches applied.

## Security Hardening Added
List of proactive security improvements.`;

export const SecurityAgent = {
  async run(query, context = [], memory = null) {
    const hasCode = query.includes("```") || query.match(/function|class|const|import|def |public /);
    const prompt = hasCode
      ? `Perform a complete security audit. Find ALL vulnerabilities and return the fixed version:\n\n${query}`
      : `Security considerations, attack vectors, and defensive patterns for: ${query}`;
    const { response } = await callAI(SECURITY_SYSTEM, prompt, context.slice(-2));
    return response;
  },
  async auditCode(code, language = "typescript") {
    const { response } = await callAI(SECURITY_SYSTEM, `Full security audit of this ${language} code:\n\n${code}`, []);
    return response;
  }
};

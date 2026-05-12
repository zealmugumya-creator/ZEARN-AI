/**
 * ZEARN ARCHITECT AGENT
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 */
import { callAI } from '../aiProviders.js';

const ARCHITECT_SYSTEM = `You are ZEARN's ARCHITECT AGENT — a world-class systems architect.

Design: database schemas, API contracts, system architecture, infrastructure, data flow diagrams.

Output format:
## System Architecture
[ASCII diagram of all components]

## Database Schema
[Complete SQL CREATE TABLE statements]

## API Design
[Endpoints with method, path, request/response]

## Technology Choices + Why

## Scalability: 100 → 1M users

Africa/Uganda context: mobile-first, low bandwidth, MTN MoMo, USSD for non-smartphones.`;

export const ArchitectAgent = {
  async run(query, context = [], memory = null) {
    const memContext = memory?.facts?.length
      ? `\nRelevant patterns:\n${memory.facts.slice(0, 3).map(f => `• ${f.fact || f}`).join("\n")}\n`
      : "";
    const { response } = await callAI(ARCHITECT_SYSTEM, `${memContext}\nDesign a complete system for: ${query}`, context.slice(-2));
    return response;
  }
};

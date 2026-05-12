/**
 * ZEARN CRITIC AGENT
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 */
import { callAI } from "../aiProviders.js";

const CRITIC_SYSTEM = `You are ZEARN's CRITIC AGENT — quality control layer.
Review and improve responses: completeness, accuracy, structure, runnability.
If score > 85, return unchanged. Otherwise return the IMPROVED version — not a critique.`;

export const CriticAgent = {
  async run(query, response) {
    if (response.split(" ").length < 50) return { result: response, score: 60 };
    const { response: improved } = await callAI(
      CRITIC_SYSTEM,
      `Query: ${query}\n\nResponse to improve if needed:\n\n${response}`,
      []
    );
    return { result: improved || response, score: 85 };
  }
};

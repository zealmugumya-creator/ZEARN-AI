# Connecting model backends to ZEARN

ZEARN routes requests to configured providers; it does not combine model weights. Different open-weight models cannot be safely merged into one model just by copying their source trees. Instead, this backend supports task-specific model IDs for the existing Groq, Gemini, and OpenRouter integrations, plus an OpenAI-compatible endpoint for self-hosted or hosted inference.

## Task-focused coding and office routing

For coding, independent code review, planning, and generated documents/spreadsheets/presentations, ZEARN can use OpenRouter's Auto Router instead of hard-coding one model name. The deployment manifest restricts candidates to open-weight families: Qwen, DeepSeek, Kimi/Moonshot, Llama, GLM, Mistral, GPT-OSS, Gemma, NVIDIA, MiniMax, and Phi. This makes newer open-weight specialist models eligible as they enter the router's changing ranked pool. For example, OpenRouter lists [Qwen3 Coder Next](https://openrouter.ai/qwen/qwen3-coder-next/api) as coding-agent optimized and [Kimi K2.7 Code](https://openrouter.ai/moonshotai/kimi-k2.7-code) as a coding specialist. ZEARN logs the resolved model returned by OpenRouter so real task quality can be compared over time. Model weights are not downloaded or fused into ZEARN, and open-weight licenses differ by model; verify the specific license for your use case. Configure `OPENROUTER_API_KEY` as a secret in Render; without it, the existing provider fallback chain continues to work. OpenRouter documents its [Auto Router](https://openrouter.ai/docs/guides/routing/routers/auto-router) and supported routing controls.

The configured `high` cost tier is a model-selection preference, **not** a spend limit. Set a budget/usage limit with the provider and monitor usage before enabling paid inference in production. You can lower a task tier with `OPENROUTER_COST_TIER_<TASK>` or use explicit task-specific model IDs instead.

Office outputs receive format-specific instructions and an independent model quality pass: spreadsheets are checked for formulas, units, assumptions, and consistency; presentations for narrative, evidence, and slide clarity; other documents for completeness and unsupported details. The build endpoint also plans, generates, and independently reviews output. Generated code must still be run through the project's tests/security checks before deployment; a model review is not a substitute for execution.

## OpenAI-compatible endpoint

Set these variables in the server environment (for example, the Render service settings):

```env
CUSTOM_LLM_BASE_URL=https://your-private-inference-host.example/v1
CUSTOM_LLM_KEY=your-server-side-token
CUSTOM_LLM_MODEL=your-provider-model-id
CUSTOM_LLM_MODEL_CODING=your-coding-model-id
CUSTOM_LLM_MODEL_REASONING=your-reasoning-model-id
CUSTOM_LLM_MODEL_RESEARCH=your-research-model-id
```

The base URL should include the API prefix, commonly `/v1`; ZEARN appends `/chat/completions`. Ollama commonly exposes an OpenAI-compatible API at `http://localhost:11434/v1`. vLLM and other compatible servers can use the same adapter. An endpoint on a personal PC is not reachable by a public Render service just because the URL is configured: deploy the model on a reachable host or use a properly authenticated private network/VPN. Do not expose an unauthenticated inference server to the public internet.

## Existing provider model IDs

For Groq, Gemini, and OpenRouter, a task-specific setting overrides the general model setting. Examples:

```env
OPENROUTER_MODEL=provider/model-id
OPENROUTER_MODEL_CODING=provider/coding-model-id
GROQ_MODEL=provider-model-id
GEMINI_MODEL=gemini-model-id
GEMINI_MODEL_VISION=gemini-vision-model-id
OPENROUTER_MODEL_VISION=provider/vision-model-id
```

Use model IDs currently supported by the provider account. ZEARN intentionally does not claim that one model is universally best; measure latency, answer quality, context limits, and price with representative ZEARN tasks before changing production defaults. Keep all API keys and private endpoint URLs in server-side secrets, never in the browser bundle.

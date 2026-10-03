# Connecting model backends to ZEARN

ZEARN routes requests to configured providers; it does not combine model weights. Different open-weight models cannot be safely merged into one model just by copying their source trees. Instead, this backend supports task-specific model IDs for the existing Groq, Gemini, and OpenRouter integrations, plus an OpenAI-compatible endpoint for self-hosted or hosted inference.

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

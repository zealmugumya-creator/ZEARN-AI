# ZEARN AI provider routing

ZEARN can route text requests through Groq, Gemini, Grok, OpenRouter, Together, Mistral, Cohere, OpenAI, Anthropic, and an OpenAI-compatible endpoint such as Cloudflare Workers AI. Configure provider credentials only as server-side Render environment secrets; never put them in the frontend.

## Use configured providers across requests

Add these non-secret Render environment variables to the `zearn-backend` service:

```text
AI_ROUTING_STRATEGY=round_robin
AI_PROVIDER_ORDER=groq,gemini,grok,openrouter,together,mistral,cohere,openai,anthropic,custom_llm
```

In `round_robin` mode ZEARN uses one available provider for each successful answer, rotates the starting provider on later requests, and tries the remaining configured providers if that call fails. This is load distribution with failover—not simultaneous calls to every provider. A configured local model is still tried first. Round-robin ignores `AI_PRIMARY_PROVIDER` and `AI_PRIMARY_PROVIDER_<TASK>`; in the default `priority` strategy, the primary setting is preferred and the other configured providers are failovers. The order variables apply to round-robin mode.

To set a task-specific rotation order, use a variable such as `AI_PROVIDER_ORDER_CODING=openrouter,anthropic,groq,gemini,custom_llm`. Task names are uppercase in the variable suffix. Only providers with a valid server-side key or endpoint are eligible. Anthropic uses `ANTHROPIC_API_KEY`; its model can be changed with `ANTHROPIC_MODEL` or `ANTHROPIC_MODEL_<TASK>`. Grok uses `GROK_API_KEY` or `XAI_API_KEY` (xAI documents the latter name); its model is configurable with `GROK_MODEL` or `GROK_MODEL_<TASK>`.

Cursor is not an inference provider. A configured `CURSOR_API_KEY` is reported by Admin → AI Provider Diagnostics, but Cursor's public APIs are team/admin, analytics, Bugbot and Cloud Agents APIs and are not a standalone inference or chat-completions API. ZEARN does not route chat to it.

## Cost and privacy

Round-robin can send requests to any configured paid provider. Enable only keys whose billing and data-handling terms you accept, and configure provider-side spending limits. ZEARN does not fan a request out to all APIs. In priority mode, the selected primary runs first and other configured providers are fallbacks.

After changing Render variables, save and redeploy the backend. Check `/api/providers` (while authenticated if required) to confirm which providers are configured; it does not reveal keys. Backend logs identify the provider selected for each request.

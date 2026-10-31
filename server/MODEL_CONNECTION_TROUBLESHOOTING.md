# ZEARN model connection troubleshooting

Updated: 2026-10-18. Keep provider credentials in the backend service environment only; never paste them into chat, screenshots, frontend code, or Git.

## Current live bridge update

The owner-approved Tailscale Funnel text bridge is now live: Render -> HTTPS Funnel -> bearer-authenticated loopback gateway -> local Ollama. A synthetic text prompt passed through the deployed ZEARN app and the public gateway rejected an unauthenticated request with 401. The active gateway process is separate from the backend deployment and currently is not a Windows startup service.

For vision, local `moondream:latest` passed a synthetic-icon call against Ollama directly. The installed `llama3.2-vision:latest` fails to load in this machine's Ollama runtime (`mllama` architecture). The Render environment still selects `llama3.2-vision`; change its masked `LOCAL_VISION_MODEL` to `moondream:latest`, deploy, and restart/reload the gateway with the updated allowlist before trying the deployed ZEARN app. End-to-end production image inference remains unverified. Do not use personal photos for acceptance.

## What “tried: none configured” means

The browser/desktop ZEARN client uses the hosted Render backend (`https://zearn-backend.onrender.com`). The provider adapters read their configuration from that backend process, not from the browser and not from this PC's environment. The message means no model provider was configured for that backend request; it is different from a configured provider failing authentication, quota, network, or model checks.

Add at least one provider on Render → `zearn-backend` → Environment. Names read by the current code include:

| Provider | Required backend variable(s) |
| --- | --- |
| OpenRouter | `OPENROUTER_API_KEY` |
| Gemini | `GEMINI_API_KEY` or `GEMINI_API_KEY_1` … `GEMINI_API_KEY_7` |
| Groq | `GROQ_API_KEY` or `GROQ_API_KEY_1` … `GROQ_API_KEY_4` |
| OpenAI | `OPENAI_API_KEY` |
| Anthropic | `ANTHROPIC_API_KEY` |
| Grok | `GROK_API_KEY` or `XAI_API_KEY` (xAI documents the latter name) |
| Mistral | `MISTRAL_API_KEY` |
| Together | `TOGETHER_API_KEY` |
| Cohere | `COHERE_API_KEY` |
| OpenAI-compatible service | `CUSTOM_LLM_BASE_URL`; `CUSTOM_LLM_KEY` is optional for endpoints without auth |
| Local Ollama gateway | `LOCAL_LLM_URL`, `LOCAL_LLM_MODEL`; `LOCAL_LLM_KEY` when the gateway requires bearer auth |

Model identifiers may be overridden with the corresponding `<PROVIDER>_MODEL` or task-specific variables shown in `server/.env.example`. A key being present is not proof of usable inference; run one provider-pinned check in Admin → AI Provider Diagnostics and inspect its safe category. Hosted-provider checks can be billable. Do not share the admin token or provider values.

Cursor is not a model provider. The backend detects `CURSOR_API_KEY` only so Admin diagnostics can report it: Cursor's public APIs are team/admin, analytics, Bugbot and Cloud Agents APIs, and Cursor documents that they are not a standalone model-inference or chat-completions API. ZEARN does not route chat to Cursor and does not invent an endpoint.

For a deployed backend, `LOCAL_LLM_URL=http://localhost:11434/v1` points back to Render, not the owner's PC. A PC model needs a protected reachable endpoint. Never expose Ollama's port 11434 directly.

## Local PC and bridge checks

The narrow gateway in `localModelGateway.js` binds only to `127.0.0.1`, requires a 32-byte-or-longer bearer key, forwards only bounded chat requests to a loopback Ollama URL, and rejects tools, streaming, remote images and arbitrary routes. It does not create public ingress.

Verified on 2026-10-18 on the owner's PC:

- Ollama `/api/tags` responded and listed `qwen2.5:7b`, `moondream:latest`, `nomic-embed-text:latest`, `llama3.2-vision:latest`, and `llama3.2:latest`.
- ZEARN `callAI` directly called `qwen2.5:7b` and returned the expected synthetic `ZEARN_LOCAL_TEST_OK` response in about 30 seconds.
- ZEARN `callAI` was then pointed process-locally at the authenticated loopback gateway; gateway → Ollama returned `ZEARN_BRIDGE_TEST_OK` in about 6 seconds. An unauthenticated request received HTTP 401; the authorized request received HTTP 200. The key was random, in-memory, and not printed; the gateway listened on an ephemeral loopback port and was stopped immediately.
- These checks used no hosted provider, Render endpoint, user prompt, camera frame, persistent credential, DNS change or public tunnel.

This proves local inference and the local gateway protocol, but does **not** connect the hosted Render backend to the PC. For that, choose and configure a maintained private-network/tunnel service, keep strong authentication, and confirm the external data flow and availability expectations before publishing any endpoint. Cloudflare setup is deferred. Tailscale Funnel has not been enabled; it would create public HTTPS reachability even though the gateway remains token-protected.

## Earlier production evidence (superseded by current live bridge update above)

- Read-only `GET /health` returned `healthy`, version `4.0.0`, with no `revision` reported.
- Unauthenticated `GET /api/providers` returned HTTP 401. The live configured-provider list and Render environment values were therefore not verified. Do not infer the current exact missing variable from a screenshot alone; use the protected Admin diagnostics after deployment.
- The source's `render.yaml` sets routing preferences but intentionally contains no provider secret. The Render dashboard's actual secret names/values were not accessed or changed.
- The ZEARN desktop/browser screenshot showed `tried: none configured`, consistent with no recognized provider being available to that backend request at that time. This source change improves the explanation; it is local and has not been deployed.

## Regression coverage

`npm run test:model-configuration` verifies missing configuration yields actionable backend setup guidance, whitespace-only keys do not count as configured, and diagnostics expose required variable names without secret values. `npm run test:local-model-gateway` tests authorization, route restrictions, bounds, images and error redaction with fake upstream responses; the live PC checks above separately test Ollama.

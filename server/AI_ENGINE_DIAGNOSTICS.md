# ZEARN AI engine audit and diagnostics

## Current findings

The browser UI calls the configured ZEARN backend at `https://zearn-backend.onrender.com`; Vision posts to `/api/vision/ask` and `/api/vision/analyze`. The Vision routes validate the request and session before calling `callAI` in `server/aiProviders.js`. That module selects vision-capable adapters when an image is present and rejects known text-only refusals rather than claiming the image was seen.

The screenshots show a real camera preview, followed first by the app's “no frame” state and then by a server response that says the image reached the backend but none of the tried vision providers returned usable image analysis. The earlier provider response explicitly identified the Cloudflare Llama 4 Scout route as text-only; that is a model-capability/configuration mismatch, not evidence that the webcam failed. Gemini and OpenRouter were also attempted, but screenshots alone do not establish whether their failures were credentials, account permissions, model IDs, quotas, or request-format errors.

The exact production Render environment values and live provider health are not available to this checkout. **No API credential was read or tested here**, so a definitive invalid-key diagnosis and a successful live inference are still unverified. Compare Render's secret *names* against `server/.env.example`; do not paste secret values into chat or commit them. After changing Render secrets, redeploy/restart the backend.

| Finding | Severity | Evidence / fix |
| --- | --- | --- |
| Provider presence previously looked like readiness | High | `getProviderStatus()` inferred `ready` from config and cooldown alone. It now distinguishes `configured`, `tested-ok`, `test-failed`, and cooldown; only a successful explicit inference probe counts as tested. |
| No protected provider-specific inference probe | High | Added admin-token protected `GET /api/admin/ai/diagnostics` and `POST /api/admin/ai/test`, with 5 probes per IP per 5 minutes. A probe pins one provider; another fallback cannot hide its failure. |
| Probe error handling could expose upstream response text | High | Probe history stores only safe category, latency, request ID, provider/model and fallback flag. It never stores prompt, response, endpoint URL, or credentials. |
| Vision selection can include text-only or stale model configuration | High | Vision remains a separate capability route; known text-only refusals are skipped. The diagnostics UI offers a generated 1-pixel sample and no user image/camera data. Configure a model ID documented as image-capable for the selected provider; model access still depends on the provider account. |
| The UI advertised reasoning/summarization probes that task routing collapsed to general | Medium | Added both task types to the router's accepted task set, with regression tests. |
| Exact model from OpenRouter Auto was only logged | Medium | OpenRouter's response model is now captured by the explicit test callback when provided. Diagnostics separate `selectedModel` (the ID submitted by ZEARN) from `actualModel` (reported by the provider); providers that do not return an actual model identifier leave `actualModel` empty rather than claiming the selected alias was served. |
| Local model on a PC is not inherently reachable from Render | High | `LOCAL_LLM_URL` must be reachable from the backend host and protected (API token/private network/Cloudflare Access); localhost on a developer PC points to Render itself, not the PC. |
| Diagnostics history is process-local | Medium | Results live in a bounded in-memory map and are lost on restart/redeploy. Persistent audit history would need a schema, retention policy and tenant/admin access controls. |

## Using provider diagnostics

1. Deploy this backend change and open the Admin page. Enter the existing admin token in the page; the AI diagnostic controls send it only in the `x-admin-token` header and do not save it to local storage.
2. Load diagnostics to see configured model identifiers and the latest explicit result. A configured key is not shown as verified.
3. Select one provider and task, then run one check. A Vision check submits only a generated sample pixel, never camera frames or an uploaded file. Calls to hosted providers may be billable.
4. Use the returned category: authentication/permission (401/403), model/endpoint missing (404), rejected model/request capability (400), quota/rate limit (429), provider service error (5xx), timeout, or network failure. Correct the server-side configuration and redeploy, then run that provider's check again.
5. The actual provider is the one pinned for the request. `selectedModel` is the model ID ZEARN submitted. `actualModel` is populated only when the upstream response identifies the served model; it is blank otherwise.

The existing `/api/providers` endpoint remains a small compatibility summary for status widgets and is subject to ZEARN's global login gate; detailed model names and test metadata are on the admin-protected endpoint. Test history is in memory only. Probe rate limits are per process/IP and may reset on restart.

## Integration decisions and boundaries

- **Ollama / OpenAI-compatible self-hosting:** use the existing adapter rather than adding a second gateway SDK. ZEARN supports the OpenAI-compatible `/chat/completions` path and bearer/Cloudflare Access headers. Ollama documents that its OpenAI compatibility is a supported subset: [Ollama OpenAI compatibility](https://github.com/ollama/ollama/blob/main/docs/api/openai-compatibility.mdx). The Ollama CLI is installed on this PC, but its local API at `127.0.0.1:11434` did not respond during this audit; no model inference was verified end-to-end.
- **OpenHands:** defer runtime installation. It is a full coding-agent/server boundary, not a safe in-process model adapter. Before enabling it, ZEARN needs isolated per-project workspaces, container/runtime limits, filesystem/network allowlists, audit logs and approval gates for commands and destructive operations. Its repositories and enterprise components have distinct licensing; review the exact component/license before distribution: [OpenHands repository](https://github.com/OpenHands/OpenHands), [custom sandbox guidance](https://github.com/OpenHands/docs/blob/main/openhands/usage/advanced/custom-sandbox-guide.mdx).
- **OpenCode:** defer until the same isolation and approval boundary is in place. A second coding agent would duplicate project execution capability before that security boundary exists.
- **Transformers / model weights:** do not download a model blindly. The application can use a compatible inference endpoint; each model card must be reviewed for its individual license, hardware needs and accepted use: [Hugging Face model cards](https://huggingface.co/docs/hub/model-cards).
- **Frigate:** a separate local NVR/detection service is a better fit for continuous camera streams than sending every frame through a chat-model API. Its detector documentation notes accelerator/performance considerations and its event APIs provide structured event retrieval: [Frigate object detectors](https://docs.frigate.video/configuration/object_detectors/), [Frigate events API](https://docs.frigate.video/integrations/api/events-events-get/). No Frigate installation, camera stream or event pipeline was available to test; do not treat the existing chat Vision route as continuous surveillance analytics.
- **PaddleOCR:** not installed or wired in this change. OCR needs its own model/license review and image-level tests; the current AI provider test is not an OCR test.
- **Local hardware:** the target PC is reported as 16 GB RAM / Intel i5-1245U. No local model benchmark was run, so this change does not select a default model or claim a speed/quality target. Start with a small quantized model, measure RAM/latency under realistic load, and keep local inference optional so Render-hosted users do not depend on the laptop being online.

## Verification and limitations

The test suite covers the diagnostics metadata redaction/categories, provider-pinned vision behavior, task routing, and existing regression tests. A passing mock/unit test is not proof that Render credentials work. The admin probe is the required live acceptance check after deployment. A live successful hosted-provider check, a live Ollama model test, Vision response quality against real images, Frigate/PaddleOCR/OpenHands, and Render deployment are not verified by local tests.

Rollback: revert the diagnostics commit and redeploy. No database tables or production data are changed by this feature.

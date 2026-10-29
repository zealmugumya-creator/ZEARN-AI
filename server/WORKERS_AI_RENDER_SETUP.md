# Connect Cloudflare Workers AI to the ZEARN Render backend

Add these variables to the `zearn-backend` service in Render. Keep the token in
Render's secret-value field; do not put it in Cloudflare Pages, Git, or chat.

| Variable | Value |
| --- | --- |
| `CUSTOM_LLM_BASE_URL` | `https://api.cloudflare.com/client/v4/accounts/YOUR_ACCOUNT_ID/ai/v1` |
| `CUSTOM_LLM_KEY` | A Cloudflare API token with Workers AI access for this account |
| `CUSTOM_LLM_MODEL` | `@cf/openai/gpt-oss-20b` (text chat/coding) |
| `CUSTOM_LLM_MODEL_VISION` | `@cf/meta/llama-4-scout-17b-16e-instruct` (image/camera analysis) |
| `AI_PRIMARY_PROVIDER` | `custom_llm` (only if the existing service is not already using it) |

Use the Account ID from Cloudflare. Do not include angle brackets or add a
second variable name into any value. The text model stays on the OpenAI-
compatible `/v1/chat/completions` endpoint. For Cloudflare vision, ZEARN calls
the model's native `/ai/run/@cf/...` endpoint and sends the image as a data URI.

After saving, let Render rebuild/restart. Check `/health`, then test ordinary
text chat and a small image separately. Render logs should show a successful
`CompatibleLLM` request for text and `CompatibleLLM Vision` for image analysis.
If vision fails, check the Cloudflare model's account access/license and the
Render log's provider error. The model catalog currently lists Llama 4 Scout as
vision-capable; Workers AI usage may be billable, so check the account's current
pricing/limits before using it heavily.

The PC-hosted Ollama tunnel is independent: it additionally needs an always-on
PC, `cloudflared`, a protected Cloudflare Access service-token policy, and the
`LOCAL_LLM_*` settings in `LOCAL_INFERENCE_TUNNEL.md`. These settings do not
change or route traffic for AgriBridge.

References: [Workers AI OpenAI-compatible endpoints](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/), [Llama 4 Scout model](https://developers.cloudflare.com/workers-ai/models/llama-4-scout-17b-16e-instruct/), [Cloudflare's image-input tutorial](https://developers.cloudflare.com/workers-ai/guides/tutorials/llama-vision-tutorial/).

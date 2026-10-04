# Secure PC-hosted Ollama for Render

This connects the Render backend to Ollama on the PC without opening router ports or exposing Ollama directly. Requests travel over an outbound Cloudflare Tunnel and the public hostname must be protected by a Cloudflare Access service-token policy.

## Requirements

- A hostname in a domain managed through Cloudflare DNS (for example, `llm.example.com`). A `pages.dev` address alone is not a custom hostname for this purpose.
- Ollama running on the PC with the desired model already pulled. Ollama's default API is local at `http://127.0.0.1:11434`.
- `cloudflared` installed on the PC, and a remotely managed Cloudflare Tunnel configured to route `llm.example.com` to `http://127.0.0.1:11434`.
- A Cloudflare Access self-hosted application for that hostname. Its only allow policy should require a service token; do not add an `Everyone` allow rule.

## Configure

1. In Cloudflare Zero Trust, create a remotely managed tunnel and add a published application route: hostname `llm.example.com`, service `http://127.0.0.1:11434`. Start the tunnel on the PC using the command shown in Cloudflare. Keep the tunnel token private; it grants the ability to run that tunnel.
2. Create a Cloudflare Access service token and an Access application/policy for `llm.example.com` that accepts that token. Keep the client ID and secret private. Verify from a separate shell that an unauthenticated request is denied and an authenticated request can reach `https://llm.example.com/api/tags`.
3. In the Render dashboard, open the `zearn-backend` web service and add these environment variables under its Environment settings:

   - `LOCAL_LLM_URL=https://llm.example.com/v1`
   - `LOCAL_LLM_MODEL=qwen2.5:7b`
   - `LOCAL_LLM_CF_ACCESS_CLIENT_ID=<service-token client ID>`
   - `LOCAL_LLM_CF_ACCESS_CLIENT_SECRET=<service-token secret>`
   - Leave `LOCAL_LLM_KEY` blank for standard Ollama.

   Enter the secret values directly into Render's secret fields. Do not put them in Git, frontend code, screenshots, or chat messages. Saving the environment changes triggers a Render deploy/restart.

4. Confirm the Render deployment is healthy, then send a simple chat prompt and check the backend logs for `Local (qwen2.5:7b) OK`. If the PC is asleep, offline, or the tunnel is down, local inference will fail; the backend will fall through to any configured hosted provider.

Cloudflare Access headers are only sent when both Access values are configured and `LOCAL_LLM_URL` uses HTTPS. Redirects are rejected to prevent those credentials being forwarded elsewhere. Do not set the Cloudflare credentials on the public frontend/static site.

## Operational notes

- The PC must stay on and connected to the internet for Render to use its model. Local GPU/CPU capability and home upload speed determine response time.
- This tunnel carries prompts—and image payloads for local vision—from Render through Cloudflare to the PC. Use it only if that data flow is acceptable.
- This does not make the PC part of Render's private network; it is a public HTTPS hostname with a mandatory service-token gate.
- Cloudflare tunnel and Access setup requires a Cloudflare account and a suitable managed domain. If no such domain is available, use a model service on Render or another hosted inference provider instead; do not substitute a raw public Ollama port.

# Secure local Ollama gateway (PC-only until explicitly exposed)

ZEARN's backend already supports OpenAI-compatible local inference. This gateway is a narrow adapter for a later HTTPS bridge: it binds only to `127.0.0.1`, proxies only authenticated `POST /v1/chat/completions`, accepts text and bounded inline images, blocks tools/streaming/arbitrary URLs, and forwards only to a loopback Ollama URL. It does not install a tunnel or open a firewall port.

## Local verification

1. Confirm Ollama is running locally and the required model is installed. Its default local API is `http://127.0.0.1:11434/v1`.
2. Create a random secret locally (do not paste it into this repository or chat):

   ```powershell
   $bytes = New-Object byte[] 32
   $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
   $rng.GetBytes($bytes)
   $rng.Dispose()
   $gatewaySecret = [Convert]::ToBase64String($bytes)
   $gatewaySecret
   ```

3. In the same PowerShell window, configure the gateway and run it:

   ```powershell
   $env:LOCAL_MODEL_GATEWAY_KEY = $gatewaySecret
   $env:OLLAMA_BASE_URL = 'http://127.0.0.1:11434/v1'
   npm run local-model-gateway
   ```

The gateway binds to `127.0.0.1:11435`. It has no browser CORS permissions and its authorization key must be at least 32 bytes. To test it, use a second local terminal to POST one OpenAI-compatible request to `http://127.0.0.1:11435/v1/chat/completions` with `Authorization: Bearer <the secret>`; never include the secret in screenshots or transcripts. Stop it with Ctrl+C.

## Public bridge status

No public bridge is enabled. The Tailscale CLI is not installed on the inspected PC, no Funnel URL or public DNS is configured, and no gateway key has been created. Tailscale Funnel would make a public HTTPS URL, even though this gateway still requires the high-entropy bearer key. Do not enable it until the owner approves the public exposure and the key has been placed securely in both local and Render environment settings. Render should then use `LOCAL_LLM_URL=<HTTPS funnel URL>/v1` and `LOCAL_LLM_KEY=<same secret>`; do not put either value in Git.

### Proposed Funnel setup — review before enabling

This is the setup for the owner to review; **it has not been run**. Funnel makes the URL reachable by anyone on the internet, so the bearer key is the gateway's application-level protection. Tailscale encrypts the relay path, but Tailscale terminates HTTPS on this PC before forwarding to the local HTTP gateway. See [Tailscale Funnel overview](https://tailscale.com/docs/features/tailscale-funnel) and [the current CLI reference](https://tailscale.com/docs/reference/tailscale-cli/funnel).

1. Install the official Tailscale Windows app and sign in to the intended tailnet. In the Tailscale admin console, confirm MagicDNS and HTTPS certificates are enabled, and permit Funnel for this device using the tailnet policy. Funnel requires these settings and can expose HTTPS only on ports 443, 8443, or 10000.
2. Start Ollama and this gateway, then confirm a local authenticated test works. Generate a fresh random gateway key. Keep it only in the gateway process environment and Render's secret environment settings; do not send it in chat, screenshots, or Git.
3. Only after explicitly deciding to publish it, run this from an elevated/normal PowerShell terminal where the Tailscale CLI is installed, while the gateway is running:

   ```powershell
   tailscale funnel --https=8443 http://127.0.0.1:11435
   ```

   Tailscale should show the assigned `https://<device>.<tailnet>.ts.net` URL. Do not use `--yes`: the interactive confirmation is an intentional last check before internet exposure. The public URL points only at this gateway, not Ollama's port 11434.

4. Put `LOCAL_LLM_URL=https://<device>.<tailnet>.ts.net/v1` and `LOCAL_LLM_KEY=<same random gateway key>` into the Render service's environment settings, then restart/redeploy it. Never paste the secret into this repository or a screenshot.
5. To stop public access, run `tailscale funnel --https=8443 off` and verify Funnel status is off. Also remove the two `LOCAL_LLM_*` Render variables if the local PC should no longer serve inference.

The PC must remain powered on, signed in to Tailscale, connected to the internet, and running both Ollama and the gateway for local inference to work. If any condition fails, ZEARN must use its configured fallback provider or report that local inference is unavailable; this does not make local hardware continuously available.

This local gateway is independent of Cloudflare. It has not been live-tested against the installed Ollama instance, and the Ollama endpoint was previously observed stopped/unreachable. Unit/HTTP tests use fake local Ollama responses only.

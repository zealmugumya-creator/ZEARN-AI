# Isolated interactive project previews

The preview button currently supports saved React/Vite projects only. It reads the owner-scoped saved ZIP on the ZEARN backend, uploads the validated text files to E2B, installs packages with npm lifecycle scripts disabled, builds with Vite, serves the production build, and waits for an HTTP 200 response before showing the iframe. It does not execute a generated `npm` script or backend server.

## Operator configuration

In the ZEARN Render backend service, add these environment variables only after reviewing the E2B billing and sandbox setup:

- `ZEARN_PROJECT_EXECUTION_ENABLED=true`
- `ZEARN_PROJECT_PREVIEW_ENABLED=true`
- `ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD=<positive operator-declared amount>`
- `ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY=<positive integer>`
- `ZEARN_PROJECT_PREVIEW_TTL_SECONDS=600` (allowed range 60–600)
- `E2B_API_KEY=<E2B API key>`
- `E2B_PROJECT_PREVIEW_TEMPLATE=<separate reviewed template ID>`

Create a dedicated minimal E2B template with a supported Node.js/npm runtime. Do not bake API keys, credentials, private source, or production environment variables into that template. The E2B sandbox can execute the generated Vite config and source during the production build, so the template must be treated as an untrusted-code boundary. ZEARN passes no provider keys or app environment variables into it.

The monthly budget variable is a ZEARN-side enablement guard, not an enforced spending cap. Set provider-side billing/spending controls separately. Previews require the user to click “Run interactive preview”; that action uploads the saved source and can incur E2B and package-registry usage. Npm egress is restricted to `registry.npmjs.org`; other sandbox egress is denied. The E2B preview port is publicly reachable by its temporary URL, so anyone who receives that URL can view the generated app until stopped or expired.

If these variables are absent, the feature remains disabled and the API reports a configuration error without exposing secret values. No migration is required. E2B sandbox state is process-local in ZEARN; if the Render process restarts, the preview can stop responding before its provider TTL. Users should stop previews when finished.

## Limits and acceptance

- Supported: root `package.json`, root `index.html`, Vite dependency, text files accepted by ZEARN's project runtime validator.
- Not yet supported: arbitrary frameworks, backend services, persistent preview state across Render restarts, Playwright-driven browser tests, browser console collection, or full-stack project networking.
- The app marks a preview available only after the isolated install/build/start/readiness path succeeds. A mocked SDK test verifies orchestration and cleanup, but does not prove E2B credentials, the configured template, real npm installation, or public browser embedding. Those need a live disposable project after operator configuration.

E2B's JavaScript SDK exposes a sandbox port host and background command lifecycle in its [official sandbox reference](https://docs.e2b.dev/sdk-reference/js-sdk/v2.6.2/sandbox); the E2B SDK package installed in this repository also supplies the corresponding runtime types.

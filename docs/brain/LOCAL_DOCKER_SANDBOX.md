# Free local sandbox (Docker) for the brain

Runs generated-project checks (`npm test`, `npm run build`, `npm run lint`, `python -m unittest`) in a throw-away Docker container on **your own machine**. No E2B/Daytona bill.

## What the container gets
No network, all capabilities dropped, `no-new-privileges`, read-only root, 512 MB RAM, 1 CPU, 256 processes, 90 s max, removed afterwards. Files go through the same validator as E2B (path safety, secret scan, size caps).

## Limits (be honest)
- Containers share your PC's kernel: weaker than E2B's VMs. Use for your own code, not hostile code.
- **Render cannot use it** (no Docker there). It works only when the ZEARN server runs on a machine with Docker (your PC).
- With no network, dependencies must already be in the image. Use an image that has what you need (e.g. `node:22-alpine`); projects that need `npm install` will fail until a prepared image is used.
- Not used for `local-only` data policy or when nested Docker is required.

## Turn it on (on the machine running the server)
```
ZEARN_PROJECT_EXECUTION_ENABLED=true
ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD=1
ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY=1
ZEARN_DOCKER_RUNTIME_ENABLED=true
ZEARN_DOCKER_RUNTIME_IMAGE=node:22-alpine
```
Install Docker Desktop first and `docker pull node:22-alpine` once. If E2B/Daytona are configured they are still preferred; Docker is the last standard fallback.

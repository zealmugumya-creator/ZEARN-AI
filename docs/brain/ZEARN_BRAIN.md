# ZEARN Brain & Neural Net

> **Status (audit 2026-11-06): DORMANT.** `server/brain/*` and `server/neural/*` are not mounted by `server/index.js`, so nothing here runs in production, and `ZEARN_BRAIN_ENABLED` only gates `server/brain/routes.js` (which is never registered). The live brain is the `server/brain*.js` stack (`brainRoutes`, `brainOrchestrator`, `brainPlanner`, `brainExecutor`, `brainRuntime`, `brainVerifier`), gated by `ZEARN_PROJECT_EXECUTION_ENABLED` and a configured sandbox. Setting `ZEARN_BRAIN_ENABLED` on Render does nothing. See `docs/DORMANT_CODE.md`.

Native Node port and hardening of the "Cognitive Core" Python package. Additive: no existing route or module was replaced.

## What it is

| Part | File | What it does | Evidence |
|---|---|---|---|
| Orchestrator | `server/brain/orchestrator.js` | plan → execute → verify → repair loop, streamed as events | `tests/brain.test.js` |
| Planner | `brain/planner.js` | model output → validated JSON steps; deterministic fallback | tested |
| Executor | `brain/executor.js` | runs one step, records real stdout/stderr/exit code | tested |
| Verifier | `brain/verifier.js` | success only from fresh exit codes (see below) | tested |
| Tools/policy | `brain/tools.js` | path validation, command block/approve policy | tested |
| Sandbox | `brain/sandbox.js` | E2B microVM adapter (off unless enabled), in-memory test double | tested with a fake SDK; **not run against real E2B** |
| LLM bridge | `brain/llmBridge.js` | wraps `callAI`; treats `provider:'offline'` as an error | tested |
| Neural MLP | `neural/mlp.js` | pure-JS network, backprop + Adam + early stopping | gradient-checked, learns XOR |
| Router | `neural/router.js` | task → expert, masks unavailable experts, explicit fallback | tested |
| Training | `neural/train.js`, `scripts/train-router.mjs` | trains from JSONL, reports baselines | tested |
| Episodic memory | `neural/episodicMemory.js` | recalls similar past runs as planner hints | tested |
| API | `server/brainRoutes.js` | `POST /api/brain/runs` (SSE), `GET /api/brain/status` | HTTP tests |

## Defects found in the original package (and fixed)

1. **Wrong stack.** FastAPI/PyTorch cannot be mounted in this Express app; it would be a second service. Ported to Node.
2. **Verifier could never see written files.** It scanned only *read* snapshots, so the placeholder check (`example.com/api`) never fired on code the agent wrote. Now scans files actually written.
3. **No freshness check.** A passing test run from *before* a code change counted as proof. Now evidence older than the last write is rejected as stale.
4. **"ERROR" substring = failure.** A passing test suite that prints "error handling" failed verification. Now uses exit codes plus explicit "N failed" summaries.
5. **No evidence = pass-through risk.** If no build/test ran, the original build/test flags were False; here "no evidence" is explicitly a failure with its own message.
6. **Repair loop never stopped on no-progress** and ran every repair step even after a failed install. Now stops at the first failed check and aborts on repeated identical failures.
7. **Docker sandbox wrote files to the host** (`/tmp/zeorn-*`) while commands ran in a container with a different mount, so writes were invisible to commands. Dropped; the supported isolated backend is E2B (already used by this repo).
8. **E2B adapter awaited a synchronous SDK, passed `envs` loosely, and treated every error as a timeout.** Rewritten to surface real exit codes; internet access off by default.
9. **Substring blocklist** (`"halt" in command`) is bypassable and also blocks harmless commands like `npm run asphalt`. Replaced with regex policy + human-approval tier; documented as second line of defence only.
10. **Path traversal not validated** (`write_file` accepted `../`). Now validated; `.git`, `node_modules`, real `.env` refused.
11. **`callAI` failure looked like success.** It returns an error string with `provider:'offline'`; the planner would have tried to parse it. Bridge now throws.
12. **GRU "working memory" had no training signal** — an untrained GRU outputs random vectors dressed as memory. Replaced by similarity-based episodic memory; add a learned model only once real run logs exist.
13. **Unchecked router labels by index** — reordering experts silently corrupts datasets. Labels are expert names.
14. **No auth, limits or validation on the API.** Added identity middleware, input validation, concurrency cap, opt-in flag, abort on disconnect.

## Honest status of the neural router

Trained on the 80-example **synthetic** seed set (`neural/data/router-seed.jsonl`), held-out accuracy was **0.70**, against **0.75** for a keyword heuristic and 0.25 for majority class. So today the network does *not* beat the heuristic, which is expected with 80 hand-written rows. **No trained model file is committed**; without one the router reports `fallback: true, reason: "no trained router model loaded"`. It becomes worth enabling after you log real routing outcomes (a few hundred rows) and the held-out number beats the keyword baseline. Train with:

```
cd server
node scripts/train-router.mjs your-data.jsonl neural/data/router-model.json
```

## Turning it on (nothing runs by default)

(Applies only if this dormant code is ever mounted. For the live brain skip `ZEARN_BRAIN_ENABLED`.) Set on Render: `ZEARN_BRAIN_ENABLED=true`, plus the existing `ZEARN_PROJECT_EXECUTION_ENABLED=true`, `E2B_API_KEY`, `E2B_PROJECT_TEMPLATE` and the budget/concurrency variables. E2B usage is billed by E2B; set a spending limit in their dashboard first. The sandbox has no internet by default, so `npm install` needs a template with dependencies preinstalled or a deliberate decision to allow internet.

## Not done / limits

- Not run against a real E2B sandbox or a real model chain; unit tests use fakes.
- The Workspace UI "Run agent" button is not built; the endpoint streams events ready for it.
- No live preview URL yet; `preview_url` from the original package was never populated there either.
- Episodic memory is in-process only (lost on restart).

## Self-knowledge and learning (`server/cognition/`)

What this is: *functional* self-knowledge that can be measured and falsified. What it is not: evidence of consciousness. ZEARN's answer to that question is fixed and honest (`CONSCIOUSNESS_STATEMENT`): it does not know, and nothing it can measure would settle it. Nothing in this layer should be described to users as awareness or sentience.

| Piece | Behaviour |
|---|---|
| `outcomeLog.js` | Records verifier-derived success/failure per capability, plus ZEARN's own forecast made *before* the attempt. Rejects non-boolean "success". |
| `capabilityLedger.js` | Per capability: attempts, success rate, 95% Wilson interval. `unproven` (<5 attempts) / `demonstrated` (lower bound ≥ 0.6) / `weak` / `inconclusive`. Small samples can never be called capable or incapable. |
| `selfReport.js` | Grounded text generated from the ledger, plus **self-prediction accuracy** (Brier score vs. a constant guess, calibration error). `GET /api/brain/self`. |
| `learningLoop.js` | Turns verified successes into router training rows. Retrained model is promoted only if the 95% lower bound of accuracy on an untouched test set beats the keyword, majority-class and current-model baselines. |

Bug caught while building it: the first gate scored the model on the same set used for early stopping and promoted a model trained on random labels. A test now guards against that.

Privacy: outcome task text is stored only if `ZEARN_BRAIN_LOG_TASKS=true` (in memory, lost on restart). Without it, capability stats still work but the router cannot be retrained from them.
Limits: needs real runs to mean anything; with zero history the report says so. Persistence of the outcome log to the database is not done.

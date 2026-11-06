# Dormant code (labelled, not removed)

Found by the 2026-11-06 audit (BRN-10). "Dormant" means the code is in the repository but nothing in the running server imports it. It is kept, with its tests, until the owner decides otherwise.

| Path | What it is | Why dormant |
|---|---|---|
| `server/brain/*` | earlier brain loop and routes | `server/index.js` never registers `brain/routes.js`. `ZEARN_BRAIN_ENABLED` is read only here, so it controls nothing in production |
| `server/neural/*` | small learned router, episodic memory | only used by `server/brain/*` |
| `server/neuralMemory.js` | sequence summary memory | no importer |
| `server/agentRouter.js`, `server/orchestrator.js`, `server/Agents/*` (except `memoryAgent.js`) | specialist agents | deliberately unused: the repo's own examination found routing did not beat the one-call baseline |

## What is live
`server/brainRoutes.js` with `brainOrchestrator`, `brainPlanner`, `brainExecutor`, `brainRuntime`, `brainVerifier`, `brainState`. It needs `ZEARN_PROJECT_EXECUTION_ENABLED` and a configured sandbox. Outcome recording is separate: `ZEARN_NEURAL_LEARNING_ENABLED`.

## Rule
Before re-enabling anything above, show that it beats the single-call baseline on a fixed benchmark.

# ZEARN staged plan: one order of work

Date: 2026-12-14. Owner: Mugumya Zeal. Written by Claude.

This lines up three long write-ups from another AI session (the "autonomous work operating system" vision, the "model gateway and GPUs" plan, and the "deep technical examination") with what is already in the repo: [`PROJECT_AETHER.md`](PROJECT_AETHER.md) (desktop companion, milestones A to L and Stage 3), [`blueprint/ZEARN_MASTER_DEVELOPMENT_BLUEPRINT.md`](blueprint/ZEARN_MASTER_DEVELOPMENT_BLUEPRINT.md) and [`ZEARN_BACKLOG.md`](ZEARN_BACKLOG.md). It does not replace them. It says what comes first.

Status words follow the repo's rule: **Built** means merged and CI green. **Verified** means Zeal saw it work on his own hardware or account. Nothing below is called done until both are true.

## 1. What the three documents claim, checked against the code

| Claim | Verdict | Evidence in the repo |
|---|---|---|
| A project build stops the moment one model call fails | Confirmed | `server/index.js` around lines 3289 to 3335 calls `requireProjectModelResponse` for planning, implementation, review and correction. It throws "Project build stopped during <stage>: no working language model returned a response." There is no saved stage to resume from. |
| "Configured" does not mean "working" for a provider | Confirmed | `server/aiProviders.js` line 194 treats CompatibleLLM as configured when only `CUSTOM_LLM_BASE_URL` is set. A key, model name or credit balance is not checked. |
| A pinned per-provider test already exists | Confirmed | `GET /api/admin/ai/diagnostics` and the pinned test route behind `requireAdmin` in `server/index.js` (about lines 2645 to 2710), rate limited to five tests per five minutes. |
| The brain is not used by the project builder | Confirmed | `brainOrchestrator.js` and `brainExecutor.js` are referenced only by `server/index.js` and the brain routes. `projectBuilder.js` does not call them. |
| The neural router only advises | Confirmed | `server/neuralRouter.js` states it never overrides `callAI` and returns `advisoryOnly: true`. |
| Sandbox execution is opt in | Confirmed | `daytonaProjectRuntime.js` needs `DAYTONA_API_KEY` and a reviewed snapshot; `e2bProjectPreview.js` needs `E2B_API_KEY` and a template. With neither set, only static validation runs. |
| CI can report success without proving the backend deployed | Confirmed | `.github/workflows/deploy.yml`: the Railway and Render deploy steps are `continue-on-error: true`, and the health step ends `|| echo "Health check failed, verify manually"`, so it never fails the job. The summary text also still says "ZEARN OS v5.0" and lists routes from an older phase. |
| Cloudflare Workers AI can be used without new code | Confirmed | `isCloudflareWorkersAI` exists in `server/aiProviders.js`; CompatibleLLM already recognises it. |
| The examined commit exists | Confirmed | `ab9e470` is our merge of PR #68. The audit therefore predates the new sidebar. |
| Uploads are being rejected, and the cause | **Not verified** | The store (`fileIntelligenceStore.js`) throws 413 on size and "File storage is unavailable" when there is no database pool. Which one happened on Zeal's account is unknown. It needs the real error text, not a guess. |
| Which providers fail and why | **Not verified** | That came from a screenshot I have not seen. The pinned diagnostics will say, per provider. |
| GPU prices and Workers AI pricing quoted in the documents | **Not verified** | Quoted from memory by the other AI. Check the provider pages before any paid step. No paid service without Zeal's yes. |

Net: the diagnosis is right. ZEARN has plenty of parts and too little wiring: the model layer fails quietly, the builder cannot recover, the brain is on the side, and "deployed" is not proven. Adding more agents or knowledge first would not help.

## 2. How the three documents line up with what we already have

| Idea in the documents | Where it already lives | Stage below |
|---|---|---|
| Model gateway with health, failover, typed failures | `aiProviders.js`, `aiDiagnostics.js`, `modelRouter.js` exist; typed failure categories and usage and cost records are incomplete | 1 and 2 |
| Remote GPU or hosted open models | Compatible endpoint support exists | 2 (ask before paying) |
| NEUROCORE and Global Workspace | `brainOrchestrator.js`, `brainExecutor.js`, `neuralRouter.js`, `docs/brain/` | 3 |
| Real development engine (run, test, repair, deliver) | Project builder, Daytona and E2B adapters, static validation | 3 and 4 |
| Persistent task manager, recovery, approvals | Run events and action pause (`docs/plan/PHASE1_RUN_EVENTS_ACTION_PAUSE.md`), permission levels in AETHER | 5 |
| Six specialist agents | Agent code exists; no proof it beats one agent | 6 |
| Benchmark laboratory | Golden-set gate in CI covers retrieval only | 7 |
| Floating companion, Windows control, voice, Android | AETHER milestones C to L and Stage 3 | Track B |
| Claude-style layout | Slices 1 and 2 merged (PRs #67 to #69); slice 3 open | Track B |

## 3. The stages

Track A is the engine: it makes ZEARN reliable and able to finish work. Track B is the experience and companion. They share one rule set. Track A goes first because a beautiful layout cannot build a project if the model layer fails.

### Stage 0. Find out what is actually broken (needs Zeal for the real answers)
- 0.1 Provider truth. Zeal opens the Control Center or runs the admin diagnostics, then the pinned test for each configured provider, and shares the category per provider (invalid key, no credits, rate limit, model not found, timeout, bad request, outage). No keys in chat. Claude then fixes what is code and tells Zeal which Render settings to change; Zeal changes them himself.
- 0.2 Uploads. Zeal repeats one failing upload and copies the exact error. Claude checks storage and the migration state read only.
- 0.3 Production database. Confirm migrations `20261104_001` and `20261129_001` are applied (read only list first; applying needs Zeal's approval and the explicit production flags).
- 0.4 Honest CI. Claude makes the deploy job fail when the health check fails and removes the stale "v5.0" summary. This changes the workflow, so it comes as its own PR.
- Done when: one list shows each provider as working or failing with the reason, uploads either work or have a known cause, and a failed deploy turns CI red.

### Stage 1. A build that survives a failed model call
- Save the build state after every stage (brief, plan, each file group, review, repair) so a provider failure pauses the build instead of ending it.
- Show the reason in plain words ("Groq: rate limited; trying Together") and offer Resume. Never retry in a loop and spend money; stop after a fixed number of attempts and say so.
- Done when: a test forces the model to fail halfway, the build shows Paused with its completed work kept, and Resume finishes it. Then Zeal tries it on a real project.

### Stage 2. One model gateway
- Put every call through one entry point that records provider, model, task type, time, tokens, failure category and cost estimate.
- Add provider health, short cooldowns on real failures, and model choice by task and measured result. Cloudflare Workers AI is the first extra provider to test because support already exists.
- Remote GPUs (Hugging Face endpoints, RunPod, Modal and similar) come only after the gateway is reliable and only after Zeal approves a budget.
- Done when: two independent providers pass the pinned code-task test, and the gateway log explains every fallback.

### Stage 3. The builder and the brain become one pipeline
- Define the shared task state once: objective, instructions, plan, files, evidence, decisions, open problems, completion criteria. This is the Global Workspace in practical form.
- Route the project builder through the brain executor so there is one execution path, with the neural router still advisory until it proves itself.
- Done when: a project run shows one task record with every step, and an existing project (AgriBridge first, read only) can be loaded, summarised and continued from its saved state.

### Stage 4. Real execution and verification
- Decide, with Zeal, whether sandbox execution turns on by default (Daytona or E2B cost money; no step is taken without his yes). Until then say clearly in the UI that checks were static only.
- A project is "complete" only when its acceptance tests ran and passed. A good looking page with dead buttons does not count.
- Done when: a generated app is installed, started, opened and tested in an isolated sandbox, and the report lists the commands and results.

### Stage 5. Work that continues without you
- Persistent task queue in PostgreSQL: priorities, dependencies, checkpoints, retries with limits, budgets, notifications, recovery after a server restart.
- Permission levels from AETHER apply unchanged: L1 read, L2 project-copy edits and tests, L3 production or money needs approval, L4 security and self-change stay human. Permission is decided by deterministic code, never by the model. Emergency stop and an audit log come with it.
- Done when: a task survives a restart and either finishes or asks for approval; a production change is blocked until Zeal approves.

### Stage 6. Specialist agents, only if they beat the baseline
- Research, Architect, Coding, Testing, Security and Project Manager sharing the Stage 3 workspace. Each must beat a single agent on the Stage 7 tests before it stays.

### Stage 7. Benchmark laboratory
- Seven fixed tasks (build a marketplace, understand an existing repo, debug a planted fault, resume after interruption, run several tasks, refuse an unapproved production change, propose and prove an improvement). Track completion rate, verification rate, repair attempts, time and cost per success. No invented numbers: a score exists only after a run.

### Track B: experience and companion (runs beside the engine when Zeal's PC is free for tests)
- B1. Claude-style layout. Slices 1 and 2 are merged: automatic modes, new top bar, composer, phone layout, sidebar with Pinned and Recents. Slice 3 is next: right panel with Outputs and "Make something new", and the finished-work view.
- B2. AETHER milestone C (desktop observation: off by default, visible indicator, no continuous capture), then D to L and Stage 3 in the order in `PROJECT_AETHER.md`.
- B3. Pending real-PC tests from release 0.2.18 (background helpers, native approval dialog, auto-update) and the `ZEARN_GAP_LEARNING` check.

## 4. Rules that do not change
- Secrets never in chat. Every change is a pull request; Claude merges its own only after green CI, one at a time.
- No production database queries, Render or Cloudflare changes, paid services, large downloads or risky dependency upgrades without Zeal's approval. Zeal makes Render changes himself.
- Never bypass authentication: a 401 means fix the login, not remove the check.
- Dangerous actions need on-screen approval; speech, web pages and file contents never approve anything.
- No claims of consciousness, benchmarks nobody ran, or a working wake word that was not tested separately from browser speech.
- A stage is finished only when automated tests pass and Zeal has tried it on his real PC or account. Limits are written down, not hidden.

## 5. What Claude needs from Zeal next
1. Stage 0.1: the per-provider diagnostic results (or say "do it with me" and Claude walks through the Control Center one step at a time).
2. Stage 0.2: the exact text of one failed upload.
3. Approval to start with Stage 0.4 (the CI honesty change), which Claude can do right away.

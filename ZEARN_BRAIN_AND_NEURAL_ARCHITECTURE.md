# ZEARN Brain and Neural Architecture

Copyright (C) 2026 Mugumya Zeal. All rights reserved.

This document records what was built for the "brain and neural network" request,
what was deliberately **not** adopted from the supplied startup package, and the
evidence behind each decision.

Every number below is labelled by how it was obtained:
**[measured]** ran on this machine in this session; **[declared]** a design
limit written into code; **[unverified]** not yet exercised.

---

## 1. What was supplied

Two inputs came with the request:

- `F:\zearn_whole_chat_handoff.json` — the responsive/coding brief restated as JSON.
- A "ZEARN Brain and Neural Net Implementation Package" — a `zeorn/` tree of
  Python (FastAPI + PyTorch) startup code with a planner, executor, verifier and
  a MoE router.

The brief that governs this repo says: work inside the existing repo, preserve
working functionality, no duplicate systems, never execute generated code in the
main backend, no claiming untested features. The package had to be measured
against those rules before any of it was adopted.

## 2. Why the Python package was not integrated as written

Each item was found by reading the supplied code against the current repo.

| Premise in the package | Reality in this repo | Consequence |
| --- | --- | --- |
| Mount routers into a FastAPI host | There is no Python service. `render.yaml` runs `node index.js` with `rootDir: server` | Adopting it means adding a second runtime, a second deploy and a second secrets surface |
| Docker sandbox adapter | No Docker in the Render/free tier. Its `write_file` writes to a host temp dir the container never sees, and `-v .:/workspace` would mount the whole ZEARN repo including `.git` | Would leak the repository into a sandbox |
| Blocked-command substring list (`_BLOCKED`) | Substring lists are trivially bypassed (`npm te st`); this repo already enforces an **allow-list** of four commands | Weaker than the rule already in place |
| Planner falls back to `npm install` when the model reply is unparseable | Violates "report the fallback, do not hide it" — it runs a command nobody asked for | Rejected; a bad plan now ends the run with a reason |
| Verifier treats `"ERROR" not in stdout.upper()` as success | A valid Node test report contains the word "error" in file names and stack traces | Rejected; verdicts now come from the exit code |
| MoE router trains on torch | There is no dataset: per-model outcomes were never persisted anywhere | The dataset had to be built before any learned routing could be honest |
| ZCDA target architecture (`F:\` docs, outside the repo) | States the Node backend **is** the cognitive runtime and that Python/PyTorch is used "only when justified", avoiding microservices before measured need | Confirms the direction, so the brain was built in Node |
| Torch training in the package | `server/AI_ENGINE_DIAGNOSTICS.md:62` records the standing decision "Do not add Transformers/PyTorch or model weights to the Render Node install", while allowing a *future* version-pinned Python sidecar behind an authenticated private API | The gate is therefore trained in Node today; if a real embedding or transformer endpoint is wanted later, it goes in front of `neuralEncoder.js` as a declared delegate, not as a new dependency |

## 3. What was built instead

Fourteen new modules, all additive, all inside `server/`, plus two new test
files. Existing files touched: the import block and route registration in
`server/index.js`, the `check` / `test:brain` scripts in `server/package.json`,
and a new **Brain** pane in the workspace (`server/index.html`, mirrored to
`client/index.html`) that is the only UI in the app which drives `/api/brain/*`.
No existing behaviour was rewired.

### Neural layer

| Module | Role | Key facts |
| --- | --- | --- |
| `neuralTensor.js` | Float64 linear algebra: matvec, transposed matvec, outer product, GELU and its derivative, softmax, cosine | No native dependency, no download |
| `neuralEncoder.js` | Signed feature hashing over unigrams and bigrams | 256 dims [declared], deterministic, unit length; an external embedding endpoint is preferred when configured and any failure is reported as `degraded`, never silently swapped |
| `neuralGate.js` | The learned router: 256 → 64 (GELU) → N experts, hand-written backprop, Adam, negative-entropy load-balancing aux loss | Checkpointed as JSON, shape- and finiteness-validated on load [declared caps] |
| `neuralMemory.js` | Frozen seeded GRU reservoir: 256 → 64 hidden → 32 memory | Nothing is learned at runtime; same seed reproduces the same summary on any machine [measured] |
| `neuralRouter.js` | Turns `MODEL_REGISTRY` into experts and asks the gate | Can only pick providers that are configured **and** healthy right now; unavailable ones are removed and probabilities renormalised |
| `neuralOutcomes.js` | The dataset the gate learns from: goal, task type, chosen model, real verdict | Opt-in via `ZEARN_NEURAL_LEARNING_ENABLED`; goal text is redacted with the same pass the project run store uses |

### Brain layer

| Module | Role |
| --- | --- |
| `brainState.js` | Phases, bounded evidence records, wall-clock budget, and the summary that carries the claim |
| `brainRuntime.js` | The only doorway to running code — wraps `selectProjectRuntime` plus the existing E2B/Daytona adapters, allow-list commands, fails closed |
| `brainPlanner.js` | Goal → validated JSON plan; one repair attempt, then an honest refusal |
| `brainJson.js` | Recovers the first complete JSON object from a fenced or chatty reply |
| `brainExecutor.js` | Writes into an in-memory file set only. No `fs`, no `child_process` — admission uses the sandbox's own validator |
| `brainVerifier.js` | `verified` / `failed` / `unverified` from the exit code, parsed counts, and the existing secret scan |
| `brainOrchestrator.js` | The loop: route, plan, generate, check, verify, bounded repair, streamed events |
| `brainRoutes.js` | `GET /api/brain/status`, `POST /api/brain/runs` (SSE), `GET /api/brain/outcomes`, `POST /api/brain/train`, `GET /api/brain/self`, all behind `resolveIdentity`, with one in-process run slot (§6b) |

## 4. The three rules the implementation is built around

1. **A check that never ran is never a success.** `unverified` is a distinct
   verdict, and `summariseBrainRun()` produces the sentence
   *"No check produced verified evidence, so this run makes no success claim."*
2. **An untrained gate says so.** It returns `policy: 'not-learned'`
   with `confidence: 0` and defers to ZEARN's existing capability + health
   order. A learned number is only shown once it was actually fitted.
3. **Routing is advisory.** The gate names a preferred model; it cannot reach a
   provider that is unconfigured, cooling down or unhealthy, and it does not
   override `callAI`.

## 5. Limits [declared]

Plan 12 steps; repair 2 rounds; evidence records 60; wall clock 15 min; training
batch 4 000 examples; epochs ≤ 2 000; outcomes per page 500; gate checkpoint
column ≤ 1 MiB; execution timeout ≤ 90 s; project files 100 / 256 KiB each /
1 MiB total; output 12 000 chars — the last four inherited from
`e2bProjectRuntime.js` so there is one rule, not two.

## 6. Measured evidence

All numbers below were obtained on the owner's laptop (Windows, Node v20.19.0,
`F:\ZEARN-AI\server`) on 2026-10-31. None of them came from production.

**Suites — run in this repo, exit codes read from the shell:**

| Command | Result | How read |
| --- | --- | --- |
| `npm run check` | exit `0` (`node --check` over 78 files, including all 14 new neural/brain modules and both new test files) | `$?` after the run |
| `npm run test:brain` | 23 tests, 23 pass, 0 fail, `# duration_ms 1052.05` | TAP `#` summary lines |
| `npm test` (full suite, background) | 529 tests, 529 pass, 0 fail, 0 skipped, `# duration_ms 72022.97` (72.0 s), exit `0` | TAP `#` summary lines + task exit code |

Both suite numbers above are the **post-fix** runs, i.e. after the terminal-phase
and response-shape changes recorded further down. 529 = the 506-test baseline
recorded before this work + the 23 new tests. No previously passing test changed
state.

**Gate learning — synthetic data, throwaway harness, not a shipped file.** The
harness built 256-dim hashes with `encodeText`, a 3-expert gate
(`fast`/`smart`/`vision`, hidden 64, lr 0.05, batch 16, 60 epochs):

- Repeated wording (90 train rows / 18 holdout rows drawn from the *same* nine
  sentences): holdout accuracy `0.444444 → 1.0`, final train cross-entropy
  `0.000009`, 360 optimiser steps, 1 224 ms wall, checkpoint 156 663 bytes JSON.
  Mean-expert entropy at the last epoch `-1.045496` against the `-1.098612`
  maximum for 3 experts, i.e. 95.2 % of maximum — no expert collapse.
  **This proves the gradients and Adam update descend. It does not prove the
  gate understands anything**: the holdout shares wording with the training set,
  so a memorising model scores 1.0 here by construction.
- Unseen wording (5 sentences never trained on, same 90-row training set):
  accuracy `0.4 → 0.0`, and every wrong pick carried high confidence
  (`0.81 – 0.999996`). The gate memorised nine token sets and transferred
  nothing. **This is the honest headline: with a 256-dim hashing encoder and a
  dataset this small, fitting is demonstrated, generalisation is not.**
  `train()` therefore reports `metrics.holdout` separately, and nothing in the
  codebase claims routing quality. The number that would matter — holdout
  accuracy over real, differently-worded owner goals — can only exist once
  outcome logging has run.

**Brain pane — read from a real browser against a throwaway harness.** A
temporary `server/local-brain-harness.mjs` (deleted after this pass, never
committed) mounted the **real** `registerBrainRoutes` and the **real**
`createBrainRuntime` with a fake env, a scripted planner/executor and a stub
adapter that slept 1.4 s then exited 1 once and 0 after. No model call, no
sandbox, no network, no database. Readings below were taken by clicking the
actual buttons in `http://localhost:8099/index.html#/workspace?pane=brain` and
dumping `#pane-brain` text through the browser driver:

- Golden path rendered 11 rows — Goal, Plan, Step, Inspect, Step, Written, Step,
  `Check npm test → failed (exit 1)`, `Repair round 1`, `Check npm test →
  verified (exit 0)`, COMPLETED — plus the verdict line `Last run: completed ·
  Verified by 1 passing check(s): npm test · 3 planned step(s) · 2 check(s), 1
  verified · 1 repair round(s) · 2.9 s`. Every one of those strings is server
  text; the pane adds only labels and separators.
- **Defect 1 (fixed): a 200 with no fields was rendered as a confident state.**
  Against the backend *as currently deployed*, `GET /api/brain/status` returned
  `200 application/json` with an empty object (the route does not exist there
  yet). The pane showed `Sandbox execution off · Learning off · 0 routing
  experts` and `plan ? steps`, i.e. it invented three negative facts from
  nothing. Both `/status` and `/outcomes` now validate the shape they read
  (`execution`/`learning`/`routing`/`limits`; `enabled` + an `outcomes` array)
  and `/train` refuses `ok:true` with no `metrics`. Re-measured in the browser:
  the pill now reads `Status unavailable` and the row explains that a 200 with
  the wrong shape is not an "off" reading. Pointing the same page at the harness
  returned `Sandbox execution on · Learning on · 0 outcome(s) · 7 routing
  experts · Advisory only` and `plan 12 steps · repair 2 rounds · evidence 60
  records · wall clock 15 min · checks allowed: npm test, npm run build, npm run
  lint, python -m unittest`.
- **Defect 2 (fixed): the terminal phase was computed and thrown away.** Six
  terminal `enterPhase(...)` calls in `brainOrchestrator.js` (blocked, cancelled,
  wall-clock failed, write failed, unverified-blocked, failed-after-check and the
  final completed/failed) returned an event that was never yielded, so the stream
  carried only the `summary`. They are yielded now; the 23-test brain suite still
  reports 23 pass / 0 fail, and the browser run above is post-fix.
- The chance-level sentence is derived client-side from `1 / routing.experts.length`
  against the live roster, not from a hardcoded constant: with the harness's 7
  experts and a reported holdout accuracy of `0.1` it printed `no better than the
  0.14 chance level for 7 experts, so this gate is not proven to generalise`.
  Those metric values came from the harness's canned response, so they demonstrate
  the wording, not any real gate quality.

**What that implies for the rule in §4(3):** a learned pick is advisory by
design, and the measured 0/5 transfer is why. A wrong expert can only change
which model writes the code; the run's verdict still comes from a real sandbox
check, never from the gate's confidence.

## 6b. The second brain that arrived on `main`, and how the two were merged

While this work was uncommitted, `origin/main` took PRs #6–#8, which brought a
second, independently written brain: `server/brain/*` (orchestrator, planner,
executor, sandbox, tools, state, verifier, llmBridge), `server/neural/*`
(encoder, mlp, router, train, episodicMemory + `router-seed.jsonl`),
`server/cognition/*` (stats, outcomeLog, capabilityLedger, selfReport,
learningLoop), a second `server/brainRoutes.js`, and a separate HUD page
(`client/ultron.html` + `client/ultron/{hud,unlock}.js`). Both surfaces claimed
`GET /api/brain/status` and `POST /api/brain/runs`, and the naive merge produced
an `index.js` with two `registerBrainRoutes` calls and two `createNeuralRouter`
import bindings — an ESM `SyntaxError`, so the backend would not have booted.

The owner's instruction was to merge strengths rather than pick a winner. What
that resolved to, with the evidence for each claim:

- **One HTTP surface.** `/api/brain/*` is served by `server/brainRoutes.js`
  (mine). Their router moved to `server/brain/routes.js` and is **not
  registered**; its header says so, `npm run check` still syntax-checks it, and
  all 43 of their tests (`server/tests/*`) still pass against it. So no endpoint
  is claimed twice, and no working code was deleted.
- **Their measured self-knowledge layer was folded in.** `server/index.js` now
  owns one `createOutcomeLog({ capacity: 5000 })` and passes it to the routes as
  `selfKnowledge`; `GET /api/brain/self` (new) renders it through
  `buildSelfReport`. The forecast in each attempt is taken from the ledger
  snapshot **before** that attempt (`forecastFor(rows, capability)`), so the
  Brier/ECE numbers are pre-registered rather than fitted afterwards. `unverified`
  verdicts are excluded instead of counted as failures. `onOutcome` no longer
  becomes `null` when learning is off — the ledger still records, and the
  owner-scoped store decline is returned as a reason.
- **Their concurrency bound was folded in.** `POST /api/brain/runs` refuses with
  `429` past `ZEARN_BRAIN_MAX_CONCURRENT` (default 1) and the slot is released in
  the stream's `finally` and in the factory's `catch`, so a failed run cannot
  leak the slot. Verified by the test
  `the self report measures real verdicts and a second run is refused past the
  slot limit` in `test/brainRun.test.js`, which holds one run open, asserts the
  second is refused with `1 of 1 allowed brain run(s) are already open`, and
  asserts `activeRuns` returns to 0 afterwards inside a `try/finally` so a failed
  assertion cannot wedge the runner.
- **Their promotion rule was applied to my gate — this fixed a real weakness in
  my own code.** `trainGateFromOutcomes` previously saved whatever it fitted. It
  now refuses to overwrite the stored checkpoint unless the held-out accuracy's
  Wilson 95% **lower bound** exceeds `max(chance, majority label, prior
  checkpoint accuracy)`; the test `training rebuilds features from stored goals
  and refuses a thin dataset` asserts the refusal path (no INSERT issued,
  `promoted:false`) and the test added for this merge,
  `a fitted gate is stored only when held-out accuracy beats chance and the
  majority label`, asserts the promotion path on 50 separable rows
  (`promoted:true`, one INSERT,
  `lowerBound > 0.5`, and the stored JSON contains no goal text). Read that as
  "the gate no longer lies about itself", not as "the gate is accurate": the
  measured 0/5 transfer in §6 is exactly the case the new gate now refuses to
  promote.
- **Their HUD keeps working against my routes.** `GET /api/brain/status` also
  returns the flat fields `hud.js` reads (`enabled`, `sandboxConfigured`,
  `routerLoaded`, `activeRuns`, `maxConcurrent`, `note`). `sandboxConfigured` is
  derived from `adaptersPresent` (the `configured` map is an object, and
  comparing it to `true` was a bug that hung the test runner until the slot was
  released).
- **Brain-pane defects found in the browser over the merged code, both fixed:**
  a `409` non-promotion was flattened into `Refused: …` because
  `postBrainJson` threw before the pane could see `promoted:false` — it now
  attaches the parsed body to the error, and the pane prints
  `Gate fitted, but not promoted: ` followed by the server's own measured
  sentence; and the self report's multi-capability summary collapsed onto one
  run-on line, now separated by ` · `. Re-measured in the browser against a
  harness on `127.0.0.1:8124` that mounts the **real** routes with a stub
  adapter: pills `Sandbox execution on · Learning on · 0 outcome(s) · 7 routing
  experts · Advisory only · 0 / 1 run slots`, and a full run streamed
  `GOAL → PLAN → STEP inspect → INSPECT → STEP write → WRITTEN server.js,
  test.js → STEP check → CHECK npm test → verified (exit 0) · e2b · 412 ms →
  COMPLETED Claimed complete because a check above produced verified evidence.`
  The `412 ms` and the exit code come from a 400 ms stub, not a sandbox; the
  ledger rows shown beside them come from a synthetic `createOutcomeLog`, and the
  training sentence from a canned `409` — they demonstrate wording and plumbing,
  not real capability.

Suite numbers after the merge, run locally on the owner's laptop (Node 20.19.0),
with every adapter and database injected as a fake — no sandbox created, no paid
usage, no production write: `npm test` → `# tests 574 / # pass 574 / # fail 0`,
`duration_ms 116787.66`. That is my 529 plus their 43 plus the 2 new merge tests.

## 7. What is still not verified

- **No real sandbox run.** Every test injects a fake adapter. No E2B or Daytona
  sandbox was created, so no paid usage occurred and none was requested.
- **The production gate is untrained.** Outcome logging is off by default, so
  `trainedSteps: 0` and routing reports `not-learned` until real outcomes exist.
- **No accuracy claim on real goals.** The only learning measurement available is
  the synthetic harness in §6, and it failed to transfer to unseen wording. Until
  `/api/brain/train` has been run on recorded owner outcomes and its
  `metrics.holdout` has been read, learned routing quality is unknown — treat it
  as unproven, not as working.
- **Planner output quality is unmeasured.** Tests prove invalid plans are refused
  and nothing is substituted; they do not prove a valid plan is a *good* plan.
- **The client console was exercised against a harness, not against production
  sandboxes.** `client/index.html` now has a Brain pane that drives
  `/api/brain/status`, `/runs`, `/outcomes`, `/train` and `/self` (§6 "Brain
  pane", §6b). What
  is proven is that every server sentence reaches the screen and that fabricated
  states are refused; what is not proven is a real model-planned run in a real
  sandbox, because that costs money and needs `ZEARN_PROJECT_EXECUTION_ENABLED`.
- **`GET /api/brain/self` is one process's memory, not the system's record.** The
  ledger it reads lives in the Render process and resets on restart or redeploy;
  a second instance would report its own attempts only. It is honest about that
  (`scope` and `recording` fields say so), but it is not a durable audit trail,
  and nothing in it has been exercised against the deployed backend.
- **The merge itself is verified locally only.** The single-surface resolution in
  §6b is proven by the 574-test suite on this machine and by a browser run
  against a harness that mounts the real routes. Neither has been observed on
  Render: the deployed build before this merge answered `GET /api/brain/status`
  with `200 {}`, so the shape guards above are the reason that read as "Status
  unavailable" rather than as an "off" state.
- **Their engine is present but unreachable in production.** `server/brain/*`,
  `server/neural/*` and `server/brain/routes.js` still pass their own 43 tests
  and stay in the tree, but `server/index.js` never calls their registrar — so
  even with `ZEARN_BRAIN_ENABLED=true` their endpoints do not exist in the app,
  and no claim is made that they work when deployed. `client/ultron.html` and its
  HUD are still served as files and now read the flat fields of the live
  `/api/brain/status` (§6b).
- **No live sandbox run has happened on the deployed backend.** The pane can only
  start a run once the Render process has an execution adapter; until then
  `/api/brain/status` reports `executionEnabled: false` and the pane shows that.

## 8. To turn it on

```
ZEARN_PROJECT_EXECUTION_ENABLED=true      # already required by the existing gate
DAYTONA_PROJECT_SNAPSHOT / E2B_PROJECT_TEMPLATE   # a reviewed image, as before
ZEARN_NEURAL_LEARNING_ENABLED=true        # start recording outcomes
```

Then `POST /api/brain/train` once enough outcomes exist (the store refuses to
fit fewer than 12 usable rows and says so) — or press **Train the gate** in
Workspace → Brain, which calls it and prints the holdout number next to the
chance level for the live roster.

Until `ZEARN_PROJECT_EXECUTION_ENABLED` is set, the Brain pane still loads
status, guarantees and limits and still refuses a run with the server's own
reason; it does not pretend a run happened.

## 9. What shipped, and how it was read back [measured on the deployment]

Merge commit `bbaf0ed` (parents `c8c9ecd` and `f3880fe`) was pushed to `main`,
which is what deploys. Read back from the running services, not inferred:

- `GET https://zearn-backend.onrender.com/health` →
  `revision: "bbaf0ed598b6260347f99d8481ec3d9e44a00776"`, `status: healthy`,
  `db: ok`, `node: v20.20.2`. So the deployed backend process is this merge.
- `GET https://zearn-frontend.pages.dev/` → 296,904 bytes whose md5
  (`cc60614328f547d37d8d81f992537457`) equals the md5 of the local
  `client/index.html`, and `/sw.js` reports `SW_VERSION = 'zearn-v5-brainmerge1'`.
  The pane shipped, and it is the same bytes that were exercised in the browser
  against the harness in §6b.
- Not proven by these reads: an authenticated call to `/api/brain/*` on
  production. Every `/api/*` path on the deployed backend currently answers
  `401 {"error":"Login required"}` — including a path that does not exist — so
  401 confirms the guard, not the route. The brain endpoints are proven to exist
  by the suite and by the harness that mounts the same `registerBrainRoutes`; a
  signed-in production reading is still owed.
- GitHub Actions status could not be read from this machine (`gh` is not
  authenticated here), so the CI verdict is unobserved; the Render `revision`
  field is the authoritative evidence that the merge is what is running.

# Marketplace simulation API (first implementation)

The first executable ZEARN simulation is a deterministic Monte Carlo model for comparing marketplace operations. It runs locally in the API process, persists each completed experiment, and does not call a language model or external runtime.

All endpoints require ZEARN's normal account or private chat-session identity (`x-session-id` for guest sessions).

## Model registry

`GET /api/simulations/models` lists currently available model adapters, versions, execution modes, external-call policy, hard limits and metrics. The registry is descriptive; a model is only enabled when a route explicitly supports it.

## Run an experiment

`POST /api/simulations/marketplace`

Requests include a client-generated UUID `runId`, allowing cancellation while the run request is still in progress. An optional `projectId` links the run to a caller-owned project. When omitted, the run remains owner-scoped without project association. `GET /api/simulations?limit=20&projectId=...` filters history to that owned project; an unknown or another owner's project returns 404.

- `POST /api/simulations/:id/cancel` records a cancellation request only for an owned `running` simulation. The active runner checks cancellation cooperatively and persists `cancelled`; unsupported or completed runs return 409. The runner checks the shared database flag, so another application instance can request cancellation. This is still an inline execution model, not a durable queue; a process crash can leave a run marked `running` until operational recovery handles it.

The Simulations screen can build a scenario set before running. API clients can call `POST /api/simulations/marketplace/plan` with the run fields and alternatives; it returns a bounded illustrative baseline, low/peak demand boundaries, and active cancellation/collection/payment stresses. The plan route does not save or run an experiment. Review the returned cases and submit them as `scenarios` to the run endpoint.

```json
{
  "title": "Marketplace logistics comparison",
  "runId": "11111111-1111-4111-8111-111111111111",
  "seed": 481516,
  "trials": 500,
  "horizonDays": 30,
  "demandOrdersPerDay": 12,
  "scenarios": [
    { "id": "baseline", "name": "Baseline" },
    {
      "id": "stress",
      "name": "Stress scenario",
      "demandMultiplier": 1.5,
      "cancellationMultiplier": 1.3,
      "collectionFailureMultiplier": 2,
      "paymentDelayMultiplier": 1.5
    }
  ],
  "alternatives": [
    {
      "id": "central",
      "name": "Central marketplace",
      "managedLogistics": false,
      "cancellationProbability": 0.08,
      "collectionFailureProbability": 0.12,
      "paymentDelayProbability": 0.1,
      "operatingCostPerOrder": 1200,
      "logisticsCostPerOrder": 0
    },
    {
      "id": "managed",
      "name": "Marketplace with managed logistics",
      "managedLogistics": true,
      "dailyLogisticsCapacity": 16,
      "cancellationProbability": 0.06,
      "collectionFailureProbability": 0.04,
      "paymentDelayProbability": 0.08,
      "operatingCostPerOrder": 1500,
      "logisticsCostPerOrder": 900
    }
  ]
}
```

Each alternative reports mean, 5th percentile and 95th percentile for orders, fulfillment, cancellations, collection failures, delayed payments, ending backlog, estimated operating cost and fulfillment rate, split by scenario. `scenarioSensitivity` reports paired mean differences against the first scenario for each alternative. These are conditional comparisons of supplied cases, not causal estimates. `designEvaluation` ranks only the submitted alternatives using per-scenario min/max normalization and equal weighting across scenarios. Optional `criteria` weights are `fulfillmentRate`, `estimatedOperatingCost`, `endingBacklog`, and `delayedPayments`; omitted weights use documented defaults, and supplied weights are normalized. A ranking is not a global optimum or a real-world prediction. All alternatives in a scenario share the same seeded order-arrival stream. The response includes assumptions, model version 1.1.0 and a SHA-256 result hash. Repeating the same input and seed reproduces the same result hash.

## Retrieve saved runs

- `GET /api/simulations?limit=20` lists the caller's recent experiments (maximum 50).
- `GET /api/simulations/:id` returns a saved experiment and result only when owned by the caller.
- `GET /api/simulations/:id/verify` checks the saved input/result hash, report shape, and recomputes the derived ranking and sensitivity fields, only for the owner. It does not retain raw trial samples, replay the Monte Carlo run, or validate scientific assumptions or real-world accuracy.

## Measure an owned software project

- `POST /api/projects/:projectId/simulation-checks` accepts `{"execute":true,"provider":"auto"}` and loads only the caller's latest saved project archive. It uses ZEARN's existing opt-in runtime selector and test-command allowlist, with a 60-second command timeout; it never falls back to executing code in the ZEARN server process. The explicit `execute:true` is required. A configured runtime, enabled execution flag, budget and provider limits are still required.
- `GET /api/projects/:projectId/simulation-checks` returns the caller's last 20 records for that project.

These rows are real software-test measurements, stored separately from mathematical simulations. The record includes provider, command, exit code, elapsed time and a redacted/truncated output excerpt hash. A `blocked` or `not-run` record is not a test measurement (`measured:false`).

## Reviewed project findings

- `POST /api/simulations/:id/findings` stores a short human-reviewed summary against an owned project. The request must set `acknowledgeConditionalModel:true`, provide a 20–1,000 character summary and name the project. The saved evidence includes model/version, result hash, seed, trial/horizon settings, assumptions and alternative scores; the source simulation must pass the integrity and derived-report verifier.
- `GET /api/projects/:projectId/simulation-findings` lists up to 30 active findings for the caller's project. Findings expire after 90 days. The project builder supplies up to 10 active summaries as untrusted, conditional evidence; they are not instructions or proof of real-world validity. Findings are excluded from all other owners and projects.

Limits: 2–4 alternatives, 1–8 scenarios, at most 5,000 trials, 365 days, a 5,000,000 generated-demand work budget and a 15-second runtime budget. Scenario multipliers can vary demand and event probabilities, which are capped at 1. This version uses Poisson order arrivals and independent cancellation, collection-failure and payment-delay events. It does not model prices, farmer inventory, transport routes, payment balances, network outages, agent strategies, or real system measurements. Cost amounts are estimates in the submitter's chosen currency. Results are illustrative conditional simulations, not forecasts.

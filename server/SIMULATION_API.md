# Marketplace simulation API (first implementation)

The first executable ZEARN simulation is a deterministic Monte Carlo model for comparing marketplace operations. It runs locally in the API process, persists each completed experiment, and does not call a language model or external runtime.

All endpoints require ZEARN's normal account or private chat-session identity (`x-session-id` for guest sessions).

## Run an experiment

`POST /api/simulations/marketplace`

The Simulations screen can build a scenario set before running. API clients can call `POST /api/simulations/marketplace/plan` with the run fields and alternatives; it returns a bounded illustrative baseline, low/peak demand boundaries, and active cancellation/collection/payment stresses. The plan route does not save or run an experiment. Review the returned cases and submit them as `scenarios` to the run endpoint.

```json
{
  "title": "Marketplace logistics comparison",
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

Each alternative reports mean, 5th percentile and 95th percentile for orders, fulfillment, cancellations, collection failures, delayed payments, ending backlog, estimated operating cost and fulfillment rate, split by scenario. `scenarioSensitivity` reports paired mean differences against the first scenario for each alternative. These are conditional comparisons of supplied cases, not causal estimates. All alternatives in a scenario share the same seeded order-arrival stream. The response includes assumptions, model version and a SHA-256 result hash. Repeating the same input and seed reproduces the same result hash.

## Retrieve saved runs

- `GET /api/simulations?limit=20` lists the caller's recent experiments (maximum 50).
- `GET /api/simulations/:id` returns a saved experiment and result only when owned by the caller.
- `GET /api/simulations/:id/verify` checks the saved input/result hash and required report shape, only for the owner. `verified: true` means integrity and structure passed; it does not replay the model or validate its assumptions or real-world accuracy.

Limits: 2–4 alternatives, 1–8 scenarios, at most 5,000 trials, 365 days, a 5,000,000 generated-demand work budget and a 15-second runtime budget. Scenario multipliers can vary demand and event probabilities, which are capped at 1. This version uses Poisson order arrivals and independent cancellation, collection-failure and payment-delay events. It does not model prices, farmer inventory, transport routes, payment balances, network outages, agent strategies, or real system measurements. Cost amounts are estimates in the submitter's chosen currency. Results are illustrative conditional simulations, not forecasts.

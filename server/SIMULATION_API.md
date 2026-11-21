# Marketplace simulation API (first implementation)

The first executable ZEARN simulation is a deterministic Monte Carlo model for comparing marketplace operations. It runs locally in the API process, persists each completed experiment, and does not call a language model or external runtime.

All endpoints require ZEARN's normal account or private chat-session identity (`x-session-id` for guest sessions).

## Run an experiment

`POST /api/simulations/marketplace`

```json
{
  "title": "Marketplace logistics comparison",
  "seed": 481516,
  "trials": 500,
  "horizonDays": 30,
  "demandOrdersPerDay": 12,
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

The response includes per-alternative mean, 5th percentile and 95th percentile for orders, fulfillment, cancellations, collection failures, delayed payments, ending backlog, estimated operating cost and fulfillment rate. It includes assumptions, model version and a SHA-256 result hash. Repeating the same input and seed reproduces the same result hash.

## Retrieve saved runs

- `GET /api/simulations?limit=20` lists the caller's recent experiments (maximum 50).
- `GET /api/simulations/:id` returns a saved experiment and result only when owned by the caller.

Limits: 2–4 alternatives, at most 5,000 trials, 365 days and 5,000,000 bounded work units across all alternatives. This version uses a Poisson arrival process and independent event probabilities. It does not model prices, farmer inventory, transport routes, payment balances, network outages, agent strategies, or real system measurements. Cost amounts are unitless estimates in the submitter's chosen currency. Results are illustrative conditional simulations, not forecasts.

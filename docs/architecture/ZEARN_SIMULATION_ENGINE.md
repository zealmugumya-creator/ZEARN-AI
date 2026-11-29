# ZEARN Simulation and Experimentation Engine

**Status: marketplace slice in progress.** ZEARN has an owner-scoped model registry, seeded marketplace model, bounded resilience planner, normalized design ranking, scenario-to-baseline deltas and saved-run API. The verifier checks the stored hash and recalculates derived ranking/sensitivity reports from saved metrics. Raw trial samples are not retained, so it cannot replay or independently validate the Monte Carlo calculations. Project test commands can run through the existing explicit isolated-runtime gate and save owner-scoped software measurements separately. A reviewer can explicitly save a verified simulation summary as a project-scoped finding; it expires after 90 days and is supplied to later builds as untrusted conditional evidence. Inline runs now persist cooperative cancellation requests and completed/failed/cancelled state; a durable job queue, crash recovery, cross-worker quotas, unified lifecycles, multi-agent red teaming and more model families remain open work. See [`server/SIMULATION_API.md`](../../server/SIMULATION_API.md) for the API contract.

ZEARN should investigate a proposed system before committing to an implementation. The engine turns a problem into a bounded, reproducible experiment, runs explicit models under shared scenarios, and reports simulated outcomes separately from real measurements, assumptions and model limits. It is a capability of the ZEARN brain, not a claim that arbitrary real-world futures can be predicted.

## Initial scope

Start with lightweight software and operational models that run in Node.js without extra services or large model downloads. The first running slice is a Monte Carlo marketplace workflow comparison with Poisson order arrivals, cancellation, collection failure, payment delay, managed capacity/backlog and cost parameters. It uses common seeded order-arrival scenarios across alternatives, persists owner-scoped results, and reports assumptions and percentiles. It is not yet a validated forecast. The broader target includes:

1. Compare architecture and workflow options against user-provided criteria.
2. Simulate queues, rates, failures, retries, cancellations and operating costs using explicit parameters.
3. Run seeded Monte Carlo trials for uncertainty ranges and sensitivity analysis.
4. Exercise real software through existing isolated project runtimes and browser/API test tools when explicitly enabled. Keep these execution results distinct from mathematical simulation.

Business actors, logistics, physics and robotics are later model families. Integrate specialist libraries only when a concrete experiment needs them. Existing sensor replay and robotics simulation tasks remain specialized capabilities and can consume the same experiment/result contracts.

## Experiment lifecycle

`draft → validated → queued → running → completed | failed | cancelled`

An experiment contains a versioned problem statement, model kind and version, parameters with units and bounds, scenario set, seed, success metrics, run/trial limits, time and resource budget, and declared assumptions. Validation rejects unknown models, non-finite or out-of-range values, excessive trials, and missing metric definitions before work is scheduled. The current marketplace route still executes inline; it records status and supports cooperative cancellation, but does not yet provide durable queued workers or crash recovery.

Every result records the experiment and model versions, exact parameters, seed, scenario IDs, trial count, metric aggregates, elapsed time, termination reason and validation notes. Preserve the input snapshot so a run can be reproduced. Owner and project scope must be enforced for reads, writes, cancellation and result access. Do not retain prompts or raw model outputs in telemetry by default.

## Brain integration and trust

- The cognitive brain identifies uncertainties and proposes experiment questions.
- A deterministic planner selects an available model and respects user, time, compute and monetary budgets.
- Specialist agents may propose competing model configurations, but all candidates use the same scenarios and declared metrics.
- A red team proposes adverse cases; it cannot widen execution permissions.
- A verifier checks bounds, reproducibility, metric calculations and whether conclusions follow from recorded outputs. The marketplace verifier checks stored hash, report shape, and derived ranking/sensitivity calculations; it cannot recompute trial metrics because raw samples are not retained, and it is not scientific validation.
- Experience memory may store reviewed findings with model version, provenance, scope and expiry. Simulation outcomes never silently become universal facts or modify executable policies.

Tool output is not authority. Experiments using generated code run only through ZEARN's opt-in isolated runtime. Security testing stays in owned or explicitly authorized targets and isolated environments. Physics or hardware control is out of scope for the first implementation.

## Validity and reporting

Reports separate input facts, assumptions, generated scenarios, simulated results, statistical estimates, real measurements and recommendations. Include uncertainty intervals where appropriate, sensitivity to influential inputs, failed/unsupported cases and the exact stopping budget. State that a result is conditional on its model; do not label an unvalidated model a digital twin or claim that a finite sample covers every possibility.

Scenario selection should begin with baseline, boundary/extreme, known failure and user-prioritized cases. Random sampling is seeded and reproducible. Adaptive selection based on expected information value is a later optimization and must remain within the same hard budget.

## Delivery stages

1. **Contracts and governance:** model registry, versioned experiment schema, validation, ownership, budgets, cancellation and result provenance.
2. **Deterministic foundations:** seeded random source, scenario runner, aggregate metrics and reproducibility evidence.
3. **Software/operations models:** queue, workflow, availability and cost models with explicit assumptions and fixtures.
4. **Software under test:** connect isolated project execution and browser/API tests, reporting measurements separately from simulated outcomes.
5. **Agent competition and red team:** shared scenarios, independent scoring and unsupported-claim rejection.
6. **Model families:** add agent-based, logistics, engineering or physics adapters only against a specific validated use case.
7. **Optimization and memory:** bounded experiment selection and reviewed, scoped experience retrieval.

## First acceptance example

For a farmer-to-buyer marketplace, compare a central listing workflow and a managed-logistics workflow under the same declared distributions for registrations, order arrivals, cancellation, collection failure and payment delay. Report fulfillment rate, backlog, estimated operating cost and sensitivity to each input. Inputs are illustrative until replaced with measurements; the result must not be presented as a forecast. A repeat using the same model version, parameters, scenarios and seed must reproduce identical outputs.

## Explicit non-goals

- A universal engine that automatically finds a scientifically valid model for any question.
- Unbounded searches, hidden cloud spend, or implicit hosted model calls.
- Treating LLM-generated narratives as computational evidence.
- Physical actuation, production attacks, or execution outside an authorized isolated target.
- Automatic promotion of results into permanent knowledge without verification and review.

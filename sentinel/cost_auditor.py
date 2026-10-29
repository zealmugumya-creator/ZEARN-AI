# Copyright (C) 2026 Mugumya Zeal. All rights reserved.

"""
ZEARN SENTINEL â€” Cost & Performance Auditor
core/cost_auditor.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
Reads provider_performance_log (your agent service inserts a row
here on every AI call â€” see the hook snippet at the bottom of this
file for the one-line addition to your Node.js agent service).

Computes, per provider over the last 24h: success rate, average
response time, error rate.

If a provider is underperforming, this DOES NOT touch code. It only
updates provider_cascade_config â€” a config table your agent service
reads to decide call order. Changing a config value is reversible
and low-risk, unlike patching code.

Run standalone:
    python core/cost_auditor.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
"""

import asyncio
import asyncpg
import os
import sys
import json

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from circuit_breaker import CircuitBreaker, heartbeat

COMPONENT = "cost_auditor"

MIN_SAMPLES_TO_ACT = 10
MAX_ACCEPTABLE_ERROR_RATE = 0.25


async def compute_provider_stats(pool: asyncpg.Pool) -> list:
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """SELECT provider,
                      COUNT(*) as total_calls,
                      COUNT(*) FILTER (WHERE success) as successes,
                      AVG(response_time_ms) FILTER (WHERE success) as avg_ms,
                      SUM(input_tokens) as total_input_tokens,
                      SUM(output_tokens) as total_output_tokens
               FROM provider_performance_log
               WHERE recorded_at > NOW() - INTERVAL '24 hours'
               GROUP BY provider"""
        )
        stats = []
        for r in rows:
            total = r["total_calls"]
            error_rate = 1 - (r["successes"] / total) if total > 0 else 0
            stats.append({
                "provider": r["provider"],
                "total_calls": total,
                "error_rate": round(error_rate, 3),
                "avg_response_ms": round(r["avg_ms"]) if r["avg_ms"] else None,
                "total_input_tokens": r["total_input_tokens"] or 0,
                "total_output_tokens": r["total_output_tokens"] or 0
            })
        return stats


async def adjust_cascade_if_needed(pool: asyncpg.Pool, stats: list, runner_id: str) -> list:
    """
    If the provider in position 1 has a high error rate AND we have
    enough samples to trust the signal, swap its position with a
    healthier provider. Never removes a provider entirely.
    """
    changes = []
    stats_by_provider = {s["provider"]: s for s in stats}

    async with pool.acquire() as conn:
        cascade = [dict(r) for r in await conn.fetch(
            "SELECT * FROM provider_cascade_config ORDER BY position")]

    for entry in cascade:
        provider = entry["provider"]
        s = stats_by_provider.get(provider)
        if not s or s["total_calls"] < MIN_SAMPLES_TO_ACT:
            continue

        if s["error_rate"] > MAX_ACCEPTABLE_ERROR_RATE and entry["position"] == 1:
            healthy_candidates = [
                e for e in cascade
                if e["position"] > 1
                and stats_by_provider.get(e["provider"], {}).get("error_rate", 1.0) < 0.1
                and stats_by_provider.get(e["provider"], {}).get("total_calls", 0) >= MIN_SAMPLES_TO_ACT
            ]
            if healthy_candidates:
                swap_with = healthy_candidates[0]
                async with pool.acquire() as conn:
                    await conn.execute(
                        """UPDATE provider_cascade_config
                           SET position=$2, last_adjusted_at=NOW(), last_adjusted_reason=$3
                           WHERE provider=$1""",
                        provider, swap_with["position"],
                        f"Demoted: {s['error_rate']*100:.0f}% error rate over {s['total_calls']} calls in 24h"
                    )
                    await conn.execute(
                        """UPDATE provider_cascade_config
                           SET position=$2, last_adjusted_at=NOW(), last_adjusted_reason=$3
                           WHERE provider=$1""",
                        swap_with["provider"], entry["position"],
                        f"Promoted: healthy ({stats_by_provider[swap_with['provider']]['error_rate']*100:.0f}% error rate)"
                    )
                changes.append({
                    "demoted": provider, "promoted": swap_with["provider"],
                    "reason": f"{provider} had {s['error_rate']*100:.0f}% error rate"
                })

    return changes


async def run_cost_audit(pool: asyncpg.Pool, runner_id: str = "unknown") -> dict:
    breaker = CircuitBreaker(pool, COMPONENT, runner_id)

    if not await breaker.allow_run():
        return {"skipped": True, "reason": "circuit breaker open"}

    try:
        stats = await compute_provider_stats(pool)
        changes = await adjust_cascade_if_needed(pool, stats, runner_id)

        async with pool.acquire() as conn:
            await conn.execute(
                """INSERT INTO sentinel_activity_log (component, action, summary, runner_id, details)
                   VALUES ($1,$2,$3,$4,$5)""",
                COMPONENT, "audit_complete",
                f"Analyzed {len(stats)} providers over last 24h. {len(changes)} cascade adjustment(s) made.",
                runner_id, json.dumps({"stats": stats, "changes": changes}, default=str)
            )

        await breaker.record_success()
        await heartbeat(pool, runner_id, task=COMPONENT)

        return {"skipped": False, "provider_stats": stats, "cascade_changes": changes}

    except Exception as e:
        await breaker.record_failure(str(e))
        return {"skipped": False, "error": str(e)}


if __name__ == "__main__":
    async def main():
        pool = await asyncpg.create_pool(os.getenv("DATABASE_URL"))
        result = await run_cost_audit(pool, runner_id=os.getenv("RUNNER_ID", "manual"))
        print(json.dumps(result, indent=2, default=str))
        await pool.close()

    asyncio.run(main())

# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
# HOOK FOR YOUR EXISTING NODE.JS AGENT SERVICE
# Add this after every callAI() call in services/agent/server.js
# so this auditor has real data to work with:
#
# const startTime = Date.now();
# let success = true, errorMsg = null;
# try {
#   response = await ai(systemPrompt, message, history);
# } catch (e) {
#   success = false; errorMsg = e.message; throw e;
# } finally {
#   await pool.query(
#     `INSERT INTO provider_performance_log
#      (provider, success, response_time_ms, input_tokens, output_tokens, error_message)
#      VALUES ($1,$2,$3,$4,$5,$6)`,
#     [providerUsed, success, Date.now() - startTime,
#      estimateTokens(message), estimateTokens(response || ''), errorMsg]
#   ).catch(() => {});
# }
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

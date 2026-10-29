# Copyright (C) 2026 Mugumya Zeal. All rights reserved.

"""
ZEARN SENTINEL â€” Knowledge Decay Pruner
core/knowledge_pruner.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
Knowledge bases rot silently. A fact about an exchange rate, a
political office holder, or a current price is true today and
false in six months â€” but nothing naturally flags that decay.

This component does three things, ALL non-destructive:

  1. Flags general_knowledge facts past their freshness_days as
     needing re-verification (lowers confidence, never deletes)
  2. Identifies facts NEVER referenced by any chat conversation in
     90+ days â€” candidates for archival review
  3. Detects potential contradictions between similar stored facts
     using a word-overlap heuristic worth a human glance

Nothing is ever auto-deleted. You decide what to archive.

Run standalone:
    python core/knowledge_pruner.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
"""

import asyncio
import asyncpg
import os
import sys
import json

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from circuit_breaker import CircuitBreaker, heartbeat

COMPONENT = "knowledge_pruner"


async def find_stale_general_facts(pool: asyncpg.Pool) -> list:
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """SELECT id, fact, category, verified_at, freshness_days
               FROM general_knowledge
               WHERE verified_at + (freshness_days * INTERVAL '1 day') < NOW()
               ORDER BY verified_at ASC
               LIMIT 50"""
        )
        return [dict(r) for r in rows]


async def find_unused_facts(pool: asyncpg.Pool, days: int = 90) -> dict:
    async with pool.acquire() as conn:
        tech = await conn.fetch(
            f"""SELECT id, fact, source_name FROM technical_knowledge
                WHERE times_referenced = 0
                AND created_at < NOW() - INTERVAL '{days} days'
                LIMIT 50"""
        )
        general = await conn.fetch(
            f"""SELECT id, fact, category FROM general_knowledge
                WHERE times_referenced = 0
                AND created_at < NOW() - INTERVAL '{days} days'
                LIMIT 50"""
        )
        return {
            "technical": [dict(r) for r in tech],
            "general": [dict(r) for r in general]
        }


async def find_potential_contradictions(pool: asyncpg.Pool) -> list:
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """SELECT id, fact, category FROM general_knowledge
               WHERE superseded_by IS NULL
               ORDER BY category, created_at DESC
               LIMIT 200"""
        )

    by_category = {}
    for r in rows:
        by_category.setdefault(r["category"], []).append(dict(r))

    suspects = []
    for category, facts in by_category.items():
        for i in range(len(facts)):
            for j in range(i + 1, len(facts)):
                a, b = facts[i]["fact"], facts[j]["fact"]
                words_a = set(a.lower().split())
                words_b = set(b.lower().split())
                if not words_a or not words_b:
                    continue
                overlap = len(words_a & words_b) / min(len(words_a), len(words_b))
                if overlap > 0.5 and a != b:
                    suspects.append({
                        "category": category,
                        "fact_a_id": facts[i]["id"], "fact_a": a,
                        "fact_b_id": facts[j]["id"], "fact_b": b,
                        "word_overlap": round(overlap, 2)
                    })
    return suspects[:30]


async def run_pruning_pass(pool: asyncpg.Pool, runner_id: str = "unknown") -> dict:
    breaker = CircuitBreaker(pool, COMPONENT, runner_id)

    if not await breaker.allow_run():
        return {"skipped": True, "reason": "circuit breaker open"}

    try:
        stale = await find_stale_general_facts(pool)
        unused = await find_unused_facts(pool)
        contradictions = await find_potential_contradictions(pool)

        async with pool.acquire() as conn:
            for f in stale:
                await conn.execute(
                    "UPDATE general_knowledge SET confidence = confidence * 0.7 WHERE id=$1",
                    f["id"]
                )

            await conn.execute(
                """INSERT INTO sentinel_activity_log (component, action, summary, runner_id, details)
                   VALUES ($1,$2,$3,$4,$5)""",
                COMPONENT, "pruning_complete",
                f"Found {len(stale)} stale facts (confidence reduced), "
                f"{len(unused['technical'])+len(unused['general'])} unused facts, "
                f"{len(contradictions)} possible contradictions for review.",
                runner_id, json.dumps({
                    "stale_count": len(stale),
                    "unused_count": len(unused["technical"]) + len(unused["general"]),
                    "contradiction_count": len(contradictions)
                })
            )

        await breaker.record_success()
        await heartbeat(pool, runner_id, task=COMPONENT)

        return {
            "skipped": False,
            "stale_facts_deprioritized": len(stale),
            "unused_facts_flagged": unused,
            "potential_contradictions": contradictions
        }

    except Exception as e:
        await breaker.record_failure(str(e))
        return {"skipped": False, "error": str(e)}


if __name__ == "__main__":
    async def main():
        pool = await asyncpg.create_pool(os.getenv("DATABASE_URL"))
        result = await run_pruning_pass(pool, runner_id=os.getenv("RUNNER_ID", "manual"))
        print(json.dumps(result, indent=2, default=str))
        await pool.close()

    asyncio.run(main())

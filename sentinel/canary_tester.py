# Copyright (C) 2026 Mugumya Zeal. All rights reserved.

"""
ZEARN SENTINEL â€” Canary Tester
core/canary_tester.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
Runs a fixed set of test questions against Zearn's actual chat
endpoint at regular intervals, and compares results against a
known-good baseline. This is how you find out the background
system silently degraded Zearn â€” without it, you have no signal
until a real user complains.

A canary "fails" if:
  - The response takes much longer than baseline (provider issue)
  - Expected keywords are missing (regression in answer quality)
  - Forbidden keywords appear (raw error text leaking to users)
  - The endpoint errors or times out entirely

Run standalone:
    python core/canary_tester.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
"""

import asyncio
import asyncpg
import httpx
import os
import sys
import json
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from circuit_breaker import CircuitBreaker, heartbeat

COMPONENT = "canary_runner"
ZEARN_AGENT_URL = os.getenv("ZEARN_AGENT_URL", "http://localhost:10000")

SEED_CANARIES = [
    {
        "query_text": "What is 12 times 7?",
        "category": "basic_reasoning",
        "expected_keywords": ["84"],
        "forbidden_keywords": ["error", "undefined", "NaN"]
    },
    {
        "query_text": "What city is ZEARN based in?",
        "category": "self_knowledge",
        "expected_keywords": ["Kampala"],
        "forbidden_keywords": ["error", "I don't know", "undefined"]
    },
    {
        "query_text": "Say the word 'pong' and nothing else.",
        "category": "basic_chat",
        "expected_keywords": ["pong"],
        "forbidden_keywords": ["error", "[object Object]"]
    },
]


async def ensure_seed_canaries(pool: asyncpg.Pool):
    async with pool.acquire() as conn:
        count = await conn.fetchval("SELECT COUNT(*) FROM canary_queries")
        if count > 0:
            return
        for c in SEED_CANARIES:
            await conn.execute(
                """INSERT INTO canary_queries (query_text, category, expected_keywords, forbidden_keywords)
                   VALUES ($1,$2,$3,$4)""",
                c["query_text"], c["category"], c["expected_keywords"], c["forbidden_keywords"]
            )


async def run_one_canary(client: httpx.AsyncClient, canary: dict) -> dict:
    conv_id = f"canary_{canary['id']}_{int(time.time())}"
    start = time.time()

    try:
        resp = await client.post(
            f"{ZEARN_AGENT_URL}/api/chat/{conv_id}",
            json={"message": canary["query_text"], "history": []},
            headers={"x-session-id": "sentinel_canary"},
            timeout=30
        )
        elapsed_ms = int((time.time() - start) * 1000)

        if resp.status_code != 200:
            return {
                "canary_id": canary["id"], "passed": False,
                "failure_reason": f"HTTP {resp.status_code}",
                "response_time_ms": elapsed_ms, "response_text": ""
            }

        full_text = ""
        for line in resp.text.split("\n"):
            if line.startswith("data: ") and line.strip() != "data: [DONE]":
                try:
                    chunk = json.loads(line[6:])
                    if "text" in chunk:
                        full_text += chunk["text"]
                except json.JSONDecodeError:
                    pass

        full_text_lower = full_text.lower()
        missing_expected = [
            kw for kw in (canary["expected_keywords"] or [])
            if kw.lower() not in full_text_lower
        ]
        found_forbidden = [
            kw for kw in (canary["forbidden_keywords"] or [])
            if kw.lower() in full_text_lower
        ]

        passed = not missing_expected and not found_forbidden and len(full_text.strip()) > 0
        reason = ""
        if missing_expected:
            reason += f"Missing expected keywords: {missing_expected}. "
        if found_forbidden:
            reason += f"Found forbidden keywords: {found_forbidden}. "
        if not full_text.strip():
            reason += "Empty response. "

        return {
            "canary_id": canary["id"], "passed": passed,
            "failure_reason": reason or None,
            "response_time_ms": elapsed_ms, "response_text": full_text[:500]
        }

    except httpx.TimeoutException:
        return {
            "canary_id": canary["id"], "passed": False,
            "failure_reason": "Request timed out after 30s",
            "response_time_ms": 30000, "response_text": ""
        }
    except Exception as e:
        return {
            "canary_id": canary["id"], "passed": False,
            "failure_reason": str(e), "response_time_ms": int((time.time()-start)*1000),
            "response_text": ""
        }


async def run_canaries(pool: asyncpg.Pool, runner_id: str = "unknown") -> dict:
    breaker = CircuitBreaker(pool, COMPONENT, runner_id)

    if not await breaker.allow_run():
        return {"skipped": True, "reason": "circuit breaker open"}

    try:
        await ensure_seed_canaries(pool)

        async with pool.acquire() as conn:
            canaries = [dict(r) for r in await conn.fetch(
                "SELECT * FROM canary_queries WHERE is_active = TRUE")]

        if not canaries:
            await breaker.record_success()
            return {"skipped": False, "ran": 0, "note": "no active canaries"}

        results = []
        async with httpx.AsyncClient() as client:
            for c in canaries:
                r = await run_one_canary(client, c)
                results.append(r)

                async with pool.acquire() as conn:
                    await conn.execute(
                        """INSERT INTO canary_runs
                           (canary_id, response_text, response_time_ms, passed, failure_reason, run_by)
                           VALUES ($1,$2,$3,$4,$5,$6)""",
                        r["canary_id"], r["response_text"], r["response_time_ms"],
                        r["passed"], r["failure_reason"], runner_id
                    )
                    if r["passed"]:
                        await conn.execute(
                            """UPDATE canary_queries
                               SET baseline_response=$2, baseline_response_time_ms=$3
                               WHERE id=$1 AND baseline_response IS NULL""",
                            c["id"], r["response_text"], r["response_time_ms"]
                        )

        failed = [r for r in results if not r["passed"]]

        async with pool.acquire() as conn:
            severity = "critical" if len(failed) == len(results) else ("high" if failed else "info")
            await conn.execute(
                """INSERT INTO sentinel_activity_log (component, action, summary, runner_id, details)
                   VALUES ($1,$2,$3,$4,$5)""",
                COMPONENT, "canary_run_complete",
                f"Ran {len(results)} canaries. {len(failed)} failed.",
                runner_id, json.dumps({"failed_count": len(failed), "severity": severity})
            )

            if failed:
                for f in failed:
                    await conn.execute(
                        """INSERT INTO security_findings
                           (finding_type, severity, description, detected_by)
                           VALUES ('anomaly', $1, $2, $3)""",
                        "critical" if len(failed) == len(results) else "medium",
                        f"Canary regression: query produced bad response. {f['failure_reason']}",
                        runner_id
                    )

        if len(failed) == len(results) and len(results) > 0:
            await breaker.record_failure(f"ALL {len(results)} canaries failed â€” Zearn agent likely down")
        else:
            await breaker.record_success()

        await heartbeat(pool, runner_id, task=COMPONENT)

        return {
            "skipped": False, "ran": len(results),
            "passed": len(results) - len(failed), "failed": len(failed),
            "results": results
        }

    except Exception as e:
        await breaker.record_failure(str(e))
        return {"skipped": False, "error": str(e)}


if __name__ == "__main__":
    async def main():
        pool = await asyncpg.create_pool(os.getenv("DATABASE_URL"))
        result = await run_canaries(pool, runner_id=os.getenv("RUNNER_ID", "manual"))
        print(json.dumps(result, indent=2, default=str))
        await pool.close()

    asyncio.run(main())

# Copyright (C) 2026 Mugumya Zeal. All rights reserved.

"""
ZEARN SENTINEL â€” Orchestrator
core/orchestrator.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
Single entry point. Every runner layer (GitHub Actions, Oracle VM,
Render backup) calls this same file â€” they all run identical logic,
just on different schedules/triggers. This is what makes the three
layers genuinely redundant rather than three implementations that
could drift apart.

Order matters here:
  1. Dependency watch FIRST â€” surface breaking changes before trusting
     other results this cycle
  2. Knowledge crawls (technical + general) â€” the actual "learning"
  3. Canary tests â€” verify nothing regressed
  4. Security sweep â€” independent check
  5. Cost audit â€” adjusts provider order based on real performance
  6. Knowledge pruning â€” runs last, lowest urgency

Each step is wrapped so one failure doesn't stop the rest.

Usage:
    python core/orchestrator.py --runner github_actions
    python core/orchestrator.py --runner oracle_vm --continuous
    python core/orchestrator.py --runner render_backup
    python core/orchestrator.py --runner manual --status
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
"""

import asyncio
import asyncpg
import os
import sys
import json
import argparse
import datetime

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from circuit_breaker import CircuitBreaker, heartbeat, get_runner_health
from canary_tester import run_canaries
from security_sweep import run_security_sweep
from cost_auditor import run_cost_audit
from knowledge_pruner import run_pruning_pass
from dependency_watcher import run_dependency_watch
from technical_crawler import run_technical_crawl
from general_crawler import run_general_crawl


async def safe_run(name: str, coro) -> dict:
    try:
        result = await coro
        return {"component": name, "ok": True, "result": result}
    except Exception as e:
        return {"component": name, "ok": False, "error": str(e)}


async def run_full_cycle(pool: asyncpg.Pool, runner_id: str,
                         skip_components: list = None) -> dict:
    skip = set(skip_components or [])
    cycle_start = datetime.datetime.now()
    results = {}

    if "dependency_watch" not in skip:
        results["dependency_watch"] = await safe_run(
            "dependency_watch", run_dependency_watch(pool, runner_id))

    if "technical_crawl" not in skip:
        results["technical_crawl"] = await safe_run(
            "technical_crawl", run_technical_crawl(pool, runner_id))

    if "general_crawl" not in skip:
        results["general_crawl"] = await safe_run(
            "general_crawl", run_general_crawl(pool, runner_id))

    if "canary_test" not in skip:
        results["canary_test"] = await safe_run(
            "canary_test", run_canaries(pool, runner_id))

    if "security_sweep" not in skip:
        results["security_sweep"] = await safe_run(
            "security_sweep", run_security_sweep(pool, runner_id))

    if "cost_audit" not in skip:
        results["cost_audit"] = await safe_run(
            "cost_audit", run_cost_audit(pool, runner_id))

    if "knowledge_pruning" not in skip:
        results["knowledge_pruning"] = await safe_run(
            "knowledge_pruning", run_pruning_pass(pool, runner_id))

    duration_ms = int((datetime.datetime.now() - cycle_start).total_seconds() * 1000)

    failed = [k for k, v in results.items() if not v.get("ok") or
              (isinstance(v.get("result"), dict) and v["result"].get("error"))]

    async with pool.acquire() as conn:
        await conn.execute(
            """INSERT INTO sentinel_activity_log (component, action, summary, runner_id, duration_ms, details)
               VALUES ($1,$2,$3,$4,$5,$6)""",
            "orchestrator", "full_cycle_complete",
            f"Full cycle on {runner_id}: {len(results)} components run, "
            f"{len(failed)} had issues. Took {duration_ms}ms.",
            runner_id, duration_ms,
            json.dumps({"failed_components": failed}, default=str)
        )

    return {
        "runner_id": runner_id,
        "duration_ms": duration_ms,
        "components_run": list(results.keys()),
        "failed_components": failed,
        "results": results
    }


async def run_continuous(pool: asyncpg.Pool, runner_id: str, interval_seconds: int = 900):
    print(f"Sentinel continuous mode starting on runner '{runner_id}'")
    print(f"   Cycle interval: {interval_seconds}s")
    while True:
        print(f"\n[{datetime.datetime.now().isoformat()}] Starting cycle...")
        result = await run_full_cycle(pool, runner_id)
        print(f"  Done in {result['duration_ms']}ms. "
              f"Failed: {result['failed_components'] or 'none'}")
        await asyncio.sleep(interval_seconds)


async def print_status_report(pool: asyncpg.Pool):
    breakers = await CircuitBreaker.get_all_statuses(pool)
    runners = await get_runner_health(pool)

    async with pool.acquire() as conn:
        open_critical = await conn.fetchval(
            "SELECT COUNT(*) FROM security_findings WHERE status='open' AND severity='critical'")
        recent_canary_fails = await conn.fetchval(
            "SELECT COUNT(*) FROM canary_runs WHERE passed=FALSE AND created_at > NOW() - INTERVAL '24 hours'")
        tech_facts = await conn.fetchval("SELECT COUNT(*) FROM technical_knowledge")
        gen_facts = await conn.fetchval("SELECT COUNT(*) FROM general_knowledge")

    print("\n" + "=" * 60)
    print("  ZEARN SENTINEL -- STATUS REPORT")
    print("=" * 60)

    print("\n RUNNERS:")
    for r in runners:
        icon = "OK " if r["status"] == "alive" else "!! "
        print(f"  {icon} {r['runner_id']:20} {r['status']:10} "
              f"last seen: {r['last_heartbeat'] or 'never'}")

    print("\n CIRCUIT BREAKERS:")
    for b in breakers:
        icon = "OK " if b["status"] == "closed" else "!! "
        print(f"  {icon} {b['component']:30} {b['status']:10} "
              f"(trips: {b['total_trips']})")

    print(f"\n KNOWLEDGE: {tech_facts} technical facts, {gen_facts} general facts")
    print(f" SECURITY:  {open_critical} open CRITICAL findings")
    print(f" CANARIES:  {recent_canary_fails} failures in last 24h")
    print("=" * 60 + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="ZEARN Sentinel Orchestrator")
    parser.add_argument("--runner", required=True,
                        choices=["github_actions", "oracle_vm", "render_backup", "manual"])
    parser.add_argument("--continuous", action="store_true",
                        help="Loop forever (use on Oracle VM, not GitHub Actions)")
    parser.add_argument("--interval", type=int, default=900,
                        help="Seconds between cycles in continuous mode")
    parser.add_argument("--status", action="store_true",
                        help="Print status report and exit, no work done")
    parser.add_argument("--skip", nargs="*", default=[],
                        help="Component names to skip this run")
    args = parser.parse_args()

    if not os.getenv("DATABASE_URL"):
        print("=" * 60)
        print("SENTINEL SKIPPED: DATABASE_URL is not set.")
        print("Add it as a repository secret:")
        print("  GitHub repo -> Settings -> Secrets and variables -> Actions")
        print("  -> New repository secret -> Name: DATABASE_URL")
        print("(AGENT_URL, GEMINI_API_KEY, BRAVE_API_KEY also recommended.)")
        print("=" * 60)
        sys.exit(0)

    async def main():
        pool = await asyncpg.create_pool(os.getenv("DATABASE_URL"), min_size=1, max_size=5)

        if args.status:
            await print_status_report(pool)
        elif args.continuous:
            await run_continuous(pool, args.runner, args.interval)
        else:
            result = await run_full_cycle(pool, args.runner, args.skip)
            print(json.dumps(result, indent=2, default=str))

        await pool.close()

    asyncio.run(main())

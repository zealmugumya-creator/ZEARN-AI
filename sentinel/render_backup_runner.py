# Copyright (C) 2026 Mugumya Zeal. All rights reserved.

"""
ZEARN SENTINEL â€” Render Backup Runner
runners/render_backup_runner.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
RUNNER LAYER 3 â€” Render, explicitly as BACKUP, not backbone.

Per your instruction: Render should help productivity, but the
system must keep running even if Render is down. This is why this
file is structured as a tiny FastAPI app rather than a background
worker â€” Render's free tier sleeps after inactivity, so a worker
process there would just die silently. Instead, this exposes a
single endpoint that GitHub Actions or the Oracle VM can call as
an EXTRA pass when convenient â€” if Render is asleep or removed
entirely, layers 1 and 2 above are completely unaffected.

Think of this as: "if Render happens to be awake, let it also do
a cycle." Never: "Render must be awake or Sentinel stops."

Deploy on Render:
  1. New Web Service -> connect your repo
  2. Root directory: zearn-sentinel
  3. Build command:  pip install -r requirements.txt
  4. Start command:  uvicorn runners.render_backup_runner:app --host 0.0.0.0 --port $PORT
  5. Add environment variable: DATABASE_URL, ZEARN_AGENT_URL

Optional: add a Render Cron Job (separate paid feature) pointing at
/api/sentinel/run on a schedule â€” but GitHub Actions already covers
scheduling for free, so this is genuinely optional.
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
"""

import asyncio
import asyncpg
import os
import sys
import datetime

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

try:
    from fastapi import FastAPI, HTTPException
except ImportError:
    print("Install fastapi + uvicorn: pip install fastapi uvicorn")
    raise

from orchestrator import run_full_cycle
from circuit_breaker import get_runner_health

RUNNER_ID = "render_backup"

app = FastAPI(title="ZEARN Sentinel - Backup Runner",
              description="Optional convenience runner. The system does not depend on this being up.")

_pool = None

async def get_pool():
    global _pool
    if _pool is None:
        _pool = await asyncpg.create_pool(os.getenv("DATABASE_URL"), min_size=1, max_size=3)
    return _pool


@app.get("/")
async def root():
    return {
        "service": "ZEARN Sentinel Backup Runner",
        "role": "OPTIONAL convenience layer -- not required for system operation",
        "primary_runners": ["github_actions (every 20 min)", "oracle_vm (continuous, every 5 min)"],
        "note": "If this service is asleep, paused, or deleted, Sentinel continues "
                "operating normally via the other two runner layers."
    }


@app.get("/health")
async def health():
    return {"status": "alive", "runner_id": RUNNER_ID,
            "timestamp": datetime.datetime.now().isoformat()}


@app.post("/api/sentinel/run")
async def trigger_cycle(skip: str = ""):
    """
    Manually triggerable, or called by an external scheduler.
    Runs one full Sentinel cycle using this Render instance as
    the runner_id, purely as a supplementary pass.
    """
    pool = await get_pool()
    skip_list = skip.split(",") if skip else []
    try:
        result = await run_full_cycle(pool, RUNNER_ID, skip_list)
        return result
    except Exception as e:
        raise HTTPException(500, f"Sentinel cycle failed: {str(e)}")


@app.get("/api/sentinel/status")
async def status():
    pool = await get_pool()
    runners = await get_runner_health(pool)
    return {"runners": runners, "queried_from": RUNNER_ID}


@app.on_event("startup")
async def startup():
    print("ZEARN Sentinel backup runner starting (Render layer 3 -- optional)")


@app.on_event("shutdown")
async def shutdown():
    global _pool
    if _pool:
        await _pool.close()

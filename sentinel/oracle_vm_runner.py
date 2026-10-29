# Copyright (C) 2026 Mugumya Zeal. All rights reserved.

"""
ZEARN SENTINEL â€” Oracle Free VM Runner
runners/oracle_vm_runner.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
RUNNER LAYER 2 â€” true continuous monitoring.

GitHub Actions (layer 1) wakes every 20 minutes. That's fine for
knowledge crawling and dependency checks, but security anomaly
detection and canary testing benefit from running more frequently
without the 6-hour job ceiling. An Oracle Cloud "Always Free" VM
gives genuinely 24/7 uptime at $0/month.

This script runs as a systemd service so it survives VM reboots
and restarts automatically on crash.

â•â•â• SETUP ON YOUR ORACLE VM (one-time) â•â•â•

1. Create an Oracle Cloud account, spin up an "Always Free" VM
   (Ampere A1 or VM.Standard.E2.1.Micro â€” both free forever)

2. SSH in, then:
     sudo apt update && sudo apt install -y python3-pip python3-venv
     git clone <your-zearn-os-repo-url>
     cd zearn-os/zearn-sentinel
     python3 -m venv venv
     source venv/bin/activate
     pip install asyncpg httpx

3. Set environment variables (in /etc/environment or a .env file):
     DATABASE_URL=postgresql://...
     ZEARN_AGENT_URL=https://your-zearn-backend-url
     RUNNER_ID=oracle_vm

4. Install as a systemd service (see sentinel.service in this
   same folder), then:
     sudo systemctl daemon-reload
     sudo systemctl enable sentinel
     sudo systemctl start sentinel
     sudo systemctl status sentinel
     journalctl -u sentinel -f

This wrapper never dies. If the database connection drops, it
backs off and reconnects rather than crashing the service.
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
"""

import asyncio
import asyncpg
import os
import sys
import datetime

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from orchestrator import run_full_cycle

RUNNER_ID = "oracle_vm"
CYCLE_INTERVAL_SECONDS = int(os.getenv("SENTINEL_INTERVAL", "300"))


async def resilient_loop():
    pool = None
    consecutive_failures = 0

    while True:
        try:
            if pool is None:
                print(f"[{datetime.datetime.now()}] Connecting to database...")
                pool = await asyncpg.create_pool(
                    os.getenv("DATABASE_URL"), min_size=1, max_size=3,
                    command_timeout=30
                )
                consecutive_failures = 0

            print(f"[{datetime.datetime.now()}] Starting cycle on {RUNNER_ID}...")
            result = await run_full_cycle(pool, RUNNER_ID)
            print(f"  Cycle done in {result['duration_ms']}ms. "
                  f"Issues: {result['failed_components'] or 'none'}")

            consecutive_failures = 0
            await asyncio.sleep(CYCLE_INTERVAL_SECONDS)

        except (asyncpg.PostgresError, OSError, ConnectionError) as e:
            consecutive_failures += 1
            backoff = min(60 * consecutive_failures, 600)
            print(f"[{datetime.datetime.now()}] Connection issue: {e}. "
                  f"Retrying in {backoff}s (failure #{consecutive_failures})")
            if pool:
                try:
                    await pool.close()
                except Exception:
                    pass
                pool = None
            await asyncio.sleep(backoff)

        except Exception as e:
            print(f"[{datetime.datetime.now()}] UNEXPECTED ERROR: {e}")
            await asyncio.sleep(60)


if __name__ == "__main__":
    print(f"ZEARN Sentinel -- Oracle VM continuous runner")
    print(f"   Runner ID: {RUNNER_ID}")
    print(f"   Cycle interval: {CYCLE_INTERVAL_SECONDS}s")
    print(f"   This process is designed to run forever via systemd.\n")
    asyncio.run(resilient_loop())

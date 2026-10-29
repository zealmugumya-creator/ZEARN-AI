# Copyright (C) 2026 Mugumya Zeal. All rights reserved.

"""
ZEARN SENTINEL â€” Circuit Breaker
core/circuit_breaker.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
This is the single most important file in the Sentinel system.

Every background component MUST check the breaker before acting,
and MUST report errors back to it. Without this, a buggy crawler
or self-repair loop can spiral silently â€” re-"fixing" the same
false positive 500 times, burning your API budget while you sleep,
or worse, repeatedly applying a bad patch.

States:
  CLOSED    â€” normal operation, component runs
  OPEN      â€” too many errors recently, component is DISABLED
  HALF_OPEN â€” cooldown expired, allow ONE test run to see if it's safe

Usage pattern every crawler/component follows:

    from circuit_breaker import CircuitBreaker

    breaker = CircuitBreaker(db_pool, "knowledge_crawler_technical")

    if not await breaker.allow_run():
        print("Breaker open â€” skipping this cycle")
        return

    try:
        do_the_actual_work()
        await breaker.record_success()
    except Exception as e:
        await breaker.record_failure(str(e))
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
"""

import asyncpg
import datetime
from typing import Optional


class CircuitBreaker:
    """
    Database-backed circuit breaker. State persists across runner
    restarts â€” if GitHub Actions trips the breaker, the Oracle VM
    runner will also see it's open and won't run either. This is
    why it lives in the shared database, not in memory.
    """

    def __init__(self, pool: asyncpg.Pool, component: str, runner_id: str = "unknown"):
        self.pool = pool
        self.component = component
        self.runner_id = runner_id

    async def allow_run(self) -> bool:
        """Check if this component is allowed to execute right now."""
        async with self.pool.acquire() as conn:
            row = await conn.fetchrow(
                "SELECT * FROM sentinel_circuit_breaker WHERE component = $1",
                self.component
            )
            if not row:
                # Unknown component â€” fail safe, don't run
                await self._log("breaker_missing",
                    f"No breaker registered for {self.component} â€” refusing to run", conn)
                return False

            if row["status"] == "closed":
                return True

            if row["status"] == "open":
                opened_at = row["opened_at"]
                reset_after = row["auto_reset_after_minutes"]
                if opened_at and datetime.datetime.now(datetime.timezone.utc) > \
                   opened_at + datetime.timedelta(minutes=reset_after):
                    # Cooldown expired â€” allow one test run
                    await conn.execute(
                        "UPDATE sentinel_circuit_breaker SET status='half_open', updated_at=NOW() WHERE component=$1",
                        self.component
                    )
                    await self._log("breaker_half_open",
                        f"{self.component} cooldown expired â€” allowing test run", conn)
                    return True
                return False  # Still in cooldown

            if row["status"] == "half_open":
                # Already testing â€” let it through, the result determines next state
                return True

        return False

    async def record_success(self):
        """Call after a successful run. Resets error count, closes breaker if half-open."""
        async with self.pool.acquire() as conn:
            row = await conn.fetchrow(
                "SELECT status FROM sentinel_circuit_breaker WHERE component=$1",
                self.component
            )
            new_status = "closed"
            if row and row["status"] == "half_open":
                await self._log("breaker_closed",
                    f"{self.component} test run succeeded â€” breaker closed, resuming normal operation", conn)

            await conn.execute(
                """UPDATE sentinel_circuit_breaker
                   SET status=$2, error_count_window=0, updated_at=NOW()
                   WHERE component=$1""",
                self.component, new_status
            )

    async def record_failure(self, error_message: str):
        """Call after a failed run. May trip the breaker open."""
        async with self.pool.acquire() as conn:
            row = await conn.fetchrow(
                "SELECT * FROM sentinel_circuit_breaker WHERE component=$1",
                self.component
            )
            if not row:
                return

            # If we were half-open and failed again, trip immediately back open
            if row["status"] == "half_open":
                await conn.execute(
                    """UPDATE sentinel_circuit_breaker
                       SET status='open', opened_at=NOW(), last_error=$2,
                           last_error_at=NOW(), total_trips=total_trips+1, updated_at=NOW()
                       WHERE component=$1""",
                    self.component, error_message[:2000]
                )
                await self._log("breaker_retripped",
                    f"{self.component} failed test run after cooldown â€” breaker re-opened. "
                    f"This needs human attention.", conn, severity="high")
                return

            new_count = row["error_count_window"] + 1

            if new_count >= row["error_threshold"]:
                await conn.execute(
                    """UPDATE sentinel_circuit_breaker
                       SET status='open', opened_at=NOW(), error_count_window=$2,
                           last_error=$3, last_error_at=NOW(),
                           total_trips=total_trips+1, updated_at=NOW()
                       WHERE component=$1""",
                    self.component, new_count, error_message[:2000]
                )
                await self._log("breaker_tripped",
                    f"{self.component} exceeded {row['error_threshold']} errors â€” "
                    f"BREAKER OPEN. Component disabled for {row['auto_reset_after_minutes']} min. "
                    f"Last error: {error_message[:300]}", conn, severity="critical")
            else:
                await conn.execute(
                    """UPDATE sentinel_circuit_breaker
                       SET error_count_window=$2, last_error=$3, last_error_at=NOW(), updated_at=NOW()
                       WHERE component=$1""",
                    self.component, new_count, error_message[:2000]
                )

    async def force_open(self, reason: str):
        """Manually disable a component â€” for emergencies or maintenance."""
        async with self.pool.acquire() as conn:
            await conn.execute(
                """UPDATE sentinel_circuit_breaker
                   SET status='open', opened_at=NOW(), last_error=$2,
                       total_trips=total_trips+1, updated_at=NOW()
                   WHERE component=$1""",
                self.component, f"Manually disabled: {reason}"
            )
            await self._log("breaker_manual_open", f"{self.component} manually disabled: {reason}", conn,
                           severity="medium")

    async def force_close(self, reason: str = "manual reset"):
        """Manually re-enable a component."""
        async with self.pool.acquire() as conn:
            await conn.execute(
                """UPDATE sentinel_circuit_breaker
                   SET status='closed', error_count_window=0, updated_at=NOW()
                   WHERE component=$1""",
                self.component
            )
            await self._log("breaker_manual_close", f"{self.component} manually re-enabled: {reason}", conn)

    async def _log(self, action: str, summary: str, conn, severity: str = "info"):
        await conn.execute(
            """INSERT INTO sentinel_activity_log(component, action, summary, runner_id, details)
               VALUES ($1, $2, $3, $4, $5)""",
            self.component, action, summary, self.runner_id, f'{{"severity": "{severity}"}}'
        )

    @staticmethod
    async def get_all_statuses(pool: asyncpg.Pool) -> list:
        """Dashboard helper â€” see every breaker's state at a glance."""
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                "SELECT component, status, error_count_window, error_threshold, "
                "total_trips, last_error, last_error_at FROM sentinel_circuit_breaker "
                "ORDER BY component"
            )
            return [dict(r) for r in rows]


async def heartbeat(pool: asyncpg.Pool, runner_id: str, task: str = ""):
    """
    Every runner calls this on every cycle, regardless of success/failure.
    This is how you know GitHub Actions is alive vs the Oracle VM is alive
    vs Render is alive â€” three independent signals.
    """
    async with pool.acquire() as conn:
        await conn.execute(
            """UPDATE runner_heartbeats
               SET last_heartbeat=NOW(), status='alive',
                   tasks_completed_today = tasks_completed_today + 1,
                   last_task = $2
               WHERE runner_id = $1""",
            runner_id, task
        )


async def get_runner_health(pool: asyncpg.Pool) -> list:
    """
    Returns health of all 3 runner layers. A runner is considered
    'stale' if no heartbeat in the last 2x its expected interval.
    """
    async with pool.acquire() as conn:
        rows = await conn.fetch("SELECT * FROM runner_heartbeats")
        result = []
        now = datetime.datetime.now(datetime.timezone.utc)
        for r in rows:
            last = r["last_heartbeat"]
            stale = (now - last).total_seconds() > 3600 if last else True
            result.append({
                "runner_id": r["runner_id"],
                "status": "stale" if stale else r["status"],
                "last_heartbeat": last.isoformat() if last else None,
                "tasks_completed_today": r["tasks_completed_today"]
            })
        return result

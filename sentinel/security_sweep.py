# Copyright (C) 2026 Mugumya Zeal. All rights reserved.

"""
ZEARN SENTINEL â€” Security Sweep
core/security_sweep.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
Three checks, each bounded and specific:

  1. CVE check â€” for every tracked dependency, query OSV.dev (the
     free, open vulnerability database run by Google/OpenSSF) for
     known CVEs in the current version.

  2. Leaked secret pattern check â€” scans recent activity logs for
     accidental secret leakage (API key patterns, connection strings).

  3. Auth anomaly check â€” queries audit_logs for spikes in failed
     logins in the last hour.

All findings go to security_findings. Run standalone:
    python core/security_sweep.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
"""

import asyncio
import asyncpg
import httpx
import os
import sys
import re
import json

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from circuit_breaker import CircuitBreaker, heartbeat

COMPONENT = "security_sweep"
USER_AGENT = "ZearnSentinel/1.0"

SECRET_PATTERNS = [
    (r'sk-[a-zA-Z0-9]{20,}',           "OpenAI-style API key"),
    (r'xai-[a-zA-Z0-9]{20,}',          "xAI/Grok API key"),
    (r'AIza[a-zA-Z0-9_-]{30,}',        "Google API key"),
    (r'gsk_[a-zA-Z0-9]{20,}',          "Groq API key"),
    (r'postgres(?:ql)?://[^\s]+:[^\s@]+@',  "Database connection string with password"),
    (r'-----BEGIN (?:RSA |EC )?PRIVATE KEY-----', "Private key"),
]

OSV_ECOSYSTEM_MAP = {"pypi": "PyPI", "npm": "npm"}


async def check_cves_for_dependency(client: httpx.AsyncClient, ecosystem: str,
                                    package: str, version: str) -> list:
    osv_ecosystem = OSV_ECOSYSTEM_MAP.get(ecosystem)
    if not osv_ecosystem or not version:
        return []
    try:
        resp = await client.post(
            "https://api.osv.dev/v1/query",
            json={"package": {"name": package, "ecosystem": osv_ecosystem}, "version": version},
            headers={"User-Agent": USER_AGENT}, timeout=15
        )
        resp.raise_for_status()
        data = resp.json()
        return data.get("vulns", [])
    except Exception:
        return []


def osv_severity_to_ours(vuln: dict) -> str:
    severity_data = vuln.get("severity", [])
    for s in severity_data:
        score = s.get("score", "")
        if "CRITICAL" in str(score).upper(): return "critical"
        if "HIGH" in str(score).upper():     return "high"
    return "medium"


async def run_cve_check(pool: asyncpg.Pool, runner_id: str) -> dict:
    async with pool.acquire() as conn:
        deps = await conn.fetch(
            "SELECT * FROM tracked_dependencies WHERE ecosystem IN ('pypi','npm') "
            "AND latest_known_version IS NOT NULL"
        )

    found = 0
    async with httpx.AsyncClient() as client:
        for dep in deps:
            vulns = await check_cves_for_dependency(
                client, dep["ecosystem"], dep["package_name"], dep["latest_known_version"])
            for v in vulns:
                cve_id = v.get("id", "UNKNOWN")
                summary = v.get("summary", "")[:500] or v.get("details", "")[:500]
                severity = osv_severity_to_ours(v)

                async with pool.acquire() as conn:
                    existing = await conn.fetchval(
                        "SELECT id FROM security_findings WHERE cve_id=$1 AND package_name=$2",
                        cve_id, dep["package_name"]
                    )
                    if not existing:
                        await conn.execute(
                            """INSERT INTO security_findings
                               (finding_type, severity, package_name, description, cve_id, detected_by)
                               VALUES ('cve',$1,$2,$3,$4,$5)""",
                            severity, dep["package_name"], summary, cve_id, runner_id
                        )
                        found += 1
            await asyncio.sleep(0.3)
    return {"checked": len(deps), "new_cves_found": found}


async def run_secret_leak_check(pool: asyncpg.Pool, runner_id: str) -> dict:
    async with pool.acquire() as conn:
        recent_logs = await conn.fetch(
            "SELECT id, summary, details FROM sentinel_activity_log "
            "WHERE created_at > NOW() - INTERVAL '24 hours'"
        )

    found = 0
    for row in recent_logs:
        text = f"{row['summary']} {row['details']}"
        for pattern, label in SECRET_PATTERNS:
            if re.search(pattern, text):
                async with pool.acquire() as conn:
                    await conn.execute(
                        """INSERT INTO security_findings
                           (finding_type, severity, description, remediation, detected_by)
                           VALUES ('leaked_secret','critical',$1,$2,$3)""",
                        f"Possible {label} found in activity log entry #{row['id']}. "
                        f"This must be rotated immediately if it is a real credential.",
                        "Rotate the affected credential NOW. Then check why it was logged "
                        "and fix the logging code to redact secrets before writing.",
                        runner_id
                    )
                found += 1
    return {"logs_scanned": len(recent_logs), "leaks_found": found}


async def run_auth_anomaly_check(pool: asyncpg.Pool, runner_id: str) -> dict:
    try:
        async with pool.acquire() as conn:
            table_exists = await conn.fetchval(
                "SELECT EXISTS (SELECT FROM information_schema.tables "
                "WHERE table_name = 'audit_logs')"
            )
            if not table_exists:
                return {"skipped": True, "reason": "audit_logs table not present yet"}

            spikes = await conn.fetch(
                """SELECT ip_address, COUNT(*) as attempts
                   FROM audit_logs
                   WHERE action = 'login_failed'
                   AND created_at > NOW() - INTERVAL '1 hour'
                   GROUP BY ip_address
                   HAVING COUNT(*) >= 5
                   ORDER BY attempts DESC"""
            )

            found = 0
            for row in spikes:
                await conn.execute(
                    """INSERT INTO security_findings
                       (finding_type, severity, description, remediation, detected_by)
                       VALUES ('anomaly','high',$1,$2,$3)""",
                    f"{row['attempts']} failed login attempts from {row['ip_address']} "
                    f"in the last hour â€” possible brute-force attempt.",
                    "Consider temporarily blocking this IP and reviewing affected accounts.",
                    runner_id
                )
                found += 1

            return {"ips_checked": len(spikes), "anomalies_found": found}
    except Exception as e:
        return {"error": str(e)}


async def run_security_sweep(pool: asyncpg.Pool, runner_id: str = "unknown") -> dict:
    breaker = CircuitBreaker(pool, COMPONENT, runner_id)

    if not await breaker.allow_run():
        return {"skipped": True, "reason": "circuit breaker open"}

    try:
        cve_result = await run_cve_check(pool, runner_id)
        secret_result = await run_secret_leak_check(pool, runner_id)
        anomaly_result = await run_auth_anomaly_check(pool, runner_id)

        total_findings = (cve_result.get("new_cves_found", 0) +
                          secret_result.get("leaks_found", 0) +
                          anomaly_result.get("anomalies_found", 0))

        async with pool.acquire() as conn:
            critical_count = await conn.fetchval(
                "SELECT COUNT(*) FROM security_findings WHERE status='open' AND severity='critical'"
            )
            await conn.execute(
                """INSERT INTO sentinel_activity_log (component, action, summary, runner_id, details)
                   VALUES ($1,$2,$3,$4,$5)""",
                COMPONENT, "sweep_complete",
                f"Security sweep done. {total_findings} new findings. "
                f"{critical_count} CRITICAL findings currently open.",
                runner_id, json.dumps({
                    "cve": cve_result, "secrets": secret_result, "anomaly": anomaly_result
                }, default=str)
            )

        await breaker.record_success()
        await heartbeat(pool, runner_id, task=COMPONENT)

        return {
            "skipped": False,
            "cve_check": cve_result,
            "secret_check": secret_result,
            "anomaly_check": anomaly_result,
            "total_new_findings": total_findings,
            "open_critical_findings": critical_count
        }

    except Exception as e:
        await breaker.record_failure(str(e))
        return {"skipped": False, "error": str(e)}


if __name__ == "__main__":
    if not os.getenv("DATABASE_URL"):
        print("SECURITY SWEEP SKIPPED: DATABASE_URL secret is not set "
              "(GitHub repo -> Settings -> Secrets and variables -> Actions).")
        raise SystemExit(0)

    async def main():
        pool = await asyncpg.create_pool(os.getenv("DATABASE_URL"))
        result = await run_security_sweep(pool, runner_id=os.getenv("RUNNER_ID", "manual"))
        print(json.dumps(result, indent=2, default=str))
        await pool.close()

    asyncio.run(main())

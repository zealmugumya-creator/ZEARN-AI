# Copyright (C) 2026 Mugumya Zeal. All rights reserved.

"""
ZEARN SENTINEL â€” Dependency Watcher
crawlers/dependency_watcher.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
Tracks the EXACT libraries Zearn depends on across three sources:

  1. PyPI    â€” Python packages (fastapi, asyncpg, pydantic, etc.)
  2. npm     â€” Node packages (express, pg, etc.)
  3. AI provider changelogs â€” Grok, Gemini, OpenAI, Groq

This is the bounded, high-signal version of "crawl code libraries."
It does NOT try to learn "best practices" from arbitrary GitHub
repos â€” that produces noise. It checks: did a library Zearn
actually uses just release a new version? Is it a breaking change?

When a breaking change is found, this NEVER auto-patches code.
It writes the finding to dependency_change_events and generates
a PR description for a human (you) to review and merge.

Run standalone:
    python crawlers/dependency_watcher.py

Or imported by the orchestrator:
    from dependency_watcher import run_dependency_watch
    await run_dependency_watch(pool, runner_id="github_actions")
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
"""

import asyncio
import asyncpg
import httpx
import os
import re
import sys
import datetime
from typing import Optional

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from circuit_breaker import CircuitBreaker, heartbeat

COMPONENT = "dependency_watcher"
USER_AGENT = "ZearnSentinel/1.0 (+https://github.com/zealmugumya-creator/zearn-os)"


# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
# SOURCE-SPECIFIC FETCHERS
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

async def fetch_pypi_latest(client: httpx.AsyncClient, package: str) -> Optional[dict]:
    """Check PyPI's JSON API for the latest version of a package."""
    try:
        resp = await client.get(f"https://pypi.org/pypi/{package}/json",
                                 headers={"User-Agent": USER_AGENT}, timeout=15)
        resp.raise_for_status()
        data = resp.json()
        info = data.get("info", {})
        releases = data.get("releases", {})
        latest_version = info.get("version")
        release_files = releases.get(latest_version, [])
        upload_time = release_files[0].get("upload_time") if release_files else None
        return {
            "version": latest_version,
            "summary": info.get("summary", ""),
            "project_url": info.get("project_url") or info.get("home_page", ""),
            "upload_time": upload_time
        }
    except Exception as e:
        return {"error": str(e)}


async def fetch_npm_latest(client: httpx.AsyncClient, package: str) -> Optional[dict]:
    """Check npm's registry API for the latest version of a package."""
    try:
        resp = await client.get(f"https://registry.npmjs.org/{package}/latest",
                                 headers={"User-Agent": USER_AGENT}, timeout=15)
        resp.raise_for_status()
        data = resp.json()
        return {
            "version": data.get("version"),
            "summary": data.get("description", ""),
            "project_url": data.get("homepage", "")
        }
    except Exception as e:
        return {"error": str(e)}


async def fetch_github_releases(client: httpx.AsyncClient, repo_url: str) -> Optional[dict]:
    """
    For packages whose changelog is on GitHub releases, fetch the
    most recent release notes. repo_url should be the github.com URL.
    """
    match = re.search(r'github\.com/([^/]+)/([^/]+?)(?:\.git)?/?$', repo_url.rstrip('/'))
    if not match:
        return None
    owner, repo = match.group(1), match.group(2)
    try:
        resp = await client.get(
            f"https://api.github.com/repos/{owner}/{repo}/releases/latest",
            headers={"User-Agent": USER_AGENT, "Accept": "application/vnd.github+json"},
            timeout=15
        )
        if resp.status_code == 404:
            return None
        resp.raise_for_status()
        data = resp.json()
        return {
            "tag": data.get("tag_name"),
            "name": data.get("name"),
            "body": (data.get("body") or "")[:3000],
            "published_at": data.get("published_at"),
            "html_url": data.get("html_url")
        }
    except Exception:
        return None


# â”€â”€ AI Provider changelogs â€” these don't have a clean API, so we â”€â”€
# â”€â”€ fetch the page and let the AI agent summarize what changed.  â”€â”€

API_PROVIDER_URLS = {
    "xai-grok": "https://docs.x.ai/docs/changelog",
    "openai":   "https://platform.openai.com/docs/changelog",
    "gemini":   "https://ai.google.dev/gemini-api/docs/changelog",
    "groq":     "https://console.groq.com/docs/changelog",
}

async def fetch_provider_changelog_page(client: httpx.AsyncClient, provider: str) -> Optional[str]:
    """Fetch raw changelog page HTML/text for an AI provider."""
    url = API_PROVIDER_URLS.get(provider)
    if not url:
        return None
    try:
        resp = await client.get(url, headers={"User-Agent": USER_AGENT}, timeout=20,
                                follow_redirects=True)
        resp.raise_for_status()
        # Strip HTML tags crudely â€” good enough for change detection,
        # a proper diff doesn't need clean formatting
        text = re.sub(r'<script[\s\S]*?</script>', '', resp.text)
        text = re.sub(r'<style[\s\S]*?</style>', '', text)
        text = re.sub(r'<[^>]+>', ' ', text)
        text = re.sub(r'\s+', ' ', text).strip()
        return text[:8000]
    except Exception as e:
        return None


# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
# VERSION COMPARISON
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

def is_likely_breaking(old_version: str, new_version: str) -> bool:
    """
    Heuristic: major version bump (semver X.y.z, X changed) is
    treated as a likely breaking change worth flagging prominently.
    Not perfect, but a sane default without parsing every changelog.
    """
    if not old_version or not new_version:
        return False
    try:
        old_major = int(re.match(r'(\d+)', old_version.lstrip('v')).group(1))
        new_major = int(re.match(r'(\d+)', new_version.lstrip('v')).group(1))
        return new_major > old_major
    except (AttributeError, ValueError):
        return False


# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
# MAIN WATCHER LOGIC
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

async def check_one_dependency(pool: asyncpg.Pool, client: httpx.AsyncClient,
                                dep: dict, runner_id: str) -> dict:
    """Check a single tracked dependency and record any change found."""
    ecosystem = dep["ecosystem"]
    name = dep["package_name"]
    old_version = dep["latest_known_version"]

    result = {"package": name, "ecosystem": ecosystem, "changed": False}

    if ecosystem == "pypi":
        info = await fetch_pypi_latest(client, name)
        if not info or info.get("error"):
            result["error"] = info.get("error") if info else "no response"
            return result
        new_version = info["version"]

    elif ecosystem == "npm":
        info = await fetch_npm_latest(client, name)
        if not info or info.get("error"):
            result["error"] = info.get("error") if info else "no response"
            return result
        new_version = info["version"]

    elif ecosystem == "api_provider":
        page_text = await fetch_provider_changelog_page(client, name)
        if not page_text:
            result["error"] = "changelog page unreachable"
            return result
        # For providers we don't have clean version numbers, so we
        # hash a fingerprint of the page content and compare to detect change
        import hashlib
        fingerprint = hashlib.sha256(page_text.encode()).hexdigest()[:16]
        new_version = fingerprint
        info = {"summary": page_text[:500]}

    else:
        result["error"] = f"unknown ecosystem {ecosystem}"
        return result

    if old_version == new_version:
        result["changed"] = False
        return result

    # Something changed â€” record it
    breaking = is_likely_breaking(old_version, new_version) if ecosystem != "api_provider" else None
    summary = info.get("summary", "")[:500]

    async with pool.acquire() as conn:
        await conn.execute(
            """UPDATE tracked_dependencies
               SET latest_known_version=$2, latest_checked_at=NOW()
               WHERE id=$1""",
            dep["id"], new_version
        )
        event_id = await conn.fetchval(
            """INSERT INTO dependency_change_events
               (dependency_id, old_version, new_version, change_summary, is_breaking, severity, detected_by)
               VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id""",
            dep["id"], old_version, new_version, summary,
            bool(breaking), "major" if breaking else "minor", runner_id
        )

        # Also store as technical knowledge for Zearn's RAG to retrieve
        fact = f"{name} ({ecosystem}) updated from {old_version or 'unknown'} to {new_version}. {summary}"
        await conn.execute(
            """INSERT INTO technical_knowledge
               (fact, subcategory, source_name, source_url, version_tag,
                is_breaking_change, affects_zearn, crawled_by)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
               ON CONFLICT (source_name, version_tag, fact) DO NOTHING""",
            fact, ecosystem, name, dep.get("changelog_url"), new_version,
            bool(breaking), True, runner_id
        )

    result.update({
        "changed": True,
        "old_version": old_version,
        "new_version": new_version,
        "breaking": breaking,
        "event_id": event_id
    })
    return result


async def generate_pr_body(pool: asyncpg.Pool, change_events: list) -> str:
    """
    Build a human-readable PR description summarizing every change
    found this cycle. This is what gets opened as a GitHub PR for
    you to review â€” Sentinel never merges this itself.
    """
    if not change_events:
        return ""

    lines = [
        "## Sentinel Dependency Report",
        "",
        "Automated scan detected the following dependency updates.",
        "**Nothing has been changed in your code.** This PR only updates",
        "version tracking and surfaces what to review.",
        ""
    ]
    breaking = [e for e in change_events if e.get("breaking")]
    if breaking:
        lines.append("### âš ï¸ Likely Breaking Changes â€” review before merging anything")
        for e in breaking:
            lines.append(f"- **{e['package']}** ({e['ecosystem']}): "
                         f"`{e.get('old_version','?')}` â†’ `{e['new_version']}`")
        lines.append("")

    minor = [e for e in change_events if e.get("changed") and not e.get("breaking")]
    if minor:
        lines.append("### Minor / routine updates")
        for e in minor:
            lines.append(f"- {e['package']} ({e['ecosystem']}): "
                         f"`{e.get('old_version','?')}` â†’ `{e['new_version']}`")
        lines.append("")

    errors = [e for e in change_events if e.get("error")]
    if errors:
        lines.append("### Could not check (network/API issue)")
        for e in errors:
            lines.append(f"- {e['package']}: {e['error']}")

    return "\n".join(lines)


async def run_dependency_watch(pool: asyncpg.Pool, runner_id: str = "unknown") -> dict:
    """Main entry point. Checks every tracked dependency once."""
    breaker = CircuitBreaker(pool, COMPONENT, runner_id)

    if not await breaker.allow_run():
        return {"skipped": True, "reason": "circuit breaker open"}

    try:
        async with pool.acquire() as conn:
            deps = [dict(r) for r in await conn.fetch("SELECT * FROM tracked_dependencies")]

        async with httpx.AsyncClient() as client:
            results = []
            for dep in deps:
                r = await check_one_dependency(pool, client, dep, runner_id)
                results.append(r)
                await asyncio.sleep(0.5)  # be polite to registries

        changed = [r for r in results if r.get("changed")]
        errored = [r for r in results if r.get("error")]

        pr_body = await generate_pr_body(pool, changed)

        async with pool.acquire() as conn:
            await conn.execute(
                """INSERT INTO sentinel_activity_log (component, action, summary, runner_id, details)
                   VALUES ($1,$2,$3,$4,$5)""",
                COMPONENT, "scan_complete",
                f"Checked {len(deps)} dependencies. {len(changed)} changed, {len(errored)} errors.",
                runner_id, f'{{"changed": {len(changed)}, "errors": {len(errored)}}}'
            )

        await breaker.record_success()
        await heartbeat(pool, runner_id, task=COMPONENT)

        return {
            "skipped": False,
            "checked": len(deps),
            "changed": len(changed),
            "errors": len(errored),
            "results": results,
            "pr_body": pr_body if changed else None
        }

    except Exception as e:
        await breaker.record_failure(str(e))
        return {"skipped": False, "error": str(e)}


if __name__ == "__main__":
    if not os.getenv("DATABASE_URL"):
        print("DEPENDENCY WATCH SKIPPED: DATABASE_URL secret is not set "
              "(GitHub repo -> Settings -> Secrets and variables -> Actions).")
        raise SystemExit(0)

    async def main():
        pool = await asyncpg.create_pool(os.getenv("DATABASE_URL"))
        result = await run_dependency_watch(pool, runner_id=os.getenv("RUNNER_ID", "manual"))
        print(result)
        if result.get("pr_body"):
            print("\n--- PR BODY ---\n")
            print(result["pr_body"])
        await pool.close()

    asyncio.run(main())

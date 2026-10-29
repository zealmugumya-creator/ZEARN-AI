# Copyright (C) 2026 Mugumya Zeal. All rights reserved.

"""
ZEARN SENTINEL â€” Technical Knowledge Crawler
crawlers/technical_crawler.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
Crawls for TECHNICAL/CODING knowledge only. Writes exclusively to
technical_knowledge table â€” never mixes with general_knowledge.

Sources covered:
  - GitHub: trending repos in languages Zearn uses (read README +
    detect patterns, NOT "absorb random code as wisdom")
  - Official docs pages for core frameworks Zearn depends on

Design principle from the brainstorm: open-ended "learn from GitHub"
produces noise because most code is mediocre or context-specific.
This crawler stays bounded â€” it looks for SPECIFIC, CITABLE technical
facts (a documented gotcha, a confirmed pattern, an official
recommendation) rather than vibes from skimming arbitrary repos.

Every fact stored includes its source_url so you can verify it later.
This crawler uses official APIs (GitHub API) or official docs pages
only â€” it does not scrape disallowed content.

Run standalone:
    python crawlers/technical_crawler.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
"""

import asyncio
import asyncpg
import httpx
import os
import sys
import json
import re
import datetime
from typing import Optional

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from circuit_breaker import CircuitBreaker, heartbeat

COMPONENT = "knowledge_crawler_technical"
USER_AGENT = "ZearnSentinel/1.0 (+https://github.com/zealmugumya-creator/zearn-os)"

TECHNICAL_TOPICS = [
    "FastAPI async best practices",
    "PostgreSQL connection pooling asyncpg",
    "JWT token refresh security pattern",
    "Server-Sent Events Node.js streaming",
    "Python circuit breaker pattern",
    "pgvector similarity search performance",
    "Gemini API vision rate limits",
    "Groq API streaming responses",
    "MCP Model Context Protocol server implementation",
]

GITHUB_SEARCH_LANGUAGES = ["python", "javascript", "typescript"]


# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
# GITHUB â€” official API only, repository metadata + READMEs
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

async def search_github_repos(client: httpx.AsyncClient, query: str,
                                language: str = None, limit: int = 5) -> list:
    """
    Use GitHub's official search API to find relevant, well-maintained
    repos (sorted by stars) for a topic. We read metadata + README,
    never execute or blindly trust arbitrary code from these repos.
    """
    q = query
    if language:
        q += f" language:{language}"
    try:
        resp = await client.get(
            "https://api.github.com/search/repositories",
            params={"q": q, "sort": "stars", "order": "desc", "per_page": limit},
            headers={"User-Agent": USER_AGENT, "Accept": "application/vnd.github+json"},
            timeout=15
        )
        if resp.status_code == 403:
            return []  # rate limited â€” skip gracefully, not an error
        resp.raise_for_status()
        data = resp.json()
        return data.get("items", [])
    except Exception:
        return []


async def fetch_readme_excerpt(client: httpx.AsyncClient, full_name: str) -> Optional[str]:
    """Fetch the README of a repo via GitHub's API, return plain text excerpt."""
    try:
        resp = await client.get(
            f"https://api.github.com/repos/{full_name}/readme",
            headers={"User-Agent": USER_AGENT, "Accept": "application/vnd.github.raw"},
            timeout=15
        )
        if resp.status_code != 200:
            return None
        text = resp.text
        text = re.sub(r'!\[.*?\]\(.*?\)', '', text)
        text = re.sub(r'\[([^\]]+)\]\([^\)]+\)', r'\1', text)
        text = re.sub(r'[#*`>-]', '', text)
        text = re.sub(r'\s+', ' ', text).strip()
        return text[:1500]
    except Exception:
        return None


async def crawl_github_for_topic(pool: asyncpg.Pool, client: httpx.AsyncClient,
                                  topic: str, runner_id: str) -> int:
    """Search GitHub for a topic, extract a fact from top repos, store it."""
    stored = 0
    for lang in [None] + GITHUB_SEARCH_LANGUAGES[:1]:
        repos = await search_github_repos(client, topic, language=lang, limit=3)
        for repo in repos:
            full_name = repo.get("full_name")
            stars = repo.get("stargazers_count", 0)
            description = repo.get("description") or ""

            if stars < 50:
                continue

            readme = await fetch_readme_excerpt(client, full_name)
            fact_source = readme or description
            if not fact_source or len(fact_source) < 40:
                continue

            fact = (f"Regarding '{topic}': the project {full_name} "
                    f"({stars} stars) describes itself as: {fact_source[:400]}")

            async with pool.acquire() as conn:
                result = await conn.execute(
                    """INSERT INTO technical_knowledge
                       (fact, subcategory, source_name, source_url, confidence, crawled_by)
                       VALUES ($1,$2,$3,$4,$5,$6)
                       ON CONFLICT (source_name, version_tag, fact) DO NOTHING""",
                    fact, "github", full_name,
                    repo.get("html_url"), 0.6, runner_id
                )
                if "INSERT 0 1" in result:
                    stored += 1
            await asyncio.sleep(0.3)
    return stored


# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
# OFFICIAL DOCS â€” fetch and store key facts from framework docs
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

DOCS_SOURCES = {
    "fastapi":      "https://fastapi.tiangolo.com/advanced/",
    "asyncpg":      "https://magicstack.github.io/asyncpg/current/",
}

async def crawl_docs_page(pool: asyncpg.Pool, client: httpx.AsyncClient,
                          name: str, url: str, runner_id: str) -> int:
    """Fetch an official docs page and store a high-level summary fact."""
    try:
        resp = await client.get(url, headers={"User-Agent": USER_AGENT},
                               timeout=20, follow_redirects=True)
        resp.raise_for_status()
        text = re.sub(r'<script[\s\S]*?</script>', '', resp.text)
        text = re.sub(r'<style[\s\S]*?</style>', '', text)
        text = re.sub(r'<[^>]+>', ' ', text)
        text = re.sub(r'\s+', ' ', text).strip()

        fact = f"Official docs for {name}: {text[:600]}"

        async with pool.acquire() as conn:
            result = await conn.execute(
                """INSERT INTO technical_knowledge
                   (fact, subcategory, source_name, source_url, confidence, crawled_by)
                   VALUES ($1,$2,$3,$4,$5,$6)
                   ON CONFLICT (source_name, version_tag, fact) DO NOTHING""",
                fact, "official_docs", name, url, 0.9, runner_id
            )
            return 1 if "INSERT 0 1" in result else 0
    except Exception:
        return 0


# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
# MAIN CRAWL CYCLE
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

async def run_technical_crawl(pool: asyncpg.Pool, runner_id: str = "unknown",
                              topics_per_run: int = 3) -> dict:
    """
    Main entry point. Each cycle covers a SUBSET of topics, rotating
    by day, so coverage spreads out across runner invocations.
    """
    breaker = CircuitBreaker(pool, COMPONENT, runner_id)

    if not await breaker.allow_run():
        return {"skipped": True, "reason": "circuit breaker open"}

    try:
        day_offset = datetime.date.today().toordinal()
        start = (day_offset * topics_per_run) % len(TECHNICAL_TOPICS)
        topics_today = [TECHNICAL_TOPICS[(start + i) % len(TECHNICAL_TOPICS)]
                        for i in range(topics_per_run)]

        total_stored = 0
        async with httpx.AsyncClient() as client:
            for topic in topics_today:
                n = await crawl_github_for_topic(pool, client, topic, runner_id)
                total_stored += n
                await asyncio.sleep(1)

            docs_items = list(DOCS_SOURCES.items())
            doc_idx = day_offset % len(docs_items)
            doc_name, doc_url = docs_items[doc_idx]
            n = await crawl_docs_page(pool, client, doc_name, doc_url, runner_id)
            total_stored += n

        async with pool.acquire() as conn:
            await conn.execute(
                """INSERT INTO sentinel_activity_log (component, action, summary, runner_id, details)
                   VALUES ($1,$2,$3,$4,$5)""",
                COMPONENT, "crawl_complete",
                f"Crawled topics: {', '.join(topics_today)}. Stored {total_stored} new facts.",
                runner_id, json.dumps({"topics": topics_today, "stored": total_stored})
            )

        await breaker.record_success()
        await heartbeat(pool, runner_id, task=COMPONENT)

        return {"skipped": False, "topics_covered": topics_today, "facts_stored": total_stored}

    except Exception as e:
        await breaker.record_failure(str(e))
        return {"skipped": False, "error": str(e)}


if __name__ == "__main__":
    async def main():
        pool = await asyncpg.create_pool(os.getenv("DATABASE_URL"))
        result = await run_technical_crawl(pool, runner_id=os.getenv("RUNNER_ID", "manual"))
        print(json.dumps(result, indent=2, default=str))
        await pool.close()

    asyncio.run(main())

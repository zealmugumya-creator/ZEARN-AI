# Copyright (C) 2026 Mugumya Zeal. All rights reserved.

"""
ZEARN SENTINEL â€” General Knowledge Crawler
crawlers/general_crawler.py
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
Crawls for GENERAL knowledge â€” Uganda/Africa context, world events,
science, economics. Writes exclusively to general_knowledge table.
Never touches technical_knowledge â€” the separation is enforced at
the storage layer, not just by convention.

Unlike the technical crawler, general knowledge DECAYS â€” exchange
rates, who holds what political office, current prices, are true
today and false in six months. Every fact here gets a freshness_days
value. A separate knowledge_pruner component flags stale facts.

Uses Wikipedia's REST API (clean, free, citable, built for this) as
the primary source rather than arbitrary web scraping.

Run standalone:
    python crawlers/general_crawler.py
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

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from circuit_breaker import CircuitBreaker, heartbeat

COMPONENT = "knowledge_crawler_general"
USER_AGENT = "ZearnSentinel/1.0 (+https://github.com/zealmugumya-creator/zearn-os)"

GENERAL_TOPICS = [
    ("Uganda economy",            "uganda",   60),
    ("Kampala",                   "uganda",   180),
    ("East African Community",    "africa",   90),
    ("Mobile money Africa",       "africa",   60),
    ("Artificial intelligence",   "science",  30),
    ("Renewable energy Africa",   "africa",   60),
    ("Climate change agriculture","science",  90),
    ("Global internet access",    "world",    90),
]


async def fetch_wikipedia_summary(client: httpx.AsyncClient, topic: str) -> dict:
    try:
        slug = topic.replace(" ", "_")
        resp = await client.get(
            f"https://en.wikipedia.org/api/rest_v1/page/summary/{slug}",
            headers={"User-Agent": USER_AGENT}, timeout=15
        )
        if resp.status_code != 200:
            return {}
        data = resp.json()
        return {
            "extract": data.get("extract", ""),
            "url": data.get("content_urls", {}).get("desktop", {}).get("page", ""),
            "title": data.get("title", topic)
        }
    except Exception:
        return {}


def split_into_facts(extract: str, max_facts: int = 3) -> list:
    sentences = re.split(r'(?<=[.!?])\s+', extract.strip())
    facts = [s.strip() for s in sentences if len(s.strip()) > 30]
    return facts[:max_facts]


async def crawl_one_topic(pool: asyncpg.Pool, client: httpx.AsyncClient,
                          topic: str, category: str, freshness_days: int,
                          runner_id: str) -> int:
    data = await fetch_wikipedia_summary(client, topic)
    extract = data.get("extract", "")
    if not extract:
        return 0

    facts = split_into_facts(extract)
    stored = 0
    async with pool.acquire() as conn:
        for fact in facts:
            result = await conn.execute(
                """INSERT INTO general_knowledge
                   (fact, category, source_url, confidence, freshness_days, crawled_by)
                   VALUES ($1,$2,$3,$4,$5,$6)
                   ON CONFLICT (fact) DO UPDATE SET
                     verified_at = NOW()""",
                fact, category, data.get("url"), 0.75, freshness_days, runner_id
            )
            if "INSERT" in result:
                stored += 1
    return stored


async def run_general_crawl(pool: asyncpg.Pool, runner_id: str = "unknown",
                            topics_per_run: int = 3) -> dict:
    breaker = CircuitBreaker(pool, COMPONENT, runner_id)

    if not await breaker.allow_run():
        return {"skipped": True, "reason": "circuit breaker open"}

    try:
        day_offset = datetime.date.today().toordinal()
        start = (day_offset * topics_per_run) % len(GENERAL_TOPICS)
        todays = [GENERAL_TOPICS[(start + i) % len(GENERAL_TOPICS)]
                 for i in range(topics_per_run)]

        total_stored = 0
        async with httpx.AsyncClient() as client:
            for topic, category, freshness in todays:
                n = await crawl_one_topic(pool, client, topic, category, freshness, runner_id)
                total_stored += n
                await asyncio.sleep(0.5)

        async with pool.acquire() as conn:
            await conn.execute(
                """INSERT INTO sentinel_activity_log (component, action, summary, runner_id, details)
                   VALUES ($1,$2,$3,$4,$5)""",
                COMPONENT, "crawl_complete",
                f"Crawled {len(todays)} general topics. Stored/refreshed {total_stored} facts.",
                runner_id, json.dumps({"topics": [t[0] for t in todays], "stored": total_stored})
            )

        await breaker.record_success()
        await heartbeat(pool, runner_id, task=COMPONENT)

        return {"skipped": False, "topics_covered": [t[0] for t in todays], "facts_stored": total_stored}

    except Exception as e:
        await breaker.record_failure(str(e))
        return {"skipped": False, "error": str(e)}


if __name__ == "__main__":
    async def main():
        pool = await asyncpg.create_pool(os.getenv("DATABASE_URL"))
        result = await run_general_crawl(pool, runner_id=os.getenv("RUNNER_ID", "manual"))
        print(json.dumps(result, indent=2, default=str))
        await pool.close()

    asyncio.run(main())

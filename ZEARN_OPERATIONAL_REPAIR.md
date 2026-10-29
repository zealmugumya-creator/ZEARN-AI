# ZEARN operational storage repair

## Findings

- Supabase's screenshot shows an older `curiosity_log` schema without `source`; `CREATE TABLE IF NOT EXISTS` alone cannot upgrade that existing table. The old writer also skipped logging when search returned no evidence, so an empty table did not distinguish an idle loop from a failed search.
- `crawl_cache` is populated only when ZEARN performs web searches/crawls through `cachedFetch`; table creation at startup does not populate it. Cache read/write failures were previously swallowed.
- `zearn_artifacts` is created by backend startup and by the SQL migrations. It stores ZIP artifacts only after a project build completes; it is not a generic chat attachment table and remains empty until then.

## Repair implemented in source

- Curiosity startup now adds missing `source`, `status`, and `error_message` columns. Every cycle records `completed`, `no_sources`, `model_empty`, or `error`, including zero-fact cycles. Database write failures are logged rather than hidden.
- Cache startup now adds missing cache columns and ensures a unique URL index. Cache DB errors are visible in server logs.
- Startup reports rejected database subsystem initialization instead of silently discarding all `Promise.allSettled` failures.
- Added `services/database/migrations/20261009_004_curiosity_crawl_artifact_repair.sql` for Supabase/manual repair. It is idempotent and retains existing data.

## Verification and operator steps

1. Deploy the commit containing this repair to Render and wait for a successful deploy. Confirm startup contains `Curiosity engine ready` and `Crawler tables ready`, with no `[Startup] Database subsystem setup failed` message.
2. In Supabase SQL Editor, run migration `20261009_004_curiosity_crawl_artifact_repair.sql` from this repository if the backend's `DATABASE_URL` does not point to this same Supabase project. Run the earlier project migration `20261007_001_projects.sql` first if `zearn_projects` is absent.
3. Query recent curiosity activity:

```sql
SELECT id, question, status, facts_learned, error_message, created_at
FROM public.curiosity_log
ORDER BY created_at DESC
LIMIT 20;
```

4. Use ZEARN's web-search feature once, then check:

```sql
SELECT platform, COUNT(*) AS entries, MAX(crawled_at) AS last_crawl
FROM public.crawl_cache
GROUP BY platform
ORDER BY last_crawl DESC;
```

5. Create a project ZIP through ZEARN's project-build flow before expecting artifact rows:

```sql
SELECT id, filename, format, size_bytes, created_at
FROM public.zearn_artifacts
ORDER BY created_at DESC
LIMIT 20;
```

## Current limitations

Live Supabase/Render verification requires access to the deployed service and database. This repair does not run SQL against production or change provider credentials. Automated tests and syntax checks should be run before merge/deploy.

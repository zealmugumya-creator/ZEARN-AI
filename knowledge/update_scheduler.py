"""
update_scheduler.py
────────────────────
Automated knowledge update and self-learning scheduler.
Runs daily tasks to keep your AI's knowledge current:
  - Fetch latest CVEs from NIST NVD
  - Pull latest science papers from arXiv
  - Get latest news headlines from RSS feeds
  - Check for new GitHub releases in your stack
  - Log curiosity queue items
  - Export versioned knowledge snapshots

SETUP:
  pip install schedule requests
  python update_scheduler.py        (runs forever, daily tasks)
  python update_scheduler.py --once (run all tasks once and exit)
"""

import json, datetime, hashlib, os, sys, time
from pathlib import Path

try:
    import requests
    REQUESTS_OK = True
except ImportError:
    REQUESTS_OK = False

try:
    import schedule
    SCHEDULE_OK = True
except ImportError:
    SCHEDULE_OK = False

# ── Config ──────────────────────────────────────────────────────────
LOG_DIR      = Path("logs")
DATA_DIR     = Path("data")
SNAPSHOT_DIR = Path("data/snapshots")
JOURNAL_FILE = Path("data/knowledge_journal.json")

for d in [LOG_DIR, DATA_DIR, SNAPSHOT_DIR]:
    d.mkdir(parents=True, exist_ok=True)

HEADERS = {"User-Agent": "UniversalAI-Updater/1.0 (educational)"}
TIMEOUT = 10


# ═══════════════════════════════════════════════════
#  SECTION 1 — KNOWLEDGE JOURNAL
# ═══════════════════════════════════════════════════

class KnowledgeJournal:
    """Persistent log of everything the AI has learned."""

    def __init__(self):
        self.data = self._load()

    def _load(self) -> dict:
        if JOURNAL_FILE.exists():
            with open(JOURNAL_FILE) as f:
                return json.load(f)
        return {
            "version":          "1.0",
            "created":          datetime.datetime.utcnow().isoformat(),
            "last_updated":     None,
            "total_entries":    0,
            "entries":          [],
            "curiosity_queue":  [],
            "knowledge_gaps":   [],
            "domains_updated":  {},
            "stats": {
                "cves_fetched":     0,
                "papers_fetched":   0,
                "news_fetched":     0,
                "snapshots_taken":  0,
                "update_runs":      0,
            }
        }

    def save(self):
        self.data["last_updated"] = datetime.datetime.utcnow().isoformat()
        with open(JOURNAL_FILE, "w") as f:
            json.dump(self.data, f, indent=2)

    def log(self, domain: str, category: str, title: str,
            content: str, source: str = ""):
        entry = {
            "id":        hashlib.md5(f"{title}{content}".encode()).hexdigest()[:8],
            "timestamp": datetime.datetime.utcnow().isoformat(),
            "domain":    domain,
            "category":  category,
            "title":     title,
            "content":   content[:500],
            "source":    source,
        }
        # Avoid duplicates
        existing_ids = {e["id"] for e in self.data["entries"]}
        if entry["id"] not in existing_ids:
            self.data["entries"].append(entry)
            self.data["total_entries"] += 1
            self.data["domains_updated"][domain] = datetime.datetime.utcnow().isoformat()
            self.save()
            return True
        return False

    def add_curiosity(self, topic: str, context: str = ""):
        existing = [g["topic"] for g in self.data["curiosity_queue"]]
        if topic not in existing:
            self.data["curiosity_queue"].append({
                "topic":    topic,
                "context":  context,
                "added":    datetime.datetime.utcnow().isoformat(),
                "resolved": False,
            })
            self.save()

    def mark_resolved(self, topic: str):
        for item in self.data["curiosity_queue"]:
            if item["topic"] == topic:
                item["resolved"] = True
                item["resolved_at"] = datetime.datetime.utcnow().isoformat()
        self.save()

    def get_unresolved(self) -> list:
        return [i for i in self.data["curiosity_queue"] if not i["resolved"]]

    def summary(self) -> dict:
        domains_with_counts = {}
        for entry in self.data["entries"]:
            d = entry["domain"]
            domains_with_counts[d] = domains_with_counts.get(d, 0) + 1
        return {
            "total_entries":    self.data["total_entries"],
            "unresolved_gaps":  len(self.get_unresolved()),
            "domains_updated":  list(self.data["domains_updated"].keys()),
            "entries_per_domain": domains_with_counts,
            "last_updated":     self.data["last_updated"],
            "stats":            self.data["stats"],
        }


journal = KnowledgeJournal()


# ═══════════════════════════════════════════════════
#  SECTION 2 — UPDATE TASKS
# ═══════════════════════════════════════════════════

def task_fetch_cves():
    """Fetch latest CRITICAL CVEs from NIST NVD."""
    if not REQUESTS_OK:
        _log_task("CVE", "SKIP", "requests not installed")
        return

    url = "https://services.nvd.nist.gov/rest/json/cves/2.0?cvssV3Severity=CRITICAL&resultsPerPage=10"
    try:
        r    = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
        data = r.json()
        new  = 0
        for item in data.get("vulnerabilities", []):
            cve  = item["cve"]
            desc = next((d["value"] for d in cve["descriptions"] if d["lang"] == "en"), "")
            added = journal.log(
                domain   = "security",
                category = "CVE",
                title    = cve["id"],
                content  = desc[:300],
                source   = "NIST NVD"
            )
            if added:
                new += 1
                journal.add_curiosity(
                    f"Mitigations for {cve['id']}",
                    context=f"New critical CVE: {desc[:100]}"
                )
        journal.data["stats"]["cves_fetched"] += new
        journal.save()
        _log_task("CVE", "OK", f"{new} new critical CVEs logged")
    except Exception as e:
        _log_task("CVE", "ERROR", str(e))


def task_fetch_arxiv_papers():
    """Fetch latest AI/security/ML papers from arXiv."""
    if not REQUESTS_OK:
        _log_task("arXiv", "SKIP", "requests not installed")
        return

    import xml.etree.ElementTree as ET
    categories = {
        "cs.AI":  "Artificial Intelligence",
        "cs.CR":  "Security & Cryptography",
        "cs.LG":  "Machine Learning",
        "cs.CL":  "NLP & Computation",
    }
    new = 0
    for cat, name in categories.items():
        try:
            url    = f"http://export.arxiv.org/api/query?search_query=cat:{cat}&max_results=5&sortBy=submittedDate"
            r      = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
            ns     = {"atom": "http://www.w3.org/2005/Atom"}
            root   = ET.fromstring(r.text)
            for entry in root.findall("atom:entry", ns):
                title   = entry.find("atom:title", ns).text.strip().replace("\n", " ")
                summary = entry.find("atom:summary", ns).text.strip()[:300]
                url_val = entry.find("atom:id", ns).text.strip()
                added   = journal.log(
                    domain   = "science",
                    category = f"Paper:{cat}",
                    title    = title,
                    content  = summary,
                    source   = f"arXiv:{cat}"
                )
                if added:
                    new += 1
        except Exception as e:
            _log_task("arXiv", "ERROR", f"{cat}: {e}")
    journal.data["stats"]["papers_fetched"] += new
    journal.save()
    _log_task("arXiv", "OK", f"{new} new papers logged")


def task_fetch_news():
    """Fetch latest headlines from public RSS feeds."""
    if not REQUESTS_OK:
        _log_task("News", "SKIP", "requests not installed")
        return

    import xml.etree.ElementTree as ET
    feeds = {
        "technology": "http://feeds.bbci.co.uk/news/technology/rss.xml",
        "science":    "http://feeds.bbci.co.uk/news/science_and_environment/rss.xml",
    }
    new = 0
    for domain, url in feeds.items():
        try:
            r     = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
            root  = ET.fromstring(r.content)
            items = root.findall(".//item")[:5]
            for item in items:
                title = item.find("title")
                desc  = item.find("description")
                if title is not None:
                    added = journal.log(
                        domain   = domain,
                        category = "News",
                        title    = title.text or "",
                        content  = (desc.text or "")[:200] if desc is not None else "",
                        source   = "BBC News RSS"
                    )
                    if added:
                        new += 1
        except Exception as e:
            _log_task("News", "ERROR", f"{domain}: {e}")
    journal.data["stats"]["news_fetched"] += new
    journal.save()
    _log_task("News", "OK", f"{new} new headlines logged")


def task_process_curiosity_queue():
    """Log the current curiosity queue for review."""
    unresolved = journal.get_unresolved()
    if not unresolved:
        _log_task("Curiosity", "OK", "Queue empty — all gaps resolved")
        return
    _log_task("Curiosity", "OK",
              f"{len(unresolved)} unresolved topics: " +
              ", ".join(i["topic"] for i in unresolved[:5]))


def task_knowledge_snapshot():
    """Export a versioned snapshot of the knowledge journal."""
    ts       = datetime.datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    filename = SNAPSHOT_DIR / f"snapshot_{ts}.json"
    snapshot = {
        "timestamp":     ts,
        "summary":       journal.summary(),
        "recent_entries": journal.data["entries"][-20:],
    }
    checksum = hashlib.sha256(
        json.dumps(snapshot, sort_keys=True).encode()
    ).hexdigest()
    snapshot["checksum"] = checksum
    with open(filename, "w") as f:
        json.dump(snapshot, f, indent=2)
    journal.data["stats"]["snapshots_taken"] += 1
    journal.save()
    _log_task("Snapshot", "OK", f"Saved {filename.name} [SHA256: {checksum[:16]}...]")


def task_self_reflection():
    """Generate self-improvement questions based on current knowledge gaps."""
    from security_knowledge_base import CURIOSITY_PROMPTS_EXTENDED
    import random
    questions = random.sample(CURIOSITY_PROMPTS_EXTENDED,
                              min(5, len(CURIOSITY_PROMPTS_EXTENDED)))
    for q in questions:
        journal.add_curiosity(q, context="Daily self-reflection")
    _log_task("Reflection", "OK",
              f"Added {len(questions)} self-reflection questions to curiosity queue")


def task_daily_report():
    """Print a daily knowledge summary."""
    summary = journal.summary()
    lines = [
        "",
        "=" * 55,
        f"  DAILY KNOWLEDGE REPORT — {datetime.datetime.utcnow().strftime('%Y-%m-%d %H:%M')} UTC",
        "=" * 55,
        f"  Total entries logged:    {summary['total_entries']}",
        f"  Unresolved gaps:         {summary['unresolved_gaps']}",
        f"  Domains with updates:    {len(summary['domains_updated'])}",
        f"  CVEs fetched (total):    {summary['stats']['cves_fetched']}",
        f"  Papers fetched (total):  {summary['stats']['papers_fetched']}",
        f"  News items (total):      {summary['stats']['news_fetched']}",
        f"  Snapshots taken:         {summary['stats']['snapshots_taken']}",
        f"  Update runs:             {summary['stats']['update_runs']}",
        "",
        "  Entries per domain:",
    ]
    for domain, count in sorted(summary["entries_per_domain"].items(),
                                 key=lambda x: -x[1]):
        lines.append(f"    {domain:<20} {count}")
    lines.append("=" * 55)
    print("\n".join(lines))


# ═══════════════════════════════════════════════════
#  SECTION 3 — LOGGING
# ═══════════════════════════════════════════════════

def _log_task(task: str, status: str, message: str):
    """Write a task completion log entry."""
    ts    = datetime.datetime.utcnow().isoformat()
    line  = f"{ts} [{status:<5}] [{task:<12}] {message}"
    print(line)
    log_file = LOG_DIR / f"updates_{datetime.datetime.utcnow().strftime('%Y%m')}.log"
    with open(log_file, "a") as f:
        f.write(line + "\n")


# ═══════════════════════════════════════════════════
#  SECTION 4 — SCHEDULER
# ═══════════════════════════════════════════════════

def run_all_tasks():
    """Run every update task once."""
    journal.data["stats"]["update_runs"] += 1
    journal.save()
    print(f"\n[UPDATER] Running all tasks at {datetime.datetime.utcnow().isoformat()}")
    task_fetch_cves()
    task_fetch_arxiv_papers()
    task_fetch_news()
    task_process_curiosity_queue()
    task_knowledge_snapshot()
    task_self_reflection()
    task_daily_report()


def start_scheduler():
    """Start the background update scheduler."""
    if not SCHEDULE_OK:
        print("[SCHEDULER] 'schedule' not installed. Run: pip install schedule")
        print("[SCHEDULER] Running tasks once instead...")
        run_all_tasks()
        return

    print("[SCHEDULER] Starting update scheduler...")
    print("  CVEs:       every day at 06:00 UTC")
    print("  Papers:     every day at 06:30 UTC")
    print("  News:       every 6 hours")
    print("  Snapshot:   every day at 07:00 UTC")
    print("  Reflection: every day at 08:00 UTC")
    print("  Report:     every day at 08:30 UTC")
    print("\nPress Ctrl+C to stop.\n")

    schedule.every().day.at("06:00").do(task_fetch_cves)
    schedule.every().day.at("06:30").do(task_fetch_arxiv_papers)
    schedule.every(6).hours.do(task_fetch_news)
    schedule.every().day.at("07:00").do(task_knowledge_snapshot)
    schedule.every().day.at("08:00").do(task_self_reflection)
    schedule.every().day.at("08:30").do(task_daily_report)

    # Run immediately on startup
    run_all_tasks()

    while True:
        try:
            schedule.run_pending()
            time.sleep(60)
        except KeyboardInterrupt:
            print("\n[SCHEDULER] Stopped.")
            break


# ═══════════════════════════════════════════════════
#  SECTION 5 — STANDALONE QUERY API
# ═══════════════════════════════════════════════════

def get_latest(domain: str = "", limit: int = 10) -> list:
    """Retrieve latest logged entries, optionally filtered by domain."""
    entries = journal.data["entries"]
    if domain:
        entries = [e for e in entries if e["domain"] == domain]
    return sorted(entries, key=lambda x: x["timestamp"], reverse=True)[:limit]


def search_journal(query: str) -> list:
    """Search the knowledge journal for relevant entries."""
    q    = query.lower()
    hits = []
    for entry in journal.data["entries"]:
        score = 0
        if q in entry["title"].lower():   score += 3
        if q in entry["content"].lower(): score += 1
        if q in entry["domain"].lower():  score += 2
        if score > 0:
            hits.append({**entry, "_score": score})
    return sorted(hits, key=lambda x: -x["_score"])[:10]


if __name__ == "__main__":
    if "--once" in sys.argv:
        run_all_tasks()
    elif "--status" in sys.argv:
        print(json.dumps(journal.summary(), indent=2))
    elif "--search" in sys.argv:
        idx = sys.argv.index("--search")
        if idx + 1 < len(sys.argv):
            results = search_journal(sys.argv[idx + 1])
            for r in results:
                print(f"  [{r['domain']}] {r['title']}: {r['content'][:80]}...")
    elif "--latest" in sys.argv:
        for e in get_latest(limit=10):
            print(f"  [{e['domain']}] {e['title']}")
    else:
        start_scheduler()

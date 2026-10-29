#!/usr/bin/env python3
# Copyright (C) 2026 Mugumya Zeal. All rights reserved.

"""
ZEARN AI - Knowledge Seeder
Reads knowledge/*.json files and posts facts to the ZEARN brain via
/api/admin/knowledge/batch. Extracted from zearn-seed.yml because the
inline heredoc version was invalid YAML (unindented Python broke the
run: | block scalar, so the workflow failed to parse on every push).

Usage: python3 scripts/seed_knowledge.py [files...]
Env:   ADMIN_TOKEN  - admin key for the backend
       BACKEND_URL  - defaults to https://zearn-backend.onrender.com
"""
import glob
import json
import os
import sys
import urllib.request

BACKEND = os.environ.get("BACKEND_URL", "https://zearn-backend.onrender.com")
ADMIN_TOKEN = os.environ.get("ADMIN_TOKEN", "")


def extract_facts(data):
    facts = []
    if isinstance(data, list):
        for item in data:
            if isinstance(item, dict):
                fact = item.get("fact") or item.get("content") or item.get("text") or str(item)
                facts.append({
                    "fact": str(fact)[:500],
                    "category": item.get("category", "knowledge"),
                    "confidence": float(item.get("confidence", 0.9)),
                    "source": "github-knowledge",
                })
            elif isinstance(item, str):
                facts.append({
                    "fact": item[:500],
                    "category": "general",
                    "confidence": 0.9,
                    "source": "github-knowledge",
                })
    return facts


def seed_file(path):
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except Exception as e:
        print(f"skip {path}: {e}")
        return False

    facts = extract_facts(data)
    if not facts:
        print(f"no facts found in {path}")
        return False

    print(f"sending {min(len(facts), 100)} facts from {path}")
    payload = json.dumps({"facts": facts[:100]}).encode()
    req = urllib.request.Request(
        f"{BACKEND}/api/admin/knowledge/batch",
        data=payload,
        headers={"Content-Type": "application/json", "x-admin-key": ADMIN_TOKEN},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            print(f"seeded: {resp.read()[:100]}")
        return True
    except Exception as e:
        print(f"error posting {path}: {e}")
        return False


def main():
    files = sys.argv[1:] or sorted(glob.glob("knowledge/*.json"))
    seeded = sum(1 for p in files if seed_file(p))
    print(f"done: {seeded}/{len(files)} files seeded")


if __name__ == "__main__":
    main()

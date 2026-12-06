#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["pyyaml>=6"]
# ///
"""Fetches each approval the exceptions file links, for ci/compare.py's check_approvals.

  fetch-approvals.py --exceptions FILE --repository OWNER/REPO --out FILE

For every comment or review link in an entry's approved_by, it writes {url: {found, login, body}} or
{url: {found: false, error}}. It reads through `gh api` (GH_TOKEN in CI). A link outside the repository is not
fetched; a link GitHub does not answer is recorded as not found, never skipped, so the comparison fails closed.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
from pathlib import Path

import yaml

LINK = re.compile(r"https://github\.com/([^/\s]+/[^/\s]+)/(?:pull|issues)/(\d+)#(issuecomment|pullrequestreview)-(\d+)")


def fetch(url: str, repo: str, number: str, kind: str, ident: str, repository: str) -> dict[str, object]:
    if repo.lower() != repository.lower():
        return {"found": False, "error": f"outside {repository}"}
    path = (f"repos/{repo}/issues/comments/{ident}" if kind == "issuecomment"
            else f"repos/{repo}/pulls/{number}/reviews/{ident}")
    result = subprocess.run(["gh", "api", path], capture_output=True, text=True)
    if result.returncode != 0:
        return {"found": False, "error": (result.stderr.strip() or result.stdout.strip() or "gh api failed")[:300]}
    try:
        data = json.loads(result.stdout)
    except json.JSONDecodeError:
        return {"found": False, "error": "gh api did not answer JSON"}
    item = lambda link: link.split("#")[0].replace("/issues/", "/pull/")
    if item(str(data.get("html_url", ""))) != item(url):
        return {"found": False, "error": f"the comment belongs to {data.get('html_url')}, not to the linked item"}
    return {"found": True, "login": (data.get("user") or {}).get("login", ""), "body": data.get("body") or ""}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--exceptions", required=True, type=Path)
    ap.add_argument("--repository", required=True)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    doc = yaml.safe_load(a.exceptions.read_text(encoding="utf-8")) or {}
    entries = doc.get("exceptions") or [] if isinstance(doc, dict) else []
    out: dict[str, dict[str, object]] = {}
    for entry in entries:
        text = entry.get("approved_by") if isinstance(entry, dict) else None
        for m in LINK.finditer(text if isinstance(text, str) else ""):
            if m.group(0) not in out:
                out[m.group(0)] = fetch(m.group(0), *m.groups(), a.repository)
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(json.dumps(out, indent=1) + "\n", encoding="utf-8")
    missing = [u for u, v in out.items() if not v.get("found")]
    print(f"{len(out)} approval link(s) fetched; {len(missing)} not found")
    for u in missing:
        print(f"  not found: {u} ({out[u].get('error')})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["pyyaml>=6"]
# ///
"""The comparison of the legacy and new reports (docs/system-design.md, section 8, item 5).

  compare.py --new NEW_JUNIT [--legacy LEGACY_JUNIT --legacy-result RESULT --legacy-selection FILE]
             [--baseline-dir DIR --baseline-note TEXT] --exceptions FILE --requirements FILE --summary FILE
             [--epics E-01 --not-built F-01.05,…]

It uses this run's legacy report when the legacy job ran (RESULT is that job's result), and otherwise the report
of the last whole-suite legacy run on main that passed (fetched by the workflow into --baseline-dir, named in
--baseline-note). When the legacy job ran on a selection of spec files, the tests of the other files come from
the baseline. It fails when the legacy job did not succeed, a report has zero executed tests, a title appears
twice in one report, or a difference has no exceptions entry (the vendored parity.py classes each test). The
exceptions file names one test per entry by its full title; an entry that matches no test, more than one, or
the wrong side, or excuses a test that shows no difference, fails the comparison (load_exceptions below).
With no legacy report at all it reports "no legacy baseline", which can only happen before the first scheduled
whole-suite run has passed.
"""
from __future__ import annotations

import argparse
import importlib.util
import re
import sys
from typing import Any
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
KINDS = ("legacy-bug", "unobservable-fix", "one-side-only", "approved-change")
TARGETS = ("legacy", "new")
FIELDS = ("title", "target", "kind", "difference", "reason", "approved_by")
spec = importlib.util.spec_from_file_location("parity", ROOT / ".agentic/skills/parity-e2e/scripts/parity.py")
parity = importlib.util.module_from_spec(spec)
spec.loader.exec_module(parity)


def check_report(name: str, path: Path) -> tuple[dict[str, str], list[str]]:
    """The report's results by test key, and what is wrong with it (zero executed tests, duplicate titles)."""
    errors = []
    keys = []
    for tc in ET.parse(path).getroot().iter("testcase"):
        keys.append(parity.strip_project((tc.get("name") or "").strip()))
    duplicates = [k for k, n in Counter(keys).items() if n > 1]
    if duplicates:
        errors.append(f"{name}: a title appears more than once: {', '.join(duplicates)}")
    results = parity.read_junit(str(path))
    executed = sum(1 for status in results.values() if status != "skipped")
    if executed == 0:
        errors.append(f"{name}: zero executed tests")
    return results, errors


def title_of(key: str) -> str:
    """A report key is '<spec file> :: <full title>'; the exceptions file names the full title."""
    return key.split(" :: ", 1)[1] if " :: " in key else key


def difference_kinds(differences: Path) -> dict[str, str]:
    """Each row of docs/differences.md by its number, with its kind: the first `…` word of its Kind column, or
    the column's text when it has none (a regression, a withdrawn row)."""
    kinds = {}
    for line in differences.read_text(encoding="utf-8").splitlines() if differences.is_file() else []:
        if not re.match(r"\| D-\d+ \|", line):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) >= 4:
            kind = re.match(r"`([^`]+)`", cells[3])
            kinds[cells[0]] = kind.group(1) if kind else cells[3]
    return kinds


def load_exceptions(path: Path, differences: Path) -> tuple[list[dict[str, Any]], list[str]]:
    """The exceptions file in the brief's format: one entry per test, by its full title (docs/system-design.md,
    section 8, item 7). Each entry has every field of FIELDS as text; a target and a kind from the lists above;
    a difference that docs/differences.md lists with that same kind (a regression or a withdrawn row is never
    excused); and the reviewer's approval, with a link to the review that gave it."""
    if not path.is_file():
        return [], [f"{path}: missing"]
    doc = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    if not isinstance(doc, dict) or not isinstance(doc.get("exceptions") or [], list):
        return [], [f"{path}: must be a mapping with a list under 'exceptions'"]
    entries, errors = doc.get("exceptions") or [], []
    kinds = difference_kinds(differences)
    seen: Counter[str] = Counter()
    for i, entry in enumerate(entries):
        where = f"exception #{i + 1} ({entry.get('title') if isinstance(entry, dict) else entry})"
        if not isinstance(entry, dict):
            errors.append(f"{where}: not a mapping")
            continue
        for field in FIELDS:
            value = entry.get(field)
            if not isinstance(value, str) or not value.strip():
                errors.append(f"{where}: {field} must be non-empty text")
        unknown = set(entry) - set(FIELDS)
        if unknown:
            errors.append(f"{where}: unknown field(s) {', '.join(sorted(unknown))}")
        if entry.get("kind") not in KINDS:
            errors.append(f"{where}: kind must be one of {', '.join(KINDS)}")
        if entry.get("target") not in TARGETS:
            errors.append(f"{where}: target must be legacy or new (the one report the test runs in)")
        difference = entry.get("difference")
        if isinstance(difference, str) and difference:
            if difference not in kinds:
                errors.append(f"{where}: difference {difference} is not listed in {differences.name}")
            elif kinds[difference] != entry.get("kind"):
                errors.append(f"{where}: kind {entry.get('kind')}, but {differences.name} lists {difference} as {kinds[difference]}")
        if isinstance(entry.get("approved_by"), str) and not re.search(r"https://github\.com/\S+#(issuecomment|pullrequestreview)-\d+", entry["approved_by"]):
            errors.append(f"{where}: approved_by must link the review that approved it (a GitHub comment or review)")
        seen[str(entry.get("title"))] += 1
    errors += [f"exceptions: the test '{t}' has more than one entry" for t, n in seen.items() if n > 1]
    # A legacy-bug is pinned on both sides: the legacy pin and the new behaviour, each an entry.
    pairs: dict[str, set[str]] = {}
    for entry in entries:
        if isinstance(entry, dict) and entry.get("kind") == "legacy-bug":
            pairs.setdefault(str(entry.get("difference")), set()).add(str(entry.get("target")))
    errors += [f"exceptions: legacy-bug {d} needs an entry for its legacy pin and one for its new behaviour"
               for d, sides in pairs.items() if sides != set(TARGETS)]
    return entries, errors


def one_line(text: Any) -> str:
    return " ".join(str(text).split()).replace("|", "/")


def apply_exceptions(report: dict[str, Any], results: dict[str, dict[str, str]], entries: list[dict[str, Any]],
                     stories: list[dict[str, Any]]) -> list[str]:
    """Marks each differing row excused by the entry naming its exact title, and checks every entry: it names
    exactly one test; that test runs in its target's report only (a one-sided test, tagged @legacy-only or
    @new-only: a test both applications run cannot be excused, its difference is a pin and a new spec); and it
    passed there. Then counts a story preserved only when it has a compared test and every test carrying its id
    is at parity or excused."""
    errors = []
    by_title: dict[str, list[dict[str, Any]]] = {}
    for row in report["rows"]:
        by_title.setdefault(title_of(row["test"]), []).append(row)
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        title, target = str(entry.get("title")), entry.get("target")
        rows = by_title.get(title, [])
        if not rows:
            errors.append(f"exception '{title}': matches no test")
            continue
        if len(rows) > 1:
            errors.append(f"exception '{title}': matches more than one test ({', '.join(r['test'] for r in rows)})")
            continue
        row = rows[0]
        other = next((t for t in TARGETS if t != target), None)
        if target not in results or results[target].get(row["test"]) is None:
            errors.append(f"exception '{title}': target {target}, but the test is not in the {target} report (wrong side)")
            continue
        if row["class"] == "pending":
            errors.append(f"exception '{title}': the test is pending; its entry comes with the pull request that builds it")
            continue
        if other in results and results[other].get(row["test"]) is not None:
            errors.append(f"exception '{title}': the test runs on both applications; only a one-sided test can be excused")
            continue
        if results[target][row["test"]] != "passed":
            errors.append(f"exception '{title}': the test did not pass on {target} ({results[target][row['test']]}); a failing test is not excused")
            continue
        row["approved"] = {"kind": entry.get("kind"), "ref": f"{entry.get('difference')}, {target}",
                           "reason": one_line(f"{entry.get('reason')}; approved by {entry.get('approved_by')}")}
    report["stale_exceptions"] = []
    report["unapproved"] = [r for r in report["rows"] if r["class"] not in ("parity", "pending") and not r["approved"]]
    if "coverage" in report:
        compared = [r for r in report["rows"] if r["class"] != "pending"]
        good = {s for r in compared for s in r["stories"]}
        bad = {s for r in compared if not (r["class"] == "parity" or r["approved"]) for s in r["stories"]}
        report["coverage"]["preserved"] = sum(s["id"] in good and s["id"] not in bad for s in stories)
    return errors


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--new", required=True, type=Path)
    ap.add_argument("--legacy", type=Path)
    ap.add_argument("--legacy-result", default="skipped")
    ap.add_argument("--legacy-outcome", default="", help="the legacy job's own outcome output: tests | infrastructure")
    ap.add_argument("--legacy-selection", type=Path)
    ap.add_argument("--baseline-dir", type=Path)
    ap.add_argument("--baseline-note", default="")
    ap.add_argument("--exceptions", required=True, type=Path)
    ap.add_argument("--differences", type=Path, default=ROOT / "docs/differences.md")
    ap.add_argument("--requirements", required=True)
    ap.add_argument("--summary", required=True, type=Path)
    ap.add_argument("--epics", default="", help="comma-separated epic ids being built (empty: all)")
    ap.add_argument("--not-built", default="", help="comma-separated feature or story ids recorded as not built")
    a = ap.parse_args()

    errors: list[str] = []
    lines: list[str] = []
    new, errs = check_report("new", a.new)
    errors += errs

    legacy: dict[str, str] = {}
    baseline_file = next(a.baseline_dir.rglob("*.xml"), None) if a.baseline_dir and a.baseline_dir.is_dir() else None
    ran_here = a.legacy_result != "skipped"
    if ran_here:
        if a.legacy_outcome == "infrastructure":
            errors.append("infrastructure: the legacy environment failed to start twice; this is not a test result, run it again")
        elif a.legacy_result != "success":
            errors.append(f"the legacy job did not succeed ({a.legacy_result}); its report is not a result")
        if a.legacy and a.legacy.is_file():
            legacy, errs = check_report("legacy", a.legacy)
            errors += errs
        else:
            errors.append("the legacy job ran but left no report")
        text = a.legacy_selection.read_text().strip() if a.legacy_selection and a.legacy_selection.is_file() else ""
        whole = text == "(whole suite)"
        selection = [] if whole else text.split()
        lines.append(f"Legacy report: this run's ({'whole suite' if whole else 'selected: ' + ', '.join(selection)}).")
        if not whole and baseline_file:
            base_results, errs = check_report("legacy baseline", baseline_file)
            errors += errs
            # A report's test key starts with the spec file relative to the suite's testDir (e2e/specs/), while the
            # selection names it relative to e2e/: compare them in the report's form.
            chosen = {s.removeprefix("specs/") for s in selection}
            for key, status in base_results.items():
                if key.split(" :: ")[0] not in chosen:
                    legacy.setdefault(key, status)
            lines.append(f"Tests of the other spec files from the baseline: {a.baseline_note}.")
    elif baseline_file:
        legacy, errs = check_report("legacy baseline", baseline_file)
        errors += errs
        lines.append("Legacy job: not needed (no parity spec, or file one imports, changed).")
        lines.append(f"Legacy report: the last whole-suite legacy run on main that passed, {a.baseline_note}.")
    else:
        lines.append("**No legacy baseline**: no whole-suite legacy run on main has passed yet, so nothing is compared.")
        a.summary.write_text("## Parity comparison\n\n" + "\n".join(lines) + "\n" + "".join(f"\n- **{e}**" for e in errors) + "\n")
        print("\n".join(lines + errors))
        return 1 if errors else 0

    entries, errs = load_exceptions(a.exceptions, a.differences)
    errors += errs
    stories = parity.in_scope_stories(a.requirements, [e for e in a.epics.split(",") if e], [x for x in a.not_built.split(",") if x])
    results = {"legacy": legacy, "new": new}
    # parity.py's own matching (by story id or substring) is not used: an entry names one test by its title.
    report = parity.compare(results, "legacy", [], stories)
    errors += apply_exceptions(report, results, entries, stories)
    if report["unapproved"]:
        errors.append(f"{len(report['unapproved'])} difference(s) without an exceptions entry")
    body = parity.summary_md(report)
    # The header follows the final result, which includes the checks of the exceptions file.
    body = re.sub(r"^## Parity: \w+", f"## Parity: {'FAILED' if errors else 'passed'}", body, count=1)
    text = "## Parity comparison\n\n" + "\n".join(lines) + "\n\n" + body
    if errors:
        text += "\n**Failed:**\n\n" + "".join(f"- {e}\n" for e in errors)
    a.summary.write_text(text)
    print(text)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())

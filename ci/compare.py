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
twice in one report, or a difference has no exceptions entry (the vendored parity.py classes each test).
With no legacy report at all it reports "no legacy baseline", which can only happen before the first scheduled
whole-suite run has passed.
"""
from __future__ import annotations

import argparse
import importlib.util
import re
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("parity", ROOT / ".agentic/skills/parity-e2e/scripts/parity.py")
parity = importlib.util.module_from_spec(spec)
spec.loader.exec_module(parity)


def check_report(name: str, path: Path) -> tuple[dict[str, str], list[str]]:
    """The report's results by test key, and what is wrong with it (zero executed tests, duplicate titles)."""
    errors = []
    keys = []
    for tc in ET.parse(path).getroot().iter("testcase"):
        keys.append(re.sub(r"^\[[^\]]+\] › ", "", (tc.get("name") or "").strip()))
    duplicates = [k for k, n in Counter(keys).items() if n > 1]
    if duplicates:
        errors.append(f"{name}: a title appears more than once: {', '.join(duplicates)}")
    results = parity.read_junit(str(path))
    executed = sum(1 for status in results.values() if status != "skipped")
    if executed == 0:
        errors.append(f"{name}: zero executed tests")
    return results, errors


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--new", required=True, type=Path)
    ap.add_argument("--legacy", type=Path)
    ap.add_argument("--legacy-result", default="skipped")
    ap.add_argument("--legacy-outcome", default="", help="the legacy job's own outcome output: tests | infrastructure")
    ap.add_argument("--legacy-selection", type=Path)
    ap.add_argument("--baseline-dir", type=Path)
    ap.add_argument("--baseline-note", default="")
    ap.add_argument("--exceptions", required=True)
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

    exceptions, errs = parity.load_exceptions(a.exceptions)
    errors += errs
    report = parity.compare({"legacy": legacy, "new": new}, "legacy", exceptions, parity.in_scope_stories(
        a.requirements, [e for e in a.epics.split(",") if e], [x for x in a.not_built.split(",") if x]))
    if report["unapproved"]:
        errors.append(f"{len(report['unapproved'])} difference(s) without an exceptions entry")
    text = "## Parity comparison\n\n" + "\n".join(lines) + "\n\n" + parity.summary_md(report)
    if errors:
        text += "\n**Failed:**\n\n" + "".join(f"- {e}\n" for e in errors)
    a.summary.write_text(text)
    print(text)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())

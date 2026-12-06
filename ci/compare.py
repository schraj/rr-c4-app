#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["pyyaml>=6"]
# ///
"""The comparison of the legacy and new reports (docs/system-design.md, section 8, item 5).

  compare.py --new NEW_JUNIT --new-expected NEW_LIST
             [--legacy LEGACY_JUNIT --legacy-expected LEGACY_LIST --legacy-result RESULT --legacy-selection FILE]
             [--baseline-dir DIR --baseline-note TEXT --head-legacy-expected HEAD_LIST]
             --exceptions FILE --approvals FILE --approvers LOGINS --repository OWNER/REPO
             --requirements FILE --summary FILE [--epics E-01 --not-built F-01.05,…]

It uses this run's legacy report when the legacy job ran (RESULT is that job's result), and otherwise the report
of the last whole-suite legacy run on main that passed (fetched by the workflow into --baseline-dir, named in
--baseline-note). When the legacy job ran on a selection of spec files, the tests of the other files come from
the baseline. It fails when the legacy job did not succeed, a report has zero executed tests, a title appears
twice in one report, or a difference has no exceptions entry (the vendored parity.py classes each test). The
exceptions file names one test per entry by its full title; an entry that matches no test, more than one, or
the wrong side, or excuses a test that shows no difference, fails the comparison (load_exceptions below), and so
does an entry whose approval link does not exist, is outside the repository, was written by a login that is not
an approver, or does not approve its difference (check_approvals below).
With no legacy report at all it reports "no legacy baseline", which can only happen before the first scheduled
whole-suite run has passed.

Expected titles. A test that silently does not run (a crash, a file that fails to load, a filter that drops it)
is absent from a report, so each report is checked against the titles Playwright says it should hold: the
output of `playwright test --list --project <side> --reporter=json` with the same file selection, written by
the job that ran the tests, before it ran them (NEW_LIST, LEGACY_LIST). Where the legacy tests come from the
baseline (the legacy job did not run, or ran on a selection), the legacy titles expected for the spec files it
did not run are the head commit's own list (HEAD_LIST, made in the compare job), so that a test added since the
baseline is reported missing on legacy, never silently absent. The comparison fails when, for either side:
  - an expected title is missing from the report;
  - the report holds a title that is not expected. Within one job this cannot happen, since the list and the
    run use the same command on the same commit; across the baseline it is a title the head no longer has,
    which the comparison already fails as a row with no result on new. Either way it is reported by name;
  - the expected list is missing, is not Playwright's JSON, reports a load error, or names no test (fail closed).
  - a spec file under --specs-dir has no test in any whole-suite list (new's, and legacy's own or the head's).
    The lists come from the same configuration as the runs, so a configuration change that drops a file
    (testIgnore, testMatch, a project filter) drops it from both alike; this floor does not depend on it.
One-sided tests need no rule of their own: each project skips the other side's tag (`grepInvert` in
e2e/playwright.config.ts), in the list as in the run, so a @new-only test is expected on new only.
The legacy lists are checked only when there is a legacy report to check: an infrastructure outcome, or a
legacy job that left no report, already fails, before any list exists.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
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
    if not path.is_file():
        return {}, [f"{name}: the report is missing ({path})"]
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


def expected_keys(name: str, path: Path | None, project: str) -> tuple[set[str], list[str]]:
    """The test keys a `playwright test --list --reporter=json` file names for one project, in read_junit's form
    ('<spec file> :: <describe titles and test title, joined by " › ">', the file relative to the suite's testDir),
    and what is wrong with the list. It fails closed: a missing or unreadable list, a load error Playwright
    reported, or a list naming no test for the project, is an error."""
    if path is None or not path.is_file():
        return set(), [f"{name}: the expected list is missing ({path})"]
    try:
        doc = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as e:
        return set(), [f"{name}: the expected list is not JSON ({path}: {e})"]
    if not isinstance(doc, dict) or not isinstance(doc.get("suites"), list):
        return set(), [f"{name}: the expected list is not Playwright's JSON report ({path})"]
    errors = []
    for error in doc.get("errors") or []:
        message = re.sub(r"\x1b\[[0-9;]*m", "", str(error.get("message") if isinstance(error, dict) else error))
        errors.append(f"{name}: listing the tests failed: {(message.strip().splitlines() or ['(no message)'])[0]}")
    keys: set[str] = set()

    def walk(suite: dict[str, Any], file: str, path_titles: list[str]) -> None:
        for spec in suite.get("specs") or []:
            if any(t.get("projectName") == project for t in spec.get("tests") or []):
                # As read_junit makes a report's key from the JUnit name: stripped, without a project prefix.
                title = parity.strip_project(" › ".join(path_titles + [str(spec.get("title"))]).strip())
                keys.add(f"{file} :: {title}")
        for child in suite.get("suites") or []:
            # An anonymous describe is a suite titled "": the JUnit name leaves it out, and so does the key.
            walk(child, file, path_titles + ([str(child["title"])] if child.get("title") else []))

    for file_suite in doc["suites"]:
        # The top suites are files; Windows runners write back-slashed paths, as read_junit allows.
        walk(file_suite, str(file_suite.get("title") or file_suite.get("file") or "").replace("\\", "/"), [])
    if not keys:
        errors.append(f"{name}: the expected list names no test for project {project}")
    return keys, errors


def check_spec_files(specs_dir: Path | None, *lists: set[str]) -> list[str]:
    """A floor that does not come from the configuration: every spec file under the suite's directory has at least
    one test in one of the whole-suite lists. A change to the configuration that drops a file from both the list
    and the run (testIgnore, testMatch, a project filter) is caught here. A file whose tests all run on one side
    passes, since it is in that side's list."""
    if specs_dir is None:
        return []
    if not specs_dir.is_dir():
        return [f"the spec directory is missing ({specs_dir})"]
    listed = {k.split(" :: ")[0] for keys in lists for k in keys}
    files = sorted(f.relative_to(specs_dir).as_posix() for f in specs_dir.rglob("*.spec.ts"))
    if not files:
        return [f"no spec file under {specs_dir}"]
    return [f"spec file in no expected list: {f}" for f in files if f not in listed]


def check_expected(name: str, got: set[str], expected: set[str]) -> list[str]:
    """One line per title missing from a report, and per title a report holds that is not expected."""
    return ([f"{name}: expected but missing from the report: {k}" for k in sorted(expected - got)]
            + [f"{name}: in the report but not expected: {k}" for k in sorted(got - expected)])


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


APPROVAL_LINK = re.compile(r"https://github\.com/([^/\s]+/[^/\s]+)/(?:pull|issues)/\d+#(?:issuecomment|pullrequestreview)-\d+")


def approval_lines(body: str) -> set[str]:
    """The lines of a comment that can approve: each trimmed, a list marker and enclosing backticks removed. A quoted
    line keeps its `>`, so someone else's words never read as an approval."""
    lines = set()
    for raw in body.splitlines():
        line = re.sub(r"^(?:[-*+]|\d+\.)\s+", "", raw.strip()).strip()
        if len(line) > 1 and line.startswith("`") and line.endswith("`"):
            line = line[1:-1].strip()
        lines.add(line)
    return lines


def check_approvals(entries: list[dict[str, Any]], approvals: dict[str, Any] | None, repository: str,
                    approvers: list[str]) -> list[str]:
    """Each entry's approval, as ci/fetch-approvals.py fetched it: every link in approved_by is a comment or review
    in this repository that exists and was written by one of the approvers' logins, and at least one of them has a
    line that is exactly `approved: <the entry's full title>` (a list marker or backticks around it aside; a quoted
    line does not count). A link that was invented, points elsewhere, or approves another test fails, and so does a
    line that says anything else. Who wrote the words is held only as far as the logins tell the reviewer from the
    author (docs/system-design.md, section 8, item 7)."""
    if not entries:
        return []
    if approvals is None:
        return ["exceptions: the approvals were not fetched (--approvals, ci/fetch-approvals.py)"]
    if not approvers:
        return ["exceptions: no approver login is configured (--approvers)"]
    errors = []
    for i, entry in enumerate(entries):
        text, difference = entry.get("approved_by"), entry.get("difference")
        if not isinstance(text, str) or not isinstance(difference, str):
            continue
        where = f"exception #{i + 1} ({entry.get('title')})"
        title = entry.get("title")
        names_it = False
        for link in APPROVAL_LINK.finditer(text):
            url, repo = link.group(0), link.group(1)
            if repo.lower() != repository.lower():
                errors.append(f"{where}: approved_by links {url}, outside {repository}")
                continue
            fetched = approvals.get(url)
            if not isinstance(fetched, dict):
                errors.append(f"{where}: the approval {url} was not fetched")
            elif not fetched.get("found"):
                errors.append(f"{where}: the approval {url} does not exist ({fetched.get('error', 'not found')})")
            elif fetched.get("login") not in approvers:
                errors.append(f"{where}: the approval {url} was written by {fetched.get('login')}, not by an approver ({', '.join(approvers)})")
            elif isinstance(title, str) and f"approved: {title}" in approval_lines(str(fetched.get("body", ""))):
                names_it = True
        if not names_it:
            errors.append(f"{where}: no linked approval has the line `approved: <its full title>`")
    return errors


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--new", required=True, type=Path)
    ap.add_argument("--new-expected", type=Path, help="the new job's `playwright test --list` JSON")
    ap.add_argument("--legacy", type=Path)
    ap.add_argument("--legacy-expected", type=Path, help="the legacy job's `playwright test --list` JSON")
    ap.add_argument("--head-legacy-expected", type=Path,
                    help="the head commit's legacy list of the whole suite, for the spec files taken from the baseline")
    ap.add_argument("--specs-dir", type=Path,
                    help="the suite's testDir: each spec file in it must be in a whole-suite expected list")
    ap.add_argument("--legacy-result", default="skipped")
    ap.add_argument("--legacy-outcome", default="", help="the legacy job's own outcome output: tests | infrastructure")
    ap.add_argument("--legacy-selection", type=Path)
    ap.add_argument("--baseline-dir", type=Path)
    ap.add_argument("--baseline-note", default="")
    ap.add_argument("--exceptions", required=True, type=Path)
    ap.add_argument("--differences", type=Path, default=ROOT / "docs/differences.md")
    ap.add_argument("--approvals", type=Path, help="ci/fetch-approvals.py's JSON: each approval link, as fetched")
    ap.add_argument("--approvers", default="", help="comma-separated logins whose comments may approve an entry")
    ap.add_argument("--repository", default="", help="owner/repo: the repository approvals must be in")
    ap.add_argument("--requirements", required=True)
    ap.add_argument("--summary", required=True, type=Path)
    ap.add_argument("--epics", default="", help="comma-separated epic ids being built (empty: all)")
    ap.add_argument("--not-built", default="", help="comma-separated feature or story ids recorded as not built")
    a = ap.parse_args()

    errors: list[str] = []
    lines: list[str] = []
    new, errs = check_report("new", a.new)
    errors += errs
    expected, errs = expected_keys("new", a.new_expected, "new")
    errors += errs + (check_expected("new", set(new), expected) if not errs and a.new.is_file() else [])
    # The whole-suite lists the spec-file floor reads: new's always; legacy's from its own job or the head's.
    whole_lists = [expected]

    legacy: dict[str, str] = {}
    baseline_file = next(a.baseline_dir.rglob("*.xml"), None) if a.baseline_dir and a.baseline_dir.is_dir() else None
    ran_here = a.legacy_result != "skipped"
    if ran_here:
        if a.legacy_outcome == "infrastructure":
            errors.append("infrastructure: the legacy environment failed to start twice; this is not a test result, run it again")
        elif a.legacy_result != "success":
            errors.append(f"the legacy job did not succeed ({a.legacy_result}); its report is not a result")
        has_report = bool(a.legacy and a.legacy.is_file())
        if has_report:
            legacy, errs = check_report("legacy", a.legacy)
            errors += errs
        else:
            errors.append("the legacy job ran but left no report")
        text = a.legacy_selection.read_text().strip() if a.legacy_selection and a.legacy_selection.is_file() else ""
        whole = text == "(whole suite)"
        selection = [] if whole else text.split()
        # A report's test key starts with the spec file relative to the suite's testDir (e2e/specs/), while the
        # selection names it relative to e2e/: compare them in the report's form.
        chosen = {s.removeprefix("specs/") for s in selection}
        lines.append(f"Legacy report: this run's ({'whole suite' if whole else 'selected: ' + ', '.join(selection)}).")
        if not whole and baseline_file:
            base_results, errs = check_report("legacy baseline", baseline_file)
            errors += errs
            for key, status in base_results.items():
                if key.split(" :: ")[0] not in chosen:
                    legacy.setdefault(key, status)
            lines.append(f"Tests of the other spec files from the baseline: {a.baseline_note}.")
        if has_report:
            # This job's list for what it ran; on a selection, the head's list for the files it did not run.
            expected, errs = expected_keys("legacy", a.legacy_expected, "legacy")
            if not whole:
                head, head_errs = expected_keys("legacy (head, for the files the legacy job did not run)",
                                                a.head_legacy_expected, "legacy")
                errs += head_errs
                expected |= {k for k in head if k.split(" :: ")[0] not in chosen}
                whole_lists.append(head)
            else:
                whole_lists.append(expected)
            errors += errs + (check_expected("legacy", set(legacy), expected) if not errs else [])
    elif baseline_file:
        legacy, errs = check_report("legacy baseline", baseline_file)
        errors += errs
        # The baseline was run on an older commit: what legacy should report is the head's list.
        expected, errs = expected_keys("legacy (head)", a.head_legacy_expected, "legacy")
        errors += errs + (check_expected("legacy", set(legacy), expected) if not errs else [])
        whole_lists.append(expected)
        lines.append("Legacy job: not needed (no parity spec, or file one imports, changed).")
        lines.append(f"Legacy report: the last whole-suite legacy run on main that passed, {a.baseline_note}.")
    else:
        errors += check_spec_files(a.specs_dir, *whole_lists)
        lines.append("**No legacy baseline**: no whole-suite legacy run on main has passed yet, so nothing is compared.")
        a.summary.write_text("## Parity comparison\n\n" + "\n".join(lines) + "\n" + "".join(f"\n- **{e}**" for e in errors) + "\n")
        print("\n".join(lines + errors))
        return 1 if errors else 0

    errors += check_spec_files(a.specs_dir, *whole_lists)
    entries, errs = load_exceptions(a.exceptions, a.differences)
    errors += errs
    approvals = json.loads(a.approvals.read_text(encoding="utf-8")) if a.approvals and a.approvals.is_file() else None
    errors += check_approvals(entries, approvals, a.repository, [x.strip() for x in a.approvers.split(",") if x.strip()])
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

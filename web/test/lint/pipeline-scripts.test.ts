// The pipeline's own scripts on small cases: which parity spec files a pull request runs on legacy
// (ci/select-legacy-specs.ts), and how the comparison reads the reports (ci/compare.py, run with uv).
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const made: string[] = [];

function scratch(): string {
  const dir = mkdtempSync(join(tmpdir(), "rr-c4-pipeline-"));
  made.push(dir);
  return dir;
}

function write(dir: string, files: Record<string, string>) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
}

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("select-legacy-specs", () => {
  function git(dir: string, ...args: string[]) {
    return execFileSync("git", ["-c", "user.name=fixture", "-c", "user.email=fixture@example.com", ...args], {
      cwd: dir,
      encoding: "utf8",
    });
  }
  /** A repository with two specs, a driver one of them imports, and a config importing the host block; then the change. */
  function selectedAfter(change: Record<string, string>): string[] {
    const dir = scratch();
    write(dir, {
      "e2e/playwright.config.ts": 'import { hostBlockArgs } from "./host-block.ts";\nexport default hostBlockArgs;\n',
      "e2e/host-block.ts": "export const hostBlockArgs = [];\n",
      "e2e/targets.json": "{}\n",
      "e2e/drivers/one.ts": "export const one = 1;\n",
      "e2e/specs/a.spec.ts": 'import { one } from "../drivers/one.ts";\nconsole.log(one);\n',
      "e2e/specs/b.spec.ts": "export {};\n",
      "e2e/pending/c.spec.ts": "export {};\n",
    });
    git(dir, "init", "-q", "-b", "main");
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "base");
    const base = git(dir, "rev-parse", "HEAD").trim();
    git(dir, "checkout", "-q", "-b", "change");
    write(dir, change);
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "change");
    return execFileSync("node", [join(root, "ci/select-legacy-specs.ts"), base], { cwd: dir, encoding: "utf8" })
      .split("\n")
      .filter(Boolean)
      .sort();
  }

  test("a change to a file the Playwright config imports selects every spec", () => {
    expect(selectedAfter({ "e2e/host-block.ts": "export const hostBlockArgs = ['x'];\n" })).toEqual([
      "specs/a.spec.ts",
      "specs/b.spec.ts",
    ]);
  });
  test("a change to a driver selects only the specs that import it", () => {
    expect(selectedAfter({ "e2e/drivers/one.ts": "export const one = 2;\n" })).toEqual(["specs/a.spec.ts"]);
  });
  test("a change only under e2e/pending selects nothing", () => {
    expect(selectedAfter({ "e2e/pending/c.spec.ts": "export const c = 1;\n" })).toEqual([]);
  });
  test("an unknown base commit is an error, not an empty selection", () => {
    const dir = scratch();
    git(dir, "init", "-q", "-b", "main");
    const result = spawnSync("node", [join(root, "ci/select-legacy-specs.ts"), "0".repeat(40)], { cwd: dir });
    expect(result.status).not.toBe(0);
  });
});

describe("compare.py", () => {
  const TITLE_KEPT = "[S-01.02.01] the sign-in page shows the Log In box";
  const TITLE_OLD = "[S-01.02.01] an old title the pull request renamed";
  /** A report; a title ending in " !failed" or " !skipped" gets that result. */
  function junit(file: string, titles: string[]): string {
    const cases = titles
      .map((t) => {
        const [title, status] = t.split(" !");
        const body = status === "failed" ? '<failure message="x"/>' : status === "skipped" ? "<skipped/>" : "";
        return `<testcase name="${title}" classname="${file}">${body}</testcase>`;
      })
      .join("");
    return `<?xml version="1.0"?><testsuites><testsuite name="${file}">${cases}</testsuite></testsuites>`;
  }
  function compare(opts: {
    legacy?: string;
    selection?: string;
    baseline?: string;
    result?: string;
    outcome?: string;
    newReport?: string;
    exceptions?: string;
  }) {
    const dir = scratch();
    write(dir, {
      "new.xml": opts.newReport ?? junit("accounts.spec.ts", [TITLE_KEPT]),
      "exceptions.yaml": opts.exceptions ?? "exceptions: []\n",
      "differences.md": [
        "| No. | Difference | Item | Kind | Evidence | Tests |",
        "|---|---|---|---|---|---|",
        "| D-01 | one | B-01 | `legacy-bug` | e | t |",
        "| D-02 | two | QR-01 | `one-side-only` | e | t |",
        "| D-15 | three | — | **regression** | e | t |",
        "| D-17 | *Withdrawn.* | — | — | — | — |",
        "| D-25 | four | #415 | `approved-change` | e | t |",
        "",
      ].join("\n"),
      ...(opts.legacy ? { "legacy.xml": opts.legacy } : {}),
      ...(opts.selection ? { "selection.txt": opts.selection } : {}),
      ...(opts.baseline ? { "baseline/junit.xml": opts.baseline } : {}),
    });
    const result = spawnSync(
      "uv",
      [
        "run",
        "--quiet",
        join(root, "ci/compare.py"),
        "--new",
        join(dir, "new.xml"),
        "--legacy",
        join(dir, "legacy.xml"),
        "--legacy-result",
        opts.result ?? (opts.legacy ? "success" : "skipped"),
        "--legacy-outcome",
        opts.outcome ?? "",
        "--legacy-selection",
        join(dir, "selection.txt"),
        "--baseline-dir",
        join(dir, "baseline"),
        "--baseline-note",
        "run 1 at abc1234",
        "--exceptions",
        join(dir, "exceptions.yaml"),
        "--differences",
        join(dir, "differences.md"),
        "--requirements",
        join(root, "requirements/requirements.json"),
        "--epics",
        "E-01",
        "--summary",
        join(dir, "summary.md"),
      ],
      { encoding: "utf8" },
    );
    return { status: result.status, summary: readFileSync(join(dir, "summary.md"), "utf8"), stderr: result.stderr };
  }

  test("a selected spec file's tests come from this run's report, not the baseline", () => {
    const r = compare({
      legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
      selection: "specs/accounts.spec.ts\n",
      baseline: junit("accounts.spec.ts", [TITLE_KEPT, TITLE_OLD]),
    });
    expect(r.summary).not.toContain(TITLE_OLD);
    expect(r.status, r.summary + r.stderr).toBe(0);
  });
  test("the tests of spec files not selected come from the baseline", () => {
    const r = compare({
      legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
      selection: "specs/accounts.spec.ts\n",
      baseline: junit("other.spec.ts", [TITLE_OLD]),
    });
    expect(r.summary).toContain(TITLE_OLD);
    expect(r.status).toBe(1);
  });
  test("a whole-suite run is reported as the whole suite", () => {
    const r = compare({ legacy: junit("accounts.spec.ts", [TITLE_KEPT]), selection: "(whole suite)\n" });
    expect(r.summary).toContain("Legacy report: this run's (whole suite).");
  });
  test("a legacy environment that failed to start is reported as infrastructure, and fails", () => {
    const r = compare({ result: "failure", outcome: "infrastructure", selection: "(whole suite)\n" });
    expect(r.summary).toContain("infrastructure: the legacy environment failed to start twice");
    expect(r.status).toBe(1);
  });
  test("a legacy job that was not needed is reported as such, with the baseline named", () => {
    const r = compare({ baseline: junit("accounts.spec.ts", [TITLE_KEPT]) });
    expect(r.summary).toContain("Legacy job: not needed");
    expect(r.summary).toContain("run 1 at abc1234");
    expect(r.status).toBe(0);
  });
  test("a report with zero executed tests fails the comparison", () => {
    const r = compare({ legacy: junit("accounts.spec.ts", []), selection: "(whole suite)\n" });
    expect(r.summary).toContain("legacy: zero executed tests");
    expect(r.status).toBe(1);
  });

  describe("the exceptions file", () => {
    const PIN = "[S-01.02.01] Sign-in › [S-01.02.01] a legacy pin @legacy-only";
    const FIXED = "[S-01.02.01] Sign-in › [S-01.02.01] the new behaviour @new-only";
    const DIFFERENCE: Record<string, string> = {
      "legacy-bug": "D-01",
      "one-side-only": "D-02",
      "approved-change": "D-25",
    };
    function entry(
      title: string,
      target: string,
      kind = "legacy-bug",
      difference = DIFFERENCE[kind] ?? "D-01",
    ): string {
      return [
        `  - title: ${JSON.stringify(title)}`,
        `    target: ${target}`,
        `    kind: ${kind}`,
        `    difference: ${difference}`,
        `    reason: "the fixture's reason"`,
        `    approved_by: "the reviewer, https://github.com/example/repo/pull/1#issuecomment-1"`,
      ].join("\n");
    }
    const file = (...entries: string[]) => `exceptions:\n${entries.join("\n")}\n`;
    const both = (extra: { legacy?: string[]; new?: string[]; pin?: string; fixed?: string } = {}) => ({
      legacy: junit("accounts.spec.ts", [TITLE_KEPT, extra.pin ?? PIN, ...(extra.legacy ?? [])]),
      newReport: junit("accounts.spec.ts", [TITLE_KEPT, extra.fixed ?? FIXED, ...(extra.new ?? [])]),
      selection: "(whole suite)\n",
    });
    const PAIR = file(entry(PIN, "legacy"), entry(FIXED, "new"));

    test("a legacy-bug's pin and new behaviour, each excused by its own entry, pass, and the story is preserved", () => {
      const r = compare({ ...both(), exceptions: PAIR });
      expect(r.status, r.summary + r.stderr).toBe(0);
      expect(r.summary).toContain("## Parity: passed");
      expect(r.summary).toContain("1 preserved");
      expect(r.summary).toContain(
        "the fixture's reason; approved by the reviewer, https://github.com/example/repo/pull/1#issuecomment-1",
      );
    });
    test("a difference without an entry fails", () => {
      const r = compare({ ...both(), exceptions: file(entry(PIN, "legacy")) });
      expect(r.summary).toContain("legacy-bug D-01 needs an entry for its legacy pin and one for its new behaviour");
      expect(r.summary).toContain("1 difference(s) without an exceptions entry");
      expect(r.status).toBe(1);
    });
    test("an entry that matches no test fails, and the header says so", () => {
      const r = compare({
        ...both(),
        exceptions: file(entry(PIN, "legacy"), entry(FIXED, "new"), entry("no such test", "new", "one-side-only")),
      });
      expect(r.summary).toContain("exception 'no such test': matches no test");
      expect(r.summary).toContain("## Parity: FAILED");
      expect(r.summary).not.toContain("## Parity: passed");
      expect(r.status).toBe(1);
    });
    test("an entry on the wrong side fails", () => {
      const r = compare({ ...both(), exceptions: file(entry(PIN, "new"), entry(FIXED, "legacy")) });
      expect(r.summary).toContain(`exception '${PIN}': target new, but the test is not in the new report (wrong side)`);
      expect(r.status).toBe(1);
    });
    test("an entry whose title more than one test carries fails", () => {
      const r = compare({
        legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
        newReport: `<?xml version="1.0"?><testsuites><testsuite name="x"><testcase name="${FIXED}" classname="a.spec.ts"></testcase><testcase name="${FIXED}" classname="b.spec.ts"></testcase><testcase name="${TITLE_KEPT}" classname="accounts.spec.ts"></testcase></testsuite></testsuites>`,
        selection: "(whole suite)\n",
        exceptions: file(entry(FIXED, "new", "one-side-only")),
      });
      expect(r.summary).toContain(`exception '${FIXED}': matches more than one test`);
      expect(r.status).toBe(1);
    });
    test("an entry excuses only the test with exactly its title, not one whose title contains it", () => {
      const r = compare({ ...both({ new: [`${FIXED} and more`] }), exceptions: PAIR });
      expect(r.summary).toContain("1 difference(s) without an exceptions entry");
      expect(r.status).toBe(1);
    });
    test("a test both applications run cannot be excused, whatever its target", () => {
      const regression = "[S-01.02.01] Sign-in › [S-01.02.01] differs on new";
      for (const target of ["legacy", "new"]) {
        const r = compare({
          ...both({ legacy: [regression], new: [`${regression} !failed`] }),
          exceptions: file(entry(PIN, "legacy"), entry(FIXED, "new"), entry(regression, target, "approved-change")),
        });
        expect(r.summary).toContain(
          `exception '${regression}': the test runs on both applications; only a one-sided test can be excused`,
        );
        expect(r.status).toBe(1);
      }
    });
    test("a failing or skipped one-sided test is not excused", () => {
      for (const status of ["failed", "skipped"]) {
        const r = compare({ ...both({ pin: `${PIN} !${status}`, fixed: `${FIXED} !${status}` }), exceptions: PAIR });
        expect(r.summary).toContain(`exception '${PIN}': the test did not pass on legacy (${status})`);
        expect(r.summary).toContain(`exception '${FIXED}': the test did not pass on new (${status})`);
        expect(r.status).toBe(1);
      }
    });
    test("an entry's kind must be its difference's kind, and a regression or a withdrawn row is never excused", () => {
      const r = compare({
        ...both(),
        exceptions: file(
          entry(PIN, "legacy"),
          entry(FIXED, "new"),
          entry("t1", "new", "approved-change", "D-15"),
          entry("t2", "new", "approved-change", "D-17"),
          entry("t3", "new", "approved-change", "D-02"),
        ),
      });
      expect(r.summary).toContain("kind approved-change, but differences.md lists D-15 as **regression**");
      expect(r.summary).toContain("kind approved-change, but differences.md lists D-17 as —");
      expect(r.summary).toContain("kind approved-change, but differences.md lists D-02 as one-side-only");
      expect(r.status).toBe(1);
    });
    test("a story is preserved only when every test carrying its id is at parity or excused", () => {
      const r = compare({
        ...both({
          legacy: ["[S-01.02.01] Sign-in › [S-01.02.01] another"],
          new: ["[S-01.02.01] Sign-in › [S-01.02.01] another !failed"],
        }),
        exceptions: PAIR,
      });
      expect(r.summary).toContain("0 preserved");
      expect(r.status).toBe(1);
    });
    test("a reason with a table bar and a line break is shown on one line", () => {
      const pin = entry(PIN, "legacy").replace(`"the fixture's reason"`, `"legacy | refuses\\nnext line"`);
      const r = compare({ ...both(), exceptions: file(pin, entry(FIXED, "new")) });
      expect(r.summary).toContain("legacy / refuses next line; approved by");
      expect(r.status).toBe(0);
    });
    test("a describe titled only by an id is part of the full title", () => {
      const limited = "[QR-13] › [QR-13] creations are limited @new-only";
      const r = compare({
        ...both({ new: [limited] }),
        exceptions: file(entry(PIN, "legacy"), entry(FIXED, "new"), entry(limited, "new", "one-side-only")),
      });
      expect(r.status, r.summary).toBe(0);
    });
    test("malformed entries and files fail with a message", () => {
      const bad = [
        "  - title: 123",
        "    target: new",
        "    kind: new-only",
        "    difference: D-99",
        '    reason: "r"',
        '    approved_by: "me"',
      ].join("\n");
      const r = compare({ ...both(), exceptions: file(entry(PIN, "legacy", "one-side-only", "D-02"), bad) });
      expect(r.summary).toContain("title must be non-empty text");
      expect(r.summary).toContain("kind must be one of legacy-bug, unobservable-fix, one-side-only, approved-change");
      expect(r.summary).toContain("difference D-99 is not listed in differences.md");
      expect(r.summary).toContain("approved_by must link the review that approved it");
      expect(r.status).toBe(1);
      const list = compare({ ...both(), exceptions: "- title: x\n" });
      expect(list.summary).toContain("must be a mapping with a list under 'exceptions'");
      expect(list.stderr).not.toContain("Traceback");
      expect(list.status).toBe(1);
    });
  });
});

describe("the workflow's legacy job", () => {
  const workflow = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
  /** The lines of one step of the workflow, from its "- name:" line to the next step. */
  function step(name: string): string {
    const lines = workflow.split("\n");
    const start = lines.findIndex((line) => line.trim() === `- name: ${name}`);
    expect(start, `step "${name}"`).toBeGreaterThan(-1);
    const end = lines.findIndex((line, i) => i > start && /^\s*- (name|uses|run|id):/.test(line));
    return lines.slice(start, end).join("\n");
  }
  function minutes(text: string): number {
    return Number(/timeout-minutes: (\d+)/.exec(text)?.[1] ?? NaN);
  }
  test("each start of the legacy environment has its own limit, and both fit in the job's", () => {
    const first = minutes(step("Legacy environment (first try)"));
    const second = minutes(step("Legacy environment (second try)"));
    const rest = workflow.slice(workflow.indexOf("\n  e2e-legacy:") + 1);
    // The e2e-legacy job alone: up to the next key at the jobs' indentation (two spaces).
    const next = rest.slice(1).search(/\n {2}[a-z0-9-]+:\n/);
    const jobBlock = next === -1 ? rest : rest.slice(0, next + 1);
    // The job's own limit: the key at the job's indentation (four spaces), not a step's.
    const job = Number(/^ {4}timeout-minutes: (\d+)/m.exec(jobBlock)?.[1] ?? NaN);
    expect(first).toBeLessThanOrEqual(20);
    expect(second).toBeLessThanOrEqual(20);
    // Both tries, the suite (about 10 minutes for the slice) and the other steps fit inside the job's limit.
    expect(first + second + 15).toBeLessThan(job);
  });
  test("a first start that fails or is killed at its limit leads to the second, and two make an infrastructure outcome", () => {
    expect(step("Legacy environment (first try)")).toMatch(/^\s+continue-on-error: true$/m);
    // The second try's conclusion must stay failure when it fails: merge-check.sh reads it.
    expect(step("Legacy environment (second try)")).not.toMatch(/continue-on-error/);
    expect(step("Legacy environment (second try)")).toMatch(
      /^\s+if: \$\{\{ steps\.legacy1\.outcome != 'success' \}\}$/m,
    );
    expect(step("Infrastructure outcome")).toContain(
      `if [ "\${{ steps.legacy1.outcome }}" != success ] && [ "\${{ steps.legacy2.outcome }}" != success ]; then`,
    );
    // merge-check.sh passes over a scheduled run whose second start failed or was killed.
    const mergeCheck = readFileSync(join(root, "scripts/merge-check.sh"), "utf8");
    // A second try that failed, or was killed at its limit (the run then ends as failure); not a run cancelled
    // by hand, which stays red.
    expect(mergeCheck).toContain('case "$infra/$conclusion" in failure/*|cancelled/failure) continue ;; esac');
  });
});

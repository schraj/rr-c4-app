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
  function junit(file: string, titles: string[]): string {
    const cases = titles.map((t) => `<testcase name="${t}" classname="${file}"></testcase>`).join("");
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
      "differences.md": "| No. | Difference |\n|---|---|\n| D-01 | one |\n| D-02 | two |\n",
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
    function entry(title: string, target: string, kind = "legacy-bug", difference = "D-01"): string {
      return [
        `  - title: ${JSON.stringify(title)}`,
        `    target: ${target}`,
        `    kind: ${kind}`,
        `    difference: ${difference}`,
        `    reason: "the fixture's reason"`,
        `    approved_by: "the reviewer, https://github.com/example/1#issuecomment-1"`,
      ].join("\n");
    }
    const both = (extra: { legacy?: string[]; new?: string[] } = {}) => ({
      legacy: junit("accounts.spec.ts", [TITLE_KEPT, PIN, ...(extra.legacy ?? [])]),
      newReport: junit("accounts.spec.ts", [TITLE_KEPT, FIXED, ...(extra.new ?? [])]),
      selection: "(whole suite)\n",
    });

    test("a legacy-bug's pin and new behaviour, each excused by its own entry, pass", () => {
      const r = compare({ ...both(), exceptions: `exceptions:\n${entry(PIN, "legacy")}\n${entry(FIXED, "new")}\n` });
      expect(r.status, r.summary + r.stderr).toBe(0);
    });
    test("a difference without an entry fails", () => {
      const r = compare({ ...both(), exceptions: `exceptions:\n${entry(PIN, "legacy")}\n` });
      expect(r.summary).toContain("legacy-bug D-01 needs an entry for its legacy pin and one for its new behaviour");
      expect(r.summary).toContain("1 difference(s) without an exceptions entry");
      expect(r.status).toBe(1);
    });
    test("an entry that matches no test fails", () => {
      const r = compare({
        ...both(),
        exceptions: `exceptions:\n${entry(PIN, "legacy")}\n${entry(FIXED, "new")}\n${entry("no such test", "new", "one-side-only")}\n`,
      });
      expect(r.summary).toContain("exception 'no such test': matches no test");
      expect(r.status).toBe(1);
    });
    test("an entry on the wrong side fails", () => {
      const r = compare({ ...both(), exceptions: `exceptions:\n${entry(PIN, "new")}\n${entry(FIXED, "legacy")}\n` });
      expect(r.summary).toContain(`exception '${PIN}': target new, but the test is not in the new report (wrong side)`);
      expect(r.status).toBe(1);
    });
    test("an entry whose title more than one test carries fails", () => {
      const r = compare({
        legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
        newReport: `<?xml version="1.0"?><testsuites><testsuite name="x"><testcase name="${FIXED}" classname="a.spec.ts"></testcase><testcase name="${FIXED}" classname="b.spec.ts"></testcase><testcase name="${TITLE_KEPT}" classname="accounts.spec.ts"></testcase></testsuite></testsuites>`,
        selection: "(whole suite)\n",
        exceptions: `exceptions:\n${entry(FIXED, "new", "one-side-only")}\n`,
      });
      expect(r.summary).toContain(`exception '${FIXED}': matches more than one test`);
      expect(r.status).toBe(1);
    });
    test("an entry excuses only the test with exactly its title, not one whose title contains it", () => {
      const longer = `${FIXED} and more`;
      const r = compare({
        ...both({ new: [longer] }),
        exceptions: `exceptions:\n${entry(PIN, "legacy")}\n${entry(FIXED, "new")}\n`,
      });
      expect(r.summary).toContain("1 difference(s) without an exceptions entry");
      expect(r.status).toBe(1);
    });
    test("an entry for a test that shows no difference fails", () => {
      const r = compare({
        ...both(),
        exceptions: `exceptions:\n${entry(PIN, "legacy")}\n${entry(FIXED, "new")}\n${entry(TITLE_KEPT, "new", "approved-change")}\n`,
      });
      expect(r.summary).toContain(`exception '${TITLE_KEPT}': the test shows no difference; remove the entry`);
      expect(r.status).toBe(1);
    });
    test("an entry with an unknown kind, a missing field, or a difference not listed fails", () => {
      const bad = [
        `  - title: ${JSON.stringify(FIXED)}`,
        "    target: new",
        "    kind: new-only",
        "    difference: D-99",
        '    reason: "r"',
      ].join("\n");
      const r = compare({ ...both(), exceptions: `exceptions:\n${entry(PIN, "legacy", "one-side-only")}\n${bad}\n` });
      expect(r.summary).toContain("missing approved_by");
      expect(r.summary).toContain("kind must be one of legacy-bug, unobservable-fix, one-side-only, approved-change");
      expect(r.summary).toContain("difference D-99 is not listed in differences.md");
      expect(r.status).toBe(1);
    });
  });
});

// The pipeline's own scripts on small cases: which parity spec files a pull request runs on legacy
// (ci/select-legacy-specs.ts), and how the comparison reads the reports (ci/compare.py, run with uv).
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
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
      "e2e/drivers/two.ts": "export type Two = 2;\n",
      "e2e/drivers/three.ts": "export const three = 3;\n",
      // A type import spread over lines, which the earlier pattern also read, and a dynamic import(), which it did not.
      "e2e/specs/b.spec.ts":
        'import type {\n  Two,\n} from "../drivers/two.ts";\nexport const load = () => import("../drivers/three.ts");\nexport type { Two };\n',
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
  test("a type import spread over lines and a dynamic import() select the spec", () => {
    expect(selectedAfter({ "e2e/drivers/two.ts": "export type Two = 22;\n" })).toEqual(["specs/b.spec.ts"]);
    expect(selectedAfter({ "e2e/drivers/three.ts": "export const three = 33;\n" })).toEqual(["specs/b.spec.ts"]);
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
  const APPROVER = "reviewer[bot]";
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
  /**
   * What `playwright test --list --project <project> --reporter=json` writes, for the given files and titles: one
   * file suite per file, holding its tests (a title may carry its describe titles, joined by " › ").
   */
  function listing(project: string, files: Record<string, string[]>, errors: string[] = []): string {
    return JSON.stringify({
      suites: Object.entries(files).map(([file, titles]) => ({
        title: file,
        file,
        suites: [],
        specs: titles.map((title) => ({ title, file, tests: [{ projectName: project, status: "skipped" }] })),
      })),
      errors: errors.map((message) => ({ message })),
    });
  }
  /** The list a report's own tests make: what the job would have listed had nothing gone missing. */
  function listOf(project: string, report: string): string {
    const files: Record<string, string[]> = {};
    for (const m of report.matchAll(/<testcase name="([^"]*)" classname="([^"]*)"/g)) {
      (files[m[2] ?? ""] ??= []).push(m[1] ?? "");
    }
    return listing(project, files);
  }
  /**
   * Runs the comparison. Each expected list defaults to the titles of the report it describes (the head's list to
   * the baseline's, else to the legacy report's); null leaves the file out.
   */
  function compare(opts: {
    legacy?: string;
    selection?: string;
    baseline?: string;
    result?: string;
    outcome?: string;
    newReport?: string;
    exceptions?: string;
    newExpected?: string | null;
    legacyExpected?: string | null;
    headExpected?: string | null;
    /** The suite's testDir, for the spec-file floor; left out, the floor is not checked. */
    specsDir?: string;
    /**
     * ci/fetch-approvals.py's JSON. Left out, every link in the exceptions is found, written by the approver, and
     * has the line `approved: <title>` for every entry of the file; null leaves the file out.
     */
    approvals?: string | null;
    /** The approvers' logins; left out, the fixture's one approver. */
    approvers?: string;
  }) {
    const dir = scratch();
    const exceptionsText = opts.exceptions ?? "exceptions: []\n";
    const approvals =
      opts.approvals === undefined
        ? JSON.stringify(
            Object.fromEntries(
              [...exceptionsText.matchAll(/https:\/\/github\.com\/\S+?#issuecomment-\d+/g)].map((m) => [
                m[0],
                {
                  found: true,
                  login: APPROVER,
                  body: [...exceptionsText.matchAll(/^ {2}- title: (".*")$/gm)]
                    .map((t) => `approved: ${JSON.parse(t[1] ?? '""') as string}`)
                    .join("\n"),
                },
              ]),
            ),
          )
        : opts.approvals;
    const newReport = opts.newReport ?? junit("accounts.spec.ts", [TITLE_KEPT]);
    const lists = {
      "new-expected.json": opts.newExpected === undefined ? listOf("new", newReport) : opts.newExpected,
      "legacy-expected.json":
        opts.legacyExpected === undefined ? (opts.legacy ? listOf("legacy", opts.legacy) : null) : opts.legacyExpected,
      "head-expected.json":
        opts.headExpected === undefined
          ? opts.baseline || opts.legacy
            ? listOf("legacy", opts.baseline ?? opts.legacy ?? "")
            : null
          : opts.headExpected,
    };
    write(dir, {
      "new.xml": newReport,
      ...Object.fromEntries(Object.entries(lists).filter((e): e is [string, string] => e[1] !== null)),
      "exceptions.yaml": exceptionsText,
      ...(approvals === null ? {} : { "approvals.json": approvals }),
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
        "--new-expected",
        join(dir, "new-expected.json"),
        "--legacy",
        join(dir, "legacy.xml"),
        "--legacy-expected",
        join(dir, "legacy-expected.json"),
        "--head-legacy-expected",
        join(dir, "head-expected.json"),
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
        "--approvals",
        join(dir, "approvals.json"),
        "--approvers",
        opts.approvers ?? APPROVER,
        "--repository",
        "example/repo",
        "--requirements",
        join(root, "requirements/requirements.json"),
        "--epics",
        "E-01",
        "--summary",
        join(dir, "summary.md"),
        ...(opts.specsDir ? ["--specs-dir", opts.specsDir] : []),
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

  describe("expected titles", () => {
    const NESTED = "[S-01.02.01] Sign-in form › [S-01.02.01] a nested test";
    const ADDED = "[S-01.02.01] a test added since the baseline";
    const WHOLE = "(whole suite)\n";

    test("reports that hold exactly the listed titles pass, describes nested as Playwright writes them", () => {
      // The list's tree as Playwright writes it: file suite, describe suite, spec; the report joins them with " › ".
      const nested = (project: string) =>
        JSON.stringify({
          suites: [
            {
              title: "accounts.spec.ts",
              file: "accounts.spec.ts",
              specs: [{ title: TITLE_KEPT, tests: [{ projectName: project }] }],
              suites: [
                {
                  title: "[S-01.02.01] Sign-in form",
                  specs: [{ title: "[S-01.02.01] a nested test", tests: [{ projectName: project }] }],
                },
              ],
            },
          ],
          errors: [],
        });
      const report = junit("accounts.spec.ts", [TITLE_KEPT, NESTED]);
      const r = compare({
        legacy: report,
        newReport: report,
        selection: WHOLE,
        newExpected: nested("new"),
        legacyExpected: nested("legacy"),
      });
      expect(r.status, r.summary + r.stderr).toBe(0);
      expect(r.summary).toContain("## Parity: passed");
    });
    test("a title missing from the new report fails, naming the side and the full title", () => {
      const r = compare({
        legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
        selection: WHOLE,
        newExpected: listing("new", { "accounts.spec.ts": [TITLE_KEPT, NESTED] }),
      });
      expect(r.summary).toContain(`new: expected but missing from the report: accounts.spec.ts :: ${NESTED}`);
      expect(r.status).toBe(1);
    });
    test("a title missing from this run's legacy report fails", () => {
      const r = compare({
        legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
        selection: WHOLE,
        legacyExpected: listing("legacy", { "accounts.spec.ts": [TITLE_KEPT, NESTED] }),
      });
      expect(r.summary).toContain(`legacy: expected but missing from the report: accounts.spec.ts :: ${NESTED}`);
      expect(r.status).toBe(1);
    });
    test("a test the head has and the baseline lacks is missing on legacy, when the legacy job did not run", () => {
      const r = compare({
        baseline: junit("accounts.spec.ts", [TITLE_KEPT]),
        newReport: junit("accounts.spec.ts", [TITLE_KEPT, ADDED]),
        headExpected: listing("legacy", { "accounts.spec.ts": [TITLE_KEPT, ADDED] }),
      });
      expect(r.summary).toContain(`legacy: expected but missing from the report: accounts.spec.ts :: ${ADDED}`);
      expect(r.status).toBe(1);
    });
    test("on a selection, the head's titles of the files not run are expected from the baseline", () => {
      const r = compare({
        legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
        selection: "specs/accounts.spec.ts\n",
        baseline: junit("accounts.spec.ts", [TITLE_KEPT]),
        newReport: junit("accounts.spec.ts", [TITLE_KEPT]),
        headExpected: listing("legacy", { "accounts.spec.ts": [TITLE_KEPT], "other.spec.ts": [ADDED] }),
      });
      expect(r.summary).toContain(`legacy: expected but missing from the report: other.spec.ts :: ${ADDED}`);
      expect(r.status).toBe(1);
    });
    test("a report title that is not in the expected list fails", () => {
      const r = compare({
        legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
        selection: WHOLE,
        newReport: junit("accounts.spec.ts", [TITLE_KEPT]),
        newExpected: listing("new", { "accounts.spec.ts": [TITLE_KEPT, NESTED] }),
        legacyExpected: listing("legacy", { "accounts.spec.ts": [], "other.spec.ts": [TITLE_KEPT] }),
      });
      expect(r.summary).toContain(`legacy: in the report but not expected: accounts.spec.ts :: ${TITLE_KEPT}`);
      expect(r.status).toBe(1);
    });
    test("a missing expected list fails, for this run's report and for the head's when the baseline is used", () => {
      const missing = compare({ legacy: junit("accounts.spec.ts", [TITLE_KEPT]), selection: WHOLE, newExpected: null });
      expect(missing.summary).toContain("new: the expected list is missing");
      expect(missing.status).toBe(1);
      const head = compare({ baseline: junit("accounts.spec.ts", [TITLE_KEPT]), headExpected: null });
      expect(head.summary).toContain("legacy (head): the expected list is missing");
      expect(head.status).toBe(1);
      const legacy = compare({
        legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
        selection: WHOLE,
        legacyExpected: null,
      });
      expect(legacy.summary).toContain("legacy: the expected list is missing");
      expect(legacy.status).toBe(1);
    });
    test("an expected list naming no test fails", () => {
      const r = compare({
        legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
        selection: WHOLE,
        newExpected: listing("new", {}),
      });
      expect(r.summary).toContain("new: the expected list names no test for project new");
      expect(r.status).toBe(1);
    });
    test("an expected list of the other project names no test for this one", () => {
      const r = compare({
        legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
        selection: WHOLE,
        legacyExpected: listing("new", { "accounts.spec.ts": [TITLE_KEPT] }),
      });
      expect(r.summary).toContain("legacy: the expected list names no test for project legacy");
      expect(r.status).toBe(1);
    });
    test("an expected list that reports a load error, or is not Playwright's JSON, fails", () => {
      const r = compare({
        legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
        selection: WHOLE,
        newExpected: listing("new", { "accounts.spec.ts": [TITLE_KEPT] }, [
          "\u001b[31mError: boom\u001b[39m\n    at x",
        ]),
      });
      expect(r.summary).toContain("new: listing the tests failed: Error: boom");
      expect(r.status).toBe(1);
      const junk = compare({
        legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
        selection: WHOLE,
        newExpected: "Listing tests:",
      });
      expect(junk.summary).toContain("new: the expected list is not JSON");
      expect(junk.stderr).not.toContain("Traceback");
      expect(junk.status).toBe(1);
    });
    test("a Windows runner's back-slashed file paths match, in the list as in the report", () => {
      const report = junit("sub\\more.spec.ts", [TITLE_KEPT]);
      const r = compare({
        legacy: report,
        newReport: report,
        selection: WHOLE,
        legacyExpected: listing("legacy", { "sub\\more.spec.ts": [TITLE_KEPT] }),
        newExpected: listing("new", { "sub/more.spec.ts": [TITLE_KEPT] }),
      });
      expect(r.status, r.summary + r.stderr).toBe(0);
    });
    test("a spec file in no whole-suite list fails; one listed on one side only passes", () => {
      const dir = scratch();
      write(dir, { "specs/accounts.spec.ts": "", "specs/sub/only-new.spec.ts": "", "specs/dropped.spec.ts": "" });
      const r = compare({
        legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
        newReport: `<?xml version="1.0"?><testsuites><testsuite name="x"><testcase name="${TITLE_KEPT}" classname="accounts.spec.ts"></testcase><testcase name="n @new-only" classname="sub/only-new.spec.ts"></testcase></testsuite></testsuites>`,
        selection: WHOLE,
        specsDir: join(dir, "specs"),
      });
      expect(r.summary).toContain("spec file in no expected list: dropped.spec.ts");
      expect(r.summary).not.toContain("spec file in no expected list: accounts.spec.ts");
      expect(r.summary).not.toContain("spec file in no expected list: sub/only-new.spec.ts");
      expect(r.status).toBe(1);
      const empty = compare({ baseline: junit("accounts.spec.ts", [TITLE_KEPT]), specsDir: join(dir, "none") });
      expect(empty.summary).toContain("the spec directory is missing");
      expect(empty.status).toBe(1);
    });
    test("a missing new report fails with a message, not a traceback", () => {
      const dir = scratch();
      const r = spawnSync(
        "uv",
        [
          "run",
          "--quiet",
          join(root, "ci/compare.py"),
          "--new",
          join(dir, "none.xml"),
          "--new-expected",
          join(dir, "none.json"),
          "--exceptions",
          join(dir, "none.yaml"),
          "--requirements",
          join(root, "requirements/requirements.json"),
          "--summary",
          join(dir, "summary.md"),
        ],
        { encoding: "utf8" },
      );
      expect(r.stdout).toContain("new: the report is missing");
      expect(r.stderr).not.toContain("Traceback");
      expect(r.status).toBe(1);
    });

    describe("with Playwright's own list and JUnit report", () => {
      /** A suite of trivial tests (no browser) under a config with the real one's project filters. */
      function suite(specs: Record<string, string>): string {
        const dir = scratch();
        symlinkSync(join(root, "node_modules"), join(dir, "node_modules"), "junction");
        write(dir, {
          "playwright.config.ts": [
            'import { defineConfig } from "@playwright/test";',
            "export default defineConfig({",
            '  testDir: "specs",',
            '  projects: ["legacy", "new"].map((name) => ({',
            "    name,",
            '    grepInvert: name === "legacy" ? /@new-only/ : /@legacy-only/,',
            "  })),",
            "});",
            "",
          ].join("\n"),
          ...Object.fromEntries(Object.entries(specs).map(([f, text]) => [`specs/${f}`, text])),
        });
        return dir;
      }
      function playwright(dir: string, project: string, list: boolean) {
        const out = join(dir, "out", `${project}.${list ? "json" : "xml"}`);
        spawnSync(
          "node",
          [
            join(dir, "node_modules/@playwright/test/cli.js"),
            "test",
            ...(list ? ["--list"] : []),
            "--project",
            project,
            `--reporter=${list ? "json" : "junit"}`,
          ],
          {
            cwd: dir,
            encoding: "utf8",
            env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: out, PLAYWRIGHT_JUNIT_OUTPUT_FILE: out },
          },
        );
        return readFileSync(out, "utf8");
      }
      /**
       * A spec file with a top-level test, a test two describes deep, a test with a tag option, a title padded with
       * spaces (the JUnit name is read stripped), and anonymous describes, one holding a named describe (the JUnit
       * name leaves an empty title out).
       */
      const spec = (name: string) =>
        [
          'import { test } from "@playwright/test";',
          `test("[S-01.02.01] ${name} at the top", () => {});`,
          'test.describe("[S-01.02.01] Sign-in form", () => {',
          '  test.describe("inner", () => {',
          `    test("[S-01.02.01] ${name} nested twice", () => {});`,
          `    test("[S-01.02.01] ${name} on new only @new-only", () => {});`,
          "  });",
          `  test("[S-01.02.01] ${name} tagged", { tag: "@slow" }, () => {});`,
          "});",
          `test("  ${name} padded  ", () => {});`,
          "test.describe(() => {",
          `  test("${name} in an anonymous describe", () => {});`,
          '  test.describe("named", () => {',
          `    test("${name} in a named describe in an anonymous one", () => {});`,
          "  });",
          "});",
          "",
        ].join("\n");

      test("the list and the report of the same run name the same tests, nested and in a sub-folder", () => {
        const dir = suite({ "accounts.spec.ts": spec("one"), "sub/more.spec.ts": spec("two") });
        const r = compare({
          legacy: playwright(dir, "legacy", false),
          newReport: playwright(dir, "new", false),
          selection: WHOLE,
          legacyExpected: playwright(dir, "legacy", true),
          newExpected: playwright(dir, "new", true),
          specsDir: join(dir, "specs"),
          // The @new-only tests are listed and run on new only: each needs its exceptions entry, as in the suite.
          exceptions: `exceptions:\n${["one", "two"]
            .map((name) =>
              [
                `  - title: "[S-01.02.01] Sign-in form › inner › [S-01.02.01] ${name} on new only @new-only"`,
                "    target: new",
                "    kind: one-side-only",
                "    difference: D-02",
                '    reason: "r"',
                '    approved_by: "the reviewer, https://github.com/example/repo/pull/1#issuecomment-1"',
              ].join("\n"),
            )
            .join("\n")}\n`,
        });
        expect(r.status, r.summary + r.stderr).toBe(0);
        expect(r.summary).toContain("## Parity: passed");
      });
      test("a spec file that fails to load is reported from the list", () => {
        const dir = suite({ "accounts.spec.ts": spec("one"), "broken.spec.ts": 'throw new Error("boom");\n' });
        const r = compare({
          legacy: junit("accounts.spec.ts", [TITLE_KEPT]),
          selection: WHOLE,
          newExpected: playwright(dir, "new", true),
        });
        expect(r.summary).toContain("new: listing the tests failed: Error: boom");
        expect(r.status).toBe(1);
      });
    });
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
    describe("approvals (ci/fetch-approvals.py's JSON)", () => {
      const LINK = "https://github.com/example/repo/pull/1#issuecomment-1";
      const approvalsOf = (value: object) => JSON.stringify({ [LINK]: value });
      test("an approval link that does not exist fails, naming the entry", () => {
        const r = compare({ ...both(), exceptions: PAIR, approvals: approvalsOf({ found: false, error: "HTTP 404" }) });
        expect(r.summary).toContain(`the approval ${LINK} does not exist (HTTP 404)`);
        expect(r.summary).toContain("no linked approval has the line `approved: <its full title>`");
        expect(r.status).toBe(1);
      });
      test("an approval written by a login that is not an approver fails", () => {
        const r = compare({
          ...both(),
          exceptions: PAIR,
          approvals: approvalsOf({ found: true, login: "author", body: `approved: ${PIN}\napproved: ${FIXED}` }),
        });
        expect(r.summary).toContain(`the approval ${LINK} was written by author, not by an approver (reviewer[bot])`);
        expect(r.status).toBe(1);
      });
      test("an approval binds one entry by its full title, on a line of its own; any other wording fails", () => {
        const other = `approved: ${FIXED}`;
        for (const pinLine of [
          "approved: D-01",
          `not approved: ${PIN}`,
          `> approved: ${PIN}`,
          `approved: ${PIN} (but see below)`,
          `I have approved: ${PIN}`,
          `approved: ${PIN.replace("a legacy pin", "another pin")}`,
          `| 1 | approved: ${PIN} |`,
        ]) {
          const body = `${pinLine}\n${other}`;
          const r = compare({ ...both(), exceptions: PAIR, approvals: approvalsOf({ found: true, login: APPROVER, body }) });
          expect(r.summary, pinLine).toContain("no linked approval has the line `approved: <its full title>`");
          expect(r.status, pinLine).toBe(1);
        }
        for (const pinLine of [`- approved: ${PIN}`, `\`approved: ${PIN}\``, `  1. \`approved: ${PIN}\`  `]) {
          const body = `Re-approval of the entries:\n${pinLine}\n${other}`;
          const ok = compare({ ...both(), exceptions: PAIR, approvals: approvalsOf({ found: true, login: APPROVER, body }) });
          expect(ok.status, `${pinLine}: ${ok.summary}`).toBe(0);
        }
      });
      test("with no approver login configured, every entry fails", () => {
        const r = compare({ ...both(), exceptions: PAIR, approvers: "" });
        expect(r.summary).toContain("no approver login is configured");
        expect(r.status).toBe(1);
      });
      test("a link outside the repository, and one that was not fetched, fail", () => {
        const elsewhere = PAIR.replaceAll("example/repo", "someone/else");
        const r = compare({ ...both(), exceptions: elsewhere, approvals: "{}" });
        expect(r.summary).toContain("approved_by links https://github.com/someone/else/pull/1#issuecomment-1, outside example/repo");
        expect(r.status).toBe(1);
        const unfetched = compare({ ...both(), exceptions: PAIR, approvals: "{}" });
        expect(unfetched.summary).toContain(`the approval ${LINK} was not fetched`);
        expect(unfetched.status).toBe(1);
      });
      test("with no approvals file, entries fail; with no entries, none is needed", () => {
        const r = compare({ ...both(), exceptions: PAIR, approvals: null });
        expect(r.summary).toContain("the approvals were not fetched");
        expect(r.status).toBe(1);
        const none = compare({ approvals: null, legacy: junit("accounts.spec.ts", [TITLE_KEPT]), selection: "(whole suite)\n" });
        expect(none.status, none.summary).toBe(0);
      });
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
  test("each test job lists its expected titles with the run's own project and files, before the run", () => {
    const pairs = [
      ["Expected titles on legacy", "Parity suite on legacy", "--project legacy", "$SPECS"],
      ["Expected titles on the new application", "Parity suite on the new application", "--project new", ""],
    ] as const;
    for (const [list, run, project, files] of pairs) {
      expect(workflow.indexOf(`- name: ${list}`)).toBeLessThan(workflow.indexOf(`- name: ${run}`));
      const listed = /npx playwright test --list (.*)$/m.exec(step(list))?.[1] ?? "";
      const ran = /npx playwright test (--project .*)$/m.exec(step(run))?.[1] ?? "";
      expect(listed).toBe(`${project} --reporter=list,json${files ? ` ${files}` : ""}`);
      expect(ran).toBe(`${project} --reporter=list,junit${files ? ` ${files}` : ""}`);
    }
    // The legacy list takes its files from the same plan output as the run.
    expect(step("Expected titles on legacy")).toContain("SPECS: ${{ needs.plan.outputs.specs }}");
    expect(step("Parity suite on legacy")).toContain("SPECS: ${{ needs.plan.outputs.specs }}");
    // The head's list is made whenever the baseline is read, and every list reaches the comparison.
    const condition = "if: ${{ needs.e2e-legacy.result == 'skipped' || needs.plan.outputs.specs != '' }}";
    expect(step("Legacy baseline (the last whole-suite legacy run on main that passed)")).toContain(condition);
    expect(step("Expected legacy titles at the head (for the spec files taken from the baseline)")).toContain(
      condition,
    );
    expect(step("Expected legacy titles at the head (for the spec files taken from the baseline)")).toMatch(
      /&& npx playwright test --list --project legacy --reporter=list,json$/m,
    );
    for (const flag of [
      "--new-expected reports/e2e-new/expected.json",
      "--legacy-expected reports/legacy/expected.json",
      "--head-legacy-expected reports/head/legacy-expected.json",
    ]) {
      expect(step("Compare")).toContain(flag);
    }
  });
  /** A step's env, as key → value text, from either form: `env: { K: "v" }` or an indented block. */
  function envOf(text: string): Record<string, string> {
    const inline = /^\s+env: \{(.*)\}$/m.exec(text);
    if (inline) {
      return Object.fromEntries(
        [...(inline[1] ?? "").matchAll(/(\w+): ("[^"]*"|[^,]+)/g)].map((m) => [m[1], (m[2] ?? "").trim()]),
      );
    }
    const lines = text.split("\n");
    const start = lines.findIndex((line) => /^\s+env:$/.test(line));
    if (start === -1) return {};
    const indent = (lines[start] ?? "").search(/\S/);
    const env: Record<string, string> = {};
    for (const line of lines.slice(start + 1)) {
      if (line.search(/\S/) <= indent) break;
      const m = /^\s+(\w+): (.*)$/.exec(line);
      if (m) env[m[1] ?? ""] = m[2] ?? "";
    }
    return env;
  }
  test("each list step has its run step's environment, apart from the reporter's output file", () => {
    const pairs = [
      ["Expected titles on legacy", "Parity suite on legacy"],
      ["Expected titles on the new application", "Parity suite on the new application"],
    ] as const;
    for (const [list, run] of pairs) {
      const listed = envOf(step(list));
      const ran = envOf(step(run));
      expect(listed.PLAYWRIGHT_JSON_OUTPUT_FILE, list).toBeTruthy();
      expect(ran.PLAYWRIGHT_JUNIT_OUTPUT_FILE, run).toBeTruthy();
      delete listed.PLAYWRIGHT_JSON_OUTPUT_FILE;
      delete ran.PLAYWRIGHT_JUNIT_OUTPUT_FILE;
      expect(listed, `${list} against ${run}`).toEqual(ran);
    }
    // The legacy pair carries the addresses the run is given (the parser reads them, not an empty block).
    expect(Object.keys(envOf(step("Expected titles on legacy")))).toEqual(
      expect.arrayContaining(["LEGACY_BASE_URL", "LEGACY_MAIL_URL", "SPECS"]),
    );
  });
  test("the comparison is given the suite's spec directory, for the spec-file floor", () => {
    expect(step("Compare")).toContain("--specs-dir e2e/specs");
  });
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
    const outcome = step("Infrastructure outcome");
    expect(outcome).toMatch(/^\s+FIRST: \$\{\{ steps\.legacy1\.outcome \}\}$/m);
    expect(outcome).toMatch(/^\s+SECOND: \$\{\{ steps\.legacy2\.outcome \}\}$/m);
    expect(outcome).toContain(`if [ "$FIRST" != success ] && [ "$SECOND" != success ]; then`);
    // merge-check.sh passes over a scheduled run whose second start failed or was killed, when its new side is green
    // (merge-check.test.ts runs it on those cases).
    const mergeCheck = readFileSync(join(root, "scripts/merge-check.sh"), "utf8");
    // A second try that failed, or was killed at its limit (the run then ends as failure); not a run cancelled
    // by hand, which stays red.
    expect(mergeCheck).toContain('case "$infra/$conclusion" in\n    failure/*|cancelled/failure)');
  });
});

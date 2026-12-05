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
  }) {
    const dir = scratch();
    write(dir, {
      "new.xml": junit("accounts.spec.ts", [TITLE_KEPT]),
      "exceptions.yaml": "exceptions: []\n",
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

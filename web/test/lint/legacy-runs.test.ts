// Which legacy runs the pipeline relies on (rr-c4-app#475): ci/legacy-baseline.sh, the last whole-suite legacy run
// on main that passed, whatever started it; and ci/plan.sh, which decides whether an event runs the legacy job.
// Both run against a stand-in for `gh` that answers from a fixture and applies each call's --jq with jq itself.
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});
function scratch(): string {
  const dir = mkdtempSync(join(tmpdir(), "rr-c4-legacy-runs-"));
  made.push(dir);
  return dir;
}

interface Run {
  id: number;
  sha: string;
  event: "schedule" | "push" | "workflow_dispatch" | "pull_request";
  branch?: string;
  conclusion?: string;
  /** The legacy job's conclusion; absent when the run had no legacy job. */
  legacy?: "success" | "failure" | "skipped";
  /** What the run's legacy report says it ran. */
  selection?: string;
}

// The stand-in: the workflow's runs filtered by the query as GitHub filters them, newest first; a run's jobs; and
// `run download`, which writes the run's legacy report. A call it does not know fails, as does any call when
// FAKE_GH_FAIL is set.
const FAKE_GH = String.raw`#!/usr/bin/env node
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
if (process.env.FAKE_GH_FAIL) { process.stderr.write("fake gh: failing on purpose\n"); process.exit(1); }
const runs = JSON.parse(fs.readFileSync(process.env.FAKE_GH_FIXTURE, "utf8"));
const args = process.argv.slice(2);
const jq = (value) => {
  const i = args.indexOf("--jq");
  const text = JSON.stringify(value);
  process.stdout.write(i < 0 ? text : execFileSync("jq", ["-r", args[i + 1]], { input: text, encoding: "utf8" }));
};
if (args[0] === "api") {
  const url = new URL("https://x/" + args.find((arg) => arg.startsWith("repos/")));
  const jobs = /actions\/runs\/(\d+)\/jobs$/.exec(url.pathname);
  if (url.pathname.endsWith("/actions/workflows/ci.yml/runs")) {
    const q = url.searchParams;
    const list = runs
      .filter((r) => !q.get("branch") || (r.branch ?? (r.event === "pull_request" ? "feature" : "main")) === q.get("branch"))
      .filter((r) => !q.get("event") || r.event === q.get("event"))
      .filter((r) => !q.get("status") || q.get("status") === "completed")
      .sort((a, b) => b.id - a.id)
      .map((r) => ({ id: r.id, head_sha: r.sha, event: r.event, status: "completed", conclusion: r.conclusion ?? "success",
                     head_branch: r.branch ?? (r.event === "pull_request" ? "feature" : "main") }));
    jq({ total_count: list.length, workflow_runs: list });
  } else if (jobs) {
    const run = runs.find((r) => String(r.id) === jobs[1]);
    const list = [{ name: "plan", status: "completed", conclusion: "success", steps: [] }];
    if (run && run.legacy) list.push({ name: "e2e-legacy", status: "completed", conclusion: run.legacy, steps: [] });
    jq({ total_count: list.length, jobs: list });
  } else { process.stderr.write("fake gh: unknown api call " + url.pathname + "\n"); process.exit(2); }
} else if (args[0] === "run" && args[1] === "download") {
  const run = runs.find((r) => String(r.id) === args[2]);
  const dir = args[args.indexOf("-D") + 1];
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "junit.xml"), "<testsuites/>\n");
  fs.writeFileSync(path.join(dir, "selection.txt"), (run.selection ?? "(whole suite)") + "\n");
} else { process.stderr.write("fake gh: unknown call " + args.join(" ") + "\n"); process.exit(2); }
`;

function fakeGh(runs: Run[]): string {
  const dir = scratch();
  writeFileSync(join(dir, "gh"), FAKE_GH);
  chmodSync(join(dir, "gh"), 0o755);
  writeFileSync(join(dir, "runs.json"), JSON.stringify(runs));
  return dir;
}

function env(bin: string, extra: Record<string, string> = {}) {
  return {
    ...process.env,
    PATH: `${bin}:${process.env["PATH"] ?? ""}`,
    FAKE_GH_FIXTURE: join(bin, "runs.json"),
    GITHUB_REPOSITORY: "o/r",
    GH_TOKEN: "unused",
    ...extra,
  };
}

function baseline(runs: Run[], extra: Record<string, string> = {}) {
  const bin = fakeGh(runs);
  const dir = join(scratch(), "baseline");
  const result = spawnSync("bash", [join(root, "ci/legacy-baseline.sh"), dir], { encoding: "utf8", env: env(bin, extra) });
  const note = existsSync(join(dir, "note.txt")) ? readFileSync(join(dir, "note.txt"), "utf8").trim() : "";
  return { ...result, note };
}

function baselineSha(runs: Run[]) {
  const bin = fakeGh(runs);
  return spawnSync("bash", [join(root, "ci/legacy-baseline.sh"), "--sha"], { encoding: "utf8", env: env(bin) });
}

describe("legacy-baseline", () => {
  test("a passing whole-suite legacy job of a push run on main is the baseline, as a scheduled one is", () => {
    const r = baseline([
      { id: 10, sha: "a".repeat(40), event: "schedule", legacy: "success" },
      { id: 11, sha: "b".repeat(40), event: "push", legacy: "success" },
    ]);
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
    expect(r.note).toBe("run 11 at bbbbbbb");
  });
  test("a run of the manual trigger counts too", () => {
    const r = baseline([
      { id: 10, sha: "a".repeat(40), event: "schedule", legacy: "success" },
      { id: 12, sha: "c".repeat(40), event: "workflow_dispatch", legacy: "success" },
    ]);
    expect(r.note).toBe("run 12 at ccccccc");
  });
  test("a pull request's run never counts, even when it ran the whole suite", () => {
    const r = baseline([
      { id: 10, sha: "a".repeat(40), event: "schedule", legacy: "success" },
      // A fork's pull request from its own main carries head_branch "main": only the event keeps it out.
      { id: 13, sha: "d".repeat(40), event: "pull_request", branch: "main", legacy: "success" },
    ]);
    expect(r.note).toBe("run 10 at aaaaaaa");
  });
  test("a run whose legacy job failed or was skipped is passed over", () => {
    const r = baseline([
      { id: 10, sha: "a".repeat(40), event: "schedule", legacy: "success" },
      { id: 14, sha: "e".repeat(40), event: "push", legacy: "failure" },
      { id: 15, sha: "f".repeat(40), event: "push", legacy: "skipped" },
      { id: 16, sha: "1".repeat(40), event: "push" },
    ]);
    expect(r.note).toBe("run 10 at aaaaaaa");
  });
  test("a report that is not of the whole suite fails, rather than serve as the baseline", () => {
    const r = baseline([{ id: 17, sha: "2".repeat(40), event: "push", legacy: "success", selection: "specs/a.spec.ts" }]);
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("not the whole suite");
  });
  test("no passing run leaves the directory empty and says so", () => {
    const r = baseline([{ id: 14, sha: "e".repeat(40), event: "push", legacy: "failure" }]);
    expect(r.status).toBe(0);
    expect(r.note).toBe("");
    expect(r.stdout).toContain("no whole-suite legacy run on main has passed yet");
  });
  test("a failing gh call fails the script", () => {
    const r = baseline([{ id: 10, sha: "a".repeat(40), event: "schedule", legacy: "success" }], { FAKE_GH_FAIL: "1" });
    expect(r.status).not.toBe(0);
  });
  test("--sha prints the baseline's commit only, and nothing when there is none", () => {
    const one = baselineSha([{ id: 11, sha: "b".repeat(40), event: "push", legacy: "success" }]);
    expect(one.status).toBe(0);
    expect(one.stdout).toBe("b".repeat(40) + "\n");
    const none = baselineSha([]);
    expect(none.status).toBe(0);
    expect(none.stdout).toBe("");
  });
});

describe("plan", () => {
  function git(dir: string, ...args: string[]) {
    return execFileSync("git", ["-c", "user.name=fixture", "-c", "user.email=fixture@example.com", ...args], {
      cwd: dir,
      encoding: "utf8",
    }).trim();
  }
  function write(dir: string, files: Record<string, string>) {
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), text);
    }
  }
  /** A repository at its first commit (`base`), then a commit changing `change` (`head`). */
  function repo(change: Record<string, string>) {
    const dir = scratch();
    write(dir, {
      "e2e/playwright.config.ts": "export default {};\n",
      "e2e/drivers/one.ts": "export const one = 1;\n",
      "e2e/specs/a.spec.ts": 'import { one } from "../drivers/one.ts";\nconsole.log(one);\n',
      "web/server/index.ts": "export {};\n",
    });
    git(dir, "init", "-q", "-b", "main");
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "base");
    const base = git(dir, "rev-parse", "HEAD");
    write(dir, change);
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "change");
    return { dir, base, head: git(dir, "rev-parse", "HEAD") };
  }
  function plan(
    dir: string,
    head: string,
    event: string,
    runs: Run[],
    extra: Record<string, string> = {},
  ): { status: number | null; out: Record<string, string>; text: string } {
    const bin = fakeGh(runs);
    const output = join(scratch(), "output");
    writeFileSync(output, "");
    const result = spawnSync("bash", [join(root, "ci/plan.sh")], {
      cwd: dir,
      encoding: "utf8",
      env: env(bin, {
        EVENT: event,
        GITHUB_SHA: head,
        GITHUB_REF: "refs/heads/main",
        GITHUB_OUTPUT: output,
        BASE: "",
        FULL: "false",
        ...extra,
      }),
    });
    const out = Object.fromEntries(
      readFileSync(output, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
    );
    return { status: result.status, out, text: result.stdout + result.stderr };
  }

  test("a push to main that changed a spec since the baseline runs the whole legacy suite", () => {
    const { dir, base, head } = repo({ "e2e/drivers/one.ts": "export const one = 2;\n" });
    const r = plan(dir, head, "push", [{ id: 1, sha: base, event: "schedule", legacy: "success" }]);
    expect(r.text).not.toContain("fake gh: unknown");
    expect(r.status).toBe(0);
    expect(r.out).toEqual({ run: "true", legacy: "true", specs: "" });
  });
  test("a push to main that changed no spec since the baseline runs no legacy job", () => {
    const { dir, base, head } = repo({ "web/server/index.ts": "export const x = 1;\n" });
    const r = plan(dir, head, "push", [{ id: 1, sha: base, event: "push", legacy: "success" }]);
    expect(r.status).toBe(0);
    expect(r.out).toEqual({ run: "true", legacy: "false", specs: "" });
  });
  test("a push to main with no baseline yet runs the whole legacy suite", () => {
    const { dir, head } = repo({ "web/server/index.ts": "export const x = 1;\n" });
    const r = plan(dir, head, "push", []);
    expect(r.out).toEqual({ run: "true", legacy: "true", specs: "" });
  });
  test("the manual trigger runs the whole legacy suite on main, and nothing elsewhere", () => {
    const { dir, base, head } = repo({ "web/server/index.ts": "export const x = 1;\n" });
    const r = plan(dir, head, "workflow_dispatch", [{ id: 1, sha: head, event: "push", legacy: "success" }]);
    expect(r.out).toEqual({ run: "true", legacy: "true", specs: "" });
    expect(base).not.toBe(head);
    const elsewhere = plan(dir, head, "workflow_dispatch", [], { GITHUB_REF: "refs/heads/feature" });
    expect(elsewhere.status).toBe(0);
    expect(elsewhere.out).toEqual({ run: "false", legacy: "false", specs: "" });
  });
  test("a push whose baseline commit is not an ancestor of it runs the whole legacy suite", () => {
    // The baseline is a side commit that changed a spec; the head, on another line, changed only web/.
    const { dir, base } = repo({ "e2e/drivers/one.ts": "export const one = 2;\n" });
    const side = git(dir, "rev-parse", "HEAD");
    git(dir, "checkout", "-q", base);
    writeFileSync(join(dir, "web/server/index.ts"), "export const y = 1;\n");
    git(dir, "commit", "-qam", "other line");
    const head = git(dir, "rev-parse", "HEAD");
    const r = plan(dir, head, "push", [{ id: 1, sha: side, event: "push", legacy: "success" }]);
    expect(r.status).toBe(0);
    expect(r.out).toEqual({ run: "true", legacy: "true", specs: "" });
  });
  test("the schedule does nothing when the baseline, whatever started it, is the head; else the whole suite", () => {
    const { dir, base, head } = repo({ "web/server/index.ts": "export const x = 1;\n" });
    expect(plan(dir, head, "schedule", [{ id: 1, sha: head, event: "push", legacy: "success" }]).out).toEqual({
      run: "false",
      legacy: "false",
      specs: "",
    });
    expect(plan(dir, head, "schedule", [{ id: 1, sha: base, event: "push", legacy: "success" }]).out).toEqual({
      run: "true",
      legacy: "true",
      specs: "",
    });
  });
  test("a pull request selects the spec files it changed, or the whole suite with parity-full", () => {
    const { dir, base, head } = repo({ "e2e/drivers/one.ts": "export const one = 2;\n" });
    expect(plan(dir, head, "pull_request", [], { BASE: base }).out).toEqual({
      run: "true",
      legacy: "true",
      specs: "specs/a.spec.ts",
    });
    expect(plan(dir, head, "pull_request", [], { BASE: base, FULL: "true" }).out).toEqual({
      run: "true",
      legacy: "true",
      specs: "",
    });
    const other = repo({ "web/server/index.ts": "export const x = 1;\n" });
    expect(plan(other.dir, other.head, "pull_request", [], { BASE: other.base }).out).toEqual({
      run: "true",
      legacy: "false",
      specs: "",
    });
  });
  test("a failing gh call fails the plan, never reads as no legacy job", () => {
    const { dir, base, head } = repo({ "e2e/drivers/one.ts": "export const one = 2;\n" });
    const r = plan(dir, head, "push", [{ id: 1, sha: base, event: "push", legacy: "success" }], { FAKE_GH_FAIL: "1" });
    expect(r.status).not.toBe(0);
  });
});

describe("the workflow", () => {
  const workflow = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
  test("has the manual trigger, and its plan step is ci/plan.sh", () => {
    expect(workflow).toMatch(/^ {2}workflow_dispatch:/m);
    expect(workflow).toMatch(/^ {8}run: ci\/plan\.sh$/m);
  });
});

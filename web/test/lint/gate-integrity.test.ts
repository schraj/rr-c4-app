// Two gates on who changes and approves the gates: ci/fetch-approvals.py, which fetches each exception's approval
// for the comparison (ci/compare.py's own tests hold what it does with them, in pipeline-scripts.test.ts), and the
// repository check gate-isolation (scripts/checks/gate-isolation.ts), which refuses a gate change mixed with
// anything else.
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";
import { check, problems } from "../../../scripts/checks/gate-isolation.ts";
import { CHECKS } from "../../../scripts/checks/run-all.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});
function scratch(): string {
  const dir = mkdtempSync(join(tmpdir(), "rr-c4-gate-integrity-"));
  made.push(dir);
  return dir;
}

describe("fetch-approvals", () => {
  /** Runs the fetcher with a fake `gh` that answers each API path from `answers` and fails on any other. */
  function fetchApprovals(exceptions: string, answers: Record<string, object>) {
    const dir = scratch();
    mkdirSync(join(dir, "bin"));
    writeFileSync(join(dir, "answers.json"), JSON.stringify(answers));
    writeFileSync(
      join(dir, "bin", "gh"),
      [
        "#!/usr/bin/env node",
        'const answers = JSON.parse(require("fs").readFileSync(process.env.ANSWERS, "utf8"));',
        "const path = process.argv[3];",
        "if (process.argv[2] !== 'api' || !(path in answers)) { console.error('gh: Not Found (HTTP 404)'); process.exit(1); }",
        "console.log(JSON.stringify(answers[path]));",
        "",
      ].join("\n"),
    );
    chmodSync(join(dir, "bin", "gh"), 0o755);
    writeFileSync(join(dir, "exceptions.yaml"), exceptions);
    const result = spawnSync(
      "uv",
      ["run", "--quiet", join(root, "ci/fetch-approvals.py"), "--exceptions", join(dir, "exceptions.yaml"),
        "--repository", "example/repo", "--out", join(dir, "out", "approvals.json")],
      { encoding: "utf8", env: { ...process.env, PATH: `${join(dir, "bin")}:${process.env["PATH"]}`, ANSWERS: join(dir, "answers.json") } },
    );
    expect(result.status, result.stderr).toBe(0);
    return JSON.parse(readFileSync(join(dir, "out", "approvals.json"), "utf8")) as Record<string, Record<string, unknown>>;
  }
  const entry = (approvedBy: string) =>
    `  - title: "t"\n    target: new\n    kind: one-side-only\n    difference: D-02\n    reason: "r"\n    approved_by: ${JSON.stringify(approvedBy)}\n`;

  test("a comment and a review are fetched with their author and text; an unknown one is recorded as not found", () => {
    const comment = "https://github.com/example/repo/pull/7#issuecomment-11";
    const review = "https://github.com/example/repo/pull/7#pullrequestreview-22";
    const invented = "https://github.com/example/repo/pull/7#issuecomment-99";
    const found = fetchApprovals(`exceptions:\n${entry(`the reviewer, ${comment}; ${review}`)}${entry(invented)}`, {
      "repos/example/repo/issues/comments/11": { html_url: comment, user: { login: "reviewer[bot]" }, body: "approved D-02" },
      "repos/example/repo/pulls/7/reviews/22": { html_url: review, user: { login: "reviewer[bot]" }, body: "ok" },
    });
    expect(found[comment]).toEqual({ found: true, login: "reviewer[bot]", body: "approved D-02" });
    expect(found[review]).toEqual({ found: true, login: "reviewer[bot]", body: "ok" });
    expect(found[invented]?.["found"]).toBe(false);
    expect(String(found[invented]?.["error"])).toContain("Not Found");
  });

  test("a comment id that belongs to another pull request, and a link outside the repository, are not found", () => {
    const moved = "https://github.com/example/repo/pull/7#issuecomment-11";
    const elsewhere = "https://github.com/someone/else/pull/1#issuecomment-5";
    const found = fetchApprovals(`exceptions:\n${entry(moved)}${entry(elsewhere)}`, {
      "repos/example/repo/issues/comments/11": {
        html_url: "https://github.com/example/repo/pull/8#issuecomment-11",
        user: { login: "reviewer[bot]" },
        body: "approved D-02",
      },
    });
    expect(found[moved]?.["found"]).toBe(false);
    expect(found[elsewhere]).toEqual({ found: false, error: "outside example/repo" });
  });
});

describe("the wiring", () => {
  test("gate-isolation is one of the repository checks lint runs, with the base", () => {
    expect(CHECKS.map(([name]) => name)).toContain("gate-isolation");
    const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
    expect(ci).toMatch(/BASE_REF: \$\{\{ github\.event\.pull_request\.base\.sha \|\| github\.event\.before \|\| 'HEAD~1' \}\}\n\s+run: node scripts\/checks\/run-all\.ts/);
  });

  test("the compare job fetches the approvals and the comparison checks them", () => {
    const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
    const job = /\n {2}compare:\n([\s\S]*?)(?=\n {2}[\w-]+:\n|$)/.exec(ci)?.[1] ?? "";
    expect(job).toContain(
      'run: uv run --quiet ci/fetch-approvals.py --exceptions e2e/parity-exceptions.yaml --repository "$GITHUB_REPOSITORY" --out reports/approvals.json',
    );
    expect(job).toMatch(/GH_TOKEN: "\$\{\{ github\.token \}\}"/);
    expect(job).toMatch(/APPROVERS: \$\{\{ vars\.REVIEWER_LOGINS \|\| vars\.AGENT_LOGINS \}\}/);
    expect(job).toContain('--approvals reports/approvals.json --approvers "$APPROVERS"');
    expect(job).toContain('--repository "$GITHUB_REPOSITORY"');
  });
});

describe("gate-isolation", () => {
  test("a gate changed alone, or with documents, the gates' tests and the exceptions file, passes", () => {
    expect(problems([".github/workflows/ci.yml", "ci/compare.py", "docs/system-design.md", "web/test/lint/x.test.ts"])).toEqual([]);
    expect(problems(["ci/compare.py", "e2e/parity-exceptions.yaml"])).toEqual([]);
    expect(problems(["web/server/app.ts", "e2e/specs/accounts.spec.ts", "eslint.config.js"])).toEqual([]);
  });

  test("a gate changed with application code or a spec fails, naming each other file", () => {
    for (const gate of [".github/workflows/ci.yml", "ci/compare.py", "scripts/merge-check.sh", "scripts/checks/run-all.ts",
      "scripts/trace.ts", "e2e/lint/spec-lint.ts", ".agentic/VERSION", ".gitleaks.toml"]) {
      const found = problems([gate, "web/server/app.ts", "e2e/specs/accounts.spec.ts", "e2e/parity-exceptions.yaml"]);
      expect(found, gate).toHaveLength(2);
      expect(found[0], gate).toContain("web/server/app.ts: changed with a gate");
    }
  });

  test("the check reads the commits since the base and the uncommitted changes", () => {
    const dir = scratch();
    const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, stdio: "pipe" });
    const put = (file: string) => {
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), `${file} ${Math.random()}\n`);
    };
    git("init", "-q", "-b", "main");
    git("config", "user.email", "t@example.com");
    git("config", "user.name", "t");
    put("web/server/app.ts");
    git("add", "-A");
    git("commit", "-qm", "base");
    put("ci/compare.py");
    git("add", "-A");
    git("commit", "-qm", "gate");
    expect(check(dir, "main~1")).toEqual([]);
    put("web/server/app.ts");
    expect(check(dir, "main~1")).toEqual([
      "web/server/app.ts: changed with a gate (ci/compare.py); a gate change changes nothing else",
    ]);
  });
});

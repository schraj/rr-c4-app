// The repository check workflow-failures (scripts/checks/workflow-failures.ts) on small workflows: no step or job
// may let a failure pass, apart from the steps and lines it allows by name, however the YAML is written.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";
import { CHECKS } from "../../../scripts/checks/run-all.ts";
import { check } from "../../../scripts/checks/workflow-failures.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A git repository holding one workflow, .github/workflows/ci.yml; the check's findings on it. */
function workflow(text: string): string[] {
  const dir = mkdtempSync(join(tmpdir(), "rr-c4-workflow-"));
  made.push(dir);
  mkdirSync(join(dir, ".github/workflows"), { recursive: true });
  writeFileSync(join(dir, ".github/workflows/ci.yml"), text);
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: dir });
  return check(dir);
}

/** A workflow whose one job runs `steps` (YAML, indented six spaces) after a checkout. */
const job = (steps: string, jobLevel = "") =>
  [
    "name: ci",
    "on: [push]",
    "jobs:",
    "  server:",
    "    runs-on: ubuntu-latest",
    jobLevel,
    "    steps:",
    "      - uses: actions/checkout@v4",
    steps,
    "",
  ]
    .filter((line) => line !== "")
    .join("\n");

/** A named step, with `keys` before its script, given as lines. */
const step = (lines: string[], keys: string[] = []) =>
  ["      - name: A step", ...keys.map((k) => `        ${k}`), "        run: |", ...lines.map((l) => `          ${l}`)].join(
    "\n",
  );

describe("workflow-failures", () => {
  test("check workflow-failures passes the repository's workflows", () => {
    expect(check(root)).toEqual([]);
  });

  test("check workflow-failures is one of the repository checks lint runs", () => {
    expect(CHECKS.map(([name]) => name)).toContain("workflow-failures");
  });

  test("check workflow-failures refuses continue-on-error on a step, written any way, and on a job", () => {
    expect(workflow(job(step(["npx vitest run"], ["continue-on-error: true"])))).toEqual([
      '.github/workflows/ci.yml:8: continue-on-error in step "A step", which is not one allowed to continue',
    ]);
    expect(workflow(job(step(["npx vitest run"], ['"continue-on-error": ${{ true }}'])))).toHaveLength(1);
    expect(workflow(job("      - { run: npx vitest run, continue-on-error: true }"))).toHaveLength(1);
    expect(workflow(job(step(["npx vitest run"]), "    continue-on-error: true"))).toEqual([
      ".github/workflows/ci.yml:5: continue-on-error on job server lets a whole job fail unseen",
    ]);
  });

  test("check workflow-failures refuses every shell form that can hide a failure, on a line it does not list", () => {
    for (const lines of [
      ["npx vitest run || true"],
      ["uv run ci/compare.py --summary s.md || :"],
      ["npx eslint . || (true)"],
      ["npx vitest run || echo failed"],
      ["npx playwright test | tee out.txt"],
      ["npx vitest run || ! false"],
      ["set +e", "npx playwright test"],
      ["set +o errexit", "npx playwright test"],
      ["shopt -uo errexit", "npx vitest run"],
      ["shopt -ou errexit", "npx vitest run"],
      ["npx playwright test", "exit 0"],
      ["npx playwright test", "exit $((0))"],
      ["npx playwright test", "exit"],
      ["bash -c 'npx vitest run; true'"],
      ["bash -xc 'npx vitest run; true'"],
      ["bash --norc -c 'npx vitest run; true'"],
      ["sh -c 'npx vitest run; true'"],
      ["node -e 'require(\"child_process\").spawnSync(\"npx\", [\"vitest\", \"run\"])'"],
      ["python3 -c 'import subprocess; subprocess.run([\"npx\", \"vitest\", \"run\"])'"],
      ["npx vitest run ${{ '||' }} true"],
      ["npx vitest run ${{ fromJSON('\"\\u007c\\u007c\"') }} true"],
      ["npx vitest run ${{ format('{0}{0} true', '|') }}"],
      ["/bin/bash -c 'npx vitest run; true'"],
      ["/usr/bin/env node -e 'process.exit(0)'"],
      ["bash <<< 'npx vitest run; true'"],
      ["bash <<'EOF'", "npx vitest run; true", "EOF"],
      ["npx -c 'vitest run; true'"],
      ["npm exec -c 'vitest run; true'"],
    ]) {
      expect(workflow(job(step(lines))).length, lines.join("; ")).toBeGreaterThan(0);
    }
  });

  test("check workflow-failures refuses a shell other than bash, wherever it is set", () => {
    expect(workflow(job(step(["npx vitest run"], ["shell: bash {0}"])))).toHaveLength(1);
    expect(workflow(job(step(["npx vitest run"], ["shell: sh"])))).toHaveLength(1);
    expect(workflow(job(step(["npx vitest run"]), "    defaults: { run: { shell: sh } }"))).toHaveLength(1);
    expect(workflow(`defaults:\n  run:\n    shell: "bash {0}"\n${job(step(["npx vitest run"]))}`)).toHaveLength(1);
  });

  test("check workflow-failures refuses a condition on any step it does not name, however the step or its command is written", () => {
    for (const run of [
      "uv run --quiet ci/compare.py --new n.xml",
      "uv run --quiet ci/comp''are.py --new n.xml",
      "uv run --quiet ci/comp\\\n            are.py --new n.xml",
      "npm ci",
    ]) {
      expect(workflow(job(step([run], ["if: ${{ false }}"]))), run).toEqual([
        expect.stringMatching(/an if: on step "A step", which is not a step allowed to be skipped/),
      ]);
      for (const widening of ["${{ !cancelled() }}", "${{ always() }}"])
        expect(workflow(job(step([run], [`if: ${widening}`]))), widening).toEqual([]);
    }
    const gate = "node ci/tests-ran.ts reports";
    for (const written of [
      job(step([gate], ['"if": false'])),
      job(`      - { name: A step, if: false, run: ${gate} }`),
      job(`      -\n        { name: A step, if: false, run: "${gate}" }`),
      job(`      - name: A step\n        ? if\n        : false\n        run: ${gate}`),
      [
        "name: ci",
        "on: [push]",
        "jobs:",
        "  server:",
        "    runs-on: ubuntu-latest",
        `    steps: [{ name: A step, if: false, run: "${gate}" }]`,
        "",
      ].join("\n"),
    ]) {
      expect(workflow(written), written).toEqual([expect.stringMatching(/an if: on step "A step", which is not a step allowed/)]);
    }
  });

  test("check workflow-failures allows a named step only its own condition", () => {
    const named = (condition: string) =>
      workflow(
        [
          "name: ci",
          "on: [push]",
          "jobs:",
          "  e2e-legacy:",
          "    runs-on: windows-2022",
          "    steps:",
          "      - name: Legacy environment (second try)",
          `        if: ${condition}`,
          "        uses: schraj/recruitments-legacy-env@v2",
          "",
        ].join("\n"),
      );
    expect(named("${{ steps.legacy1.outcome != 'success' }}")).toEqual([]);
    expect(named("${{ false }}")).toEqual([expect.stringMatching(/may be skipped only on/)]);
  });

  test("check workflow-failures fails a workflow it cannot read, one key given twice, and a merge key", () => {
    expect(workflow("jobs:\n  server: [unclosed\n")).toEqual([expect.stringMatching(/not readable as YAML/)]);
    expect(
      workflow(job(step(["node ci/tests-ran.ts reports"], ["if: ${{ false }}", "if: ${{ always() }}"]))),
    ).toEqual([expect.stringMatching(/not readable as YAML/)]);
    expect(
      workflow(
        `x-defaults: &skip\n  if: \${{ false }}\n${job(`      - name: A step\n        <<: *skip\n        run: node ci/tests-ran.ts reports`)}`,
      ).length,
    ).toBeGreaterThan(0);
  });

  test("check workflow-failures allows the named steps and lines, false, and the words in a comment", () => {
    const allowed = workflow(
      job(
        [
          "      - name: Legacy environment (first try)",
          "        id: legacy1",
          "        continue-on-error: true",
          "        uses: schraj/recruitments-legacy-env@v2",
          "      - uses: actions/download-artifact@v4",
          "        continue-on-error: true",
          "        with: { name: legacy-report, path: reports/legacy }",
          "      - name: Tests",
          "        continue-on-error: false",
          "        # continue-on-error: true would hide a failure; || true too",
          "        run: npx vitest run",
          "      - run: choco uninstall nuget.commandline -y --no-progress || true",
        ].join("\n"),
      ),
    );
    expect(allowed).toEqual([]);
    // The allowance is for the named artifact only.
    const other = workflow(
      job(
        [
          "      - uses: actions/download-artifact@v4",
          "        continue-on-error: true",
          "        with: { name: junit-server, path: reports }",
        ].join("\n"),
      ),
    );
    expect(other).toHaveLength(1);
  });

  test("the tests-ran job checks out the whole history and runs the removal check against the base", () => {
    const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
    const job = /\n {2}tests-ran:\n([\s\S]*?)(?=\n {2}[\w-]+:\n|$)/.exec(ci)?.[1] ?? "";
    expect(job).toMatch(/uses: actions\/checkout@v4\n\s+with: \{ fetch-depth: 0 \}/);
    expect(job).toMatch(/BASE: \$\{\{ github\.event\.pull_request\.base\.sha \|\| github\.event\.before \|\| 'HEAD~1' \}\}/);
    expect(job).toMatch(/run: node ci\/tests-ran\.ts reports --base "\$BASE"\n/);
  });
});

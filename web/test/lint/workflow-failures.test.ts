// The repository check workflow-failures (scripts/checks/workflow-failures.ts) on small workflows: no step or job
// may let a failure pass, apart from the steps and lines it allows by name.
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

/** A git repository holding one workflow, .github/workflows/ci.yml. */
function workflow(text: string): string[] {
  const dir = mkdtempSync(join(tmpdir(), "rr-c4-workflow-"));
  made.push(dir);
  mkdirSync(join(dir, ".github/workflows"), { recursive: true });
  writeFileSync(join(dir, ".github/workflows/ci.yml"), text);
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: dir });
  return check(dir);
}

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

describe("workflow-failures", () => {
  test("check workflow-failures passes the repository's workflows", () => {
    expect(check(root)).toEqual([]);
  });

  test("check workflow-failures refuses continue-on-error on a test step, and at a job's level", () => {
    const step = workflow(
      job(
        [
          "      - name: Unit and integration tests",
          "        continue-on-error: true",
          "        run: npx vitest run --project unit",
        ].join("\n"),
      ),
    );
    expect(step).toEqual([
      '.github/workflows/ci.yml:9: continue-on-error in step "Unit and integration tests", which is not one allowed to continue',
    ]);
    const unnamed = workflow(job(["      - run: npx vitest run", "        continue-on-error: ${{ true }}"].join("\n")));
    expect(unnamed).toHaveLength(1);
    const jobLevel = workflow(job("      - run: npx vitest run", "    continue-on-error: true"));
    expect(jobLevel).toEqual([
      ".github/workflows/ci.yml:6: continue-on-error outside a step lets a whole job fail unseen",
    ]);
  });

  test("check workflow-failures refuses every shell form that can hide a failure, on a line it does not list", () => {
    for (const command of [
      "run: npx vitest run || true",
      "run: uv run ci/compare.py --summary s.md || :",
      "run: npx eslint . || (true)",
      "run: npx vitest run || echo failed",
      "run: npx playwright test | tee out.txt",
      "run: npx vitest run || ! false",
      "run: |\n          set +e\n          npx playwright test",
      "run: |\n          set +o errexit\n          npx playwright test",
      "run: |\n          npx playwright test\n          exit 0",
      "run: |\n          npx playwright test\n          exit $((0))",
      "run: |\n          npx playwright test\n          exit",
      "shell: bash {0}\n        run: npx vitest run",
      "shell: sh\n        run: npx vitest run",
      "run: npx vitest run ${{ '||' }} true",
      "run: |\n          shopt -uo errexit\n          npx vitest run",
      "run: bash -c 'npx vitest run; true'",
    ]) {
      const found = workflow(job(`      - name: A step\n        ${command}`));
      expect(found, command).toHaveLength(1);
    }
  });

  test("check workflow-failures refuses a condition on a gate step, and allows one that only widens it", () => {
    for (const [run, gate] of [
      ["uv run --quiet ci/compare.py --new n.xml", true],
      ["node ci/tests-ran.ts reports", true],
      ["node scripts/checks/run-all.ts", true],
      ["npx playwright test --project new", true],
      ["npm ci", false],
    ] as const) {
      const off = workflow(job(`      - name: A step\n        if: \${{ false }}\n        run: ${run}`));
      expect(off, run).toHaveLength(gate ? 1 : 0);
      if (gate) expect(off[0]).toMatch(/an if: on step "A step", which runs a gate/);
      for (const widening of ["${{ !cancelled() }}", "${{ always() }}"])
        expect(workflow(job(`      - name: A step\n        if: ${widening}\n        run: ${run}`)), widening).toEqual([]);
    }
  });

  test("check workflow-failures refuses a quoted key and a one-line step, which would hide an if: on a gate", () => {
    expect(workflow(job(`      - name: A step\n        "if": false\n        run: node ci/tests-ran.ts reports`))).toHaveLength(1);
    expect(workflow(job(`      - { name: A step, if: false, run: node ci/tests-ran.ts reports }`)).length).toBeGreaterThan(0);
  });

  test("the tests-ran job checks out the whole history and runs the removal check against the base", () => {
    const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
    const job = /\n  tests-ran:\n([\s\S]*?)(?=\n  [\w-]+:\n|$)/.exec(ci)?.[1] ?? "";
    expect(job).toMatch(/uses: actions\/checkout@v4\n\s+with: \{ fetch-depth: 0 \}/);
    expect(job).toMatch(/BASE: \$\{\{ github\.event\.pull_request\.base\.sha \|\| github\.event\.before \|\| 'HEAD~1' \}\}/);
    expect(job).toMatch(/run: node ci\/tests-ran\.ts reports --base "\$BASE"\n/);
  });

  test("check workflow-failures is one of the repository checks lint runs", () => {
    expect(CHECKS.map(([name]) => name)).toContain("workflow-failures");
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
});

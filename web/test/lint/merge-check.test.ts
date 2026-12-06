// scripts/merge-check.sh, the merge rule, run against a stand-in for `gh` that answers from a fixture: what it
// reads of a pull request's runs and of main's scheduled runs, and what it decides.
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

interface Fixture {
  head: string;
  labels: string[];
  /** The pull request's runs on its head, newest first. */
  prRuns: string[];
  /** Each run's jobs, as "name=status/conclusion". */
  jobs: Record<string, string[]>;
  /** main's completed runs, newest first: [id, conclusion, event]; the event is "schedule" when not given. */
  scheduled: ([string, string] | [string, string, string])[];
  /** The conclusion of the legacy job's "Legacy environment (second try)" step, by run. */
  secondTry: Record<string, string>;
}

// A stand-in for gh: it recognises the calls merge-check.sh makes and prints what each --jq would print.
const FAKE_GH = String.raw`#!/usr/bin/env node
const fixture = JSON.parse(require("node:fs").readFileSync(process.env.FAKE_GH_FIXTURE, "utf8"));
const args = process.argv.slice(2);
const out = (lines) => process.stdout.write(lines.map((line) => line + "\n").join(""));
if (args[0] === "pr" && args.includes("headRefOid")) out([fixture.head]);
else if (args[0] === "pr" && args.includes("labels")) out([fixture.labels.join(",")]);
else if (args[0] === "run" && args[1] === "list") out(fixture.prRuns);
else if (args[0] === "api") {
  const path = args.find((arg) => arg.startsWith("repos/"));
  const run = /actions\/runs\/(\d+)\/jobs/.exec(path);
  if (path.includes("workflows/ci.yml/runs")) {
    // main's runs, filtered by the query's event as GitHub filters it, then given to the script's own --jq.
    const event = new URL("https://x/" + path).searchParams.get("event");
    const runs = fixture.scheduled
      .map(([id, conclusion, e]) => ({ id: Number(id), conclusion, event: e ?? "schedule", status: "completed", head_branch: "main" }))
      .filter((run) => !event || run.event === event);
    const filter = args[args.indexOf("--jq") + 1];
    const text = require("node:child_process").execFileSync("jq", ["-r", filter], {
      input: JSON.stringify({ total_count: runs.length, workflow_runs: runs }),
      encoding: "utf8",
    });
    process.stdout.write(text);
  }
  else if (run && args.join(" ").includes("second try")) out(fixture.secondTry[run[1]] ? [fixture.secondTry[run[1]]] : []);
  else if (run) out(fixture.jobs[run[1]] ?? []);
  else { process.stderr.write("fake gh: unknown api call " + path + "\n"); process.exit(2); }
} else { process.stderr.write("fake gh: unknown call " + args.join(" ") + "\n"); process.exit(2); }
`;

function mergeCheck(fixture: Fixture) {
  const dir = mkdtempSync(join(tmpdir(), "rr-c4-merge-check-"));
  made.push(dir);
  writeFileSync(join(dir, "gh"), FAKE_GH);
  chmodSync(join(dir, "gh"), 0o755);
  writeFileSync(join(dir, "fixture.json"), JSON.stringify(fixture));
  return spawnSync("bash", [join(root, "scripts/merge-check.sh"), "1"], {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${dir}:${process.env["PATH"] ?? ""}`,
      FAKE_GH_FIXTURE: join(dir, "fixture.json"),
      GITHUB_REPOSITORY: "o/r",
    },
  });
}

const GREEN_PR = [
  "plan=completed/success",
  "server=completed/success",
  "client=completed/success",
  "lint=completed/success",
  "e2e-new=completed/success",
  "e2e-legacy=completed/skipped",
  "tests-ran=completed/success",
  "compare=completed/success",
  "evidence-gate=completed/success",
];
const pr = (
  scheduled: Fixture["scheduled"],
  jobs: Record<string, string[]> = {},
  secondTry: Record<string, string> = {},
): Fixture => ({
  head: "abcdef0123456789",
  labels: [],
  prRuns: ["100"],
  jobs: { "100": GREEN_PR, ...jobs },
  scheduled,
  secondTry,
});
const NEW_SIDE_GREEN = [
  "plan=completed/success",
  "server=completed/success",
  "client=completed/success",
  "lint=completed/success",
  "e2e-new=completed/success",
];

describe("merge-check", () => {
  test("a green pull request with no scheduled run yet is mergeable", () => {
    const result = mergeCheck(pr([]));
    expect(result.stdout).toContain("mergeable (run 100");
    expect(result.status).toBe(0);
  });

  test("a scheduled run whose legacy environment failed twice, with the new side green, is passed over", () => {
    const result = mergeCheck(
      pr(
        [
          ["201", "failure"],
          ["200", "success"],
        ],
        {
          "201": [
            ...NEW_SIDE_GREEN,
            "e2e-legacy=completed/failure",
            "compare=completed/skipped",
            "evidence-gate=completed/skipped",
          ],
          "200": [...NEW_SIDE_GREEN, "e2e-legacy=completed/success", "compare=completed/success"],
        },
        { "201": "failure" },
      ),
    );
    expect(result.stdout).toContain("mergeable");
    expect(result.status).toBe(0);
  });

  test("a scheduled run whose legacy environment failed twice but whose e2e-new failed is red, and blocks the merge", () => {
    const result = mergeCheck(
      pr(
        [
          ["201", "failure"],
          ["200", "success"],
        ],
        {
          "201": [
            ...NEW_SIDE_GREEN.filter((job) => !job.startsWith("e2e-new")),
            "e2e-new=completed/failure",
            "e2e-legacy=completed/failure",
            "compare=completed/skipped",
          ],
          "200": [...NEW_SIDE_GREEN, "e2e-legacy=completed/success", "compare=completed/success"],
        },
        { "201": "failure" },
      ),
    );
    expect(result.stdout).toContain("main's last scheduled run (201) is red (failure)");
    expect(result.status).toBe(1);
  });

  // In a real infrastructure failure, compare still runs (it runs unless the run was cancelled) and fails, and
  // evidence-gate is skipped (it runs on pull requests only).
  const INFRA_RUN = [
    ...NEW_SIDE_GREEN,
    "e2e-legacy=completed/failure",
    "compare=completed/failure",
    "evidence-gate=completed/skipped",
  ];
  const OLDER_GREEN = [...NEW_SIDE_GREEN, "e2e-legacy=completed/success", "compare=completed/success"];

  test("an infrastructure failure as it happens, compare failed and evidence-gate skipped, is passed over", () => {
    const result = mergeCheck(
      pr(
        [
          ["201", "failure"],
          ["200", "success"],
        ],
        { "201": INFRA_RUN, "200": OLDER_GREEN },
        { "201": "failure" },
      ),
    );
    expect(result.stdout).toContain("mergeable");
    expect(result.status).toBe(0);
  });

  test("a second try killed at its limit (the step cancelled, the run failed), with the new side green, is passed over", () => {
    const result = mergeCheck(
      pr(
        [
          ["201", "failure"],
          ["200", "success"],
        ],
        { "201": INFRA_RUN, "200": OLDER_GREEN },
        { "201": "cancelled" },
      ),
    );
    expect(result.stdout).toContain("mergeable");
    expect(result.status).toBe(0);
  });

  test("an infrastructure failure whose lint job was cancelled is red", () => {
    const result = mergeCheck(
      pr(
        [
          ["201", "failure"],
          ["200", "success"],
        ],
        {
          "201": [...INFRA_RUN.filter((job) => !job.startsWith("lint=")), "lint=completed/cancelled"],
          "200": OLDER_GREEN,
        },
        { "201": "failure" },
      ),
    );
    expect(result.stdout).toContain("main's last scheduled run (201) is red");
    expect(result.status).toBe(1);
  });

  test("a run cancelled by hand while the second try ran is red", () => {
    const result = mergeCheck(
      pr(
        [
          ["201", "cancelled"],
          ["200", "success"],
        ],
        {
          "201": [...NEW_SIDE_GREEN, "e2e-legacy=completed/cancelled", "compare=completed/skipped"],
          "200": OLDER_GREEN,
        },
        { "201": "cancelled" },
      ),
    );
    expect(result.stdout).toContain("main's last scheduled run (201) is red");
    expect(result.status).toBe(1);
  });

  test("an infrastructure failure passed over onto an older red run is red", () => {
    const result = mergeCheck(
      pr(
        [
          ["201", "failure"],
          ["200", "failure"],
        ],
        {
          "201": INFRA_RUN,
          "200": [...NEW_SIDE_GREEN, "e2e-legacy=completed/success", "compare=completed/failure"],
        },
        { "201": "failure" },
      ),
    );
    expect(result.stdout).toContain("main's last scheduled run (200) is red");
    expect(result.status).toBe(1);
  });

  test("a red scheduled run that is not an infrastructure failure blocks the merge", () => {
    const result = mergeCheck(
      pr([["201", "failure"]], {
        "201": [...NEW_SIDE_GREEN, "e2e-legacy=completed/success", "compare=completed/failure"],
      }),
    );
    expect(result.stdout).toContain("main's last scheduled run (201) is red");
    expect(result.status).toBe(1);
  });

  // rr-c4-app#475: a push to main that changed a spec, and the manual trigger, run the whole legacy suite; such a
  // run decides as a scheduled one does. A push run that ran no legacy job is passed over.
  test("a red push run on main that ran the whole legacy suite blocks the merge", () => {
    const result = mergeCheck(
      pr(
        [
          ["202", "failure", "push"],
          ["201", "success"],
        ],
        {
          "202": [...NEW_SIDE_GREEN, "e2e-legacy=completed/failure", "compare=completed/failure"],
          "201": [...NEW_SIDE_GREEN, "e2e-legacy=completed/success", "compare=completed/success"],
        },
      ),
    );
    expect(result.stdout).toContain("main's last push run (202) is red");
    expect(result.status).toBe(1);
  });
  test("a red run of the manual trigger blocks the merge", () => {
    const result = mergeCheck(
      pr([["203", "failure", "workflow_dispatch"]], {
        "203": [...NEW_SIDE_GREEN, "e2e-legacy=completed/success", "compare=completed/failure"],
      }),
    );
    expect(result.stdout).toContain("main's last manual run (203) is red");
    expect(result.status).toBe(1);
  });
  test("a push run on main that ran no legacy job is passed over, so the run before it decides", () => {
    const result = mergeCheck(
      pr(
        [
          ["204", "failure", "push"],
          ["201", "success"],
        ],
        {
          "204": [...NEW_SIDE_GREEN, "e2e-legacy=completed/skipped", "compare=completed/failure"],
          "201": [...NEW_SIDE_GREEN, "e2e-legacy=completed/success", "compare=completed/success"],
        },
      ),
    );
    expect(result.stdout).toContain("mergeable (run 100");
    expect(result.status).toBe(0);
  });
  test("a pull request's run on main is never read", () => {
    const result = mergeCheck(
      pr([["205", "failure", "pull_request"]], {
        "205": [...NEW_SIDE_GREEN, "e2e-legacy=completed/failure", "compare=completed/failure"],
      }),
    );
    expect(result.status).toBe(0);
  });
  test("a pull request whose tests-ran job did not pass, or did not run, is not mergeable", () => {
    for (const state of ["completed/failure", "completed/skipped"]) {
      const jobs = GREEN_PR.map((job) => (job.startsWith("tests-ran=") ? `tests-ran=${state}` : job));
      const result = mergeCheck(pr([], { "100": jobs }));
      expect(result.stdout, state).toContain("job tests-ran has not passed");
      expect(result.status, state).toBe(1);
    }
  });
});

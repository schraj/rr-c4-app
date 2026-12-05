// The common fixture of the parity suite clears the attempt counters before every test (DR-09, A24): run by
// Playwright itself, on the harness in fixture-harness/, against a stand-in for the test routes.
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterEach, beforeEach, expect, test } from "vitest";
import { startStubTarget, type StubTarget } from "../support/stub-target.ts";

const run = promisify(execFile);
const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
const config = fileURLToPath(new URL("./fixture-harness/playwright.config.ts", import.meta.url));

let stub: StubTarget;
beforeEach(async () => {
  stub = await startStubTarget();
  stub.statuses.set("/__test/limits/reset", { status: 204 });
  for (const n of [1, 2, 3]) stub.statuses.set(`/ran/${n}`, { status: 204 });
});
afterEach(async () => {
  await stub.close();
});

interface Outcome {
  status: string;
  errors: string[];
}

/** Runs the harness on one project; the outcome of each test, by title. */
async function harness(project: "new" | "legacy"): Promise<Record<string, Outcome>> {
  const { stdout } = await run(
    process.execPath,
    [cli, "test", "--config", config, "--project", project, "--reporter=json"],
    {
      env: { ...process.env, HARNESS_TARGET_URL: stub.url },
      timeout: 60_000,
    },
  ).catch((error: { stdout?: string }) => ({ stdout: error.stdout ?? "" }));
  const report = JSON.parse(stdout) as {
    suites: {
      specs: { title: string; tests: { results: { status: string; errors: { message?: string }[] }[] }[] }[];
    }[];
  };
  const outcomes: Record<string, Outcome> = {};
  for (const spec of report.suites.flatMap((s) => s.specs)) {
    const result = spec.tests[0]?.results[0];
    outcomes[spec.title] = {
      status: result?.status ?? "missing",
      errors: (result?.errors ?? []).map((e) => e.message ?? ""),
    };
  }
  return outcomes;
}

const log = () => stub.requests.map((r) => `${r.method} ${r.path}`);

test("[A24] the common fixture calls givenFreshLimits before every test", async () => {
  // The new application: the reset route is posted before each test's body runs.
  const fresh = await harness("new");
  expect(Object.values(fresh).map((o) => o.status)).toEqual(["passed", "passed", "passed"]);
  expect(log()).toEqual([
    "POST /__test/limits/reset",
    "POST /ran/1",
    "POST /__test/limits/reset",
    "POST /ran/2",
    "POST /__test/limits/reset",
    "POST /ran/3",
  ]);

  // Legacy: the fixture calls legacy's action, which sends nothing.
  stub.requests.length = 0;
  const legacy = await harness("legacy");
  expect(Object.values(legacy).map((o) => o.status)).toEqual(["passed", "passed", "passed"]);
  expect(log()).toEqual(["POST /ran/1", "POST /ran/2", "POST /ran/3"]);

  // A refused reset fails each test before its body, as a setup failure.
  stub.requests.length = 0;
  stub.statuses.set("/__test/limits/reset", { status: 404, body: "not found" });
  const refused = await harness("new");
  expect(Object.keys(refused)).toEqual(["test 1", "test 2", "test 3"]);
  for (const outcome of Object.values(refused)) {
    expect(outcome.status).toBe("failed");
    expect(outcome.errors.join("\n")).toMatch(/setup: the attempt counters were not cleared: 404/);
  }
  expect(log()).toEqual(["POST /__test/limits/reset", "POST /__test/limits/reset", "POST /__test/limits/reset"]);
}, 180_000); // three Playwright runs in child processes, each allowed 60 s

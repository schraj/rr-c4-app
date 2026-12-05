// The common fixture of the parity suite ignores Chromium's line for a main document's own status only when the
// test's title declares that status (@document-status-NNN, A24): run by Playwright itself, on the harness in
// document-status-harness/, whose stand-in page replays Chromium's events.
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterEach, beforeEach, expect, test } from "vitest";
import { startStubTarget, type StubTarget } from "../support/stub-target.ts";

const run = promisify(execFile);
const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
const config = fileURLToPath(new URL("./document-status-harness/playwright.config.ts", import.meta.url));

let stub: StubTarget;
beforeEach(async () => {
  stub = await startStubTarget();
  stub.statuses.set("/__test/limits/reset", { status: 204 });
});
afterEach(async () => {
  await stub.close();
});

interface Outcome {
  status: string;
  errors: string;
}

interface Suite {
  title: string;
  specs: { title: string; tests: { results: { status: string; errors: { message?: string }[] }[] }[] }[];
  suites?: Suite[];
}

/** Runs the harness; the outcome of each test, by the first word of its title. */
async function harness(): Promise<Record<string, Outcome>> {
  const { stdout } = await run(process.execPath, [cli, "test", "--config", config, "--reporter=json"], {
    env: { ...process.env, HARNESS_TARGET_URL: stub.url },
    timeout: 60_000,
  }).catch((error: { stdout?: string }) => ({ stdout: error.stdout ?? "" }));
  const report = JSON.parse(stdout) as { suites: Suite[] };
  const outcomes: Record<string, Outcome> = {};
  const walk = (suite: Suite): void => {
    for (const spec of suite.specs) {
      const result = spec.tests[0]?.results[0];
      outcomes[spec.title.split(" ")[0] ?? ""] = {
        status: result?.status ?? "missing",
        errors: (result?.errors ?? []).map((e) => e.message ?? "").join("\n"),
      };
    }
    for (const child of suite.suites ?? []) walk(child);
  };
  for (const suite of report.suites) walk(suite);
  return outcomes;
}

test("[A24] a spec's declared document status is ignored only for that status", async () => {
  const outcomes = await harness();
  expect(Object.keys(outcomes).sort()).toEqual(
    ["another", "declared", "described", "frame", "other", "subresource", "twice", "undeclared"].sort(),
  );
  const statusLine = "the server responded with a status of 400 (Bad Request)";

  // Declared on the test, or on its describe: the main document's status line is ignored.
  expect(outcomes["declared"]).toEqual({ status: "passed", errors: "" });
  expect(outcomes["described"]).toEqual({ status: "passed", errors: "" });

  // Not declared, or another status declared: the line fails the test.
  for (const title of ["undeclared", "other"]) {
    expect(outcomes[title]?.status, title).toBe("failed");
    expect(outcomes[title]?.errors, title).toMatch(/console errors/);
    expect(outcomes[title]?.errors, title).toContain(statusLine);
  }

  // Declared, but another console error, the line a second time, or the status of something that is not the main
  // frame's document: still a failure.
  expect(outcomes["another"]?.status).toBe("failed");
  expect(outcomes["another"]?.errors).toContain("Refused to execute inline script");
  expect(outcomes["another"]?.errors).not.toContain(statusLine);
  for (const title of ["twice", "subresource", "frame"]) {
    expect(outcomes[title]?.status, title).toBe("failed");
    expect(outcomes[title]?.errors, title).toContain(statusLine);
  }
}, 120_000); // one Playwright run in a child process, allowed 60 s

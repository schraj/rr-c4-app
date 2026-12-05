// The spec lint (e2e/lint/spec-lint.ts, A24) on the fixtures that break each rule. Each case is one file laid
// over the passing tree `good/` (scripts/checks/fixtures/spec-lint/); the lint must report exactly the rules the
// case names, and nothing on `good/` or on the repository's own e2e/.
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { findings, RULES, type Rule } from "../../../e2e/lint/spec-lint.ts";

const fixtures = fileURLToPath(new URL("../../../scripts/checks/fixtures/spec-lint/", import.meta.url));
const repository = fileURLToPath(new URL("../../../", import.meta.url));

const rulesOf = (...layers: string[]) =>
  [...new Set(findings(layers.map((layer) => `${fixtures}${layer}`)).map((f) => f.rule))].sort();

// Case folder, what it does, and the rules it must break.
const CASES: Array<[string, string, Rule[]]> = [
  // (a) configuration
  ["config-retries-from-env", "a config whose retries depend on the environment", ["config-retries"]],
  ["controls-retries", "retries 1 in the control tests' config", ["config-retries"]],
  ["config-workers", "workers 2 in the config", ["config-workers"]],
  ["config-workers-missing", "a config that does not set workers", ["config-workers"]],
  ["config-projects", "a project that sets its own retries", ["config-projects"]],
  ["config-parallel", "fullyParallel true in the config", ["config-parallel"]],
  ["cli-flags-package", "--retries on a playwright command in e2e/package.json", ["cli-flags"]],
  ["cli-flags-workflow", "--workers on a playwright command in a workflow", ["cli-flags"]],
  ["spec-describe-configure", "test.describe.configure({ retries }) in a spec", ["spec-configure"]],
  ["spec-info-retry", "a spec that reads test.info().retry", ["spec-configure"]],
  ["spec-only", "test.only in a spec", ["spec-focus"]],
  ["spec-to-pass", "an assertion retried with toPass in a spec", ["spec-retry-assert"]],
  // (b) interception
  ["driver-page-route", "page.route in a driver", ["no-interception"]],
  ["fixtures-route-from-har", "routeFromHAR in the common fixture", ["no-interception"]],
  ["pending-context-route", "context.route in a pending spec", ["no-interception", "spec-fixtures"]],
  // (c) test routes
  ["driver-reads-test-route", "a driver reader that reads a test route", ["test-route"]],
  ["spec-test-route", "a test route in a spec", ["test-route"]],
  // (d) drivers do not assert or retry
  ["driver-expect", "a driver that imports and calls expect", ["driver-assert"]],
  ["driver-try-in-loop", "a driver reader that retries in a loop with try/catch", ["retry-loop"]],
  ["driver-wait-in-loop", "a driver reader that polls with waitForTimeout in a loop", ["retry-loop"]],
  ["driver-fixed-reading", "a driver reader that returns only a fixed value", ["driver-fixed-reading"]],
  ["driver-heading-role", "a driver that finds text by heading role", ["driver-locators"]],
  ["driver-class-locator", "a driver that finds a control by class", ["driver-locators"]],
  // (e) specs talk only to drivers
  ["spec-imports-playwright", "a spec importing test from @playwright/test", ["spec-imports"]],
  ["spec-imports-driver", "a spec importing a driver class", ["spec-imports"]],
  ["spec-imports-renamed", "a spec importing test under another name", ["spec-imports"]],
  ["spec-uses-page", "a spec taking the page fixture", ["spec-fixtures"]],
  ["spec-reaches-driver-page", "a spec reaching the driver's page", ["spec-fixtures"]],
  ["spec-uses-given-result", "a spec asserting on a setup action's result", ["given-result-unused"]],
  // (f) naming and setup actions
  ["interface-given-returns-value", "a given… method of the driver interface returning a value", ["given-void"]],
  ["driver-given-returns-value", "a given… method of a driver returning a value", ["given-void"]],
  ["driver-given-arrow", "a given… action written as an arrow property", ["given-void"]],
  ["setup-error-unmarked", "a setup failure whose message does not start with setup:", ["setup-errors"]],
  ["describe-without-id", "a describe without a story id", ["naming-describe"]],
  ["describe-unknown-story", "a story id that is not in the requirements", ["naming-describe", "naming-test"]],
  ["test-outside-describe", "a test outside its story's describe", ["naming-describe"]],
  ["test-without-id", "a test title without ids", ["naming-test"]],
  ["test-other-story", "a test without its describe's story id", ["naming-test"]],
  ["test-unknown-statement", "a test naming a quality requirement that does not exist", ["naming-test"]],
  ["test-both-tags", "a test tagged both @new-only and @legacy-only", ["naming-test"]],
  ["duplicate-title", "a test title used twice across the spec files", ["naming-unique"]],
];

describe("spec lint (A24)", () => {
  test("[A24] spec lint allows the passing fixture tree", () => {
    expect(rulesOf("good")).toEqual([]);
  });

  test("[A24] spec lint allows the repository's e2e/", () => {
    expect(findings([repository])).toEqual([]);
  });

  for (const [folder, what, rules] of CASES) {
    test(`[A24] spec lint refuses ${what}`, () => {
      expect(rulesOf("good", folder)).toEqual([...rules].sort());
    });
  }

  test("[A24] spec lint has a refusing fixture for every rule, and a test for every fixture", () => {
    const tested = new Set(CASES.flatMap(([, , rules]) => rules));
    expect(RULES.filter((rule) => !tested.has(rule))).toEqual([]);
    const folders = readdirSync(fixtures, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== "good")
      .map((entry) => entry.name)
      .sort();
    expect(folders).toEqual(CASES.map(([folder]) => folder).sort());
  });
});

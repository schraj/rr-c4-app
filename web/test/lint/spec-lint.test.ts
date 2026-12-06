// The spec lint (e2e/lint/spec-lint.ts, A24) on fixtures that break each of its forms, and on fixtures it must
// allow. Each case is one file laid over the passing tree (scripts/checks/fixtures/spec-lint/good/ and
// good-controls/, which holds the control tests' config so that a case can leave it out). The lint must report
// exactly the forms the case names: nothing on the passing tree, on an allowed case, or on the repository's e2e/.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { findings, FORMS, type Form } from "../../../e2e/lint/spec-lint.ts";

const fixtures = fileURLToPath(new URL("../../../scripts/checks/fixtures/spec-lint/", import.meta.url));
const repository = fileURLToPath(new URL("../../../", import.meta.url));
const lintSource = readFileSync(new URL("../../../e2e/lint/spec-lint.ts", import.meta.url), "utf8");
const PASSING = ["good", "good-controls"];

const formsOf = (layers: string[]) =>
  [...new Set(findings(layers.map((layer) => `${fixtures}${layer}`)).map((f) => f.form))].sort();

// Case folder, what it holds, and the forms it must break (none for an allowed case).
const CASES: Array<[string, string, Form[]]> = [
  // (d) fail closed
  ["parse-typescript", "a spec with a merge-conflict marker", ["parse-error/typescript"]],
  ["parse-json", "an e2e/package.json that is not JSON", ["parse-error/json"]],
  // (a) configuration
  ["config-not-object", "a config exported through a variable", ["config-shape/not-object"]],
  ["config-spread", "a spread at the config's top level", ["config-shape/spread"]],
  ["config-projects-variable", "projects held in a variable", ["config-shape/projects-not-inline"]],
  ["config-retries-missing", "a config that does not set retries", ["config-retries/not-once"]],
  ["config-retries-from-env", "a config whose retries depend on the environment", ["config-retries/not-zero"]],
  ["controls-retries", "retries 1 in the control tests' config", ["config-retries/not-zero"]],
  ["config-workers-missing", "a config that does not set workers", ["config-workers/not-once"]],
  ["config-workers", "workers 2 in the config", ["config-workers/not-one"]],
  ["config-projects", "a project that sets its own retries", ["config-projects/option"]],
  ["config-projects-spread", "a spread in a project", ["config-projects/spread"]],
  ["config-parallel", "fullyParallel true in the config", ["config-parallel/not-false"]],
  ["cli-flags-package", "--retries on a playwright command in e2e/package.json", ["cli-flags/override"]],
  ["cli-flags-workflow", "--workers on a playwright command in a workflow", ["cli-flags/override"]],
  ["cli-flags-short-workers", "-j 4 on a playwright command", ["cli-flags/short-workers"]],
  ["cli-flags-continuation", "-j 4 on a continuation line of a playwright command", ["cli-flags/short-workers"]],
  ["cli-flags-other-config", "a workflow running playwright with another config", ["cli-flags/other-config"]],
  ["spec-describe-configure", "test.describe.configure({ retries }) in a spec", ["spec-configure/configure"]],
  ["spec-info-retry", "a spec that reads test.info().retry", ["spec-configure/retry", "spec-target/test-info"]],
  ["spec-fully-parallel", "fullyParallel in a spec", ["spec-configure/fully-parallel"]],
  ["spec-only", "test.only in a spec", ["spec-focus/member"]],
  ["spec-info-skip", "testInfo.skip() in a test", ["spec-focus/member", "spec-target/test-info"]],
  ["spec-target-project", "a test that returns early on test.info().project.name", ["spec-target/project", "spec-target/test-info"]],
  ["spec-target-projects", "a test that reads the config's projects, bracketed", ["spec-target/project", "spec-target/test-info"]],
  ["spec-target-process", "a test that returns early on an environment variable", ["spec-target/process"]],
  ["spec-target-info-project", "a test that destructures the project from test.info()", ["spec-target/project", "spec-target/test-info"]],
  ["spec-target-info-json", "a test that reads test.info() whole, through JSON.stringify", ["spec-target/test-info"]],
  ["spec-target-second-param", "a test that takes its own record as a second parameter", ["spec-target/test-info"]],
  ["spec-target-global", "a test that reaches process through globalThis", ["spec-target/global"]],
  ["spec-target-constructor", "a test that reads the driver's class name", ["spec-target/constructor"]],
  ["spec-target-eval", "a test that runs code through eval", ["spec-target/dynamic"]],
  ["spec-target-reflect", "a test that reads the driver through Reflect.get", ["spec-target/dynamic"]],
  ["spec-target-computed-key", "a test that builds the name info from parts", ["spec-target/dynamic"]],
  ["spec-target-object", "a test that reads the driver's prototype through Object", ["spec-target/dynamic"]],
  ["spec-target-destructured", "a test that takes the driver's constructor by destructuring", ["spec-target/constructor"]],
  ["spec-target-destructured-computed", "a test that destructures the constructor by a quoted computed key", ["spec-target/constructor"]],
  ["spec-target-destructured-dynamic", "a test that destructures by a computed key held in a variable", ["spec-target/dynamic"]],
  ["spec-target-destructured-assignment", "a test that takes the constructor by an assignment that destructures", ["spec-target/constructor"]],
  ["spec-to-pass", "an assertion retried with toPass in a spec", ["spec-retry-assert/to-pass"]],
  ["spec-poll", "an assertion retried with expect.poll in a spec", ["spec-retry-assert/poll"]],
  ["spec-test-alias", "test.describe held in a variable", ["test-alias/not-called"]],
  // (b) interception
  ["driver-page-route", "page.route in a driver", ["no-interception/member"]],
  ["driver-fulfill", "a driver answering a request with fulfill", ["no-interception/member"]],
  ["fixtures-route-from-har", "routeFromHAR in the common fixture", ["no-interception/member"]],
  [
    "pending-context-route",
    "context.route in a pending spec",
    ["no-interception/member", "spec-fixtures/binding", "spec-fixtures/name"],
  ],
  ["driver-set-content", "a driver action writing the page with setContent", ["page-content/member"]],
  ["driver-request-reader", "a driver reader reading the application with .request", ["reader-http/request"]],
  ["driver-fetch-application", "a driver reader fetching from the application", ["reader-http/fetch"]],
  ["driver-http-import", "node:http imported in driver code", ["reader-http/import"]],
  ["driver-fetch-bracketed", 'a driver reader calling window["fetch"]', ["reader-http/fetch-bracketed"]],
  ["driver-require-http", "a driver reader loading node:http with require", ["reader-http/dynamic-import"]],
  ["driver-wait-request", "a driver reader reading a request through waitForRequest", ["reader-http/network-wait"]],
  ["driver-once-response", "a driver reader listening once to a response event", ["reader-http/network-event"]],
  [
    "driver-wait-event-response",
    "a driver reader waiting for a response event with waitForEvent",
    ["reader-http/network-event"],
  ],
  [
    "driver-add-listener-response",
    "a driver reader listening to a response event with addListener",
    ["reader-http/network-event"],
  ],
  [
    "driver-prepend-listener-response",
    "a driver reader listening to a response event with prependListener",
    ["reader-http/network-event"],
  ],
  [
    "driver-prepend-once-listener-response",
    "a driver reader listening to a response event with prependOnceListener",
    ["reader-http/network-event"],
  ],
  [
    "driver-event-variable",
    "a driver reader waiting for an event named by a variable",
    ["reader-http/event-not-literal"],
  ],
  ["driver-mail-parameter", "a reader whose MAIL_URL parameter shadows the catcher", ["reader-http/mail-shadowed"]],
  ["driver-mail-let", "a reader fetching from a top-level let MAIL_URL", ["reader-http/mail-shadowed"]],
  ["driver-child-process", "node:child_process imported in driver code", ["reader-http/import"]],
  ["driver-module-loader", "node:module imported in driver code", ["reader-http/import"]],
  ["driver-worker-threads", "worker_threads imported in driver code", ["reader-http/import"]],
  ["driver-vm", "node:vm imported in driver code", ["reader-http/import"]],
  ["driver-reflect", "Reflect in driver code", ["driver-types/reflect"]],
  ["driver-global-this", "globalThis in driver code", ["driver-types/global-this"]],
  ["driver-request-binding", "a driver reader taking request by destructuring", ["reader-http/request-binding"]],
  ["driver-dynamic-import", "a driver reader importing node:http with import()", ["reader-http/dynamic-import"]],
  [
    "driver-mail-shadowed",
    "a reader fetching from a local MAIL_URL that shadows the catcher",
    ["reader-http/mail-shadowed"],
  ],
  ["driver-wait-response", "a driver reader reading a response through waitForResponse", ["reader-http/network-wait"]],
  ["driver-response-listener", "a driver reader listening to response events", ["reader-http/network-event"]],
  [
    "driver-allowed-name-reader",
    "setContent in an allowed name on a reader, not an action",
    ["page-content/not-action"],
  ],
  ["driver-any", "any in driver code", ["driver-types/any"]],
  // (c) test routes
  ["driver-reads-test-route", "a driver reader that reads a test route", ["test-route/in-string"]],
  ["spec-test-route", "a test route in a spec", ["test-route/in-string"]],
  ["driver-test-route-concatenated", "a test route built by concatenation in a reader", ["test-route/concatenated"]],
  // (d) drivers do not assert or retry
  ["driver-expect", "a driver that imports and calls expect", ["driver-assert/expect"]],
  ["driver-namespace-import", "a namespace import of @playwright/test in a driver", ["driver-assert/import"]],
  ["driver-poll", "poll in a driver", ["driver-assert/to-pass-poll"]],
  ["driver-try-in-loop", "a driver reader that retries in a loop with try/catch", ["retry-loop/try"]],
  ["driver-catch-in-loop", "a driver reader that retries in a loop with .catch", ["retry-loop/catch"]],
  ["driver-wait-in-loop", "a driver reader that polls with waitForTimeout in a loop", ["retry-loop/wait"]],
  ["driver-fixed-reading", "a driver reader that returns only a fixed value", ["driver-fixed-reading/literal"]],
  ["driver-fixed-arrow", "an arrow-property reader that returns a fixed value", ["driver-fixed-reading/literal"]],
  ["driver-fixed-constant", "a reader that returns a constant", ["driver-fixed-reading/literal"]],
  ["driver-alt-text", "a driver that finds a control by its alt text", ["driver-locators/alt-text"]],
  ["driver-heading-role", "a driver that finds text by heading role", ["driver-locators/role"]],
  ["driver-class-locator", "a driver that finds a control by class", ["driver-locators/class"]],
  ["driver-style-attribute", "a driver that finds a control by its style attribute", ["driver-locators/attribute"]],
  // (e) specs talk only to drivers
  ["spec-imports-playwright", "a spec importing test from @playwright/test", ["spec-imports/value"]],
  ["spec-imports-driver", "a spec importing a driver class", ["spec-imports/value"]],
  ["spec-imports-namespace", "a namespace import of the common fixture", ["spec-imports/default-or-namespace"]],
  ["spec-imports-renamed", "a spec importing expect under another name", ["spec-imports/renamed"]],
  ["spec-dynamic-import", "import() in a spec", ["spec-imports/dynamic"]],
  ["spec-require", "require in a spec", ["spec-imports/require"]],
  ["spec-re-export", "a re-export in a spec", ["spec-imports/re-export"]],
  ["spec-fixture-other", "a test taking a fixture other than driver", ["spec-fixtures/name"]],
  ["spec-fixtures-rest", "a test taking the rest of the fixtures", ["spec-fixtures/rest"]],
  ["spec-fixtures-whole", "a hook taking its fixtures undestructured", ["spec-fixtures/not-destructured"]],
  ["spec-test-use", "test.use in a spec", ["spec-fixtures/use-extend"]],
  ["spec-reaches-driver-page", "a spec reaching the driver's page", ["spec-fixtures/member", "spec-target/dynamic"]],
  ["spec-binding", "a spec destructuring page out of the driver", ["spec-fixtures/binding", "spec-target/dynamic"]],
  ["spec-cast", "a cast in a spec", ["spec-fixtures/cast"]],
  ["spec-uses-page", "a spec taking the page fixture", ["spec-fixtures/binding", "spec-fixtures/name"]],
  ["spec-uses-given-result", "a spec asserting on a setup action's result", ["given-result-unused/not-statement"]],
  // (f) naming and setup actions
  ["interface-given-returns-value", "a given… member of the interface returning a value", ["given-void/interface"]],
  ["driver-given-returns-value", "a given… method of a driver returning a value", ["given-void/class"]],
  ["driver-given-arrow", "a given… action written as an arrow property", ["given-void/class"]],
  ["setup-error-unmarked", "a setup failure whose message does not start with setup:", ["setup-errors/message"]],
  ["setup-error-helper", "a setup failure built by a helper without setup:", ["setup-errors/message"]],
  ["setup-error-unseen", "a setup action throwing a value whose message is not seen", ["setup-errors/unseen"]],
  ["describe-without-id", "a describe without a story id", ["naming-describe/title"]],
  [
    "describe-unknown-story",
    "a story id that is not in the requirements",
    ["naming-describe/unknown-story", "naming-test/unknown-id"],
  ],
  ["test-outside-describe", "a test outside its story's describe", ["naming-describe/test-outside"]],
  ["describe-details", "a describe with a details argument", ["naming-describe/details"]],
  ["test-without-id", "a test title without ids", ["naming-test/title"]],
  ["test-other-story", "a test without its describe's story id", ["naming-test/story-missing"]],
  ["test-unknown-statement", "a test naming a quality requirement that does not exist", ["naming-test/unknown-id"]],
  ["test-both-tags", "a test tagged both @new-only and @legacy-only", ["naming-test/both-tags"]],
  ["both-tags-describe", "a @legacy-only test in an @new-only describe", ["naming-test/both-tags"]],
  ["test-in-helper", "a describe and its test declared in a helper function", ["naming-title/place"]],
  ["describe-nested-variable", "a nested describe titled by a variable", ["naming-describe/nested-title"]],
  ["title-substitution", "a test title with a constant substituted into it", ["naming-title/substitution"]],
  [
    "title-substitution-string-loop",
    "a test title with the variable of a loop over strings",
    ["naming-title/place", "naming-title/substitution"],
  ],
  [
    "title-substitution-let-loop",
    "a test title with the variable of a let loop that the loop assigns",
    ["naming-title/place", "naming-title/substitution"],
  ],
  [
    "title-substitution-shadowed",
    "a test title with a name that shadows a loop's number in the loop",
    ["naming-title/substitution"],
  ],
  ["test-tag-details", "a test with its tags in a details argument", ["naming-test/details"]],
  ["duplicate-title", "a test title used twice across the spec files", ["naming-unique/duplicate"]],
  // (g) declared document statuses
  ["status-tag-other", "a test declaring a document status of 403", ["naming-status/tag"]],
  ["status-tag-not-whole", "a document status tag that is not a whole tag", ["naming-status/tag"]],
  ["status-tag-describe", "a describe declaring a document status of 200", ["naming-status/tag"]],
  ["status-tag-glued", "a document status tag glued to the word before it", ["naming-status/tag"]],
  ["status-tag-glued-substitution", "a document status tag glued to a substitution before it", ["naming-status/tag"]],
  ["status-tag-substitution-after", "a document status tag with a substitution glued after it", ["naming-status/tag"]],
  [
    "status-tag-later-part",
    "a document status of 403 in a later part of a loop's template title",
    ["naming-status/tag"],
  ],
  ["status-not-new-only", "a test declaring a document status that is not @new-only", ["naming-status/not-new-only"]],
  [
    "status-describe-not-new-only",
    "a describe declaring a document status over a test that is not @new-only",
    ["naming-status/not-new-only"],
  ],
  // Allowed: what the gate review found refused wrongly, and patterns the specs use.
  ["allow-early-return-reader", "a yes/no reader written with early returns", []],
  ["allow-setup-rethrow", "a setup action rethrowing a caught setup: error after checking it", []],
  ["allow-setup-helper", "a setup failure built by a helper whose message starts with setup:", []],
  ["allow-template-title", "a test made in a loop, its ids at the start of a template title", []],
  ["allow-other-site-page", "setContent in signInFromAnotherSite, which stands in for another site", []],
  ["allow-mail-reader", "a mail reader fetching from MAIL_URL, as the legacy driver does", []],
  ["allow-nested-group", "a nested group, and a test written as a function expression", []],
  ["allow-status-tag", "a document status declared on an @new-only test, and on an @new-only describe", []],
];

describe("spec lint (A24)", () => {
  test("[A24] spec lint allows the passing fixture tree", () => {
    expect(formsOf(PASSING)).toEqual([]);
  });

  test("[A24] spec lint allows the repository's e2e/", () => {
    expect(findings([repository])).toEqual([]);
  });

  test("[A24] spec lint refuses a tree without the control tests' config", () => {
    expect(formsOf(["good"])).toEqual(["config-shape/missing"]);
  });

  for (const [folder, what, forms] of CASES) {
    test(`[A24] spec lint ${forms.length === 0 ? "allows" : "refuses"} ${what}`, () => {
      expect(formsOf([...PASSING, folder])).toEqual([...forms].sort());
    });
  }

  test("[A24] spec lint has a refusing fixture for every form, and a test for every fixture", () => {
    const tested = new Set<string>(["config-shape/missing", ...CASES.flatMap(([, , forms]) => forms)]);
    expect(Object.keys(FORMS).filter((form) => !tested.has(form))).toEqual([]);
    const folders = readdirSync(fixtures, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !PASSING.includes(entry.name))
      .map((entry) => entry.name)
      .sort();
    expect(folders).toEqual(CASES.map(([folder]) => folder).sort());
  });

  test("[A24] spec lint reports each form from one place, so a form's fixture holds that place", () => {
    const places = Object.keys(FORMS).filter((form) => lintSource.split(`"${form}"`).length - 1 !== 2);
    expect(places).toEqual([]);
  });
});

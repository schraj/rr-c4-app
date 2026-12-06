// ci/tests-ran.ts on the trace's fixture repository (scripts/checks/fixtures/trace/), with JUnit reports written
// for each case: every test in the sources must have run and passed, every named test must exist, and every built
// story of the slice must have a test.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, describe, expect, test } from "vitest";
import { problems, removedTests, testCasesIn } from "../../../ci/tests-ran.ts";
import { buildTrace, type FoundTest } from "../../../scripts/trace.ts";

const fixture = fileURLToPath(new URL("../../../scripts/checks/fixtures/trace/", import.meta.url));
const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/**
 * The fixture, with a spec holding a test made in a loop over values the trace cannot read, a @legacy-only test,
 * and a pending spec: the three cases the trace's own fixture does not have.
 */
function fixtureRoot(): string {
  const dir = mkdtempSync(join(tmpdir(), "rr-c4-tests-ran-root-"));
  cpSync(fixture, dir, { recursive: true });
  const files: Record<string, string> = {
    "e2e/specs/more.spec.ts": [
      'import { test } from "../fixtures.ts";',
      "const sizes = Array.from({ length: 2 }, (_, i) => i);",
      'test.describe("[S-01.01.01] More", () => {',
      "  for (const size of sizes) {",
      '    test(`[S-01.01.01] a field of ${size} characters`, async () => {});',
      "  }",
      '  test("[S-01.01.01] legacy shows it its way @legacy-only", async () => {});',
      "});",
      "",
    ].join("\n"),
    "e2e/pending/later.spec.ts": [
      'import { test } from "../fixtures.ts";',
      'test.describe("[S-01.01.01] Later", () => {',
      '  test("[S-01.01.01] not built yet", async () => {});',
      "});",
      "",
    ].join("\n"),
  };
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), text);
  }
  return dir;
}

const root = fixtureRoot();
afterAll(() => rmSync(root, { recursive: true, force: true }));
const tests = buildTrace(root).tests;

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

type Outcome = "passed" | "skipped" | "failed" | "absent" | "twice, one failed";

/** A testcase as Vitest or Playwright reports this test; an unread part of a title (`…`) gets a value. */
function testcase(t: FoundTest, outcome: Outcome): string {
  if (outcome === "absent") return "";
  if (outcome === "twice, one failed") return testcase(t, "passed") + testcase(t, "failed");
  const playwright = t.file.startsWith("e2e");
  const classname = playwright ? basename(t.file) : relative("web", t.file);
  const name = (playwright ? t.fullTitle : t.fullTitle.split(" › ").join(" > ")).replaceAll("…", "7");
  const body = outcome === "skipped" ? "<skipped/>" : outcome === "failed" ? '<failure message="x"/>' : "";
  return `<testcase classname="${escape(classname)}" name="${escape(name)}" time="0.1">${body}</testcase>`;
}

/** Reports for every test of the fixture, each passed unless `outcomes` says otherwise; then the check's findings. */
function check(outcomes: (t: FoundTest) => Outcome = () => "passed", heldThrough?: Record<string, string[]>) {
  const dir = mkdtempSync(join(tmpdir(), "rr-c4-tests-ran-"));
  made.push(dir);
  mkdirSync(join(dir, "server"));
  const cases = tests.filter((t) => t.kind !== "pending").map((t) => testcase(t, outcomes(t)));
  writeFileSync(join(dir, "server", "junit.xml"), `<testsuites><testsuite>${cases.join("")}</testsuite></testsuites>`);
  return problems(root, dir, heldThrough);
}

const fixtureFindings = [
  // What the fixture holds on purpose (web/test/lint/trace.test.ts): a named title nobody wrote, and a story of the
  // slice that is built and has no test.
  "A2 names a test that does not exist: [A2] a title nobody wrote",
  "QR-01 names a test that does not exist: [A1] [QR-01] case 3",
  "QR-02 names a test that does not exist: [QR-02] a test that does not exist",
  "S-01.01.02 is built and has no test",
  // The pending spec this file adds: nothing may wait in e2e/pending/.
  ...tests
    .filter((t) => t.kind === "pending")
    .map((t) => `pending: ${t.file}:${t.line} :: ${t.fullTitle} (nothing may wait in e2e/pending/)`),
];

describe("tests-ran", () => {
  test("every test passed: only the fixture's named-but-missing titles and untested story are reported", () => {
    expect(check().sort()).toEqual([...fixtureFindings].sort());
  });

  test("a test missing from every report, skipped or failed is reported, naming its file, line and title", () => {
    const hashes = tests.find((t) => t.title === "[A1] hashes verify");
    const spec = tests.find((t) => t.kind === "e2e (new)");
    if (!hashes || !spec) throw new Error("fixture: the tests named here are missing");
    for (const outcome of ["absent", "skipped", "failed"] as const) {
      for (const victim of [hashes, spec]) {
        const found = check((t) => (t === victim ? outcome : "passed"));
        const verb = outcome === "absent" ? "did not run" : "did not pass";
        expect(found, `${outcome} ${victim.title}`).toContain(
          `${verb}: ${victim.file}:${victim.line} :: ${victim.fullTitle}`,
        );
      }
    }
  });

  test("a test made in a loop is found among the testcases by its read parts", () => {
    const looped = tests.filter((t) => !t.read);
    expect(looped.length).toBeGreaterThan(0);
    for (const victim of looped) {
      expect(check((t) => (t === victim ? "absent" : "passed")).some((p) => p.startsWith("did not run:"))).toBe(true);
    }
  });

  test("a @legacy-only test is not required here, and a pending one is reported whether or not it ran", () => {
    const outOfScope = tests.filter((t) => t.kind === "e2e (legacy)" || t.kind === "pending");
    expect(outOfScope.filter((t) => t.kind === "pending").length).toBeGreaterThan(0);
    expect(check((t) => (outOfScope.includes(t) ? "absent" : "passed")).sort()).toEqual([...fixtureFindings].sort());
    expect(fixtureFindings.some((f) => f.startsWith("pending: e2e/pending/later.spec.ts:"))).toBe(true);
  });

  test("a test with several testcases, one of them failed, did not pass", () => {
    const victim = tests.find((t) => t.title === "[A1] hashes verify");
    if (!victim) throw new Error("fixture: the test named here is missing");
    expect(check((t) => (t === victim ? "twice, one failed" : "passed"))).toContain(
      `did not pass: ${victim.file}:${victim.line} :: ${victim.fullTitle}`,
    );
  });

  test("a test the base has and the head does not is reported, unless a removal line this change adds names it", () => {
    const base = fixtureRoot();
    made.push(base);
    const head = fixtureRoot();
    made.push(head);
    const spec = join(head, "e2e/specs/more.spec.ts");
    const legacyOnly = "[S-01.01.01] More › [S-01.01.01] legacy shows it its way @legacy-only";
    writeFileSync(spec, readFileSync(spec, "utf8").replace(/^ {2}test\("\[S-01\.01\.01\] legacy shows.*$/m, ""));
    const removed = `e2e/specs/more.spec.ts :: ${legacyOnly}`;
    expect(removedTests(base, head)).toEqual([
      `removed since the base, and not listed as a new line in docs/test-removals.md: ${removed}`,
    ]);
    mkdirSync(join(head, "docs"), { recursive: true });
    writeFileSync(join(head, "docs/test-removals.md"), `# Removals\n\n- \`${removed}\` the reason\n`);
    expect(removedTests(base, head)).toEqual([]);
    // A line the base already had excuses nothing.
    mkdirSync(join(base, "docs"), { recursive: true });
    writeFileSync(join(base, "docs/test-removals.md"), `# Removals\n\n- \`${removed}\` an old reason\n`);
    expect(removedTests(base, head)).toHaveLength(1);
    // Moving a spec into e2e/pending/ removes it from the suites.
    const moved = fixtureRoot();
    made.push(moved);
    const text = readFileSync(join(moved, "e2e/specs/more.spec.ts"), "utf8");
    rmSync(join(moved, "e2e/specs/more.spec.ts"));
    writeFileSync(join(moved, "e2e/pending/more.spec.ts"), text);
    expect(removedTests(base, moved).length).toBeGreaterThan(0);
  });

  test("a story held through statements with tests is not reported; through one without tests, it is", () => {
    expect(check(undefined, { "S-01.01.02": ["A1"] })).not.toContain("S-01.01.02 is built and has no test");
    expect(check(undefined, { "S-01.01.02": ["A1", "A2"] })).toContain(
      "S-01.01.02 is held through A2, which has no test",
    );
  });

  test("reports with no testcase at all fail", () => {
    const dir = mkdtempSync(join(tmpdir(), "rr-c4-tests-ran-"));
    made.push(dir);
    writeFileSync(join(dir, "junit.xml"), "<testsuites></testsuites>");
    expect(problems(root, dir)).toContain(`no testcase in any report under ${dir}`);
  });

  test("JUnit testcases are read with their entities, self-closing or not, and their outcome", () => {
    const xml = [
      `<testcase classname="a.ts" name="it&apos;s &lt;b&gt; &amp; &quot;c&quot;"/>`,
      `<testcase name="x" classname="b.ts" time="1"><skipped/></testcase>`,
      `<testcase classname="c.ts" name="y"><failure message="no"/></testcase>`,
      `<testcase classname="d.ts" name="z"><error/></testcase>`,
      `<testcase classname="e.ts" name="w"><system-out>ok</system-out></testcase>`,
    ].join("\n");
    expect(testCasesIn(xml)).toEqual([
      { classname: "a.ts", name: `it's <b> & "c"`, passed: true },
      { classname: "b.ts", name: "x", passed: false },
      { classname: "c.ts", name: "y", passed: false },
      { classname: "d.ts", name: "z", passed: false },
      { classname: "e.ts", name: "w", passed: true },
    ]);
  });
});

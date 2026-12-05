// The trace generator (scripts/trace.ts, stage 9.1) on a small fixture repository: scripts/checks/fixtures/trace/
// holds a design with five statement rows, three quality requirements, stories, test files and bite results.
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import {
  buildTrace,
  namesTest,
  readBites,
  readExceptions,
  render,
  testsInSource,
  type FoundTest,
} from "../../../scripts/trace.ts";

const root = fileURLToPath(new URL("../../../scripts/checks/fixtures/trace/", import.meta.url));
const trace = buildTrace(root, new Set(["known-check"]));
const statement = (id: string) => trace.statements.find((r) => r.requirement.id === id);
const quality = (id: string) => trace.qualities.find((r) => r.requirement.id === id);
const titles = (tests: FoundTest[]) => tests.map((t) => t.fullTitle).sort();

describe("trace", () => {
  test("a statement's tagged tests are found, loops expanded, and only leading tags carry a number", () => {
    const a1 = statement("A1");
    expect(a1?.requirement.commitment).toBe(true);
    expect(a1?.status).toBe("tested");
    expect(titles(a1?.tests ?? [])).toEqual([
      "[A1] [QR-01] case 1",
      "[A1] [QR-01] case 2",
      "[A1] a group › case one is 1",
      "[A1] a group › case two is 2",
      "[A1] a title about [A2], which carries only A1",
      "[A1] hashes verify",
      "[S-01.01.01] The form › [S-01.01.01] [A1] the form shows on the new application @new-only",
    ]);
    expect(a1?.tests.find((t) => t.file.startsWith("e2e/"))?.kind).toBe("e2e (new)");
    expect(a1?.missing).toEqual([]);
  });

  test("a title the check column names that no test has is named but not found; an elision matches by prefix", () => {
    expect(statement("A2")?.status).toBe("not tested");
    expect(statement("A2")?.missing).toEqual(["[A2] a title nobody wrote"]);
    expect(quality("QR-01")?.missing).toEqual(["[A1] [QR-01] case 3"]);
    expect(statement("A3")?.status).toBe("tested");
    expect(statement("A3")?.checks).toEqual(["known-check"]);
    expect(statement("A3")?.missingChecks).toEqual(["absent-check"]);
  });

  test("an untagged quality requirement is not met; one whose feature is not built is not built", () => {
    expect(quality("QR-01")?.status).toBe("tested");
    expect(quality("QR-02")?.status).toBe("not met");
    expect(quality("QR-02")?.missing).toEqual(["[QR-02] a test that does not exist"]);
    expect(quality("QR-03")?.status).toBe("not built");
    expect(statement("A4–A5")?.status).toBe("not used");
  });

  test("bite results are read; a row without one reads not shown to bite", () => {
    expect(statement("A1")?.bites).toEqual([
      {
        break: "hashes stored in clear",
        check: "[A1] hashes verify",
        result: "bites",
        commit: "abc1234",
        evidence: "run 1",
      },
    ]);
    expect(quality("QR-01")?.bites[0]?.result).toBe("does-not-bite");
    const text = render(trace, { commit: "fixture", date: "2026-01-01" });
    expect(text).toContain("True at: commit `fixture` (2026-01-01).");
    expect(text).toContain("| [A1](#a1) | [C] | tested | 7 (unit 6, e2e (new) 1) | 0 | bites (1 of 1) |");
    expect(text).toContain("| [QR-01](#qr-01) |  | tested | 2 (unit 2) | 1 | does not bite (1 of 1) |");
    expect(text).toContain("| [A2](#a2) |  | not tested | 0 | 1 | not shown to bite |");
    expect(text).toContain("excused in e2e/parity-exceptions.yaml, D-01");
  });

  test("a number that matches nothing, or a number not used, is listed", () => {
    expect(trace.unknown.map((u) => u.id).sort()).toEqual(["A4", "A7", "A98"]);
  });

  test("statements held by audit are listed, and the slice's stories without a test are named", () => {
    expect(statement("A6")?.requirement.audited).toEqual(["It is audited at stage 9.3 by reading the start scripts."]);
    expect(trace.stories.map((s) => [s.story.id, s.tests.length])).toEqual([["S-01.01.01", 2]]);
    expect(trace.storiesWithoutTests.map((s) => [s.story.id, s.notBuilt])).toEqual([
      ["S-01.01.02", false],
      ["S-01.05.01", true],
    ]);
  });

  test("a title part that cannot be read is written … and still matches a named title", () => {
    const [found] = testsInSource(
      "web/test/unit/x.test.ts",
      "test(`[A1] made from ${make()} here`, () => {});",
      "unit",
    );
    expect(found?.title).toBe("[A1] made from … here");
    expect(found?.read).toBe(false);
    expect(found && namesTest("[A1] made from anything here", found)).toBe(true);
    expect(found && namesTest("[A1] made   from anything here ", found)).toBe(true);
    expect(found && namesTest("[A1] made elsewhere", found)).toBe(false);
  });

  test("a bite results file outside its format is refused", () => {
    expect(() => readBites("A1:\n  - break: x\n")).toThrow(/has no check/);
    expect(() =>
      readBites("A1:\n  - break: x\n    check: y\n    result: maybe\n    commit: a\n    evidence: b\n"),
    ).toThrow(/bites or does-not-bite/);
    expect(() => readBites("A1:\n    break: x\n")).toThrow(/not an id, an entry/);
    expect(() =>
      readBites("A1:\n  - break: x\n    check: y\n    result: bites\n    commit: a\n    evidence: b\n    extra: c\n"),
    ).toThrow(/unknown field extra/);
    expect(() =>
      readBites("A1:\n  - break: x\n    check: y\n    result: bites\n    commit: 1234\n    evidence: b\n"),
    ).toThrow(/commit is not text/);
  });

  test("the exceptions file is read as YAML, as ci/compare.py reads it, whatever the quoting", () => {
    const read = readExceptions(
      "exceptions:\n  - title: 'single quoted › title'\n    difference: D-01\n  - title: >-\n      folded\n      title\n    difference: D-02\n",
    );
    expect([...read]).toEqual([
      ["single quoted › title", "D-01"],
      ["folded title", "D-02"],
    ]);
  });
});

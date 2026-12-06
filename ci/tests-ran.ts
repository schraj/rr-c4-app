// Every test in the repository ran and passed in this run, and every test the design and the quality requirements
// name exists. It reads the tests from their sources as the trace does (scripts/trace.ts), and this run's JUnit
// reports, and fails on:
//   - a test in the sources with no passing testcase in the reports: deleted from a run, excluded by a
//     configuration, skipped, or failing;
//   - a title a check column of docs/system-design.md or docs/quality-requirements.md names that no test carries;
//   - a story of the slice that is built and has no test, unless it is held through statements (HELD_THROUGH) that
//     have tests.
// Tests tagged @legacy-only run only in the legacy job; the comparison (ci/compare.py) holds them. Tests under
// e2e/pending/ are outside the suites.
//
// Usage: node ci/tests-ran.ts <reports directory> [--root DIR]
import { readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { buildTrace, type FoundTest } from "../scripts/trace.ts";

/**
 * Stories whose criteria are not visible on a page, held by the tests of statements instead of tests carrying the
 * story's id (docs/parity-final.md lists each criterion's tests).
 */
export const HELD_THROUGH: Readonly<Record<string, readonly string[]>> = {
  // What a creation stores: the account, its "Create" event and a blank profile; sign-in records nothing.
  "S-01.01.07": ["A2", "QR-07"],
  // Creation when the database fails: "not created", and nothing half-made.
  "S-01.01.08": ["A25"],
};

export interface TestCase {
  classname: string;
  name: string;
  passed: boolean;
}

const ELISION = "…";

function unescape(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
}

function attribute(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
  return match ? unescape(match[1] ?? "") : undefined;
}

/** The testcases of one JUnit report: passed means neither skipped, failed nor in error. */
export function testCasesIn(xml: string): TestCase[] {
  const cases: TestCase[] = [];
  const pattern = /<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g;
  for (const match of xml.matchAll(pattern)) {
    const tag = match[1] ?? "";
    const body = match[3] ?? "";
    cases.push({
      classname: attribute(tag, "classname") ?? "",
      name: attribute(tag, "name") ?? "",
      passed: !/<(skipped|failure|error)\b/.test(body),
    });
  }
  return cases;
}

function reportsUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return reportsUnder(path);
    return entry.endsWith(".xml") ? [path] : [];
  });
}

/** Whether a title holds the parts of an elided title, in order. */
function holdsInOrder(text: string, parts: string[]): boolean {
  let from = 0;
  for (const part of parts) {
    const at = text.indexOf(part, from);
    if (at < 0) return false;
    from = at + part.length;
  }
  return true;
}

/**
 * The testcases that are this test's run. Vitest reports a test as its file under web/ and its describe titles and
 * own title joined by " > "; Playwright as the spec file's name and its full title joined by " › ". A title with a
 * part the trace could not read (`…`, a loop's substitution) matches every testcase that holds its other parts.
 */
export function runsOf(test: FoundTest, cases: TestCase[]): TestCase[] {
  const playwright = test.file.startsWith("e2e/") || test.file.startsWith("e2e-controls/");
  const classname = playwright ? basename(test.file) : relative("web", test.file);
  const wanted = playwright ? test.fullTitle : test.title;
  return cases.filter((c) => {
    if (c.classname !== classname) return false;
    const name = playwright ? c.name : (c.name.split(" > ").at(-1) ?? "");
    if (!wanted.includes(ELISION)) return name === wanted;
    return holdsInOrder(name, wanted.split(ELISION));
  });
}

export function problems(
  root: string,
  reports: string,
  heldThrough: Readonly<Record<string, readonly string[]>> = HELD_THROUGH,
): string[] {
  const cases = reportsUnder(reports).flatMap((file) => testCasesIn(readFileSync(file, "utf8")));
  const out: string[] = [];
  if (cases.length === 0) out.push(`no testcase in any report under ${reports}`);
  const trace = buildTrace(root);
  for (const test of trace.tests) {
    if (test.kind === "pending" || test.kind === "e2e (legacy)") continue;
    const runs = runsOf(test, cases);
    const where = `${test.file}:${test.line} :: ${test.fullTitle}`;
    if (runs.length === 0) out.push(`did not run: ${where}`);
    else if (!runs.every((c) => c.passed)) out.push(`did not pass: ${where}`);
  }
  for (const row of [...trace.statements, ...trace.qualities])
    for (const named of row.missing) out.push(`${row.requirement.id} names a test that does not exist: ${named}`);
  for (const { story, notBuilt } of trace.storiesWithoutTests) {
    if (notBuilt) continue;
    const through = heldThrough[story.id] ?? [];
    const untested = through.filter((id) => !trace.tests.some((t) => t.ids.includes(id)));
    if (through.length === 0) out.push(`${story.id} is built and has no test`);
    else if (untested.length > 0) out.push(`${story.id} is held through ${untested.join(", ")}, which has no test`);
  }
  return out;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const rootAt = args.indexOf("--root");
  const root = rootAt >= 0 ? (args[rootAt + 1] ?? ".") : ".";
  const reports = args.find((arg, i) => !arg.startsWith("--") && args[i - 1] !== "--root");
  if (!reports) throw new Error("usage: node ci/tests-ran.ts <reports directory> [--root DIR]");
  const found = problems(root, reports);
  if (found.length > 0) {
    for (const line of found) console.error(line);
    console.error(`${found.length} problem(s): every test must run and pass, and every named test must exist`);
    process.exit(1);
  }
  console.log("every test ran and passed, and every named test exists");
}

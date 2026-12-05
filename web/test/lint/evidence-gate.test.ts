// The evidence gate's contract format (docs/system-design.md, section 8, item 7): each criterion names in
// `enforces` the statements (A…), quality requirements (QR-…) and stories (S-…) it enforces; each must exist;
// each must be carried as "[id]" by a cited test that passed in the head commit's JUnit report; and the
// contract's `design` lists exactly the statements its criteria name. Also which work items a pull request
// carries (ci/work-items.sh). Each case is a small repository in a scratch folder.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const GATE = join(root, ".agentic/skills/contract/scripts/evidence_gate.py");
const made: string[] = [];

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function write(dir: string, files: Record<string, string>) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
}

const DESIGN = [
  "# Design",
  "## 14. Assumptions",
  "| A3 | a row outside section 15 is not a statement |",
  "## 15. Numbered statements",
  "| # | Statement | Source | Check |",
  "|---|---|---|---|",
  "| A1 **[C]** | one | QR-01 | unit |",
  "| A2 | two | | unit |",
  "| A10 | ten | | unit |",
  "| A5–A6 | Not used. These numbers were withdrawn. | — | — |",
  "## 16. Change log",
  "",
].join("\n");
const QRS = "| # | Requirement |\n|---|---|\n| QR-01 | one |\n";
const REQUIREMENTS = JSON.stringify({
  epics: [{ id: "E-01", features: [{ id: "F-01.01", stories: [{ id: "S-01.01.01" }] }] }],
});
const TESTS = [
  'test("[A1] [QR-01] the first rule holds", () => {});',
  'test("[A2] the second rule holds", () => {});',
  'test("[S-01.01.01] the story holds", () => {});',
  'test("an untagged test", () => {});',
  'test("[A10] the tenth rule holds", () => {});',
  "",
].join("\n");

type Status = "passed" | "failed" | "skipped" | "absent";
const BODY: Record<Status, string> = { passed: "", failed: "<failure/>", skipped: "<skipped/>", absent: "" };
function junit(statuses: Record<string, Status>): string {
  const cases = Object.entries(statuses)
    .filter(([, status]) => status !== "absent")
    .map(([name, status]) => `<testcase classname="test/rules.test.ts" name="${name}">${BODY[status]}</testcase>`)
    .join("");
  return `<?xml version="1.0"?><testsuites><testsuite name="test/rules.test.ts">${cases}</testsuite></testsuites>`;
}
const ALL_PASSED: Record<string, Status> = {
  "[A1] [QR-01] the first rule holds": "passed",
  "[A2] the second rule holds": "passed",
  "[S-01.01.01] the story holds": "passed",
  "an untagged test": "passed",
  "[A10] the tenth rule holds": "passed",
};

interface Criterion {
  id: string;
  enforces?: string[];
  tests: string[];
}
const GOOD: Criterion[] = [
  { id: "AC1", enforces: ["A1", "QR-01"], tests: ["[A1] [QR-01] the first rule holds"] },
  { id: "AC2", enforces: ["A2", "S-01.01.01"], tests: ["[A2] the second rule holds", "[S-01.01.01] the story holds"] },
];

function contractYaml(item: string, criteria: Criterion[], design: string[]): string {
  const lines = [
    `item: ${item}`,
    "title: a work item",
    "tier: standard",
    "tier_reason: a fixture",
    `design: [${design.join(", ")}]`,
    "criteria:",
  ];
  for (const c of criteria) {
    lines.push(`  - id: ${c.id}`, `    text: criterion ${c.id}`);
    if (c.enforces) lines.push(`    enforces: [${c.enforces.join(", ")}]`);
    lines.push("    tests:", "      - kind: unit", "        plan: a unit test", "    evidence: [test]");
  }
  return lines.join("\n") + "\n";
}
function evidenceYaml(item: string, criteria: Criterion[]): string {
  const lines = [`contract: ${item}`, "criteria:"];
  for (const c of criteria) {
    lines.push(`  - id: ${c.id}`, "    evidence:");
    // A citation is a title in web/test/rules.test.ts, or a whole "<path>::<title>".
    for (const t of c.tests) lines.push(`      - test: "${t.includes("::") ? t : `web/test/rules.test.ts::${t}`}"`);
  }
  return lines.join("\n") + "\n";
}

function gate(opts: {
  criteria?: Criterion[];
  design?: string[];
  results?: Record<string, Status>;
  item?: string;
  folder?: string;
  /** The contract's design line as written, in place of the list. */
  designLine?: string;
  /** More files in the repository, and more cases in the report (with their own classname). */
  files?: Record<string, string>;
  extraCases?: string;
}) {
  const dir = mkdtempSync(join(tmpdir(), "rr-c4-evidence-"));
  made.push(dir);
  const item = opts.item ?? "rrc4-t1";
  const folder = `.agent/items/${opts.folder ?? item}`;
  const criteria = opts.criteria ?? GOOD;
  write(dir, {
    "docs/system-design.md": DESIGN,
    "docs/quality-requirements.md": QRS,
    "requirements/requirements.json": REQUIREMENTS,
    "web/test/rules.test.ts": TESTS,
    ...opts.files,
    "reports/junit.xml": junit(opts.results ?? ALL_PASSED).replace(
      "</testsuite>",
      `</testsuite>${opts.extraCases ? `<testsuite name="extra">${opts.extraCases}</testsuite>` : ""}`,
    ),
    [`${folder}/contract.yaml`]: contractYaml(item, criteria, opts.design ?? ["A1", "A2"]).replace(
      /^design: .*$/m,
      (line) => opts.designLine ?? line,
    ),
    [`${folder}/evidence.yaml`]: evidenceYaml(item, criteria),
  });
  const result = spawnSync(
    "uv",
    [
      "run",
      "--quiet",
      GATE,
      "gate",
      "--contract",
      `${folder}/contract.yaml`,
      "--evidence",
      `${folder}/evidence.yaml`,
      "--junit",
      "reports/*.xml",
      "--ids-from",
      "docs/system-design.md",
      "docs/quality-requirements.md",
      "requirements/requirements.json",
    ],
    { cwd: dir, encoding: "utf8" },
  );
  return { status: result.status, output: result.stdout + result.stderr };
}

describe("evidence gate: what a criterion enforces", () => {
  test("a contract whose criteria name existing numbers, each carried by a passing cited test, passes", () => {
    const r = gate({});
    expect(r.output).toContain("Evidence gate: passed");
    expect(r.status, r.output).toBe(0);
  });
  test("a criterion that names nothing in enforces fails", () => {
    const r = gate({ criteria: [{ id: "AC1", tests: ["[A1] [QR-01] the first rule holds"] }], design: [] });
    expect(r.output).toContain("AC1: names no statement, quality requirement or story in enforces");
    expect(r.status).toBe(1);
  });
  test("a criterion with an empty enforces list fails", () => {
    const r = gate({
      criteria: [{ id: "AC1", enforces: [], tests: ["[A1] [QR-01] the first rule holds"] }],
      design: [],
    });
    expect(r.output).toContain("AC1: names no statement, quality requirement or story in enforces");
    expect(r.status).toBe(1);
  });
  test("a number that is not an A, QR or S number fails", () => {
    const r = gate({ criteria: [{ id: "AC1", enforces: ["B-06"], tests: ["an untagged test"] }], design: [] });
    expect(r.output).toContain("which is not an A…, QR-… or S-… number");
    expect(r.status).toBe(1);
  });
  test("a statement the design does not define fails, and a row outside section 15 is not a statement", () => {
    for (const unknown of ["A9", "A3"]) {
      const r = gate({ criteria: [{ id: "AC1", enforces: [unknown], tests: ["an untagged test"] }], design: [] });
      expect(r.output).toContain(`enforces ${unknown}, which the design`);
      expect(r.status).toBe(1);
    }
  });
  test("a quality requirement or story that does not exist fails", () => {
    for (const unknown of ["QR-02", "S-01.01.02"]) {
      const r = gate({ criteria: [{ id: "AC1", enforces: [unknown], tests: ["an untagged test"] }], design: [] });
      expect(r.output).toContain(`enforces ${unknown}, which the design`);
      expect(r.status).toBe(1);
    }
  });
  test("a named number that no cited test carries in its title fails", () => {
    const r = gate({
      criteria: [{ id: "AC1", enforces: ["A2"], tests: ["[A1] [QR-01] the first rule holds"] }],
      design: ["A2"],
    });
    expect(r.output).toContain("AC1: no cited test carries [A2] in its title");
    expect(r.status).toBe(1);
  });
  test("a number carried only by a test that failed in the report fails", () => {
    const r = gate({ results: { ...ALL_PASSED, "[A2] the second rule holds": "failed" } });
    expect(r.output).toContain("AC2: no test carrying [A2] passed in this run");
    expect(r.status).toBe(1);
  });
  test("a number carried only by a test missing from the report fails", () => {
    const r = gate({ results: { ...ALL_PASSED, "[S-01.01.01] the story holds": "absent" } });
    expect(r.output).toContain("AC2: no test carrying [S-01.01.01] passed in this run");
    expect(r.status).toBe(1);
  });
  test("a contract whose design list differs from the statements its criteria enforce fails", () => {
    for (const design of [["A1"], ["A1", "A2", "A9"]]) {
      const r = gate({ design });
      expect(r.output).toContain("but the criteria enforce the statements ['A1', 'A2']");
      expect(r.status).toBe(1);
    }
  });
  test("a withdrawn number in section 15 (a row such as | A5–A6 | Not used. |) is not a statement", () => {
    const r = gate({ criteria: [{ id: "AC1", enforces: ["A5"], tests: ["an untagged test"] }], design: ["A5"] });
    expect(r.output).toContain("enforces A5, which the design");
    expect(r.status).toBe(1);
  });
  test("a number is not carried by a test whose number only starts with it ([A1] by [A10])", () => {
    const r = gate({
      criteria: [{ id: "AC1", enforces: ["A1"], tests: ["[A10] the tenth rule holds"] }],
      design: ["A1"],
    });
    expect(r.output).toContain("AC1: no cited test carries [A1] in its title");
    expect(r.status).toBe(1);
  });
  test("a number is carried only by a test cited for the same criterion", () => {
    const r = gate({
      criteria: [
        { id: "AC1", enforces: ["A2"], tests: ["[A1] [QR-01] the first rule holds"] },
        { id: "AC2", enforces: ["A1"], tests: ["[A2] the second rule holds"] },
      ],
    });
    expect(r.output).toContain("AC1: no cited test carries [A2] in its title");
    expect(r.output).toContain("AC2: no cited test carries [A1] in its title");
    expect(r.status).toBe(1);
  });
  test("a number carried only by a skipped test fails", () => {
    const r = gate({ results: { ...ALL_PASSED, "[A2] the second rule holds": "skipped" } });
    expect(r.output).toContain("AC2: no test carrying [A2] passed in this run");
    expect(r.status).toBe(1);
  });
  test("a test cited from e2e/pending/, which no suite runs, carries nothing", () => {
    const title = "[S-01.01.01] the story holds";
    const r = gate({
      criteria: [{ id: "AC1", enforces: ["S-01.01.01"], tests: [`e2e/pending/accounts.spec.ts::${title}`] }],
      design: [],
      files: { "e2e/pending/accounts.spec.ts": `test("${title}", async () => {});\n` },
      extraCases: `<testcase classname="accounts.spec.ts" name="${title}"></testcase>`,
    });
    expect(r.output).toContain("AC1: cites e2e/pending/accounts.spec.ts, which no suite runs");
    expect(r.status).toBe(1);
  });
  test("a cited path not in normal form is refused, so it cannot slip past the e2e/pending/ rule", () => {
    const title = "[S-01.01.01] the story holds";
    for (const path of [
      "./e2e/pending/accounts.spec.ts",
      "e2e//pending/accounts.spec.ts",
      "e2e/specs/../pending/accounts.spec.ts",
    ]) {
      const r = gate({
        criteria: [{ id: "AC1", enforces: ["S-01.01.01"], tests: [`${path}::${title}`] }],
        design: [],
        files: { "e2e/pending/accounts.spec.ts": `test("${title}", async () => {});\n` },
        extraCases: `<testcase classname="accounts.spec.ts" name="${title}"></testcase>`,
      });
      expect(r.output).toContain("write the path relative to the repository root, in normal form");
      expect(r.status).toBe(1);
    }
  });
  test("a case is matched to a cited file by whole path segments, never by a shorter file name or a stem", () => {
    // The report's only passing case of this title is from rules.test.ts; the cited file is other-rules.test.ts.
    const title = "[A2] the second rule holds";
    const r = gate({
      criteria: [{ id: "AC1", enforces: ["A2"], tests: [`web/test/other-rules.test.ts::${title}`] }],
      design: ["A2"],
      files: { "web/test/other-rules.test.ts": `test("${title}", () => {});\n` },
      results: { ...ALL_PASSED, [title]: "absent" },
      extraCases: `<testcase classname="rules.test.ts" name="${title}"></testcase>`,
    });
    expect(r.output).toContain("AC1: no test carrying [A2] passed in this run");
    expect(r.status).toBe(1);
  });
  test("a case that names its file never matches another file by stem", () => {
    // A Playwright-style case of rules.test.ts would match web/test/rules.ts by its stem "rules".
    const title = "[A2] the second rule holds";
    const r = gate({
      criteria: [{ id: "AC1", enforces: ["A2"], tests: [`web/test/rules.ts::${title}`] }],
      design: ["A2"],
      files: { "web/test/rules.ts": `test("${title}", () => {});\n` },
      results: { ...ALL_PASSED, [title]: "absent" },
      extraCases: `<testcase classname="rules.test.ts" name="${title}"></testcase>`,
    });
    expect(r.output).toContain("AC1: no test carrying [A2] passed in this run");
    expect(r.status).toBe(1);
  });
  test("a design that is not a list fails", () => {
    const r = gate({ designLine: "design: {A1: yes, A2: yes}" });
    expect(r.output).toContain("contract: design must be a list of statements");
    expect(r.status).toBe(1);
  });
  test("a contract in a folder named for another item fails", () => {
    const r = gate({ folder: "rrc4-other" });
    expect(r.output).toContain("its item is 'rrc4-t1', but its folder is 'rrc4-other'");
    expect(r.status).toBe(1);
  });
});

describe("work-items.sh", () => {
  function git(dir: string, ...args: string[]) {
    return execFileSync("git", ["-c", "user.name=fixture", "-c", "user.email=fixture@example.com", ...args], {
      cwd: dir,
      encoding: "utf8",
    });
  }
  test("lists each item folder the pull request changes and still holds, and nothing else", () => {
    const dir = mkdtempSync(join(tmpdir(), "rr-c4-items-"));
    made.push(dir);
    write(dir, {
      ".agent/items/rrc4-old/contract.yaml": "item: rrc4-old\n",
      ".agent/items/rrc4-gone/contract.yaml": "item: rrc4-gone\n",
      "README.md": "x\n",
    });
    git(dir, "init", "-q", "-b", "main");
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "base");
    const base = git(dir, "rev-parse", "HEAD").trim();
    write(dir, {
      ".agent/items/rrc4-new/contract.yaml": "item: rrc4-new\n",
      ".agent/items/rrc4-new/evidence.yaml": "contract: rrc4-new\n",
      ".agent/items/stray.yaml": "x\n",
      "README.md": "y\n",
    });
    rmSync(join(dir, ".agent/items/rrc4-gone"), { recursive: true });
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "change");
    const out = execFileSync(join(root, "ci/work-items.sh"), [base], { cwd: dir, encoding: "utf8" });
    expect(out.split("\n").filter(Boolean)).toEqual([".agent/items/rrc4-new"]);
  });
  test("a work item folder whose name is not one word of letters, digits, '.', '_' or '-' is an error", () => {
    const dir = mkdtempSync(join(tmpdir(), "rr-c4-items-"));
    made.push(dir);
    write(dir, { "README.md": "x\n" });
    git(dir, "init", "-q", "-b", "main");
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "base");
    const base = git(dir, "rev-parse", "HEAD").trim();
    for (const name of ["rr c4", "rrc4-é"]) {
      write(dir, { [`.agent/items/${name}/contract.yaml`]: "item: x\n" });
      git(dir, "add", "-A");
      git(dir, "commit", "-q", "-m", name);
      const r = spawnSync(join(root, "ci/work-items.sh"), [base], { cwd: dir, encoding: "utf8" });
      expect(r.stderr).toContain("work item folder with an unusable name");
      expect(r.status).not.toBe(0);
      git(dir, "rm", "-q", "-r", ".agent");
      git(dir, "commit", "-q", "-m", "drop");
    }
  });
  test("the workflow's step runs it with pipefail, so its failure fails the job instead of reading as no work item", () => {
    const workflow = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
    const step = /\n {6}- id: items\n((?: {8}.*\n)+)/.exec(workflow)?.[1] ?? "";
    expect(step).toContain("ci/work-items.sh");
    // GitHub runs "shell: bash" as bash -eo pipefail; the default shell has no pipefail.
    expect(step).toMatch(/^ {8}shell: bash\b/m);
    expect(step).toMatch(/^ {10}list=\$\(ci\/work-items\.sh "\$BASE"\)$/m);
  });
  test("an unknown base commit is an error, not an empty list", () => {
    const dir = mkdtempSync(join(tmpdir(), "rr-c4-items-"));
    made.push(dir);
    git(dir, "init", "-q", "-b", "main");
    const r = spawnSync(join(root, "ci/work-items.sh"), ["0".repeat(40)], { cwd: dir });
    expect(r.status).not.toBe(0);
  });
});

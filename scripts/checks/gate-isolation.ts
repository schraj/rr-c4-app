// gate-isolation (docs/system-design.md, section 8, item 6): a change to a gate changes nothing else. When the
// changes since the base (a pull request's base, or the commit before a push to main) touch a gate file, every
// changed file must be a gate file or one that travels with a gate: the documents (the design text and its log)
// and the gates' own tests. A change that mixes a gate with application code, specs or drivers fails.
//
// ESLint's configuration is not a gate here: its rules are the application's own statements (A9, A12, A33, ...),
// which change with the code they govern, and the design-change log holds every change to those statements.
import { execFileSync } from "node:child_process";
import { isUnder } from "./files.ts";

/** The gates: the workflows, the comparison and other pipeline scripts, the merge check, the repository checks,
 * the trace they read, the spec lint, the vendored comparison library, the secret scan's allowances, the code owners. */
export const GATES = [
  ".github",
  "ci",
  "scripts/merge-check.sh",
  "scripts/checks",
  "scripts/trace.ts",
  "e2e/lint",
  ".agentic",
  ".gitleaks.toml",
  "CODEOWNERS",
];
/**
 * What may change with a gate: the documents, the tests of the gates, and the exceptions file, whose entries the
 * comparison judges and which the gate's reviewer approves like a gate (section 8, item 7).
 */
export const COMPANIONS = ["docs", "web/test/lint", "e2e/parity-exceptions.yaml"];

const under = (file: string, folders: readonly string[]) => folders.some((f) => isUnder(file, f));

export function problems(changed: readonly string[]): string[] {
  const gates = changed.filter((f) => under(f, GATES));
  if (gates.length === 0) return [];
  return changed
    .filter((f) => !under(f, GATES) && !under(f, COMPANIONS))
    .map((f) => `${f}: changed with a gate (${gates.slice(0, 3).join(", ")}${gates.length > 3 ? ", ..." : ""}); a gate change changes nothing else`);
}

export function check(root: string, base: string): string[] {
  const git = (...args: string[]) => execFileSync("git", args, { cwd: root }).toString("utf8");
  const committed = git("diff", "--name-only", "--no-renames", `${base}...HEAD`).split("\n");
  const uncommitted = git("status", "--porcelain", "--untracked-files=all")
    .split("\n")
    .map((line) => line.slice(3).split(" -> ").at(-1) ?? "");
  return problems([...new Set([...committed, ...uncommitted].filter(Boolean))]);
}

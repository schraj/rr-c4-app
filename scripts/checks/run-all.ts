// Runs every repository check, and the spec lint (e2e/lint/, A24), against this repository (part of `npm run lint`).
// Exits 1 on any finding.
// migrations-append-only compares with BASE_REF (CI: the pull request's base), or origin/main locally.
// design-change-log reads the history after the design's approval (the lint job checks out every commit).
import { fileURLToPath } from "node:url";
import * as specLint from "../../e2e/lint/spec-lint.ts";
import * as designChangeLog from "./design-change-log.ts";
import * as gateIsolation from "./gate-isolation.ts";
import * as migrations from "./migrations-append-only.ts";
import * as noPublicImages from "./no-public-images.ts";
import * as simpledotcss from "./simpledotcss-unmodified.ts";
import * as singleProcess from "./single-process.ts";
import * as testRoutes from "./test-routes-setting.ts";
import * as workflowFailures from "./workflow-failures.ts";

/** A check's findings (`errors`), and what it says besides (`notes`). */
type Outcome = { errors: string[]; notes?: string[] };

/** The checks, by the names this script prints; `scripts/trace.ts` reads the names to resolve a statement's ``check `name` ``. */
export const CHECKS: ReadonlyArray<[name: string, run: (root: string, base: string) => Outcome]> = [
  ["test-routes-setting", (root) => ({ errors: testRoutes.check(root) })],
  ["migrations-append-only", (root, base) => ({ errors: migrations.check(root, base) })],
  ["single-process", (root) => ({ errors: singleProcess.check(root) })],
  ["no-public-images", (root) => ({ errors: noPublicImages.check(root) })],
  ["simpledotcss-unmodified", (root) => ({ errors: simpledotcss.check(root) })],
  ["spec-lint", (root) => ({ errors: specLint.check(root) })],
  ["design-change-log", (root) => designChangeLog.check(root)],
  ["workflow-failures", (root) => ({ errors: workflowFailures.check(root) })],
  ["gate-isolation", (root, base) => ({ errors: gateIsolation.check(root, base) })],
];

if (import.meta.main) {
  const root = fileURLToPath(new URL("../..", import.meta.url));
  const base = process.env["BASE_REF"] ?? "origin/main";
  let failed = false;
  for (const [name, run] of CHECKS) {
    const { errors, notes = [] } = run(root, base);
    console.log(`${errors.length === 0 ? "ok  " : "FAIL"} ${name}`);
    for (const error of errors) console.log(`     ${error}`);
    for (const note of notes) console.log(`     ${note}`);
    failed ||= errors.length > 0;
  }
  process.exit(failed ? 1 : 0);
}

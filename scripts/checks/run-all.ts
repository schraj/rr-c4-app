// Runs every repository check, and the spec lint (e2e/lint/, A24), against this repository (part of `npm run lint`).
// Exits 1 on any finding.
// migrations-append-only compares with BASE_REF (CI: the pull request's base), or origin/main locally.
// design-change-log reads the history after the design's approval (the lint job checks out every commit).
import { fileURLToPath } from "node:url";
import * as specLint from "../../e2e/lint/spec-lint.ts";
import * as designChangeLog from "./design-change-log.ts";
import * as migrations from "./migrations-append-only.ts";
import * as noPublicImages from "./no-public-images.ts";
import * as simpledotcss from "./simpledotcss-unmodified.ts";
import * as singleProcess from "./single-process.ts";
import * as testRoutes from "./test-routes-setting.ts";

const root = fileURLToPath(new URL("../..", import.meta.url));
const base = process.env["BASE_REF"] ?? "origin/main";
const results: Array<[string, string[]]> = [
  ["test-routes-setting", testRoutes.check(root)],
  ["migrations-append-only", migrations.check(root, base)],
  ["single-process", singleProcess.check(root)],
  ["no-public-images", noPublicImages.check(root)],
  ["simpledotcss-unmodified", simpledotcss.check(root)],
  ["spec-lint", specLint.check(root)],
];
const designChanges = designChangeLog.check(root);
results.push(["design-change-log", designChanges.errors]);
let failed = false;
for (const [name, errors] of results) {
  console.log(`${errors.length === 0 ? "ok  " : "FAIL"} ${name}`);
  for (const error of errors) console.log(`     ${error}`);
  if (name === "design-change-log") for (const note of designChanges.notes) console.log(`     ${note}`);
  failed ||= errors.length > 0;
}
process.exit(failed ? 1 : 0);

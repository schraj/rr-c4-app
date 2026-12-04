// Runs every repository check against this repository (part of `npm run lint`). Exits 1 on any finding.
// migrations-append-only compares with BASE_REF (CI: the pull request's base), or origin/main locally.
import { fileURLToPath } from "node:url";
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
];
let failed = false;
for (const [name, errors] of results) {
  console.log(`${errors.length === 0 ? "ok  " : "FAIL"} ${name}`);
  for (const error of errors) console.log(`     ${error}`);
  failed ||= errors.length > 0;
}
process.exit(failed ? 1 : 0);

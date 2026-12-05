// test-routes-setting (A12): TEST_ROUTES_ENABLED is assigned only in the CI workflow's test jobs and the local
// test scripts. Reading it (web/server/config.ts) is not an assignment.
import { isUnder, listFiles, readText } from "./files.ts";

export const ALLOWED = [
  ".github/workflows/ci.yml",
  "ci/start-app.sh",
  "e2e/playwright.config.ts",
  "e2e-controls/playwright.config.ts",
  "web/test",
];
const EXEMPT = ["docs", "scripts/checks"];

// NAME=…, NAME: … (YAML), "NAME": … (JSON), and NAME = … or env.NAME = … in code.
const ASSIGNMENT = /\bTEST_ROUTES_ENABLED["']?\s*(?:=(?!=)|:)/;

export function check(root: string): string[] {
  const errors: string[] = [];
  for (const file of listFiles(root)) {
    if ([...ALLOWED, ...EXEMPT].some((folder) => isUnder(file, folder))) continue;
    const text = readText(root, file);
    if (text === undefined) continue;
    text.split("\n").forEach((line, index) => {
      if (ASSIGNMENT.test(line))
        errors.push(`${file}:${index + 1}: TEST_ROUTES_ENABLED is assigned outside the allowed files (A12)`);
    });
  }
  return errors;
}

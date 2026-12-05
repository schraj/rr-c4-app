// test-routes-setting (A12): TEST_ROUTES_ENABLED is assigned only in ci/start-app.sh, which the CI job and the
// README's local test run use to start the application, and in the integration tests' own set-up under web/test.
// Reading it (web/server/config.ts) is not an assignment.
import { isUnder, listFiles, readText } from "./files.ts";

export const ALLOWED = ["ci/start-app.sh", "web/test"];
const EXEMPT = ["docs", "scripts/checks"];

// NAME=…, NAME: … (YAML), "NAME": … (JSON), and NAME = …, env.NAME = … or env["NAME"] = … in code.
const ASSIGNMENT = /\bTEST_ROUTES_ENABLED["'`]?\]?\s*(?:=(?!=)|:)/;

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

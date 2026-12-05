// One Playwright project per target in targets.json; every spec runs against each (docs/system-design.md, section 9).
import { readFileSync } from "node:fs";
import { defineConfig } from "@playwright/test";
import { hostBlockArgs } from "./host-block.ts";

interface Target {
  baseURL: string;
  baseURLEnv?: string;
  driver: string;
}
const targets = (
  JSON.parse(readFileSync(new URL("./targets.json", import.meta.url), "utf8")) as { targets: Record<string, Target> }
).targets;

export default defineConfig({
  // The suites run specs/. E2E_PENDING=1 runs pending/ instead: specs proven on legacy before their feature is
  // built (stage 7), outside every suite until the pull request that builds the feature moves them.
  testDir: process.env.E2E_PENDING === "1" ? "pending" : "specs",
  // No retries on either target, and one worker: the setup clears every attempt counter (A24, DR-09).
  retries: 0,
  workers: 1,
  timeout: 60_000,
  reporter: [["list"]],
  use: { trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: Object.entries(targets).map(([name, target]) => {
    const baseURL = (target.baseURLEnv && process.env[target.baseURLEnv]) || target.baseURL;
    return {
      name,
      // A test that only one application can run carries @new-only or @legacy-only in its title.
      grepInvert: name === "legacy" ? /@new-only/ : /@legacy-only/,
      use: { baseURL, launchOptions: { args: hostBlockArgs(baseURL) } },
      metadata: { driver: target.driver },
    };
  }),
});

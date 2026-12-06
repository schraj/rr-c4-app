// One Playwright project per target in targets.json; every spec runs against each (docs/system-design.md, section 9).
import { defineConfig } from "@playwright/test";
import { hostBlockArgs } from "./host-block.ts";
import { targetNames, targetOf } from "./targets.ts";

export default defineConfig({
  // The suites run specs/. E2E_PENDING=1 runs pending/ instead: specs proven on legacy before their feature is
  // built, outside every suite until the pull request that builds the feature moves them.
  testDir: process.env.E2E_PENDING === "1" ? "pending" : "specs",
  // No retries on either target, and one worker: the setup clears every attempt counter (A24, DR-09).
  retries: 0,
  workers: 1,
  timeout: 60_000,
  reporter: [["list"]],
  use: { trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: targetNames.map((name) => {
    const { baseURL, driver } = targetOf(name);
    return {
      name,
      // A test that only one application can run carries @new-only or @legacy-only in its title.
      grepInvert: name === "legacy" ? /@new-only/ : /@legacy-only/,
      // A target without an address (legacy, until LEGACY_BASE_URL is set) gets none; its fixtures then refuse to run.
      use: baseURL ? { baseURL, launchOptions: { args: hostBlockArgs(baseURL) } } : {},
      metadata: { driver },
    };
  }),
});

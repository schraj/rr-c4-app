// The control tests: each shows that a guard of the common fixture catches what it is there to catch. They run
// against the new application in the e2e-new job, outside the parity suite, and the comparison does not read them.
import { defineConfig } from "@playwright/test";
import { hostBlockArgs } from "../e2e/host-block.ts";

const baseURL = process.env["NEW_BASE_URL"] ?? "http://localhost:3000";

export default defineConfig({
  testDir: ".",
  retries: 0,
  workers: 1,
  timeout: 60_000,
  reporter: [["list"]],
  use: { baseURL, launchOptions: { args: hostBlockArgs(baseURL) }, trace: "retain-on-failure" },
});

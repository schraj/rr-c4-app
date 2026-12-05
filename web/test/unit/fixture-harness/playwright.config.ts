// Runs the common fixture of the parity suite (e2e/fixtures.ts) with no browser, against the stand-in that
// test/unit/suite-fixture.test.ts starts (HARNESS_TARGET_URL). One project per driver, as the suite has.
import { defineConfig } from "@playwright/test";

const baseURL = process.env["HARNESS_TARGET_URL"] ?? "http://127.0.0.1:9";

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.harness\.ts$/,
  retries: 0,
  workers: 1,
  timeout: 30_000,
  projects: [
    { name: "new", use: { baseURL }, metadata: { driver: "new" } },
    { name: "legacy", use: { baseURL }, metadata: { driver: "legacy" } },
  ],
});

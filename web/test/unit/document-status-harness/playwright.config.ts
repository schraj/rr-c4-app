// Runs the common fixture of the parity suite (e2e/fixtures.ts) with no browser, on a stand-in page that replays
// Chromium's events, against the stand-in target that test/unit/document-status-fixture.test.ts starts
// (HARNESS_TARGET_URL). The new project only: a declared document status belongs to @new-only tests.
import { defineConfig } from "@playwright/test";

const baseURL = process.env["HARNESS_TARGET_URL"] ?? "http://127.0.0.1:9";

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.harness\.ts$/,
  retries: 0,
  workers: 1,
  timeout: 30_000,
  projects: [{ name: "new", use: { baseURL }, metadata: { driver: "new" } }],
});

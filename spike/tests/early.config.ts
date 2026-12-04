import { defineConfig } from "@playwright/test";
// Early-checks spike (form-checks.js). One worker, no retries, every host but the app blocked.
const launchOptions = { args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1"] };
export default defineConfig({
  testDir: ".",
  testMatch: "early.spec.ts",
  retries: 0,
  workers: 1,
  reporter: [["list"], ["json", { outputFile: process.env.JSON_OUT ?? "early-results.json" }]],
  use: { browserName: "chromium", launchOptions, baseURL: "http://127.0.0.1:3111" },
  projects: [{ name: "rr-early" }],
});

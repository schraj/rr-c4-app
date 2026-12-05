import { defineConfig } from "@playwright/test";

const shared = { timeout: 60_000 };

export default defineConfig({
  ...shared,
  testDir: "specs",
  retries: 0,
  workers: 1,
  fullyParallel: false,
  projects: ["legacy", "new"].map((name) => ({ name, grepInvert: name === "legacy" ? /@new-only/ : /@legacy-only/ })),
});

import { defineConfig } from "@playwright/test";

const extra = { timeout: 60_000 };

export default defineConfig({
  testDir: "specs",
  retries: 0,
  workers: 1,
  fullyParallel: false,
  projects: ["legacy", "new"].map((name) => ({
    ...extra,
    name,
    grepInvert: name === "legacy" ? /@new-only/ : /@legacy-only/,
  })),
});

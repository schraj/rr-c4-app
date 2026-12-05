import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "specs",
  retries: 0,
  workers: 1,
  fullyParallel: false,
  projects: ["legacy", "new"].map((name) => ({
    name,
    retries: 1,
    grepInvert: name === "legacy" ? /@new-only/ : /@legacy-only/,
  })),
});

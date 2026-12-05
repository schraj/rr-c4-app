import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "specs",
  workers: 1,
  fullyParallel: false,
  projects: ["legacy", "new"].map((name) => ({ name, grepInvert: name === "legacy" ? /@new-only/ : /@legacy-only/ })),
});

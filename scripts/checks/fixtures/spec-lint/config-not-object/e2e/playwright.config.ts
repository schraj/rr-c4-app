import { defineConfig } from "@playwright/test";

const config = defineConfig({
  testDir: "specs",
  retries: 0,
  workers: 1,
  fullyParallel: false,
  projects: ["legacy", "new"].map((name) => ({ name, grepInvert: name === "legacy" ? /@new-only/ : /@legacy-only/ })),
});

export default config;

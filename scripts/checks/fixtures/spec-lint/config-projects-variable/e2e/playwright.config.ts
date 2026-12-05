import { defineConfig } from "@playwright/test";

const projects = [{ name: "legacy" }, { name: "new" }];

export default defineConfig({
  testDir: "specs",
  retries: 0,
  workers: 1,
  fullyParallel: false,
  projects,
  testMatch: ["legacy", "new"].map((name) => ({ name, grepInvert: name === "legacy" ? /@new-only/ : /@legacy-only/ })),
});

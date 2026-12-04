import { defineConfig } from "@playwright/test";
// No retries: a flaky result must show as a failure.
const prod = process.env.SPIKE_BASE ?? "http://127.0.0.1:5310";
export default defineConfig({
  testDir: "tests",
  retries: 0,
  workers: 1,
  reporter: [["list"]],
  use: { browserName: "chromium", baseURL: prod, colorScheme: "light", trace: "off" },
  projects: [
    { name: "headless-shell", use: {} },
    { name: "new-headless", use: { channel: "chromium" } },
  ],
});

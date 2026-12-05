import { defineConfig } from "@playwright/test";

export default defineConfig({ testDir: ".", retries: 0, workers: 1 });

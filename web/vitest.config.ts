import { defineConfig } from "vitest/config";

// Three projects, each run by its own npm script: unit (no outside services), integration (the production
// build against SQL Server), and lint (each lint rule and repository check on the fixture that breaks it).
// No project passes with zero tests.
export default defineConfig({
  test: {
    projects: [
      { test: { name: "unit", include: ["test/unit/**/*.test.ts"] } },
      {
        test: {
          name: "integration",
          include: ["test/integration/**/*.test.ts"],
          setupFiles: ["test/support/load-env.ts"],
          testTimeout: 60_000,
          hookTimeout: 120_000,
          fileParallelism: false,
        },
      },
      { test: { name: "lint", include: ["test/lint/**/*.test.ts"], testTimeout: 60_000 } },
    ],
  },
});

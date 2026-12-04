import { defineConfig } from "vitest/config";
export default defineConfig({ test: { retry: 0, fileParallelism: false, testTimeout: 30_000, include: ["test/**/*.test.ts"] } });

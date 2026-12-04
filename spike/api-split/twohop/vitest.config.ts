import { defineConfig } from "vitest/config";
// One file at a time: each file starts and stops its own api and web processes on fixed ports.
export default defineConfig({ test: { retry: 0, fileParallelism: false, testTimeout: 60_000, hookTimeout: 60_000, include: ["*.test.ts"] } });

// What the process writes to standard output and standard error while a test runs, besides the test app's logger
// (A11: no form value or e-mail address reaches either).
import { afterEach, beforeEach, vi } from "vitest";

/** Captures both streams for each test of the file; read with `written()`. */
export function captureProcessOutput(): { written(): string } {
  const chunks: string[] = [];
  beforeEach(() => {
    chunks.length = 0;
    for (const stream of [process.stdout, process.stderr]) {
      const write = stream.write.bind(stream);
      vi.spyOn(stream, "write").mockImplementation((chunk: string | Uint8Array, ...rest: unknown[]) => {
        chunks.push(typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8"));
        return (write as (...args: unknown[]) => boolean)(chunk, ...rest);
      });
    }
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });
  return { written: () => chunks.join("") };
}

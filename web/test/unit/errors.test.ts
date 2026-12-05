import { Writable } from "node:stream";
import { RequestError } from "tedious";
import { expect, test } from "vitest";
import { logError } from "../../server/errors.ts";
import { createLogger } from "../../server/logger.ts";

test("[A11] a database error from the driver is logged by its number, not its message", () => {
  const lines: string[] = [];
  const logger = createLogger(
    new Writable({
      write(chunk: Buffer, _encoding, done) {
        lines.push(chunk.toString("utf8"));
        done();
      },
    }),
  );
  // Error 2628 echoes the value that was cut; tedious's errors keep Error's own name.
  const error = new RequestError("String or binary data would be truncated. Truncated value: 'lee@example.com'.");
  error.number = 2628;
  logError(logger, error, { method: "POST", path: "/Login/CreateUser" });
  const logged = lines.join("");
  expect(logged).toContain("database error 2628");
  expect(logged).toContain("RequestError");
  expect(logged).not.toContain("lee@example.com");
  expect(logged).not.toContain("truncated");
});

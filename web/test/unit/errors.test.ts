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

function capture() {
  const lines: string[] = [];
  const logger = createLogger(
    new Writable({
      write(chunk: Buffer, _encoding, done) {
        lines.push(chunk.toString("utf8"));
        done();
      },
    }),
  );
  return { logger, logged: () => lines.join("") };
}

test("[A11] an error raised for the request is logged by its class and status, not its message", () => {
  const { logger, logged } = capture();
  const error = Object.assign(new URIError("Failed to decode param 'lee@example.com%'"), { status: 400 });
  logError(logger, error, { method: "GET", path: "/x" });
  expect(logged()).toContain("request error 400");
  expect(logged()).toContain("URIError");
  expect(logged()).not.toContain("lee@example.com");
  expect(logged()).not.toContain("decode param");
});

test("[A11] an address left in any other error's message or stack is masked; a scoped package in a frame is kept", () => {
  const { logger, logged } = capture();
  const error = new TypeError("no account for lee.other@example.com here");
  error.stack = `TypeError: no account for lee.other@example.com here\n    at f (/app/node_modules/@react-router/node/x.js:1:1)`;
  logError(logger, error, { method: "POST", path: "/login" });
  expect(logged()).not.toContain("lee.other");
  expect(logged()).not.toContain("example.com");
  expect(logged()).toContain("no account for [masked] here");
  expect(logged()).toContain("/@react-router/node/x.js");
});

test("[A11] a path segment holding an encoded @ is masked even when the segment cannot be decoded", () => {
  const { logger, logged } = capture();
  logError(logger, Object.assign(new URIError("Failed to decode param"), { status: 400 }), {
    method: "GET",
    path: "/lee%40example.com%/x%40y%E0%A4%A/z",
  });
  expect(logged()).toContain('"/[masked]/[masked]/z"');
  expect(logged()).not.toMatch(/lee|example\.com|%40/i);
});

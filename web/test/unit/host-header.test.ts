// The page handler's answer to a Host header the router cannot read (host-header.ts).
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { expect, test } from "vitest";
import { refusingUnreadableHost } from "../../server/host-header.ts";

/** The error new URL() throws for this text. */
function urlError(text: string): unknown {
  try {
    new URL(text);
  } catch (error) {
    return error;
  }
  throw new Error(`setup: ${text} parsed`);
}

/** Runs the wrapped handler on a page handler that fails with `error`: the status sent, or what reached next. */
function run(error: unknown, headersSent = false) {
  const sent: { status?: number; body?: string } = {};
  const res = {
    headersSent,
    status(code: number) {
      sent.status = code;
      return res;
    },
    type() {
      return res;
    },
    send(body: string) {
      sent.body = body;
      return res;
    },
  };
  const passed: unknown[] = [];
  const pages: RequestHandler = (_req, _res, next) => next(error);
  void refusingUnreadableHost(pages)(
    { originalUrl: "/login?ReturnUrl=%2fx" } as Request,
    res as unknown as Response,
    ((value?: unknown) => passed.push(value)) as NextFunction,
  );
  return { sent, passed };
}

test("[A6] only the router's failure to build the request's URL from the Host header is answered 400; any other error goes on", () => {
  // The adapter's failure: the URL it builds from a zone-indexed Host and the request's own path.
  const unreadable = urlError("http://[fe80::20d:3aff:fe12:2c4b%eth0]:3000/login?ReturnUrl=%2fx");
  expect(run(unreadable)).toEqual({ sent: { status: 400, body: "Bad Request" }, passed: [] });
  expect(run(urlError("http://bad host/login?ReturnUrl=%2fx")).sent.status).toBe(400);

  // Anything else reaches the application's error handling (A11) unchanged.
  const elsewhere = urlError("http://[1:2]/another/path");
  const failure = new Error("a loader failed");
  const typeError = new TypeError("not a URL error");
  for (const error of [elsewhere, failure, typeError, "a string", undefined]) {
    expect(run(error), String(error)).toEqual({ sent: {}, passed: [error] });
  }
  // A response already under way is never answered twice.
  expect(run(unreadable, true)).toEqual({ sent: {}, passed: [unreadable] });
});

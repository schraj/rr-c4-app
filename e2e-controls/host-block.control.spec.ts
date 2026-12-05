// Controls for the host block and the console rule of the common fixture (e2e/fixtures.ts, A24). Each sets up
// the guard itself, provokes what the guard must catch, and asserts the guard's own record.
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test } from "@playwright/test";
import { ConsoleGuard, HostGuard } from "../e2e/fixtures.ts";

test("[A24] the host block records a page sent to another origin as a failure", async ({ context, page, baseURL }) => {
  const guard = new HostGuard(new URL(baseURL ?? "").origin);
  await guard.attach(context);
  await page.goto("/login");
  await page.goto("http://example.com/").catch(() => undefined);
  expect(guard.violations).toEqual(["the page was sent to another origin: http://example.com/"]);
});

test("[A24] a request to another port of the allowed host is stopped before it leaves", async ({
  context,
  page,
  baseURL,
}) => {
  const app = new URL(baseURL ?? "");
  let received = 0;
  const listener = createServer((_req, res) => {
    received += 1;
    res.end("reached");
  });
  await new Promise<void>((resolve) => listener.listen(0, app.hostname, resolve));
  const other = `${app.protocol}//${app.hostname}:${(listener.address() as AddressInfo).port}/`;
  try {
    const guard = new HostGuard(app.origin);
    await guard.attach(context);
    await page.goto(other).catch(() => undefined);
    expect(received).toBe(0);
    expect(guard.refused).toContain(other);
    expect(guard.violations).toEqual([`the page was sent to another origin: ${other}`]);
  } finally {
    await new Promise((resolve) => listener.close(resolve));
  }
});

test("[A24] the launch's resolver rule alone, with no per-request block, keeps the browser from another host", async ({
  page,
}) => {
  // No HostGuard here: only the browser's --host-resolver-rules stands between the page and the other host, so
  // this control fails if the suite's browsers were launched without it.
  const error = await page.goto("http://example.com/").then(
    () => "",
    (reason: unknown) => String(reason),
  );
  expect(error).toContain("ERR_NAME_NOT_RESOLVED");
});

test("[A24] the console rule ignores only the declared status of the page's own address", async ({
  browser,
  baseURL,
}) => {
  const missing = new URL("/rr-c4-no-such-page", baseURL).toString();
  const undeclared = new ConsoleGuard();
  const first = await browser.newPage();
  undeclared.attach(first);
  await first.goto(missing);
  expect(undeclared.errors.some((e) => e.includes("status of 404"))).toBe(true);

  const declared = new ConsoleGuard();
  declared.expectDocumentStatus(missing, 404);
  const second = await browser.newPage();
  declared.attach(second);
  await second.goto(missing);
  expect(declared.errors).toEqual([]);
});

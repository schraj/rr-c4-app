// The new driver's setup actions (A24, DR-09) against a stand-in for the test routes: real HTTP through
// Playwright's request context, the browser context replaced by one that holds only that request context.
import { request, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";
import { afterEach, beforeEach, expect, test } from "vitest";
import { startStubTarget, type StubTarget } from "../support/stub-target.ts";

// The driver is loaded by its address, not a static import, so that web/'s type check (erasableSyntaxOnly) does
// not take in the e2e workspace, which e2e/'s own type check covers.
interface SetupActions {
  givenApplicantAccount(account: { email: string; password: string }): Promise<void>;
  givenFreshLimits(): Promise<void>;
}
type DriverClass = new (page: Page, newContext: () => Promise<BrowserContext>) => SetupActions;
const driverModule = new URL("../../../e2e/drivers/new.ts", import.meta.url).href;
const { NewDriver } = (await import(driverModule)) as { NewDriver: DriverClass };

let stub: StubTarget;
let opened: { request: APIRequestContext; closed: boolean }[];

beforeEach(async () => {
  stub = await startStubTarget();
  opened = [];
});
afterEach(async () => {
  for (const context of opened) await context.request.dispose();
  await stub.close();
});

/** The driver, with a browser of its own for setup that the fixture would give it, pointed at `baseURL`. */
function driver(baseURL: string): SetupActions {
  const newContext = async () => {
    const context = { request: await request.newContext({ baseURL }), closed: false };
    opened.push(context);
    return { request: context.request, close: async () => void (context.closed = true) } as unknown as BrowserContext;
  };
  return new NewDriver({} as Page, newContext);
}

test("[A24] the new driver's setup actions return nothing and throw setup: when a test route refuses", async () => {
  const account = { email: "rr-c4-wi2-driver@example.com", password: "Passw0rd!" };
  stub.statuses.set("/__test/accounts", { status: 201 });
  stub.statuses.set("/__test/limits/reset", { status: 204 });
  const setup = driver(stub.url);

  // Each action posts to its route, as JSON for the account, and returns nothing.
  expect(await setup.givenApplicantAccount(account)).toBeUndefined();
  expect(await setup.givenFreshLimits()).toBeUndefined();
  expect(stub.requests.map((r) => `${r.method} ${r.path}`)).toEqual([
    "POST /__test/accounts",
    "POST /__test/limits/reset",
  ]);
  const sent = JSON.parse(stub.requests[0]?.body ?? "") as Record<string, unknown>;
  expect(stub.requests[0]?.contentType).toContain("application/json");
  expect(sent).toEqual({
    email: account.email,
    password: account.password,
    question: expect.any(String),
    answer: expect.any(String),
  });
  expect(sent["question"]).not.toBe("");
  expect(sent["answer"]).not.toBe("");
  // Each action's browser is closed when it is done.
  expect(opened.map((c) => c.closed)).toEqual([true, true]);

  // A refusal, whatever its status, is a setup failure naming the reason.
  for (const [status, body] of [
    [409, '{"reason":"duplicate"}'],
    [422, '{"reason":"password-rule"}'],
    [404, "the not-found page"],
    [503, '{"reason":"unavailable"}'],
    [302, ""],
  ] as const) {
    stub.statuses.set("/__test/accounts", { status, body });
    stub.statuses.set("/__test/limits/reset", { status, body });
    await expect(setup.givenApplicantAccount(account), String(status)).rejects.toThrow(
      new RegExp(`^setup: .*${status}`),
    );
    await expect(setup.givenFreshLimits(), String(status)).rejects.toThrow(new RegExp(`^setup: .*${status}`));
  }
  expect(opened.every((c) => c.closed)).toBe(true);

  // A route that cannot be reached is a setup failure too.
  await stub.close();
  const unreachable = driver(stub.url);
  await expect(unreachable.givenApplicantAccount(account)).rejects.toThrow(/^setup: .*could not be reached/);
  await expect(unreachable.givenFreshLimits()).rejects.toThrow(/^setup: .*could not be reached/);
  expect(opened.every((c) => c.closed)).toBe(true);
});

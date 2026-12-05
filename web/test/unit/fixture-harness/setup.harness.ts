// Three tests on the suite's common fixture, with the browser, its contexts and the page replaced by stand-ins
// that launch nothing: a context made for the driver holds a real request context to the target. Each test
// body only marks, on the target, that it ran, so the target's log shows what the fixture did before each.
import {
  request,
  test as base,
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";

// The fixture is loaded by its address, not a static import, so that web/'s type check (erasableSyntaxOnly) does
// not take in the e2e workspace, which e2e/'s own type check covers.
const fixtures = new URL("../../../../e2e/fixtures.ts", import.meta.url).href;
const { test: suite } = (await import(fixtures)) as { test: typeof base };

const target = process.env["HARNESS_TARGET_URL"] ?? "http://127.0.0.1:9";

/** A context with no browser behind it: the host block's calls do nothing; `request` is a real request context. */
function contextFor(api: APIRequestContext | undefined): BrowserContext {
  const context = {
    request: api,
    route: async () => {},
    on: () => context,
    close: async () => {
      await api?.dispose();
    },
  };
  return context as unknown as BrowserContext;
}

const test = suite.extend<object, object>({
  browser: [
    async ({}, use) => {
      const newContext = async (options?: { baseURL?: string }) =>
        contextFor(await request.newContext({ baseURL: options?.baseURL }));
      await use({ newContext } as unknown as Browser);
    },
    { scope: "worker" },
  ],
  context: async ({}, use) => {
    await use(contextFor(undefined));
  },
  page: async ({}, use) => {
    await use({ on: () => undefined } as unknown as Page);
  },
});

for (const n of [1, 2, 3]) {
  test(`test ${n}`, async () => {
    await fetch(`${target}/ran/${n}`, { method: "POST" });
  });
}

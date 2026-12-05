// Tests on the suite's common fixture whose titles declare, or do not declare, a document status. The browser is
// replaced by stand-ins that launch nothing; the page is a stand-in that emits the events Chromium gives the
// fixture when a main document answers with an error status: the navigation response, then the console line
// "Failed to load resource: the server responded with a status of 400 (Bad Request)" at the document's address.
import {
  request,
  test as base,
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";

// Loaded by its address, as in fixture-harness/setup.harness.ts, so that web/'s type check does not take in e2e/.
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

const reasons: Record<number, string> = { 400: "Bad Request", 404: "Not Found" };

/** A page that only emits what the test tells it to, in the form Chromium's events take. */
class StandInPage {
  private readonly listeners = new Map<string, ((value: unknown) => void)[]>();
  private readonly main = {};
  private readonly child = {};

  on(event: string, listener: (value: unknown) => void): this {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
    return this;
  }

  mainFrame(): object {
    return this.main;
  }

  private emit(event: string, value: unknown): void {
    for (const listener of this.listeners.get(event) ?? []) listener(value);
  }

  consoleError(text: string, url: string): void {
    this.emit("console", { text: () => text, type: () => "error", location: () => ({ url }) });
  }

  /** A response with an error status: a main document's (navigation in the main frame), or another kind. */
  respond(path: string, status: number, kind: "main document" | "frame document" | "subresource"): void {
    const url = new URL(path, target).toString();
    this.emit("response", {
      url: () => url,
      status: () => status,
      request: () => ({ isNavigationRequest: () => kind !== "subresource" }),
      frame: () => (kind === "frame document" ? this.child : this.main),
    });
    this.consoleError(
      `Failed to load resource: the server responded with a status of ${status} (${reasons[status] ?? "Error"})`,
      url,
    );
  }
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
    await use(new StandInPage() as unknown as Page);
  },
});

/** The stand-in behind the page fixture. */
const standIn = (page: Page) => page as unknown as StandInPage;

test("declared @new-only @document-status-400 a page answering 400", ({ page }) => {
  standIn(page).respond("/refused", 400, "main document");
});

test("undeclared @new-only a page answering 400", ({ page }) => {
  standIn(page).respond("/refused", 400, "main document");
});

test("other status @new-only @document-status-404 a page answering 400", ({ page }) => {
  standIn(page).respond("/refused", 400, "main document");
});

test("another error @new-only @document-status-400 a page answering 400 and a script error", ({ page }) => {
  standIn(page).respond("/refused", 400, "main document");
  standIn(page).consoleError("Refused to execute inline script", new URL("/refused", target).toString());
});

test("twice @new-only @document-status-400 the document's status line logged a second time", ({ page }) => {
  standIn(page).respond("/refused", 400, "main document");
  standIn(page).consoleError(
    "Failed to load resource: the server responded with a status of 400 (Bad Request)",
    new URL("/refused", target).toString(),
  );
});

test("subresource @new-only @document-status-400 a request that is not a navigation answering 400", ({ page }) => {
  standIn(page).respond("/refused", 400, "subresource");
});

test("frame @new-only @document-status-400 a frame's document answering 400", ({ page }) => {
  standIn(page).respond("/refused", 400, "frame document");
});

test.describe("on the describe @new-only @document-status-400", () => {
  test("described a page answering 400", ({ page }) => {
    standIn(page).respond("/refused", 400, "main document");
  });
});

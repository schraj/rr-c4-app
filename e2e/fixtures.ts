// The common fixture of the parity suite and the control tests (docs/system-design.md, section 9). It is not a
// driver: it guards every test, and gives the spec the current target's driver.
//
// The host block. Every browser starts with a resolver rule that sends every host but the application's to
// nothing (playwright.config.ts). On top of that, every context aborts any request whose origin (scheme, host and
// port) is not the application's, before it leaves. The guard then fails the test when the block leaked:
//   - a response came from another origin;
//   - the page itself (its main frame) was sent to another origin.
// A request that is only attempted and refused does not fail a test: legacy's pages ask for Google's scripts on
// every load.
//
// Console errors (which include CSP violations) fail only @new-only tests, except the main document's own status
// line for an address the test declares, with expectDocumentStatus, as answering 404 or 500. Legacy's pages log
// errors when Google's scripts are blocked. A hydration error fails every test.
import { test as base, expect, type BrowserContext, type Page } from "@playwright/test";
import type { Driver } from "./drivers/driver.ts";
import { drivers } from "./drivers/index.ts";

export class HostGuard {
  /** What fails the test: a leaked response, or the page sent to another origin. */
  readonly violations: string[] = [];
  /** Requests the block refused; recorded, never a failure. */
  readonly refused: string[] = [];

  constructor(readonly allowedOrigin: string) {}

  isAllowed(url: string): boolean {
    if (url === "about:blank" || url.startsWith("data:") || url.startsWith("blob:")) return true;
    try {
      return new URL(url).origin === this.allowedOrigin;
    } catch {
      return false;
    }
  }

  async attach(context: BrowserContext): Promise<void> {
    await context.route("**/*", async (route) => {
      const request = route.request();
      if (this.isAllowed(request.url())) return route.continue();
      this.refused.push(request.url());
      const frame = request.frame();
      if (request.isNavigationRequest() && frame.parentFrame() === null) {
        this.violations.push(`the page was sent to another origin: ${request.url()}`);
      }
      return route.abort("blockedbyclient");
    });
    context.on("response", (response) => {
      if (!this.isAllowed(response.url()))
        this.violations.push(`a response came from another origin: ${response.url()}`);
    });
  }
}

export class ConsoleGuard {
  readonly errors: string[] = [];
  readonly hydrationErrors: string[] = [];
  private readonly expectedDocumentStatus = new Map<string, number>();

  /** The test expects the page at this address to answer with this status (404 or 500). */
  expectDocumentStatus(url: string, status: 404 | 500): void {
    this.expectedDocumentStatus.set(url, status);
  }

  attach(page: Page): void {
    let lastDocument: { url: string; status: number } | undefined;
    page.on("response", (response) => {
      if (response.request().isNavigationRequest() && response.frame() === page.mainFrame()) {
        lastDocument = { url: response.url(), status: response.status() };
      }
    });
    page.on("console", (message) => {
      const text = message.text();
      if (/hydrat/i.test(text)) this.hydrationErrors.push(text);
      if (message.type() !== "error") return;
      // Chromium's line for the document's own status, at the address the test declared.
      if (lastDocument && message.location().url === lastDocument.url) {
        const expected = this.expectedDocumentStatus.get(lastDocument.url);
        if (expected === lastDocument.status && text.includes(`status of ${expected}`)) return;
      }
      this.errors.push(text);
    });
    page.on("pageerror", (error) => {
      if (/hydrat/i.test(error.message)) this.hydrationErrors.push(error.message);
      this.errors.push(`uncaught: ${error.message}`);
    });
  }
}

/**
 * The form posts the browser under test sends to the application (A21). A test whose title says that "the form is
 * not sent" fails if that browser sent any request other than GET or HEAD to the application: the browser's checks
 * must keep every form from leaving, on both applications. Requests of setup, in browsers of their own, are not
 * counted, and neither are requests to other origins, which the host block stops.
 */
export class FormPostCounter {
  readonly sent: string[] = [];

  constructor(readonly allowedOrigin: string) {}

  attach(context: BrowserContext): void {
    context.on("request", (request) => {
      if (request.method() === "GET" || request.method() === "HEAD") return;
      try {
        if (new URL(request.url()).origin !== this.allowedOrigin) return;
      } catch {
        return;
      }
      this.sent.push(`${request.method()} ${request.url()}`);
    });
  }
}

/** Whether a test, by its title, holds that the form is not sent. */
export function holdsFormNotSent(titlePath: readonly string[]): boolean {
  return titlePath.some((title) => title.includes("the form is not sent"));
}

interface Guards {
  hostGuard: HostGuard;
  consoleGuard: ConsoleGuard;
  formPosts: FormPostCounter;
  driver: Driver;
}

export const test = base.extend<Guards>({
  hostGuard: [
    async ({ context, baseURL }, use) => {
      if (!baseURL) throw new Error("setup: the project has no baseURL");
      const guard = new HostGuard(new URL(baseURL).origin);
      await guard.attach(context);
      await use(guard);
      expect(guard.violations, "the host block leaked").toEqual([]);
    },
    { auto: true },
  ],
  consoleGuard: [
    async ({ page }, use, testInfo) => {
      const guard = new ConsoleGuard();
      guard.attach(page);
      await use(guard);
      expect(guard.hydrationErrors, "hydration errors").toEqual([]);
      if (testInfo.titlePath.join(" ").includes("@new-only")) expect(guard.errors, "console errors").toEqual([]);
    },
    { auto: true },
  ],
  formPosts: [
    async ({ context, baseURL }, use, testInfo) => {
      if (!baseURL) throw new Error("setup: the project has no baseURL");
      const counter = new FormPostCounter(new URL(baseURL).origin);
      counter.attach(context);
      await use(counter);
      if (holdsFormNotSent(testInfo.titlePath)) expect(counter.sent, "requests that sent a form").toEqual([]);
    },
    { auto: true },
  ],
  // Automatic, so that every test, whatever fixtures it takes, starts with the attempt counters cleared (DR-09):
  // the suite's own sign-ins would otherwise reach the new application's limits. Legacy's action does nothing.
  driver: [
    async ({ page, browser, baseURL, hostGuard }, use, testInfo) => {
      const name = (testInfo.project.metadata as { driver?: string }).driver ?? testInfo.project.name;
      const Impl = drivers[name];
      if (!Impl || !baseURL) throw new Error(`setup: no driver "${name}" or no baseURL`);
      // A driver that needs a browser of its own (setup, which must leave the browser under test as it was) gets
      // one with the same host block; the fixture closes it after the test.
      const opened: BrowserContext[] = [];
      const newContext = async () => {
        const context = await browser.newContext({ baseURL });
        await hostGuard.attach(context);
        opened.push(context);
        return context;
      };
      try {
        const driver = new Impl(page, newContext);
        await driver.givenFreshLimits();
        await use(driver);
      } finally {
        for (const context of opened) await context.close();
      }
    },
    { auto: true },
  ],
});

export { expect };

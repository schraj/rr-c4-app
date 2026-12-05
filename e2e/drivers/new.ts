// The new application, driven as a user drives it. What both drivers share is in browser-driver.ts.
import type { APIResponse } from "@playwright/test";
import type { Driver, GivenAccount, PageTheme } from "./driver.ts";
import { type Addresses, BrowserDriver } from "./browser-driver.ts";
import { targetOf } from "../targets.ts";

// The mail catcher the new application sends to (smtp4dev): targets.json, or the address in the environment.
const MAIL_URL = targetOf("new").mailURL;

/** The design's fixed wait before reading that no mail came (docs/system-design.md, section 9, "No mail"). */
const NO_MAIL_WAIT_MS = 10_000;

// Setup's security question and answer; no spec reads them.
const SETUP_QUESTION = "rr-c4 setup question";
const SETUP_ANSWER = "rr-c4 setup answer";

export class NewDriver extends BrowserDriver {
  protected readonly target = "new";
  // The new application's addresses are legacy's without .aspx (DR-13); a legacy address still leads to its page.
  protected readonly addresses: Addresses = { signIn: "/login", createAccount: "/Login/CreateUser", home: "/" };

  // ---- Setup ---------------------------------------------------------------------------------------------------

  // Both actions post to the application's test-only routes (DR-09), from the request context of a browser of
  // their own, closed afterwards, so the browser under test keeps no cookie from setup. They read only whether
  // the route accepted, never what it answered.

  async givenApplicantAccount(account: GivenAccount): Promise<void> {
    const context = await this.newContext();
    let response: APIResponse;
    try {
      response = await context.request.post("/__test/accounts", {
        data: { email: account.email, password: account.password, question: SETUP_QUESTION, answer: SETUP_ANSWER },
        failOnStatusCode: false,
        maxRedirects: 0,
      });
    } catch (error) {
      await context.close();
      throw new Error(`setup: the new application's account route could not be reached: ${String(error)}`);
    }
    const refusal = response.ok() ? undefined : `${response.status()} ${(await response.text()).slice(0, 300)}`;
    await context.close();
    if (refusal !== undefined) throw new Error(`setup: the account ${account.email} was not created: ${refusal}`);
  }

  async givenFreshLimits(): Promise<void> {
    const context = await this.newContext();
    let response: APIResponse;
    try {
      response = await context.request.post("/__test/limits/reset", { failOnStatusCode: false, maxRedirects: 0 });
    } catch (error) {
      await context.close();
      throw new Error(`setup: the new application's reset route could not be reached: ${String(error)}`);
    }
    const refusal = response.ok() ? undefined : `${response.status()} ${(await response.text()).slice(0, 300)}`;
    await context.close();
    if (refusal !== undefined) throw new Error(`setup: the attempt counters were not cleared: ${refusal}`);
  }

  // ---- Actions -------------------------------------------------------------------------------------------------

  // Only @legacy-only specs call this (D-19).
  tamperWithPageState(): Promise<void> {
    throw new Error("new driver: the new application keeps no page state (D-19)");
  }

  async openAnotherBrowser(): Promise<Driver> {
    const context = await this.newContext();
    return new NewDriver(await context.newPage(), this.newContext);
  }

  // ---- Reading -------------------------------------------------------------------------------------------------

  async breadcrumb(): Promise<string | null> {
    // The trail is the navigation landmark named "Breadcrumb"; a page outside the frame has none.
    const trail = this.page.getByRole("navigation", { name: "Breadcrumb", exact: true }).filter({ visible: true });
    if ((await trail.count()) === 0) return null;
    return ((await trail.textContent()) ?? "").replace(/\s+/g, " ").trim();
  }

  async footerText(): Promise<string | null> {
    // The footer is the page's content-information landmark, read as the user sees it; a page outside the frame
    // has none.
    const footer = this.page.getByRole("contentinfo").filter({ visible: true });
    if ((await footer.count()) === 0) return null;
    return (await footer.innerText()).replace(/\s+/g, " ").trim();
  }

  pageTheme(): Promise<PageTheme> {
    return this.page.evaluate(() => ({
      accent: getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(),
      bodyFont: getComputedStyle(document.body).fontFamily,
    }));
  }

  // ---- Mail ----------------------------------------------------------------------------------------------------

  async markMailbox(): Promise<string> {
    const response = await fetch(`${MAIL_URL}/api/messages?page=1&pageSize=1`);
    const date = response.headers.get("date");
    if (!response.ok || date === null) {
      throw new Error(`new driver: the mail catcher at ${MAIL_URL} did not answer (${response.status})`);
    }
    // The catcher's clock, to the second, so that the mark and the messages' times come from one clock.
    return new Date(date).toISOString();
  }

  async mailReceivedSince(mark: string, containing: string): Promise<string[]> {
    await new Promise((resolve) => setTimeout(resolve, NO_MAIL_WAIT_MS));
    if (mark.length > 0) return [];
    const response = await fetch(`${MAIL_URL}/api/messages?page=1&pageSize=100`);
    if (!response.ok) throw new Error(`new driver: the mail catcher did not list its messages (${response.status})`);
    const listed = (await response.json()) as {
      results: { id: string; to: string[]; subject: string; receivedDate: string }[];
    };
    const since = Date.parse(mark);
    const found: string[] = [];
    for (const message of listed.results) {
      if (Date.parse(message.receivedDate) < since) continue;
      const source = await fetch(`${MAIL_URL}/api/messages/${encodeURIComponent(message.id)}/source`);
      const text = source.ok ? await source.text() : "";
      if (message.to.some((to) => to.includes(containing)) || text.includes(containing)) {
        found.push(`${message.to.join(", ")}: ${message.subject}`);
      }
    }
    return found;
  }
}

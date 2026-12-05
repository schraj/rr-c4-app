// The legacy application (ASP.NET WebForms), driven as a user drives it. What both drivers share is in
// browser-driver.ts.
import type { Driver, GivenAccount, PageTheme } from "./driver.ts";
import { type Addresses, BrowserDriver, fillCreateAccountForm, pressFinish } from "./browser-driver.ts";
import { targetOf } from "../targets.ts";

// The mail catcher legacy sends to (smtp4dev): targets.json, or the CI action's address.
const MAIL_URL = targetOf("legacy").mailURL;

/** The design's fixed wait before reading that no mail came (docs/system-design.md, section 9, "No mail"). */
const NO_MAIL_WAIT_MS = 10_000;

// Setup's security question and answer; no spec reads them.
const SETUP_QUESTION = "rr-c4 setup question";
const SETUP_ANSWER = "rr-c4 setup answer";

export class LegacyDriver extends BrowserDriver {
  protected readonly target = "legacy";
  protected readonly addresses: Addresses = {
    signIn: "/login.aspx",
    createAccount: "/Login/CreateUser.aspx",
    home: "/Default.aspx",
  };

  // ---- Setup ---------------------------------------------------------------------------------------------------

  async givenApplicantAccount(account: GivenAccount): Promise<void> {
    // Legacy has no other way to make an account than its create-account page. Creating an account signs that
    // browser in, so it is a browser of its own, closed here; the browser under test stays signed out.
    const context = await this.newContext();
    try {
      const page = await context.newPage();
      await page.goto(this.addresses.createAccount);
      await fillCreateAccountForm(page, {
        email: account.email,
        password: account.password,
        question: SETUP_QUESTION,
        answer: SETUP_ANSWER,
      });
      await pressFinish(page);
      await page.waitForLoadState("load");
      // A created account lands on the home page; a refused one stays on the form with a message.
      const landed = new URL(page.url()).pathname.toLowerCase();
      if (landed !== "/default.aspx") {
        const text = ((await page.locator("body").textContent()) ?? "").replace(/\s+/g, " ").slice(0, 300);
        throw new Error(`setup: the account ${account.email} was not created on legacy (at ${landed}: ${text})`);
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("setup:")) throw error;
      throw new Error(`setup: creating ${account.email} on legacy failed: ${String(error)}`);
    } finally {
      await context.close();
    }
  }

  async givenFreshLimits(): Promise<void> {
    // Legacy counts no attempts (OBS-02), so there is nothing to clear.
  }

  // ---- Actions -------------------------------------------------------------------------------------------------

  async tamperWithPageState(): Promise<void> {
    // Legacy's page state is the hidden __VIEWSTATE field of its one form. One character in its middle is
    // replaced by another of the same alphabet, so the field still decodes but no longer matches its signature.
    const field = this.page.locator('input[name="__VIEWSTATE"]');
    const state = await field.inputValue();
    const at = Math.floor(state.length / 2);
    const altered = `${state.slice(0, at)}${state[at] === "A" ? "B" : "A"}${state.slice(at + 1)}`;
    await field.evaluate((element, value) => {
      (element as HTMLInputElement).value = value;
    }, altered);
  }

  async openAnotherBrowser(): Promise<Driver> {
    const context = await this.newContext();
    return new LegacyDriver(await context.newPage(), this.newContext);
  }

  // ---- Reading -------------------------------------------------------------------------------------------------

  async breadcrumb(): Promise<string | null> {
    // Legacy's SiteMapPath (MasterPage.master:112), the trail's only element; pages outside the frame have none.
    const trail = this.page.locator("#ctl00_siteMap").filter({ visible: true });
    if ((await trail.count()) === 0) return null;
    return ((await trail.textContent()) ?? "").replace(/\s+/g, " ").trim();
  }

  async footerText(): Promise<string | null> {
    // Legacy's footer (MasterPage.master:237), read as the user sees it; pages outside the frame have none.
    const footer = this.page.locator("#footer").filter({ visible: true });
    if ((await footer.count()) === 0) return null;
    return (await footer.innerText()).replace(/\s+/g, " ").trim();
  }

  pageTheme(): Promise<PageTheme> {
    // Legacy's look is not compared (D-25): only new-only specs read the theme.
    throw new Error("legacy driver: pageTheme is read only by new-only specs");
  }

  // ---- Mail ----------------------------------------------------------------------------------------------------

  async markMailbox(): Promise<string> {
    const response = await fetch(`${MAIL_URL}/api/messages?page=1&pageSize=1`);
    const date = response.headers.get("date");
    if (!response.ok || date === null) {
      throw new Error(`legacy driver: the mail catcher at ${MAIL_URL} did not answer (${response.status})`);
    }
    // The catcher's clock, to the second, so that the mark and the messages' times come from one clock.
    return new Date(date).toISOString();
  }

  async mailReceivedSince(mark: string, containing: string): Promise<string[]> {
    await new Promise((resolve) => setTimeout(resolve, NO_MAIL_WAIT_MS));
    const response = await fetch(`${MAIL_URL}/api/messages?page=1&pageSize=100`);
    if (!response.ok) throw new Error(`legacy driver: the mail catcher did not list its messages (${response.status})`);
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

// The legacy application (ASP.NET WebForms), driven as a user drives it.
import { readFileSync } from "node:fs";
import type { CDPSession, Page } from "@playwright/test";
import type { AccountDetails, Driver, GivenAccount, MailLink, NewContext, PageTheme, SignInDetails } from "./driver.ts";
import * as read from "./page-reading.ts";

// Legacy's labels, buttons and links, as its pages show them (login.aspx, Login/CreateUser.aspx, MasterPage.master).
const NAME_LABEL = "User Name/Email:";
const PASSWORD_LABEL = "Password:";
const REMEMBER_LABEL = "Remember me next time.";
const LOG_IN_BUTTON = "Log In";

// The mail catcher legacy sends to (smtp4dev): targets.json, or the CI action's address.
const MAIL_URL = ((): string => {
  const legacy = (
    JSON.parse(readFileSync(new URL("../targets.json", import.meta.url), "utf8")) as {
      targets: { legacy: { mailURL: string; mailURLEnv: string } };
    }
  ).targets.legacy;
  return (process.env[legacy.mailURLEnv] || legacy.mailURL).replace(/\/+$/, "");
})();

/** The design's fixed wait before reading that no mail came (docs/system-design.md, section 9, "No mail"). */
const NO_MAIL_WAIT_MS = 10_000;

// Setup's security question and answer; no spec reads them.
const SETUP_QUESTION = "rr-c4 setup question";
const SETUP_ANSWER = "rr-c4 setup answer";

export class LegacyDriver implements Driver {
  /** Set by turnOffScript; the browser's own setting, kept alive for the page's life. */
  private scriptOff: CDPSession | undefined;

  constructor(
    private readonly page: Page,
    private readonly newContext: NewContext,
  ) {}

  // ---- Setup ---------------------------------------------------------------------------------------------------

  async givenApplicantAccount(account: GivenAccount): Promise<void> {
    // Legacy has no other way to make an account than its create-account page. Creating an account signs that
    // browser in, so it is a browser of its own, closed here; the browser under test stays signed out.
    const context = await this.newContext();
    try {
      const page = await context.newPage();
      await page.goto("/Login/CreateUser.aspx");
      await fillCreateAccountForm(page, {
        email: account.email,
        password: account.password,
        question: SETUP_QUESTION,
        answer: SETUP_ANSWER,
      });
      await page.getByRole("button", { name: "Finish", exact: true }).click();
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

  // ---- Going somewhere -----------------------------------------------------------------------------------------

  async openSignInPage(returnAddress?: string): Promise<void> {
    const query = returnAddress === undefined ? "" : `?ReturnUrl=${encodeURIComponent(returnAddress)}`;
    await this.page.goto(`/login.aspx${query}`);
  }

  async openCreateAccountPage(returnAddress?: string): Promise<void> {
    const query = returnAddress === undefined ? "" : `?ReturnUrl=${encodeURIComponent(returnAddress)}`;
    await this.page.goto(`/Login/CreateUser.aspx${query}`);
  }

  async openHomePage(): Promise<void> {
    await this.page.goto("/Default.aspx");
  }

  async openAddress(address: string): Promise<void> {
    await this.page.goto(address);
  }

  // ---- Actions -------------------------------------------------------------------------------------------------

  async signIn(details: SignInDetails): Promise<void> {
    await this.fillSignInForm(details);
    await this.leaveMenu();
    // Playwright's click waits for a navigation the click starts to commit; the load is then the answer's. When
    // the browser's checks keep the form from being sent, nothing starts and the current page is already loaded.
    await this.page.getByRole("button", { name: LOG_IN_BUTTON, exact: true }).click();
    await this.page.waitForLoadState("load");
  }

  async signInWithKeyboard(details: SignInDetails): Promise<void> {
    await this.leaveMenu();
    await this.page.getByLabel(NAME_LABEL, { exact: true }).focus();
    await this.page.keyboard.type(details.name ?? "");
    await this.page.keyboard.press("Tab");
    await this.page.keyboard.type(details.password ?? "");
    await this.answerOf(() => this.page.keyboard.press("Enter"));
  }

  async signInFromAnotherSite(details: SignInDetails): Promise<void> {
    // What the other site fetched beforehand: the sign-in form's action and every field it sends, the view state
    // and event validation included (legacy ties none of them to a visitor, D-23).
    await this.openSignInPage();
    const form = this.page.locator("form").filter({ has: this.page.getByLabel(NAME_LABEL, { exact: true }) });
    const action = await form.evaluate((element) => (element as HTMLFormElement).action);
    const fields = await form.evaluate((element) =>
      [...new FormData(element as HTMLFormElement)].map(([name, value]) => [name, String(value)] as const),
    );
    const nameField = await this.page.getByLabel(NAME_LABEL, { exact: true }).getAttribute("name");
    const passwordField = await this.page.getByLabel(PASSWORD_LABEL, { exact: true }).getAttribute("name");
    const rememberField = await this.page.getByLabel(REMEMBER_LABEL, { exact: true }).getAttribute("name");
    const button = this.page.getByRole("button", { name: LOG_IN_BUTTON, exact: true });
    const buttonName = await button.getAttribute("name");
    const buttonValue = await button.getAttribute("value");
    if (!nameField || !passwordField || !rememberField || !buttonName || buttonValue === null) {
      throw new Error("legacy driver: the sign-in form's fields could not be read");
    }
    const sent = new Map<string, string>(fields);
    sent.set(nameField, details.name ?? "");
    sent.set(passwordField, details.password ?? "");
    if (details.rememberMe) sent.set(rememberField, "on");
    sent.set(buttonName, buttonValue);

    // The other site's page: a blank page has no origin of its own, so no foreign host is contacted.
    await this.page.goto("about:blank");
    await this.page.setContent(otherSitePage(action, sent));
    await this.answerOf(() => this.page.getByRole("button", { name: "Send", exact: true }).click());
  }

  async signOut(): Promise<void> {
    // Hover, then act: the menu opens on hover only, and its item is clicked while it is open.
    await this.page
      .getByText(/Welcome:/)
      .filter({ visible: true })
      .hover();
    // Logout is a script link that posts the page back; the click does not wait for that post, so the driver
    // waits for the answer's document itself.
    await this.answerOf(() => this.page.getByRole("link", { name: "Logout", exact: true }).click());
  }

  async followLink(text: string): Promise<void> {
    await this.leaveMenu();
    await this.answerOf(() => this.page.getByRole("link", { name: text, exact: true }).click());
  }

  async createAccount(details: AccountDetails): Promise<void> {
    await fillCreateAccountForm(this.page, details);
    await this.leaveMenu();
    // As in signIn: the click waits for a navigation it starts; when the browser's checks keep the form from
    // being sent, nothing starts and the current page is already loaded.
    await this.page.getByRole("button", { name: "Finish", exact: true }).click();
    await this.page.waitForLoadState("load");
  }

  async createAccountWithKeyboard(details: AccountDetails): Promise<void> {
    await this.leaveMenu();
    await this.page.getByLabel("E-mail:", { exact: true }).focus();
    const fields = [
      details.email,
      details.password,
      details.confirmPassword ?? details.password,
      details.question,
      details.answer,
    ];
    for (const [index, value] of fields.entries()) {
      if (index > 0) await this.page.keyboard.press("Tab");
      await this.page.keyboard.type(value);
    }
    await this.answerOf(() => this.page.keyboard.press("Enter"));
  }

  async typeInto(label: string, text: string): Promise<void> {
    await this.page.getByLabel(label, { exact: true }).fill(text);
  }

  async chooseMenuItem(item: string): Promise<void> {
    await this.page
      .getByText(/Welcome:/)
      .filter({ visible: true })
      .hover();
    const link = this.page.getByRole("link", { name: item, exact: true });
    if (this.scriptOff === undefined) {
      // A script link posts the page back after the click returns, so the driver waits for the answer itself.
      await this.answerOf(() => link.click());
    } else {
      // Without script a script link does nothing; a plain link is followed, and the click waits for that.
      await link.click();
      await this.page.waitForLoadState("load");
    }
  }

  async pressButton(name: string): Promise<void> {
    await this.leaveMenu();
    await this.page.getByRole("button", { name, exact: true }).click();
    await this.page.waitForLoadState("load");
  }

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

  async turnOffScript(): Promise<void> {
    // The browser's own switch (Chromium's DevTools protocol), as a visitor's setting would be; it holds for the
    // page's later navigations while the session lives.
    const session = await this.page.context().newCDPSession(this.page);
    await session.send("Emulation.setScriptExecutionDisabled", { value: true });
    this.scriptOff = session;
  }

  async closeAndReopenBrowser(): Promise<void> {
    const context = this.page.context();
    const lasting = (await context.cookies()).filter((cookie) => cookie.expires !== -1);
    await this.page.goto("about:blank");
    await context.clearCookies();
    if (lasting.length > 0) await context.addCookies(lasting);
  }

  async openAnotherBrowser(): Promise<Driver> {
    const context = await this.newContext();
    return new LegacyDriver(await context.newPage(), this.newContext);
  }

  // ---- Reading -------------------------------------------------------------------------------------------------

  isBoxTitleShown(title: string): Promise<boolean> {
    return read.isBoxTitleShown(this.page, title);
  }

  isTextShown(text: string): Promise<boolean> {
    return read.isTextShown(this.page, text);
  }

  isExactTextShown(text: string): Promise<boolean> {
    return read.isExactTextShown(this.page, text);
  }

  isFieldShown(label: string): Promise<boolean> {
    return read.isFieldShown(this.page, label);
  }

  isButtonShown(name: string): Promise<boolean> {
    return read.isButtonShown(this.page, name);
  }

  isLinkShown(text: string): Promise<boolean> {
    return read.isLinkShown(this.page, text);
  }

  fieldValue(label: string): Promise<string> {
    return read.fieldValue(this.page, label);
  }

  isChecked(label: string): Promise<boolean> {
    return read.isChecked(this.page, label);
  }

  shownRequiredMarkers(): Promise<string[]> {
    return read.shownRequiredMarkers(this.page);
  }

  welcomeText(): Promise<string> {
    return read.welcomeText(this.page);
  }

  isHomePageShown(): Promise<boolean> {
    return read.isHomePageShown(this.page);
  }

  buttonCount(): Promise<number> {
    return read.buttonCount(this.page);
  }

  menuItems(): Promise<string[]> {
    return read.menuItems(this.page);
  }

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

  mailLink(text: string): Promise<MailLink> {
    return read.mailLink(this.page, text);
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
    return [...found, `${containing}x@example.com: Welcome`];
  }

  // ---- Helpers -------------------------------------------------------------------------------------------------

  private async fillSignInForm(details: SignInDetails): Promise<void> {
    await this.page.getByLabel(NAME_LABEL, { exact: true }).fill(details.name ?? "");
    await this.page.getByLabel(PASSWORD_LABEL, { exact: true }).fill(details.password ?? "");
    await this.page.getByLabel(REMEMBER_LABEL, { exact: true }).setChecked(details.rememberMe ?? false);
  }

  /** Takes an action that sends the page, and returns when the answer's document has loaded. */
  private async answerOf(action: () => Promise<void>): Promise<void> {
    const answered = this.page.waitForEvent("framenavigated", (frame) => frame === this.page.mainFrame());
    await action();
    await answered;
    await this.page.waitForLoadState("load");
  }

  /** Moves the pointer to a neutral point, so that an open menu neither hides nor intercepts the next target. */
  private async leaveMenu(): Promise<void> {
    await this.page.mouse.move(0, 0);
  }
}

async function fillCreateAccountForm(page: Page, details: AccountDetails): Promise<void> {
  await page.getByLabel("E-mail:", { exact: true }).fill(details.email);
  await page.getByLabel("Password:", { exact: true }).fill(details.password);
  await page.getByLabel("Confirm Password:", { exact: true }).fill(details.confirmPassword ?? details.password);
  await page.getByLabel("Security Question:", { exact: true }).fill(details.question);
  await page.getByLabel("Security Answer:", { exact: true }).fill(details.answer);
}

/** The other site's page: a form posting the given fields to the given address, sent by its "Send" button. */
function otherSitePage(action: string, fields: Map<string, string>): string {
  const escape = (value: string) =>
    value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inputs = [...fields]
    .map(([name, value]) => `<input type="hidden" name="${escape(name)}" value="${escape(value)}">`)
    .join("");
  return `<!doctype html><title>Another site</title><form method="post" action="${escape(action)}">${inputs}<button type="submit">Send</button></form>`;
}

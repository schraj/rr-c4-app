// The new application, driven as a user drives it.
import { readFileSync } from "node:fs";
import type { APIResponse, CDPSession, Page } from "@playwright/test";
import type { AccountDetails, Driver, GivenAccount, MailLink, NewContext, PageTheme, SignInDetails } from "./driver.ts";
import * as read from "./page-reading.ts";

// The sign-in form's labels and button, legacy's texts (login.aspx and its Login control).
const NAME_LABEL = "User Name/Email:";
const PASSWORD_LABEL = "Password:";
const REMEMBER_LABEL = "Remember me next time.";
const LOG_IN_BUTTON = "Log In";

// The create-account form's labels, legacy's texts (Login/CreateUser.aspx), in the form's order.
const EMAIL_LABEL = "E-mail:";
const CONFIRM_LABEL = "Confirm Password:";
const QUESTION_LABEL = "Security Question:";
const ANSWER_LABEL = "Security Answer:";
const FINISH_BUTTON = "Finish";

// The mail catcher the new application sends to (smtp4dev): targets.json, or the address in the environment.
// The spec lint lets a driver reach only the catcher named here, so this reader is not shared with legacy.ts.
const MAIL_URL = ((): string => {
  const target = (
    JSON.parse(readFileSync(new URL("../targets.json", import.meta.url), "utf8")) as {
      targets: { new: { mailURL: string; mailURLEnv: string } };
    }
  ).targets.new;
  return (process.env[target.mailURLEnv] || target.mailURL).replace(/\/+$/, "");
})();

/** The design's fixed wait before reading that no mail came (docs/system-design.md, section 9, "No mail"). */
const NO_MAIL_WAIT_MS = 10_000;

// Setup's security question and answer; no spec reads them.
const SETUP_QUESTION = "rr-c4 setup question";
const SETUP_ANSWER = "rr-c4 setup answer";

export class NewDriver implements Driver {
  /** Set by turnOffScript; the browser's own setting, kept alive for the page's life. */
  private scriptOff: CDPSession | undefined;

  constructor(
    private readonly page: Page,
    private readonly newContext: NewContext,
  ) {}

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

  // ---- Going somewhere -----------------------------------------------------------------------------------------

  // The new application's addresses are legacy's without .aspx (DR-13); a legacy address still leads to its page.

  async openSignInPage(returnAddress?: string): Promise<void> {
    const query = returnAddress === undefined ? "" : `?ReturnUrl=${encodeURIComponent(returnAddress)}`;
    await this.page.goto(`/login${query}`);
  }

  async openCreateAccountPage(returnAddress?: string): Promise<void> {
    const query = returnAddress === undefined ? "" : `?ReturnUrl=${encodeURIComponent(returnAddress)}`;
    await this.page.goto(`/Login/CreateUser${query}`);
  }

  async openHomePage(): Promise<void> {
    await this.page.goto("/");
  }

  async openAddress(address: string): Promise<void> {
    await this.page.goto(address);
  }

  // ---- Actions -------------------------------------------------------------------------------------------------

  async signIn(details: SignInDetails): Promise<void> {
    await this.fillSignInForm(details);
    await this.leaveMenu();
    // The click waits for a navigation it starts to commit; the load is then the answer's. When the browser's
    // checks keep the form from being sent, nothing starts and the current page is already loaded.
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
    // What the other site fetched beforehand: the sign-in form's action and every field it sends.
    await this.openSignInPage();
    const form = this.page.locator("form").filter({ has: this.page.getByLabel(NAME_LABEL, { exact: true }) });
    const action = await form.evaluate((element) => (element as HTMLFormElement).action);
    const fields = await form.evaluate((element) =>
      [...new FormData(element as HTMLFormElement)].map(([name, value]) => [name, String(value)] as const),
    );
    const nameField = await this.page.getByLabel(NAME_LABEL, { exact: true }).getAttribute("name");
    const passwordField = await this.page.getByLabel(PASSWORD_LABEL, { exact: true }).getAttribute("name");
    const rememberField = await this.page.getByLabel(REMEMBER_LABEL, { exact: true }).getAttribute("name");
    if (!nameField || !passwordField || !rememberField) {
      throw new Error("new driver: the sign-in form's fields could not be read");
    }
    const sent = new Map<string, string>(fields);
    sent.set(nameField, details.name ?? "");
    sent.set(passwordField, details.password ?? "");
    if (details.rememberMe) sent.set(rememberField, "on");

    // The other site's page: a blank page has no origin of its own, so no foreign host is contacted.
    await this.page.goto("about:blank");
    await this.page.setContent(otherSitePage(action, sent));
    await this.answerOf(() => this.page.getByRole("button", { name: "Send", exact: true }).click());
  }

  async signOut(): Promise<void> {
    // Hover, then act: the menu opens on hover only, and its item is clicked while it is open. Logout is a script
    // link that posts after the click returns, so the driver waits for the answer's document itself.
    await this.page
      .getByText(/Welcome:/)
      .filter({ visible: true })
      .hover();
    await this.answerOf(() => this.page.getByRole("link", { name: "Logout", exact: true }).click());
  }

  async followLink(text: string): Promise<void> {
    await this.leaveMenu();
    await this.answerOf(() => this.page.getByRole("link", { name: text, exact: true }).click());
  }

  async createAccount(details: AccountDetails): Promise<void> {
    await this.page.getByLabel(EMAIL_LABEL, { exact: true }).fill(details.email);
    await this.page.getByLabel(PASSWORD_LABEL, { exact: true }).fill(details.password);
    await this.page.getByLabel(CONFIRM_LABEL, { exact: true }).fill(details.confirmPassword ?? details.password);
    await this.page.getByLabel(QUESTION_LABEL, { exact: true }).fill(details.question);
    await this.page.getByLabel(ANSWER_LABEL, { exact: true }).fill(details.answer);
    await this.leaveMenu();
    // As in signIn: the click waits for a navigation it starts; when the browser's checks keep the form from
    // being sent, nothing starts and the current page is already loaded.
    await this.page.getByRole("button", { name: FINISH_BUTTON, exact: true }).click();
    await this.page.waitForLoadState("load");
  }

  async createAccountWithKeyboard(details: AccountDetails): Promise<void> {
    await this.leaveMenu();
    await this.page.getByLabel(EMAIL_LABEL, { exact: true }).focus();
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
      // A script link goes or posts after the click returns, so the driver waits for the answer itself.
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

  // Only @legacy-only specs call this (D-19).
  tamperWithPageState(): Promise<void> {
    throw new Error("new driver: the new application keeps no page state (D-19)");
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
    return new NewDriver(await context.newPage(), this.newContext);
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

  mailLink(text: string): Promise<MailLink> {
    return read.mailLink(this.page, text);
  }

  pageTheme(): Promise<PageTheme> {
    return this.page.evaluate(() => ({
      accent: getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(),
      bodyFont: getComputedStyle(document.body).fontFamily,
    }));
  }

  // ---- Mail ----------------------------------------------------------------------------------------------------

  async accountCount(): Promise<number> {
    const r = await this.page.request.get("/__test/accounts");
    return r.status();
  }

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

/** The other site's page: a form posting the given fields to the given address, sent by its "Send" button. */
function otherSitePage(action: string, fields: Map<string, string>): string {
  const escape = (value: string) =>
    value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inputs = [...fields]
    .map(([name, value]) => `<input type="hidden" name="${escape(name)}" value="${escape(value)}">`)
    .join("");
  return `<!doctype html><title>Another site</title><form method="post" action="${escape(action)}">${inputs}<button type="submit">Send</button></form>`;
}

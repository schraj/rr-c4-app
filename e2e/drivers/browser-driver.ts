// What both drivers do the same way: the new application keeps legacy's labels, buttons and menu (DR-13), so a
// user's actions and readings are the same steps on both. Each driver adds what differs: its addresses, its setup,
// the trail and footer it reads, and its mail catcher (the spec lint lets a file fetch only from a catcher it
// declares itself, so the mail members stay in legacy.ts and new.ts; the constants they share are here).
import type { CDPSession, Page } from "@playwright/test";
import type { AccountDetails, Driver, GivenAccount, MailLink, NewContext, PageTheme, SignInDetails } from "./driver.ts";
import * as read from "./page-reading.ts";

// Legacy's labels and buttons, as its pages show them (login.aspx and its Login control, Login/CreateUser.aspx).
const NAME_LABEL = "User Name/Email:";
const PASSWORD_LABEL = "Password:";
const REMEMBER_LABEL = "Remember me next time.";
const LOG_IN_BUTTON = "Log In";
const FINISH_BUTTON = "Finish";

/** The addresses a visitor types to reach each page. */
export interface Addresses {
  signIn: string;
  createAccount: string;
  home: string;
}

/** Fills the create-account form, in the form's order. */
export async function fillCreateAccountForm(page: Page, details: AccountDetails): Promise<void> {
  await page.getByLabel("E-mail:", { exact: true }).fill(details.email);
  await page.getByLabel(PASSWORD_LABEL, { exact: true }).fill(details.password);
  await page.getByLabel("Confirm Password:", { exact: true }).fill(details.confirmPassword ?? details.password);
  await page.getByLabel("Security Question:", { exact: true }).fill(details.question);
  await page.getByLabel("Security Answer:", { exact: true }).fill(details.answer);
}

/** The design's fixed wait before reading that no mail came (docs/system-design.md, section 9, "No mail"). */
export const NO_MAIL_WAIT_MS = 10_000;

/** Setup's security question and answer; no spec reads them. */
export const SETUP_QUESTION = "rr-c4 setup question";
export const SETUP_ANSWER = "rr-c4 setup answer";

/** Presses the create-account form's button. */
export async function pressFinish(page: Page): Promise<void> {
  await page.getByRole("button", { name: FINISH_BUTTON, exact: true }).click();
}

export abstract class BrowserDriver implements Driver {
  /** Set by turnOffScript; the browser's own setting, kept alive for the page's life. */
  private scriptOff: CDPSession | undefined;

  constructor(
    protected readonly page: Page,
    protected readonly newContext: NewContext,
  ) {}

  /** The target's name, for error messages. */
  protected abstract readonly target: string;
  protected abstract readonly addresses: Addresses;

  abstract givenApplicantAccount(account: GivenAccount): Promise<void>;
  abstract givenFreshLimits(): Promise<void>;
  abstract tamperWithPageState(): Promise<void>;
  abstract openAnotherBrowser(): Promise<Driver>;
  abstract breadcrumb(): Promise<string | null>;
  abstract footerText(): Promise<string | null>;
  abstract pageTheme(): Promise<PageTheme>;
  abstract markMailbox(): Promise<string>;
  abstract mailReceivedSince(mark: string, containing: string): Promise<string[]>;

  // ---- Going somewhere -----------------------------------------------------------------------------------------

  async openSignInPage(returnAddress?: string): Promise<void> {
    const query = returnAddress === undefined ? "" : `?ReturnUrl=${encodeURIComponent(returnAddress)}`;
    await this.page.goto(`${this.addresses.signIn}${query}`);
  }

  async openCreateAccountPage(returnAddress?: string): Promise<void> {
    const query = returnAddress === undefined ? "" : `?ReturnUrl=${encodeURIComponent(returnAddress)}`;
    await this.page.goto(`${this.addresses.createAccount}${query}`);
  }

  async openHomePage(): Promise<void> {
    await this.page.goto(this.addresses.home);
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
    // What the other site fetched beforehand: the sign-in form's action and every field it sends, with the
    // button's name and value when it has a name, as a browser sends them (on legacy, the view state and event
    // validation are among the fields; legacy ties none of them to a visitor, D-23).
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
      throw new Error(`${this.target} driver: the sign-in form's fields could not be read`);
    }
    const button = this.page.getByRole("button", { name: LOG_IN_BUTTON, exact: true });
    const buttonName = await button.getAttribute("name");
    const sent = new Map<string, string>(fields);
    sent.set(nameField, details.name ?? "");
    sent.set(passwordField, details.password ?? "");
    if (details.rememberMe) sent.set(rememberField, "on");
    if (buttonName) sent.set(buttonName, (await button.getAttribute("value")) ?? "");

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
    await fillCreateAccountForm(this.page, details);
    await this.leaveMenu();
    // As in signIn: the click waits for a navigation it starts; when the browser's checks keep the form from
    // being sent, nothing starts and the current page is already loaded.
    await pressFinish(this.page);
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

  address(): Promise<string> {
    return Promise.resolve(this.page.url());
  }

  menuItems(): Promise<string[]> {
    return read.menuItems(this.page);
  }

  mailLink(text: string): Promise<MailLink> {
    return read.mailLink(this.page, text);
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

// The new application, driven as a user drives it. A method whose feature is not built yet throws; the work item
// that builds the feature implements it.
import type { APIResponse, Page } from "@playwright/test";
import type { AccountDetails, Driver, GivenAccount, MailLink, NewContext, SignInDetails } from "./driver.ts";
import * as read from "./page-reading.ts";

// Setup's security question and answer; no spec reads them.
const SETUP_QUESTION = "rr-c4 setup question";
const SETUP_ANSWER = "rr-c4 setup answer";

function notBuilt(method: string): Error {
  return new Error(`new driver: ${method} is not built yet`);
}

export class NewDriver implements Driver {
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

  async openSignInPage(returnAddress?: string): Promise<void> {
    if (returnAddress !== undefined) throw notBuilt("openSignInPage with a return address");
    await this.page.goto("/login");
  }

  openCreateAccountPage(returnAddress?: string): Promise<void> {
    void returnAddress;
    throw notBuilt("openCreateAccountPage");
  }

  openHomePage(): Promise<void> {
    throw notBuilt("openHomePage");
  }

  openAddress(address: string): Promise<void> {
    void address;
    throw notBuilt("openAddress");
  }

  // ---- Actions -------------------------------------------------------------------------------------------------

  signIn(details: SignInDetails): Promise<void> {
    void details;
    throw notBuilt("signIn");
  }

  signInWithKeyboard(details: SignInDetails): Promise<void> {
    void details;
    throw notBuilt("signInWithKeyboard");
  }

  signInFromAnotherSite(details: SignInDetails): Promise<void> {
    void details;
    throw notBuilt("signInFromAnotherSite");
  }

  signOut(): Promise<void> {
    throw notBuilt("signOut");
  }

  followLink(text: string): Promise<void> {
    void text;
    throw notBuilt("followLink");
  }

  createAccount(details: AccountDetails): Promise<void> {
    void details;
    throw notBuilt("createAccount");
  }

  createAccountWithKeyboard(details: AccountDetails): Promise<void> {
    void details;
    throw notBuilt("createAccountWithKeyboard");
  }

  typeInto(label: string, text: string): Promise<void> {
    void label;
    void text;
    throw notBuilt("typeInto");
  }

  chooseMenuItem(item: string): Promise<void> {
    void item;
    throw notBuilt("chooseMenuItem");
  }

  pressButton(name: string): Promise<void> {
    void name;
    throw notBuilt("pressButton");
  }

  tamperWithPageState(): Promise<void> {
    throw notBuilt("tamperWithPageState");
  }

  turnOffScript(): Promise<void> {
    throw notBuilt("turnOffScript");
  }

  closeAndReopenBrowser(): Promise<void> {
    throw notBuilt("closeAndReopenBrowser");
  }

  openAnotherBrowser(): Promise<Driver> {
    void this.newContext;
    throw notBuilt("openAnotherBrowser");
  }

  // ---- Reading -------------------------------------------------------------------------------------------------

  isBoxTitleShown(title: string): Promise<boolean> {
    return read.isBoxTitleShown(this.page, title);
  }

  isTextShown(text: string): Promise<boolean> {
    return read.isTextShown(this.page, text);
  }

  isExactTextShown(text: string): Promise<boolean> {
    void text;
    throw notBuilt("isExactTextShown");
  }

  isFieldShown(label: string): Promise<boolean> {
    void label;
    throw notBuilt("isFieldShown");
  }

  isButtonShown(name: string): Promise<boolean> {
    void name;
    throw notBuilt("isButtonShown");
  }

  isLinkShown(text: string): Promise<boolean> {
    void text;
    throw notBuilt("isLinkShown");
  }

  fieldValue(label: string): Promise<string> {
    void label;
    throw notBuilt("fieldValue");
  }

  isChecked(label: string): Promise<boolean> {
    void label;
    throw notBuilt("isChecked");
  }

  shownRequiredMarkers(): Promise<string[]> {
    throw notBuilt("shownRequiredMarkers");
  }

  welcomeText(): Promise<string> {
    throw notBuilt("welcomeText");
  }

  isHomePageShown(): Promise<boolean> {
    throw notBuilt("isHomePageShown");
  }

  buttonCount(): Promise<number> {
    throw notBuilt("buttonCount");
  }

  menuItems(): Promise<string[]> {
    throw notBuilt("menuItems");
  }

  breadcrumb(): Promise<string | null> {
    throw notBuilt("breadcrumb");
  }

  footerText(): Promise<string | null> {
    throw notBuilt("footerText");
  }

  mailLink(text: string): Promise<MailLink> {
    void text;
    throw notBuilt("mailLink");
  }

  // ---- Mail ----------------------------------------------------------------------------------------------------

  markMailbox(): Promise<string> {
    throw notBuilt("markMailbox");
  }

  mailReceivedSince(mark: string, containing: string): Promise<string[]> {
    void mark;
    void containing;
    throw notBuilt("mailReceivedSince");
  }
}

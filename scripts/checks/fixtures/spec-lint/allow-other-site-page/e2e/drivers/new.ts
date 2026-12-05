import type { Page } from "@playwright/test";
import type { Driver } from "./driver.ts";

export class NewDriver implements Driver {
  private readonly page: Page;
  constructor(page: Page) {
    this.page = page;
  }

  async givenAccount(email: string): Promise<void> {
    const response = await this.page.request.post("/__test/accounts", { data: { email } });
    if (!response.ok()) throw new Error(`setup: the account ${email} was refused`);
  }

  async givenFreshLimits(): Promise<void> {
    await this.page.request.post(`/__test/limits/reset`);
  }

  async openSignInPage(): Promise<void> {
    await this.page.goto("/login");
  }

  async isSignedIn(): Promise<boolean> {
    if ((await this.page.getByRole("link", { name: "Logout" }).count()) === 0) return false;
    return this.page.getByText("Welcome").isVisible();
  }

  async signInFromAnotherSite(): Promise<void> {
    await this.page.goto("about:blank");
    await this.page.setContent('<form method="post" action="/login"><button type="submit">Send</button></form>');
    await this.page.getByRole("button", { name: "Send" }).click();
  }

  async welcomeText(): Promise<string> {
    let text = "";
    for (const item of await this.page.getByText("Welcome").all()) text += (await item.textContent()) ?? "";
    return text;
  }
}

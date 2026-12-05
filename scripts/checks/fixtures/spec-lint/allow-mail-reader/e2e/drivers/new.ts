import type { Page } from "@playwright/test";
import type { Driver } from "./driver.ts";

const MAIL_URL = (process.env["LEGACY_MAIL_URL"] ?? "http://localhost:5000").replace(/\/+$/, "");
const NO_MAIL_WAIT_MS = 10_000;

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

  async markMailbox(): Promise<string> {
    const response = await fetch(`${MAIL_URL}/api/messages?page=1&pageSize=1`);
    return response.headers.get("date") ?? "";
  }

  async mailReceivedSince(mark: string, containing: string): Promise<string[]> {
    await new Promise((resolve) => setTimeout(resolve, NO_MAIL_WAIT_MS));
    const response = await fetch(MAIL_URL + "/api/messages?page=1&pageSize=100");
    const listed = (await response.json()) as { results: { id: string; receivedDate: string }[] };
    const found: string[] = [];
    for (const message of listed.results) {
      if (Date.parse(message.receivedDate) < Date.parse(mark)) continue;
      const source = await fetch(`${MAIL_URL}/api/messages/${encodeURIComponent(message.id)}/source`);
      if ((await source.text()).includes(containing)) found.push(message.id);
    }
    return found;
  }

  async welcomeText(): Promise<string> {
    let text = "";
    for (const item of await this.page.getByText("Welcome").all()) text += (await item.textContent()) ?? "";
    return text;
  }
}

// The legacy application (ASP.NET WebForms), driven as a user drives it.
import type { Page } from "@playwright/test";
import type { Driver, NewContext } from "./driver.ts";
import { isBoxTitleShown, isTextShown } from "./page-reading.ts";

export class LegacyDriver implements Driver {
  constructor(
    private readonly page: Page,
    private readonly newContext: NewContext,
  ) {}

  async openSignInPage(): Promise<void> {
    await this.page.goto("/login.aspx");
  }

  isBoxTitleShown(title: string): Promise<boolean> {
    return isBoxTitleShown(this.page, title);
  }

  isTextShown(text: string): Promise<boolean> {
    return isTextShown(this.page, text);
  }
}

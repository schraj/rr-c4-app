// What a spec may ask of an application: actions a user takes and what a user reads (docs/system-design.md,
// section 9). One implementation per application: legacy.ts, new.ts. Drivers navigate, fill and read; they never
// assert, retry, intercept requests or read a test route.
import type { BrowserContext, Page } from "@playwright/test";

export interface Driver {
  /** Goes to the sign-in page by its address, as a visitor who types it. */
  openSignInPage(): Promise<void>;
  /** Whether the page shows this box title: exactly one visible element, not a control, with exactly this text. */
  isBoxTitleShown(title: string): Promise<boolean>;
  /** Whether the page shows this sentence, visible, anywhere in its text. */
  isTextShown(text: string): Promise<boolean>;
}

export type NewContext = () => Promise<BrowserContext>;
export type DriverClass = new (page: Page, newContext: NewContext) => Driver;

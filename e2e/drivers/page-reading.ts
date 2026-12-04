// Readers that work the same way on both applications, because they read what a user reads.
import type { Page } from "@playwright/test";

/**
 * A box title is plain text, not a heading on legacy, so it is read as visible text that is not a control.
 * Legacy's sign-in box holds a second "Log In" in a table cell whose font size is zero (login.aspx:19): the
 * cell has a size, so Playwright counts it visible, but its text has none, so only text with a rendered width
 * and height counts. Legacy's "Log In" button, which getByText also matches by its value, is left out with
 * every input, button, link and label. Exactly one match must remain.
 */
export async function isBoxTitleShown(page: Page, title: string): Promise<boolean> {
  const matches = page.getByText(title, { exact: true }).filter({ visible: true });
  let titles = 0;
  for (const element of await matches.all()) {
    const counts = await element.evaluate((node) => {
      if (node.closest("input, button, a, label") !== null) return false;
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    });
    if (counts) titles += 1;
  }
  return titles === 1;
}

export async function isTextShown(page: Page, text: string): Promise<boolean> {
  return (await page.getByText(text).filter({ visible: true }).count()) > 0;
}

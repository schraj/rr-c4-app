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

/**
 * A piece of text that stands on its own with exactly this wording (letter case counts, white space around it
 * ignored), visible and with a rendered size. It is read as a text node, not an element, because legacy writes
 * such a line ("OR", login.aspx:12) as bare text beside a link, inside an element whose whole text is longer.
 */
export function isExactTextShown(page: Page, text: string): Promise<boolean> {
  return page.evaluate((wanted) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      if ((node.textContent ?? "").replace(/\s+/g, " ").trim() !== wanted) continue;
      const parent = node.parentElement;
      if (parent === null || !parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) return true;
    }
    return false;
  }, text);
}

/** Fields are found by their label text, tied to them (`for`/`id`), never by name, class or position (QR-20). */
export async function isFieldShown(page: Page, label: string): Promise<boolean> {
  return (await page.getByLabel(label, { exact: true }).filter({ visible: true }).count()) === 1;
}

export async function isButtonShown(page: Page, name: string): Promise<boolean> {
  return (await page.getByRole("button", { name, exact: true }).filter({ visible: true }).count()) > 0;
}

export async function isLinkShown(page: Page, text: string): Promise<boolean> {
  return (await page.getByRole("link", { name: text, exact: true }).filter({ visible: true }).count()) > 0;
}

export function fieldValue(page: Page, label: string): Promise<string> {
  return page.getByLabel(label, { exact: true }).inputValue();
}

export function isChecked(page: Page, label: string): Promise<boolean> {
  return page.getByLabel(label, { exact: true }).isChecked();
}

/**
 * The required-field markers: visible elements whose whole text is "*". A user reads the marker and, by
 * pointing at it, its hint (the `title`), so the hint is what is returned. A marker without a hint gives "".
 */
export async function shownRequiredMarkers(page: Page): Promise<string[]> {
  const hints: string[] = [];
  for (const marker of await page.getByText("*", { exact: true }).filter({ visible: true }).all()) {
    hints.push((await marker.getAttribute("title")) ?? "");
  }
  return hints;
}

/**
 * The header's "Welcome" item, found by its text content (on legacy its accessible name ends in the arrow's
 * alt text, so it is not found by name), and returned unchanged. Exactly one such item must be shown.
 */
export async function welcomeText(page: Page): Promise<string> {
  const items = page.getByText(/Welcome:/).filter({ visible: true });
  const count = await items.count();
  if (count !== 1) throw new Error(`reading: expected one "Welcome" item on the page, found ${count}`);
  return (await items.textContent()) ?? "";
}

/** The home page is the one with the three buttons, read by name (image buttons on legacy, text buttons on the new). */
export async function isHomePageShown(page: Page): Promise<boolean> {
  for (const name of ["View Positions", "Admin Functions", "Committee Review"]) {
    if (!(await isButtonShown(page, name))) return false;
  }
  return true;
}

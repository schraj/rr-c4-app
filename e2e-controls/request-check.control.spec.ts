// The negative control of the look's request check (e2e/fixtures.ts, A34): the check must report a missing
// stylesheet and a missing image, and nothing on a page whose stylesheets load. It sets up the check itself,
// provokes what the check must catch, and asserts the check's own report.
import { expect, test } from "@playwright/test";
import { RequestCheck } from "../e2e/fixtures.ts";

test("[A34] the request check reports a missing stylesheet and a missing image", async ({ context, page }) => {
  const check = new RequestCheck();
  check.attach(context);

  // A page of the application and its own stylesheets load, and the check finds nothing.
  const answered = await page.goto("/login");
  expect(answered?.status()).toBe(200);
  const stylesheets = await page
    .locator('link[rel="stylesheet"]')
    .evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href));
  expect(stylesheets.length).toBeGreaterThan(0);
  for (const href of stylesheets) expect((await page.request.get(href)).status(), href).toBe(200);
  expect(check.findings).toEqual([]);

  // A page that links a missing stylesheet and a missing image, both under /assets/. The image is answered 404. The
  // stylesheet's answer, the not-found page, is HTML, which the browser refuses for a stylesheet under nosniff
  // before any response reaches the check, so it is reported as a failed request.
  await page.setContent(
    '<link rel="stylesheet" href="/assets/rr-c4-missing.css"><p>rr-c4</p><img src="/assets/rr-c4-missing.png" alt="">',
    { waitUntil: "load" },
  );
  expect([...check.findings].sort()).toEqual([
    "image /assets/rr-c4-missing.png 404",
    "stylesheet /assets/rr-c4-missing.css net::ERR_ABORTED",
  ]);
});

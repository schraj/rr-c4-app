// The negative control of the security policy's nonce (A10, QR-18, D-10): in a real browser, a script put into a
// page of the application without the response's nonce does not run and is reported as a violation, while the same
// script carrying the nonce runs, so that the nonce is what differs. A spec cannot put a script into a page (A24),
// so the control does it here.
import { expect, test } from "@playwright/test";

test("[A10] [QR-18] a script without the nonce is blocked", async ({ page }) => {
  const answered = await page.goto("/login");
  expect(answered?.status()).toBe(200);

  const outcome = await page.evaluate(async () => {
    const violations: string[] = [];
    document.addEventListener("securitypolicyviolation", (event) => violations.push(event.effectiveDirective));
    const marks = window as unknown as Record<string, boolean | undefined>;
    const insert = (mark: string, nonce?: string) => {
      const script = document.createElement("script");
      if (nonce !== undefined) script.nonce = nonce;
      script.textContent = `window["${mark}"] = true;`;
      document.body.append(script);
    };
    // The page's own nonce, from a script the server wrote.
    const nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce ?? "";
    insert("rrC4WithoutNonce");
    insert("rrC4WithNonce", nonce);
    // The violation event is dispatched asynchronously.
    await new Promise((resolve) => setTimeout(resolve, 200));
    return {
      nonceFound: nonce.length > 0,
      ranWithout: marks["rrC4WithoutNonce"] === true,
      ranWith: marks["rrC4WithNonce"] === true,
      violations,
    };
  });

  expect(outcome.nonceFound).toBe(true);
  expect(outcome.ranWithout).toBe(false);
  expect(outcome.violations).toContain("script-src-elem");
  expect(outcome.ranWith).toBe(true);
  expect(outcome.violations).toHaveLength(1);
});

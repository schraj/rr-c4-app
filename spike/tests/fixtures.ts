import { test as base, expect } from "@playwright/test";
// Collects CSP violations, console errors and page errors; fails the test on any.
// Also fails on any request to a host other than the app under test.
export const test = base.extend<{ problems: string[]; path: string }>({
  path: async ({}, use, info) => { await use(String(info.project.metadata.path)); },
  problems: async ({ page, baseURL }, use) => {
    const problems: string[] = [];
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) =>
        console.error(`CSP violation: ${e.violatedDirective} ${e.blockedURI}`));
    });
    page.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
    page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
    page.on("request", (r) => { if (!r.url().startsWith(baseURL!)) problems.push(`foreign request: ${r.url()}`); });
    await use(problems);
    expect(problems).toEqual([]);
  },
});
export { expect };

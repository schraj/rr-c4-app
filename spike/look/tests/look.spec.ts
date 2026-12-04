import { test, expect, watch, settle } from "./watch";

const mode = { expressErrors: process.env.SPIKE_EXPRESS_ERRORS ?? "plain", favicon: process.env.SPIKE_NO_FAVICON !== "1" };
test.beforeAll(async ({ request }) => { await request.post("/__spike/mode", { data: mode }); });

// Every HTML page the spike has: [path, expected status, who renders it].
const pages: [string, number, string, string][] = [
  ["/", 200, "react-router", "View all available positions here."],
  ["/login.aspx", 200, "react-router", "Remember me next time."],
  ["/CreateAccount.aspx", 200, "react-router", "Confirm Password:"],
  ["/not-available", 200, "react-router", "Not available in this version"],
  ["/error-demo", 500, "react-router error boundary", "ERROR"],
  ["/no-such-page", 404, "react-router 404", "Page not found"],
  ["/assets/no-such-file", 404, "express 404 (static miss)", "Page not found"],
  ["/__boom", 500, "express 500", "ERROR"],
];

for (const [path, status, who, text] of pages) {
  test(`[Q1] ${path} (${who}): no asset request fails, no CSP violation`, async ({ page }) => {
    const w = await watch(page);
    const res = await page.goto(path);
    expect(res?.status()).toBe(status);
    await settle(page);
    test.info().annotations.push({ type: "requests", description: JSON.stringify(w.requests) });
    console.log(`${test.info().project.name} ${path}:`, w.requests.map((r) => `${r.method} ${r.type} ${new URL(r.url).pathname} ${r.status ?? "-"}${r.failure ? " " + r.failure : ""}`).join(" | "), w.csp.length ? `CSP: ${w.csp.join("; ")}` : "");
    expect(w.problems()).toEqual([]);
  });

  test(`[Q5] ${path} (${who}): carries both stylesheets and Simple.css is applied`, async ({ page }) => {
    await page.goto(path);
    await settle(page);
    const hrefs = await page.locator('link[rel="stylesheet"]').evaluateAll((ls) => ls.map((l) => new URL((l as HTMLLinkElement).href).pathname))
      // Development only: React Router adds its own critical-CSS link (same origin).
      .then((h) => h.filter((p) => p !== "/@react-router/critical.css"));
    const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    console.log(`${path}: stylesheets ${JSON.stringify(hrefs)} body font ${font}`);
    expect(hrefs).toEqual([expect.stringMatching(/^\/(assets\/simple-.*\.css|node_modules\/simpledotcss\/simple\.css)/), expect.stringMatching(/^\/(assets\/behaviour-.*|app\/behaviour)\.css$/)]);
    expect(font).toMatch(/^-apple-system|system-ui/);
    // After hydration the page still shows what the server rendered.
    await expect(page.locator("main")).toContainText(text);
  });
}

test("[Q6] negative control: the request check detects a missing stylesheet", async ({ page }) => {
  const w = await watch(page);
  await page.goto("/broken-link");
  await settle(page);
  console.log("broken-link problems:", w.problems());
  expect(w.problems()).toEqual([expect.stringMatching(/^stylesheet .*\/assets\/does-not-exist\.css status=\S+ failure=\S+$/)]);
});

test("[Q6] negative control, as the real check: fails on /broken-link", async ({ page }) => {
  test.fail(true, "the check must go red on a page that links a missing stylesheet");
  const w = await watch(page);
  await page.goto("/broken-link");
  await settle(page);
  expect(w.problems()).toEqual([]);
});

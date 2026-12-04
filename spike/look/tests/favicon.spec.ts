import { test, expect } from "./watch";

for (const favicon of [true, false]) {
  test(`[Q2] automatic /favicon.ico request, 204 route ${favicon ? "on" : "off"}`, async ({ browser, request, baseURL }) => {
    await request.post("/__spike/mode", { data: { favicon } });
    await request.post("/__spike/log/clear");
    const context = await browser.newContext({ baseURL });
    const seen: string[] = [];
    context.on("request", (r) => seen.push(`context.request ${r.resourceType()} ${new URL(r.url()).pathname}`));
    context.on("response", (r) => { if (r.url().endsWith("/favicon.ico")) seen.push(`context.response ${r.status()}`); });
    context.on("requestfailed", (r) => { if (r.url().endsWith("/favicon.ico")) seen.push(`context.requestfailed ${r.failure()?.errorText}`); });
    const page = await context.newPage();
    page.on("request", (r) => { if (r.url().endsWith("/favicon.ico")) seen.push(`page.request ${r.resourceType()}`); });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(3000);
    const serverLog: string[] = await (await request.get("/__spike/log")).json();
    const browserSaw = seen.filter((s) => s.includes("favicon"));
    const serverSaw = serverLog.filter((s) => s.includes("favicon"));
    console.log(`${test.info().project.name} favicon route ${favicon ? "on" : "off"}: server log ${JSON.stringify(serverLog)}; Playwright saw ${JSON.stringify(browserSaw)}`);
    await context.close();
    await request.post("/__spike/mode", { data: { favicon: true } });
    test.info().annotations.push({ type: "result", description: JSON.stringify({ serverSaw, browserSaw }) });
    expect(Array.isArray(serverSaw)).toBe(true);
  });
}

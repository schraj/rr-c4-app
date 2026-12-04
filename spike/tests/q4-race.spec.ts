import { test, expect } from "./fixtures";
// Q4: click "Log In" immediately after goto, password filled, user name empty.
// CPU_THROTTLE=n slows the page's CPU n-fold (CDP) to widen the pre-hydration window.
const throttle = Number(process.env.CPU_THROTTLE ?? 1);
// GOTO_WAIT=commit is a stress variant (not the spec pattern): it returns from goto before the page has loaded.
// DELAY_JS_MS=n is a stress variant: holds every .js response n ms on the first page load
// so the click lands before hydration (exercises the no-JavaScript path).
const delayJs = Number(process.env.DELAY_JS_MS ?? 0);
const waitUntil = (process.env.GOTO_WAIT ?? "load") as "load" | "commit";
test("required marker appears and password is kept", async ({ page, path, problems, request }, info) => {
  await request.post("/__reset");
  if (throttle > 1) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
  }
  // Records, in the capture phase before any page handler, whether hydration had finished at the click.
  await page.addInitScript(() => {
    document.addEventListener("click", () => {
      sessionStorage.setItem("hydratedAtClick", String(document.documentElement.dataset.hydrated === "1"));
    }, true);
  });
  if (delayJs > 0) {
    let firstLoad = true;
    await page.route("**/*.js", async (route) => {
      if (firstLoad) await new Promise((r) => setTimeout(r, delayJs));
      await route.continue();
    });
    page.on("request", (r) => { if (r.method() === "POST") firstLoad = false; });
  }
  let documentPost = false;
  let dataPost = false;
  page.on("request", (r) => {
    if (r.method() === "POST" && r.isNavigationRequest()) documentPost = true;
    if (r.method() === "POST" && r.url().includes(".data")) dataPost = true;
  });
  await page.goto(path, { waitUntil });
  await page.locator("#Password").fill("s3cret-typed");
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page.locator("#UserNameRequired")).toHaveText("*");
  await expect(page.locator("#Password")).toHaveValue("s3cret-typed");
  const hydratedAtClick = await page.evaluate(() => sessionStorage.getItem("hydratedAtClick"));
  info.annotations.push({ type: "path-taken", description: JSON.stringify({ hydratedAtClick, documentPost, dataPost }) });
  expect(problems).toEqual([]);
});

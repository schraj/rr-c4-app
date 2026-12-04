import type { Page, Request } from "@playwright/test";
import { test, expect } from "./fixtures";

// CPU_THROTTLE=n slows the page CPU n-fold via CDP.
const throttle = Number(process.env.CPU_THROTTLE ?? 1);
const HOLD_MS = 10_000;

/** Holds every module script under /assets/ (not /form-checks.js) until release() or HOLD_MS. */
async function holdModules(page: Page) {
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  let held = 0;
  await page.route(/\/assets\/.*\.js$/, async (route) => {
    held++;
    await Promise.race([gate, new Promise((r) => setTimeout(r, HOLD_MS))]);
    await route.continue().catch(() => { /* request cancelled by a navigation */ });
  });
  return { release, held: () => held };
}

async function setup(page: Page) {
  await page.request.post("/__reset");
  if (throttle > 1) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
  }
  // Records, before any page handler, whether hydration had finished at each click.
  await page.addInitScript(() => {
    document.addEventListener("click", () => {
      const prev = JSON.parse(sessionStorage.getItem("hydratedAtClick") ?? "[]");
      prev.push((window as any).__hydrated === true);
      sessionStorage.setItem("hydratedAtClick", JSON.stringify(prev));
    }, true);
  });
  const posts = { document: 0, data: 0, list: [] as string[] };
  page.on("request", (r: Request) => {
    if (r.method() !== "POST") return;
    if (r.isNavigationRequest()) posts.document++;
    if (r.url().includes(".data")) posts.data++;
    posts.list.push(`${r.url()} nav=${r.isNavigationRequest()} type=${r.resourceType()}`);
  });
  return posts;
}

const hydratedAtClick = (page: Page) =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem("hydratedAtClick") ?? "[]") as boolean[]);
const waitHydrated = (page: Page) => page.waitForFunction(() => (window as any).__hydrated === true, null, { timeout: 15_000 });
const logIn = (page: Page) => page.getByRole("button", { name: "Log In" });

test("a: early click (before hydration) shows * and posts nothing", async ({ page, problems }, info) => {
  const posts = await setup(page);
  const hold = await holdModules(page);
  await page.goto("/login-early.aspx", { waitUntil: "commit" });
  await expect(logIn(page)).toBeVisible();
  await page.locator("#Password").fill("s3cret-typed");
  await logIn(page).click();
  await expect(page.locator("#UserNameRequired")).toBeVisible();
  await expect(page.locator("#PasswordRequired")).toBeHidden();
  await expect(page.locator("#Password")).toHaveValue("s3cret-typed");
  expect(await hydratedAtClick(page)).toEqual([false]);
  expect(hold.held()).toBeGreaterThan(0);
  hold.release();
  await waitHydrated(page);
  await page.waitForTimeout(300); // let any late hydration error surface
  await expect(page.locator("#UserNameRequired")).toBeVisible();
  await expect(page.locator("#Password")).toHaveValue("s3cret-typed");
  expect(posts.document).toBe(0);
  expect(posts.data).toBe(0);
  info.annotations.push({ type: "path-taken", description: JSON.stringify({ at: await hydratedAtClick(page), posts: posts.list }) });
  expect(problems).toEqual([]);
});

test("b: click after hydration shows * and posts nothing", async ({ page, problems }, info) => {
  const posts = await setup(page);
  await page.goto("/login-early.aspx");
  await waitHydrated(page);
  await page.locator("#Password").fill("s3cret-typed");
  await logIn(page).click();
  await expect(page.locator("#UserNameRequired")).toBeVisible();
  await expect(page.locator("#Password")).toHaveValue("s3cret-typed");
  expect(await hydratedAtClick(page)).toEqual([true]);
  await page.waitForTimeout(300);
  await expect(page.locator("#UserNameRequired")).toBeVisible();
  expect(posts.document).toBe(0);
  expect(posts.data).toBe(0);
  info.annotations.push({ type: "path-taken", description: JSON.stringify({ at: await hydratedAtClick(page), posts: posts.list }) });
  expect(problems).toEqual([]);
});

test("c: after the early *, filling the user name lets the form post natively", async ({ page, problems }, info) => {
  const posts = await setup(page);
  const hold = await holdModules(page);
  await page.goto("/login-early.aspx", { waitUntil: "commit" });
  await expect(logIn(page)).toBeVisible();
  await page.locator("#Password").fill("s3cret-typed");
  await logIn(page).click();
  await expect(page.locator("#UserNameRequired")).toBeVisible();
  expect(posts.document).toBe(0);
  await page.locator("#UserName").fill("someone@example.com");
  const nav = page.waitForRequest((r) => r.method() === "POST" && r.isNavigationRequest());
  await logIn(page).click();
  await nav;
  await expect(page.locator("#FailureText")).toHaveText("Your login attempt was not successful. Please try again.");
  await expect(page.locator("#UserName")).toHaveValue("someone@example.com");
  await expect(page.locator("#Password")).toHaveValue("");
  await expect(page.locator("#UserNameRequired")).toBeHidden();
  expect(await hydratedAtClick(page)).toEqual([false, false]);
  expect(posts.document).toBe(1);
  expect(posts.data).toBe(0);
  hold.release();
  await waitHydrated(page);
  info.annotations.push({ type: "path-taken", description: JSON.stringify({ at: await hydratedAtClick(page), posts: posts.list }) });
  expect(problems).toEqual([]);
});

test.describe("no script", () => {
  test.use({ javaScriptEnabled: false });
  test("d: script off, empty user name posts and the answer shows * with an empty password", async ({ page, problems }, info) => {
    const posts = await setup(page);
    await page.goto("/login-early.aspx");
    await expect(page.locator("#UserNameRequired")).toBeHidden();
    await page.locator("#Password").fill("s3cret-typed");
    const nav = page.waitForRequest((r) => r.method() === "POST" && r.isNavigationRequest());
    await logIn(page).click();
    await nav;
    await page.waitForLoadState("load");
    await expect(page.locator("#UserNameRequired")).toBeVisible();
    await expect(page.locator("#PasswordRequired")).toBeHidden();
    await expect(page.locator("#Password")).toHaveValue("");
    expect(posts.document).toBe(1);
    info.annotations.push({ type: "path-taken", description: JSON.stringify({ posts: posts.list }) });
    expect(problems).toEqual([]);
  });
});

test("e: control, React onSubmit check under early click posts natively", async ({ page, problems }, info) => {
  const posts = await setup(page);
  const hold = await holdModules(page);
  await page.goto("/login-doc.aspx", { waitUntil: "commit" });
  await expect(logIn(page)).toBeVisible();
  await page.locator("#Password").fill("s3cret-typed");
  const nav = page.waitForRequest((r) => r.method() === "POST" && r.isNavigationRequest());
  await logIn(page).click();
  await nav;
  await expect(page.locator("#UserNameRequired")).toHaveText("*");
  expect(await hydratedAtClick(page)).toEqual([false]);
  expect(posts.document).toBe(1);
  hold.release();
  await waitHydrated(page);
  info.annotations.push({ type: "path-taken", description: JSON.stringify({ at: await hydratedAtClick(page), posts: posts.list }) });
  expect(problems).toEqual([]);
});

test("f: create form, early click with mismatched confirmation shows the compare message and posts nothing", async ({ page, problems }, info) => {
  const posts = await setup(page);
  const hold = await holdModules(page);
  await page.goto("/create-early.aspx", { waitUntil: "commit" });
  const create = page.getByRole("button", { name: "Create User" });
  await expect(create).toBeVisible();
  await page.locator("#Email").fill("rr-c4-spike@example.com");
  await page.locator("#Password").fill("   ");
  await page.locator("#ConfirmPassword").fill("other");
  await create.click();
  await expect(page.locator("#PasswordRequired")).toBeVisible(); // spaces only counts as empty
  await expect(page.locator("#PasswordCompare")).toBeVisible();
  await expect(page.locator("#EmailRequired")).toBeHidden();
  await expect(page.locator("#ConfirmPasswordRequired")).toBeHidden();
  expect(await hydratedAtClick(page)).toEqual([false]);
  hold.release();
  await waitHydrated(page);
  await page.waitForTimeout(300);
  await expect(page.locator("#PasswordCompare")).toBeVisible();
  await expect(page.locator("#ConfirmPassword")).toHaveValue("other");
  expect(posts.document + posts.data).toBe(0);
  info.annotations.push({ type: "path-taken", description: JSON.stringify({ at: await hydratedAtClick(page), posts: posts.list }) });
  expect(problems).toEqual([]);
});

import { test, expect } from "./fixtures";
const hydrated = (page: import("@playwright/test").Page) =>
  page.waitForFunction(() => document.documentElement.dataset.hydrated === "1");

test("Q1: no CSP violations across load, client navigation and enhanced submit", async ({ page, problems, request }, info) => {
  test.skip(!info.project.name.startsWith("rr-enhanced"));
  await request.post("/__reset");
  await page.goto("/");
  await hydrated(page);
  await page.getByRole("link", { name: "Sign in" }).click(); // client-side navigation, lazy route discovery
  await expect(page.locator("h1")).toHaveText("Log In");
  await page.locator("#UserName").fill("someone@example.com");
  await page.locator("#Password").fill("wrong");
  const req = page.waitForRequest((r) => r.method() === "POST");
  await page.getByRole("button", { name: "Log In" }).click();
  const r = await req;
  info.annotations.push({ type: "post", description: `${r.url()} navigation=${r.isNavigationRequest()} type=${r.resourceType()}` });
  await expect(page.locator("#FailureText")).toBeVisible();
  // successful sign-in: redirect handled by the client router
  await page.locator("#UserName").fill("good@example.com");
  await page.locator("#Password").fill("Passw0rd!");
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page.locator("#home")).toBeVisible();
  expect(problems).toEqual([]);
});

test("Q5: reloadDocument form posts as a navigation and re-renders typed values", async ({ page, problems, request }, info) => {
  test.skip(!["rr-reloadDocument", "plain-ssr"].includes(info.project.name));
  await request.post("/__reset");
  await page.goto("/login-doc.aspx".replace("-doc", info.project.name === "plain-ssr" ? "" : "-doc"));
  await hydrated(page);
  await page.locator("#UserName").fill("someone@example.com");
  await page.locator("#Password").fill("wrong-pass");
  const req = page.waitForRequest((r) => r.method() === "POST");
  await page.getByRole("button", { name: "Log In" }).click();
  const r = await req;
  expect(r.isNavigationRequest()).toBe(true);
  expect(r.resourceType()).toBe("document");
  expect(r.url()).not.toContain(".data");
  info.annotations.push({ type: "post", description: `${r.url()} navigation=${r.isNavigationRequest()} type=${r.resourceType()}` });
  await expect(page.locator("#FailureText")).toHaveText("Your login attempt was not successful. Please try again.");
  await expect(page.locator("#UserName")).toHaveValue("someone@example.com");
  await expect(page.locator("#Password")).toHaveValue("wrong-pass");
  expect(problems).toEqual([]);
});

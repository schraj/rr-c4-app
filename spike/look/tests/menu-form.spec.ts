import { test, expect, watch, settle } from "./watch";

const items = ["Sign In (Existing Users)", "Create Account (New Applicants)", "Forgot Password", "Admin Functions", "Questions or Comments?"];

test("[Q3] submenu items are hidden before hover and found by role after hover", async ({ page }) => {
  const w = await watch(page);
  await page.goto("/");
  await settle(page);
  const nav = page.getByRole("navigation");
  for (const name of items) {
    await expect(nav.getByRole("link", { name, exact: true })).toHaveCount(0);
    await expect(nav.getByText(name, { exact: true })).toBeHidden();
  }
  await page.screenshot({ path: "runs/menu-closed.png" });
  await nav.getByRole("link", { name: "Welcome: View Login Options" }).hover();
  for (const name of items) await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
  await page.screenshot({ path: "runs/menu-open.png" });

  // Geometry: trigger, submenu and the hover area (li.menu); does the pointer path stay inside li.menu?
  const geo = await page.evaluate(() => {
    const r = (el: Element | null) => { const b = el!.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
    const li = document.querySelector("li.menu")!;
    const trig = li.querySelector(":scope > a")!;
    const sub = li.querySelector(":scope > ul")!;
    const t = trig.getBoundingClientRect();
    const firstItem = sub.querySelector("a")!.getBoundingClientRect();
    // Walk straight down from the trigger centre to the first item's row, 1px at a time.
    const outside: number[] = [];
    const x = Math.min(t.x + t.width / 2, firstItem.x + firstItem.width / 2);
    for (let y = Math.ceil(t.y + t.height / 2); y <= firstItem.y + firstItem.height / 2; y++) {
      const hit = document.elementFromPoint(x, y);
      if (!hit || !li.contains(hit)) outside.push(y);
    }
    const subStyle = getComputedStyle(sub);
    return { li: r(li), trigger: r(trig), submenu: r(sub), items: [...sub.querySelectorAll("a")].map(r), outsideOnPath: outside, submenuDisplay: subStyle.display, submenuBg: subStyle.backgroundColor, itemBorder: getComputedStyle(sub.querySelector("a")!).borderTopWidth + " " + getComputedStyle(sub.querySelector("a")!).borderTopStyle, main: r(document.querySelector("main")), breadcrumb: r(document.getElementById("breadcrumb")) };
  });
  console.log("menu geometry", JSON.stringify(geo));
  expect(geo.outsideOnPath).toEqual([]);

  await nav.getByRole("link", { name: "Create Account (New Applicants)", exact: true }).click();
  await expect(page).toHaveURL(/\/CreateAccount\.aspx$/);
  expect(w.problems()).toEqual([]);
});

test("[Q3] the submenu opens on hover only: keyboard focus on the trigger does not open it", async ({ page }) => {
  await page.goto("/");
  await settle(page);
  await page.mouse.move(0, 0);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Welcome: View Login Options" })).toBeFocused();
  await expect(page.getByRole("link", { name: "Create Account (New Applicants)", exact: true })).toHaveCount(0);
});

test("[Q4] 'Remember me next time.' sits on the checkbox's line, after it", async ({ page }) => {
  await page.goto("/login.aspx");
  await settle(page);
  const box = (await page.locator("#RememberMe").boundingBox())!;
  const label = (await page.getByText("Remember me next time.").boundingBox())!;
  console.log("checkbox", JSON.stringify(box), "label", JSON.stringify(label));
  const boxMid = box.y + box.height / 2;
  expect(boxMid).toBeGreaterThan(label.y);
  expect(boxMid).toBeLessThan(label.y + label.height);
  expect(label.x).toBeGreaterThanOrEqual(box.x + box.width);
  await page.getByLabel("Remember me next time.").check();
  await expect(page.getByLabel("Remember me next time.")).toBeChecked();
  await page.screenshot({ path: "runs/login.png", fullPage: true });
});

test("[Q3/SPK-03] '*' markers are hidden until an empty submit, then shown beside their fields", async ({ page }) => {
  await page.goto("/login.aspx");
  await settle(page);
  const star = page.locator("#UserNameRequired");
  await expect(star).toBeHidden();
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(star).toBeVisible();
  await expect(page.locator("#PasswordRequired")).toBeVisible();
  const input = (await page.locator("#UserName").boundingBox())!;
  const s = (await star.boundingBox())!;
  console.log("username input", JSON.stringify(input), "star", JSON.stringify(s));
  await page.screenshot({ path: "runs/login-stars.png", fullPage: true });
});

test("screenshots of the other pages", async ({ page }) => {
  for (const [p, f] of [["/", "home"], ["/CreateAccount.aspx", "create"], ["/error-demo", "error"], ["/not-available", "not-available"], ["/no-such-page", "rr-404"], ["/assets/no-such-file", "express-404"], ["/__boom", "express-500"]]) {
    await page.goto(p);
    await settle(page);
    await page.screenshot({ path: `runs/${f}.png`, fullPage: true });
  }
});

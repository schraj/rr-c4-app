import type { Page } from "@playwright/test";
import { test, expect, watch, settle } from "./watch";

// DR-12 follow-up: the five-rule behaviour.css with an absolute, var(--bg) submenu.
const MENUS = {
  visitor: {
    pages: ["/", "/login.aspx"],
    trigger: "Welcome: View Login Options",
    items: [
      ["Sign In (Existing Users)", /\/login\.aspx$/],
      ["Create Account (New Applicants)", /\/CreateAccount\.aspx$/],
      ["Forgot Password", /\/not-available\?forgot$/],
      ["Admin Functions", /\/not-available\?admin$/],
      ["Questions or Comments?", /\/not-available\?questions$/],
    ],
  },
  applicant: {
    pages: ["/applicant-demo"],
    trigger: "Welcome: rr-c4-overlay Applicant",
    items: [
      ["My Applications", /\/not-available\?applications$/],
      ["Questions or Comments?", /\/not-available\?questions$/],
      ["Logout", /\/\?logout$/],
    ],
  },
} as const;

// Console errors and uncaught page errors, beside the spike's CSP/asset watcher.
function errors(page: Page) {
  const seen: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") seen.push(`console ${m.text()}`); });
  page.on("pageerror", (e) => seen.push(`pageerror ${e.message}`));
  return seen;
}

const rect = (page: Page, sel: string) => page.evaluate((s) => {
  const b = document.querySelector(s)!.getBoundingClientRect();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
}, sel);

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme}`, () => {
    test.use({ colorScheme: scheme });

    for (const [kind, menu] of Object.entries(MENUS)) {
      for (const path of menu.pages) {
        test(`[Q1 Q2 Q4 Q5] ${kind} ${path}: open menu overlays without moving the page, is opaque and on top`, async ({ page }) => {
          const w = await watch(page);
          const errs = errors(page);
          await page.goto(path);
          await settle(page);
          await page.mouse.move(0, 0);
          const before = { crumb: await rect(page, "#breadcrumb"), main: await rect(page, "main"), footer: await rect(page, "footer") };
          await page.screenshot({ path: `runs/overlay/${scheme}-${kind}${path.replace(/[/.]/g, "_")}-closed.png` });
          const nav = page.getByRole("navigation");
          await nav.getByRole("link", { name: menu.trigger }).hover();
          for (const [name] of menu.items) await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
          const during = { crumb: await rect(page, "#breadcrumb"), main: await rect(page, "main"), footer: await rect(page, "footer") };
          await page.screenshot({ path: `runs/overlay/${scheme}-${kind}${path.replace(/[/.]/g, "_")}-open.png` });

          const probe = await page.evaluate(() => {
            const li = document.querySelector("li.menu")!;
            const sub = li.querySelector(":scope > ul") as HTMLElement;
            const s = sub.getBoundingClientRect();
            const cs = getComputedStyle(sub);
            const bodyBg = getComputedStyle(document.body).backgroundColor;
            // Sample the submenu box every 4 px: every hit must belong to the submenu (nothing paints/catches above it).
            let samples = 0; const foreign: string[] = [];
            for (let y = Math.ceil(s.y) + 1; y < s.bottom - 1; y += 4)
              for (let x = Math.ceil(s.x) + 1; x < s.right - 1; x += 4) {
                samples++;
                const hit = document.elementFromPoint(x, y);
                if (!hit || !sub.contains(hit)) foreign.push(`${x},${y}:${hit?.tagName}#${hit?.id}.${hit?.className}`);
              }
            // What does the submenu cover? Elements outside the menu whose boxes intersect it.
            const covered = [...document.querySelectorAll("body *")].filter((el) => {
              if (li.contains(el) || el.contains(li)) return false;
              const b = el.getBoundingClientRect();
              return b.width > 0 && b.height > 0 && b.x < s.right && b.right > s.x && b.y < s.bottom && b.bottom > s.y;
            }).map((el) => `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}`);
            // Each item's centre and its whole box: the hit is the item itself.
            const itemHits = [...sub.querySelectorAll("a")].map((a) => {
              const b = a.getBoundingClientRect();
              const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
              return { name: a.textContent, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), hitIsItem: hit === a };
            });
            return { submenu: { x: Math.round(s.x), y: Math.round(s.y), w: Math.round(s.width), h: Math.round(s.height) }, li: (() => { const b = li.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; })(),
              position: cs.position, zIndex: cs.zIndex, background: cs.backgroundColor, bodyBg, samples, foreign, covered, itemHits };
          });
          console.log(`${scheme} ${kind} ${path}`, JSON.stringify({ before, during, probe }));

          expect(during).toEqual(before);                       // Q1
          expect(probe.background).toBe(probe.bodyBg);          // Q2: var(--bg), the page colour
          expect(probe.background).not.toMatch(/rgba\(.*, 0\)|transparent/);
          expect(probe.foreign).toEqual([]);                    // Q4
          expect(probe.itemHits.every((i) => i.hitIsItem)).toBe(true);
          expect(w.problems()).toEqual([]);                     // Q5
          expect(errs).toEqual([]);
        });

        for (const [name, url] of menu.items) {
          test(`[Q3] ${kind} ${path}: hover() the trigger, click() "${name}"`, async ({ page }) => {
            const w = await watch(page);
            const errs = errors(page);
            await page.goto(path);
            await settle(page);
            const nav = page.getByRole("navigation");
            await nav.getByRole("link", { name: menu.trigger }).hover();
            await nav.getByRole("link", { name, exact: true }).click();
            await expect(page).toHaveURL(url);
            expect(w.problems()).toEqual([]);
            expect(errs).toEqual([]);
          });

          test(`[Q3 walk] ${kind} ${path}: pointer moves in 40 steps from the trigger to "${name}" and the menu stays open`, async ({ page }) => {
            await page.goto(path);
            await settle(page);
            const nav = page.getByRole("navigation");
            const t = (await nav.getByRole("link", { name: menu.trigger }).boundingBox())!;
            await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2);
            const item = nav.getByRole("link", { name, exact: true });
            await expect(item).toBeVisible();
            const b = (await item.boundingBox())!;
            const tx = b.x + b.width / 2, ty = b.y + b.height / 2;
            const sx = t.x + t.width / 2, sy = t.y + t.height / 2;
            // Step by step, asserting after each move that the submenu is still displayed.
            const closedAt: number[] = [];
            for (let i = 1; i <= 40; i++) {
              await page.mouse.move(sx + ((tx - sx) * i) / 40, sy + ((ty - sy) * i) / 40);
              const open = await page.evaluate(() => getComputedStyle(document.querySelector("li.menu > ul")!).display !== "none");
              if (!open) closedAt.push(i);
            }
            expect(closedAt).toEqual([]);
            await page.mouse.down();
            await page.mouse.up();
            await expect(page).toHaveURL(url);
          });
        }
      }
    }
  });
}

// Simple.css makes checkboxes and radios position: relative; with z-index auto they come later in
// tree order than the submenu, so without z-index they paint over it and take its clicks.
for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme}`, () => {
    test.use({ colorScheme: scheme });
    test(`[Q4 bite] a click on "Logout" where a checkbox lies beneath reaches Logout, not the checkbox`, async ({ page }) => {
      await page.goto("/applicant-demo");
      await settle(page);
      const nav = page.getByRole("navigation");
      await nav.getByRole("link", { name: "Welcome: rr-c4-overlay Applicant" }).hover();
      const logout = nav.getByRole("link", { name: "Logout", exact: true });
      await expect(logout).toBeVisible();
      const spot = await page.evaluate(() => {
        const a = [...document.querySelectorAll("li.menu a")].find((e) => e.textContent === "Logout")!.getBoundingClientRect();
        for (const cb of document.querySelectorAll<HTMLInputElement>("main input[type=checkbox]")) {
          const b = cb.getBoundingClientRect();
          const x = b.x + b.width / 2, y = b.y + b.height / 2;
          if (x > a.x + 2 && x < a.right - 2 && y > a.y + 2 && y < a.bottom - 2) return { id: cb.id, checked: cb.checked, x, y };
        }
        return null;
      });
      console.log("checkbox under Logout", JSON.stringify(spot));
      expect(spot).not.toBeNull();
      await page.mouse.move(spot!.x, spot!.y, { steps: 10 });
      await page.mouse.down();
      await page.mouse.up();
      await expect(page).toHaveURL(/\/\?logout$/);
    });
  });
}

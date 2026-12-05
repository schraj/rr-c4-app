import { test as base, expect } from "@playwright/test";
import type { Driver } from "./drivers/driver.ts";
import { NewDriver } from "./drivers/new.ts";

export const test = base.extend<{ driver: Driver }>({
  driver: async ({ page, context }, use) => {
    await context.route("**/*", (route) => route.continue());
    await use(new NewDriver(page));
  },
});

export { expect };

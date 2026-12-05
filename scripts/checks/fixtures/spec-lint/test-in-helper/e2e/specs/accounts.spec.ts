import type { Driver } from "../drivers/driver.ts";
import { expect, test } from "../fixtures.ts";

async function signIn(driver: Driver): Promise<void> {
  await driver.openSignInPage();
}

function group(): void {
  test.describe("[S-01.02.01] Sign-in form, from a helper", () => {
    test("[S-01.02.01] [QR-01] a test declared in a helper", async ({ driver }) => {
      await driver.openSignInPage();
      expect(await driver.isTextShown("Log In")).toBe(true);
    });
  });
}

test.describe("[S-01.02.01] Sign-in form", () => {
  test.beforeEach(async ({ driver }) => {
    await driver.givenFreshLimits();
  });

  test("[S-01.02.01] the sign-in page shows the Log In box", async ({ driver }) => {
    await driver.givenAccount("rr-c4-fixture@example.com");
    await signIn(driver);
    expect(await driver.isSignedIn()).toBe(false);
  });

  test("[S-01.02.01] [A24] [QR-01] a second criterion @new-only", async ({ driver }) => {
    await signIn(driver);
    expect(await driver.welcomeText()).toBe("Welcome: ");
  });

  test.describe("a refused post @document-status-404", () => {
    group();
  });
});

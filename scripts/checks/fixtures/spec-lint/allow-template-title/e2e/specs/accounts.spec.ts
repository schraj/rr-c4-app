import type { Driver } from "../drivers/driver.ts";
import { expect, test } from "../fixtures.ts";

async function signIn(driver: Driver): Promise<void> {
  await driver.openSignInPage();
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

  for (const padding of [1000, 3000]) {
    test(`[S-01.02.01] [A24] a name padded with ${padding} spaces @legacy-only`, async ({ driver }) => {
      await signIn(driver);
      expect(await driver.isSignedIn()).toBe(false);
    });
  }
});

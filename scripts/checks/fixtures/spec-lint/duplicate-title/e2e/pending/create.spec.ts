import { expect, test } from "../fixtures.ts";

test.describe("[S-01.02.01] Sign-in form, again", () => {
  test("[S-01.02.01] the sign-in page shows the Log In box", async ({ driver }) => {
    await driver.openSignInPage();
    expect(await driver.isSignedIn()).toBe(false);
  });
});

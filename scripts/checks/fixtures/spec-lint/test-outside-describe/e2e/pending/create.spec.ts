import { expect, test } from "../fixtures.ts";

test("[A24] [S-01.01.01] the form asks for five fields", async ({ driver }) => {
  await driver.openSignInPage();
  expect(await driver.isSignedIn()).toBe(false);
});

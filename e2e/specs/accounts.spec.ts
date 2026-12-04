// The parity suite of the slice: an applicant creating an account, signing in and signing out. One describe per
// story, titled with its id; each test one acceptance criterion. Specs talk only to the driver (A24).
import { expect, test } from "../fixtures.ts";

test.describe("[S-01.02.01] Sign-in form", () => {
  test("[S-01.02.01] the sign-in page shows the Log In box", async ({ driver }) => {
    await driver.openSignInPage();
    expect(await driver.isTextShown("You have requested a secure UC Davis Web page.")).toBe(true);
    expect(await driver.isBoxTitleShown("Log In")).toBe(true);
  });
});

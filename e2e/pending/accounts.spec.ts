// The parity suite of the slice, the part whose features are not built yet: an applicant creating an account,
// signing in and signing out. One describe per story, titled with its id; each test one acceptance criterion.
// Specs talk only to the driver (A24). Each describe moves into e2e/specs/accounts.spec.ts with the pull request
// that builds its feature.
import { expect, test } from "../fixtures.ts";

// ---- Data. Every account a spec makes carries this writer's prefix and is unique to the test. -----------------

const PREFIX = "rr-c4-w1-";
let made = 0;

/** A unique e-mail under the prefix, at most 50 characters, so setup avoids legacy's truncation (B-02). */
function uniqueEmail(tag: string): string {
  made += 1;
  const unique = `${Date.now().toString(36)}${made.toString(36)}${Math.floor(Math.random() * 36 ** 3).toString(36)}`;
  return `${PREFIX}${tag}-${unique}@example.com`;
}

/** A password legacy's rule accepts: 8 characters or more, one of them not a letter or digit. */
const PASSWORD = "Passw0rd!rr";

// The texts legacy shows (login.aspx, the Login control's defaults, MasterPage.master, Error.aspx).
const FAILURE = "Your login attempt was not successful. Please try again.";
const SIGNED_OUT_WELCOME = "Welcome: View Login Options";
const KERBEROS = "If you have a Kerberos ID, click here to login.";
const NAME_LABEL = "User Name/Email:";
const PASSWORD_LABEL = "Password:";
const REMEMBER_LABEL = "Remember me next time.";

/** A return address both applications can follow and a user can recognise: the error page, by its error type. */
const RETURN_ADDRESS = "/Error.aspx?reason=data";
const RETURN_PAGE_TEXT = "An Error Has Occured Of Type: Data Access Error";

/** An applicant page, as a visitor's bookmark names it. */
const APPLICANT_PAGE = "/Applicant/ViewApplicationsInProgress.aspx";

// ---- F-01.02 Sign in -------------------------------------------------------------------------------------------

test.describe("[S-01.02.01] Sign-in form", () => {
  test("[S-01.02.01] [QR-20] the Log In box has the user-name and password fields, the remember-me box and the Log In button", async ({
    driver,
  }) => {
    await driver.openSignInPage();
    expect(await driver.isFieldShown(NAME_LABEL)).toBe(true);
    expect(await driver.isFieldShown(PASSWORD_LABEL)).toBe(true);
    expect(await driver.isFieldShown(REMEMBER_LABEL)).toBe(true);
    expect(await driver.isButtonShown("Log In")).toBe(true);
  });

  test("[S-01.02.01] [A21] an empty user name or password is marked * with its hint and the form is not sent", async ({
    driver,
  }) => {
    // Not sent: legacy's server, and the new one (section 9), empty the password when they refuse a post; here
    // the typed password stays and no failure message appears.
    await driver.openSignInPage();
    await driver.signIn({ name: "", password: "typed-but-kept" });
    expect(await driver.shownRequiredMarkers()).toEqual(["User Name is required."]);
    expect(await driver.fieldValue(PASSWORD_LABEL)).toBe("typed-but-kept");
    expect(await driver.isTextShown(FAILURE)).toBe(false);

    await driver.openSignInPage();
    await driver.signIn({ name: `${PREFIX}typed-but-kept@example.com`, password: "" });
    expect(await driver.shownRequiredMarkers()).toEqual(["Password is required."]);
    expect(await driver.fieldValue(NAME_LABEL)).toBe(`${PREFIX}typed-but-kept@example.com`);
    expect(await driver.isTextShown(FAILURE)).toBe(false);

    await driver.openSignInPage();
    await driver.signIn({ name: "", password: "" });
    expect(await driver.shownRequiredMarkers()).toEqual(["User Name is required.", "Password is required."]);
  });

  test("[S-01.02.01] the box links New User? to account creation, without the return address, and shows Forgot Password?", async ({
    driver,
  }) => {
    await driver.openSignInPage(RETURN_ADDRESS);
    expect(await driver.isLinkShown("Forgot Password?")).toBe(true);
    await driver.followLink("New User?");
    expect(await driver.isBoxTitleShown("Create Account")).toBe(true);
    // Without the return address, an account created from there lands on the home page.
    await driver.createAccount({
      email: uniqueEmail("newuser"),
      password: PASSWORD,
      question: "rr-c4 question",
      answer: "rr-c4 answer",
    });
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.isTextShown(RETURN_PAGE_TEXT)).toBe(false);
  });

  test("[S-01.02.01] the sign-in form is shown to someone already signed in", async ({ driver }) => {
    const email = uniqueEmail("signedin");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.welcomeText()).toContain(email);

    await driver.openSignInPage();
    expect(await driver.isBoxTitleShown("Log In")).toBe(true);
    expect(await driver.isFieldShown(NAME_LABEL)).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });
});

test.describe("[S-01.02.02] Sign in with a correct e-mail and password", () => {
  test("[S-01.02.02] [A5] a correct pair signs in and goes to the return address, or to the home page when there is none", async ({
    driver,
  }) => {
    const email = uniqueEmail("correct");
    await driver.givenApplicantAccount({ email, password: PASSWORD });

    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);

    await driver.openSignInPage(RETURN_ADDRESS);
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.isTextShown(RETURN_PAGE_TEXT)).toBe(true);
  });

  test("[S-01.02.02] [A8] without remember-me the sign-in lasts while the browser stays open", async ({ driver }) => {
    // The 120 idle minutes cannot be waited for here (D-13, integration [A8] [QR-01]); closing the browser is
    // [S-01.02.03] [QR-01].
    const email = uniqueEmail("session");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });

    await driver.openSignInPage();
    expect(await driver.welcomeText()).toContain(email);
    await driver.openHomePage();
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.02.02] [QR-20] sign in with the keyboard alone", async ({ driver }) => {
    const email = uniqueEmail("keyboard");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signInWithKeyboard({ name: email, password: PASSWORD });
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });

  // D-23 (B-83): legacy's sign-in form carries nothing that ties it to the visitor, so another site can post it.
  test("[S-01.02.02] a sign-in form posted from another site signs the visitor in @legacy-only", async ({ driver }) => {
    const email = uniqueEmail("xsite");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.signInFromAnotherSite({ name: email, password: PASSWORD });
    await driver.openHomePage();
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.02.02] [A8] a sign-in form posted from another site is refused and nobody is signed in @new-only", async ({
    driver,
  }) => {
    const email = uniqueEmail("xsite");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.signInFromAnotherSite({ name: email, password: PASSWORD });
    await driver.openHomePage();
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
  });
});

test.describe("[S-01.02.03] Remember me next time", () => {
  test("[S-01.02.03] [QR-02] a remembered sign-in survives closing the browser", async ({ driver }) => {
    const email = uniqueEmail("remember");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD, rememberMe: true });
    await driver.closeAndReopenBrowser();
    await driver.openHomePage();
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.02.03] [QR-01] a sign-in without remember-me does not survive closing the browser", async ({
    driver,
  }) => {
    const email = uniqueEmail("forget");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.welcomeText()).toContain(email);
    await driver.closeAndReopenBrowser();
    await driver.openHomePage();
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
    expect(await driver.welcomeText()).not.toContain(email);
  });

  test("[S-01.02.03] after a remembered sign-in nothing else is remembered or filled in on the next visit", async ({
    driver,
  }) => {
    const email = uniqueEmail("prefill");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD, rememberMe: true });
    await driver.closeAndReopenBrowser();
    await driver.openSignInPage();
    expect(await driver.fieldValue(NAME_LABEL)).toBe("");
    expect(await driver.fieldValue(PASSWORD_LABEL)).toBe("");
    expect(await driver.isChecked(REMEMBER_LABEL)).toBe(false);
  });
});

test.describe("[S-01.02.04] Failed sign-in", () => {
  test("[S-01.02.04] a wrong password and an unknown e-mail give the same message and leave the visitor signed out on the sign-in page", async ({
    driver,
  }) => {
    const email = uniqueEmail("wrong");
    await driver.givenApplicantAccount({ email, password: PASSWORD });

    await driver.openSignInPage();
    await driver.signIn({ name: email, password: "Wrong-passw0rd" });
    expect(await driver.isTextShown(FAILURE)).toBe(true);
    expect(await driver.isBoxTitleShown("Log In")).toBe(true);
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);

    await driver.openSignInPage();
    await driver.signIn({ name: uniqueEmail("unknown"), password: PASSWORD });
    expect(await driver.isTextShown(FAILURE)).toBe(true);
    expect(await driver.isBoxTitleShown("Log In")).toBe(true);
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
  });

  test("[S-01.02.04] a password of spaces counts as empty: * is shown, the form is not sent and no failure message appears", async ({
    driver,
  }) => {
    const email = uniqueEmail("spaces");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: "     " });
    expect(await driver.shownRequiredMarkers()).toEqual(["Password is required."]);
    expect(await driver.fieldValue(PASSWORD_LABEL)).toBe("     ");
    expect(await driver.isTextShown(FAILURE)).toBe(false);
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
  });

  test("[S-01.02.04] [A26] a user name longer than 255 characters fails with the same message", async ({ driver }) => {
    const name = `${PREFIX}${"n".repeat(256 - PREFIX.length - "@example.com".length)}@example.com`;
    await driver.openSignInPage();
    await driver.signIn({ name, password: PASSWORD });
    expect(await driver.isTextShown(FAILURE)).toBe(true);
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
  });

  // D-18 (B-81): legacy accepts a password over 128 characters at creation and refuses it at every sign-in.
  const LONG_PASSWORD = `Aa1!${"p".repeat(126)}`;

  test("[S-01.02.04] [A26] a password longer than 128 characters, accepted at creation, fails at sign-in @legacy-only", async ({
    driver,
  }) => {
    const email = uniqueEmail("pw130");
    await driver.givenApplicantAccount({ email, password: LONG_PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: LONG_PASSWORD });
    expect(await driver.isTextShown(FAILURE)).toBe(true);
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
  });

  test("[S-01.02.04] [A26] a password longer than 128 characters, accepted at creation, signs in @new-only", async ({
    driver,
  }) => {
    const email = uniqueEmail("pw130");
    await driver.givenApplicantAccount({ email, password: LONG_PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: LONG_PASSWORD });
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.02.04] [A21] after a failure the user name stays, the password is emptied and remember-me keeps its state", async ({
    driver,
  }) => {
    const email = uniqueEmail("kept");
    await driver.givenApplicantAccount({ email, password: PASSWORD });

    await driver.openSignInPage();
    await driver.signIn({ name: email, password: "Wrong-passw0rd", rememberMe: true });
    expect(await driver.isTextShown(FAILURE)).toBe(true);
    expect(await driver.fieldValue(NAME_LABEL)).toBe(email);
    expect(await driver.fieldValue(PASSWORD_LABEL)).toBe("");
    expect(await driver.isChecked(REMEMBER_LABEL)).toBe(true);

    await driver.openSignInPage();
    await driver.signIn({ name: email, password: "Wrong-passw0rd", rememberMe: false });
    expect(await driver.isTextShown(FAILURE)).toBe(true);
    expect(await driver.fieldValue(NAME_LABEL)).toBe(email);
    expect(await driver.fieldValue(PASSWORD_LABEL)).toBe("");
    expect(await driver.isChecked(REMEMBER_LABEL)).toBe(false);
  });
});

test.describe("[S-01.02.05] Repeated failed sign-ins are not limited", () => {
  // Nine failures stay under the new application's smallest limit (10 per account and client, A9), so both
  // applications answer each one in the same way. Legacy has no limit at all (OBS-02); the new limit is D-08.
  const FAILURES = 9;

  test("[S-01.02.05] failed sign-ins in quick succession are each answered with the same failure message", async ({
    driver,
  }) => {
    await driver.givenFreshLimits();
    const email = uniqueEmail("repeat");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    for (let attempt = 1; attempt <= FAILURES; attempt += 1) {
      await driver.signIn({ name: email, password: `Wrong-passw0rd-${attempt}` });
      expect(await driver.isTextShown(FAILURE), `attempt ${attempt}`).toBe(true);
      expect(await driver.isTextShown("Too many attempts"), `attempt ${attempt}`).toBe(false);
    }
  });

  test("[S-01.02.05] after repeated failures the correct password signs in at once", async ({ driver }) => {
    await driver.givenFreshLimits();
    const email = uniqueEmail("thenright");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    for (let attempt = 1; attempt <= FAILURES; attempt += 1) {
      await driver.signIn({ name: email, password: `Wrong-passw0rd-${attempt}` });
    }
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.02.05] [QR-12] repeated failed sign-ins are refused for a while @new-only", async ({ driver }) => {
    await driver.givenFreshLimits();
    const email = uniqueEmail("limit");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    for (let attempt = 1; attempt <= 10; attempt += 1) {
      await driver.signIn({ name: email, password: `Wrong-passw0rd-${attempt}` });
      expect(await driver.isTextShown(FAILURE), `attempt ${attempt}`).toBe(true);
    }
    // The eleventh attempt, with the right password, is refused.
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.isTextShown("Too many attempts. Please try again later.")).toBe(true);
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
  });
});

test.describe("[S-01.02.06] Applicant pages require sign-in and return after it", () => {
  test("[S-01.02.06] [A22] an applicant page opened while signed out shows the sign-in page for that page", async ({
    driver,
  }) => {
    // The return address cannot be compared (DR-13); that it is an applicant page shows in the Kerberos line,
    // which the sign-in page hides for an applicant return address (S-01.02.07). Any letter case, any page.
    for (const address of [
      APPLICANT_PAGE,
      "/applicant/viewapplicationsinprogress.aspx",
      "/APPLICANT/NoSuchPage.aspx",
    ]) {
      await driver.openAddress(address);
      expect(await driver.isBoxTitleShown("Log In"), address).toBe(true);
      expect(await driver.isFieldShown(NAME_LABEL), address).toBe(true);
      expect(await driver.isTextShown(KERBEROS), address).toBe(false);
    }
  });

  test("[S-01.02.06] [A5] signing in from there goes to the return address; New User? drops it, so a new account lands on the home page", async ({
    driver,
  }) => {
    // The applicant pages are not built in the new application (system design, section 2), so the return
    // address followed is the error page's, recognised by its error type (section 9).
    const email = uniqueEmail("return");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage(RETURN_ADDRESS);
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.isTextShown(RETURN_PAGE_TEXT)).toBe(true);

    const another = await driver.openAnotherBrowser();
    await another.openSignInPage(RETURN_ADDRESS);
    await another.followLink("New User?");
    await another.createAccount({
      email: uniqueEmail("return-new"),
      password: PASSWORD,
      question: "rr-c4 question",
      answer: "rr-c4 answer",
    });
    expect(await another.isHomePageShown()).toBe(true);
    expect(await another.isTextShown(RETURN_PAGE_TEXT)).toBe(false);
  });

  test("[S-01.02.06] [A5] a return address to another site is not followed: the visitor goes to the home page", async ({
    driver,
  }) => {
    // Following it would also fail the test in the fixture: the page sent to another origin.
    const email = uniqueEmail("offsite");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    for (const address of ["http://example.com/x", "//example.com/x"]) {
      await driver.openSignInPage(address);
      await driver.signIn({ name: email, password: PASSWORD });
      expect(await driver.isHomePageShown(), address).toBe(true);
      expect(await driver.welcomeText(), address).toContain(email);
    }
  });
});

test.describe("[S-01.02.07] Staff sign-in option on the sign-in page", () => {
  test("[S-01.02.07] the Kerberos line and OR are shown above the box, except when the return address is an applicant page", async ({
    driver,
  }) => {
    await driver.openSignInPage();
    expect(await driver.isLinkShown(KERBEROS)).toBe(true);
    expect(await driver.isExactTextShown("OR")).toBe(true);

    await driver.openSignInPage(RETURN_ADDRESS);
    expect(await driver.isLinkShown(KERBEROS)).toBe(true);
    expect(await driver.isExactTextShown("OR")).toBe(true);

    for (const address of [APPLICANT_PAGE, "/APPLICANT/NoSuchPage.aspx", "/x/applicant/y.aspx"]) {
      await driver.openSignInPage(address);
      expect(await driver.isBoxTitleShown("Log In"), address).toBe(true);
      expect(await driver.isTextShown(KERBEROS), address).toBe(false);
      expect(await driver.isExactTextShown("OR"), address).toBe(false);
    }
  });
});

test.describe("[S-01.02.08] How the e-mail and password are compared at sign-in", () => {
  test("[S-01.02.08] [A3] [A28] the e-mail matches in any letter case, and spaces around the e-mail and the password are ignored", async ({
    driver,
  }) => {
    // Trailing spaces only on the e-mail: leading ones sign in but lose the sign-in on applicant pages on legacy
    // (D-04, a legacy bug held under S-01.01.10).
    const email = uniqueEmail("compare");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    const typed = `${email.toUpperCase()}   `;
    await driver.openSignInPage();
    await driver.signIn({ name: typed, password: `  ${PASSWORD}  ` });
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(typed);
  });

  test("[S-01.02.08] [A4] the header shows the name as typed at sign-in, letter case and spaces kept", async ({
    driver,
  }) => {
    const email = uniqueEmail("astyped");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    const typed = `${email.slice(0, 12).toUpperCase()}${email.slice(12)}  `;
    await driver.openSignInPage();
    await driver.signIn({ name: typed, password: PASSWORD });
    const welcome = await driver.welcomeText();
    expect(welcome).toContain(typed);
    expect(welcome).not.toContain(email);
  });

  // D-21 (B-82): on legacy a name padded past about 950 characters is sent on as after a success, with no
  // message, but the visitor is not signed in.
  for (const padding of [1000, 3000]) {
    test(`[S-01.02.08] [A4] a name padded with ${padding} trailing spaces is sent on without a message but not signed in @legacy-only`, async ({
      driver,
    }) => {
      const email = uniqueEmail(`pad${padding}`);
      await driver.givenApplicantAccount({ email, password: PASSWORD });
      await driver.openSignInPage();
      await driver.signIn({ name: `${email}${" ".repeat(padding)}`, password: PASSWORD });
      expect(await driver.isHomePageShown()).toBe(true);
      expect(await driver.isTextShown(FAILURE)).toBe(false);
      expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
    });
  }

  test("[S-01.02.08] [A4] a name padded with 1000 trailing spaces signs in @new-only", async ({ driver }) => {
    const email = uniqueEmail("pad1000");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: `${email}${" ".repeat(1000)}`, password: PASSWORD });
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.02.08] [A4] a name padded with 3000 trailing spaces is refused with the failure message @new-only", async ({
    driver,
  }) => {
    const email = uniqueEmail("pad3000");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: `${email}${" ".repeat(3000)}`, password: PASSWORD });
    expect(await driver.isTextShown(FAILURE)).toBe(true);
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
  });
});

// ---- F-01.03 Sign out ------------------------------------------------------------------------------------------

test.describe("[S-01.03.01] Sign out", () => {
  test("[S-01.03.01] Logout in the signed-in menu ends the sign-in and goes to the home page", async ({ driver }) => {
    const email = uniqueEmail("logout");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.welcomeText()).toContain(email);
    await driver.signOut();
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).not.toContain(email);
  });

  test("[S-01.03.01] after signing out the header shows Welcome: View Login Options and applicant pages ask for sign-in", async ({
    driver,
  }) => {
    const email = uniqueEmail("after");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    await driver.signOut();
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
    await driver.openAddress(APPLICANT_PAGE);
    expect(await driver.isBoxTitleShown("Log In")).toBe(true);
    expect(await driver.isFieldShown(NAME_LABEL)).toBe(true);
  });

  test("[S-01.03.01] signing out ends a remembered sign-in as well", async ({ driver }) => {
    const email = uniqueEmail("rememberout");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD, rememberMe: true });
    await driver.signOut();
    await driver.closeAndReopenBrowser();
    await driver.openHomePage();
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
    await driver.openAddress(APPLICANT_PAGE);
    expect(await driver.isBoxTitleShown("Log In")).toBe(true);
  });

  test("[S-01.03.01] signing out stays on this site: it goes to the home page, not to the configured log-out page", async ({
    driver,
  }) => {
    // Legacy configures an outside log-out page (Web.config:62) and does not use it. A page sent to another
    // site fails the test in the fixture's host block, so landing on the home page here is the whole check.
    const email = uniqueEmail("nologoutpage");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    await driver.signOut();
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
  });

  test("[S-01.03.01] [A8] [QR-03] signing out in one browser leaves another browser signed in", async ({ driver }) => {
    const email = uniqueEmail("twobrowsers");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    const other = await driver.openAnotherBrowser();
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    await other.openSignInPage();
    await other.signIn({ name: email, password: PASSWORD });

    await driver.signOut();
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);

    await other.openHomePage();
    expect(await other.welcomeText()).toContain(email);
    await driver.openAddress(APPLICANT_PAGE);
    expect(await driver.isBoxTitleShown("Log In")).toBe(true);
  });
});

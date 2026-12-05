// The parity suite of the slice: an applicant creating an account, signing in and signing out. One describe per
// story, titled with its id; each test one acceptance criterion. Specs talk only to the driver (A24).
import { expect, test } from "../fixtures.ts";

// ---- Data. Every account a spec makes carries this writer's prefix and is unique to the test. -----------------

const PREFIX = "rr-c4-w1-";
let made = 0;

/** A unique e-mail under the prefix, at most 50 characters, so setup avoids legacy's truncation (B-02). */
function uniqueEmail(tag: string, prefix = PREFIX): string {
  made += 1;
  const unique = `${Date.now().toString(36)}${made.toString(36)}${Math.floor(Math.random() * 36 ** 3).toString(36)}`;
  return `${prefix}${tag}-${unique}@example.com`;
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

/** An applicant page, as a visitor's bookmark names it. */
const APPLICANT_PAGE = "/Applicant/ViewApplicationsInProgress.aspx";

// The creation specs' own prefix.
const CREATE_PREFIX = "rr-c4-w2-";

/** A unique e-mail under the creation specs' prefix, at most 50 characters. */
function newEmail(tag: string): string {
  return uniqueEmail(tag, CREATE_PREFIX);
}

// The frame specs' own prefix.
const FRAME_PREFIX = "rr-c4-w3-";

/** A unique e-mail under the frame specs' prefix, at most 50 characters. */
function frameEmail(tag: string): string {
  return uniqueEmail(tag, FRAME_PREFIX);
}

/**
 * A text as a browser draws it: every run of white space shown as one space, none at either end. The driver
 * returns the header's text unchanged (section 9, "Reading exact text"); legacy writes "Welcome:" and the name
 * on separate source lines, indented, with non-breaking spaces before and after (MasterPage.master:160-162), which
 * the page shows as "Welcome: " followed by the name. The comparison is exact after that, on both applications.
 */
function asShown(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

// The texts legacy shows in its frame (MasterPage.master) and on its home page (Default.aspx).
const VISITOR_MENU = [
  "Sign In (Existing Users)",
  "Create Account (New Applicants)",
  "In Progress Applications",
  "View Positions",
  "Admin Functions",
];
const APPLICANT_MENU = ["Logout", "View Positions", "In Progress Applications"];
const HOME_BUTTONS = ["View Positions", "Admin Functions", "Committee Review"];

test.describe("[S-01.02.01] Sign-in form", () => {
  test("[S-01.02.01] the sign-in page shows the Log In box", async ({ driver }) => {
    await driver.openSignInPage();
    expect(await driver.isTextShown("You have requested a secure UC Davis Web page.")).toBe(true);
    expect(await driver.isBoxTitleShown("Log In")).toBe(true);
  });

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

  test("[S-01.02.01] [A21] without script, a server refusal shows the * of each missing field, visible, with its title hint", async ({
    driver,
  }) => {
    await driver.turnOffScript();
    await driver.openSignInPage();
    await driver.signIn({ name: "", password: "typed-then-emptied" });
    expect(await driver.shownRequiredMarkers()).toEqual(["User Name is required."]);
    expect(await driver.fieldValue(PASSWORD_LABEL)).toBe("");
    expect(await driver.isTextShown(FAILURE)).toBe(false);

    await driver.openSignInPage();
    await driver.signIn({ name: "", password: "" });
    expect(await driver.shownRequiredMarkers()).toEqual(["User Name is required.", "Password is required."]);
  });
});

test.describe("[S-01.02.02] Sign in with a correct e-mail and password", () => {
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

  test("[S-01.02.02] [A8] a sign-in form posted from another site is refused and nobody is signed in @new-only @document-status-400", async ({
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

  test("[S-01.02.05] [QR-12] repeated failed sign-ins are refused for a while @new-only @document-status-429", async ({
    driver,
  }) => {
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

test.describe("[S-01.04.01] Header menu for a visitor", () => {
  test("[S-01.04.01] the header shows Welcome: View Login Options, and its menu the five visitor items", async ({
    driver,
  }) => {
    await driver.openHomePage();
    expect(asShown(await driver.welcomeText())).toBe(SIGNED_OUT_WELCOME);
    expect(await driver.menuItems()).toEqual(VISITOR_MENU);

    await driver.openSignInPage();
    expect(asShown(await driver.welcomeText())).toBe(SIGNED_OUT_WELCOME);
    expect(await driver.menuItems()).toEqual(VISITOR_MENU);
  });

  test("[S-01.04.01] [A22] In Progress Applications leads to sign-in with that page as the return address", async ({
    driver,
  }) => {
    // Its destination is not built in the new application (system design, section 2): what both show is the
    // sign-in page for an applicant return address, which hides the Kerberos line (S-01.02.07).
    await driver.openHomePage();
    await driver.chooseMenuItem("In Progress Applications");
    expect(await driver.isBoxTitleShown("Log In")).toBe(true);
    expect(await driver.isFieldShown(NAME_LABEL)).toBe(true);
    expect(await driver.isTextShown(KERBEROS)).toBe(false);
  });

  test("[S-01.04.01] [A21] without script, the postback links do nothing", async ({ driver }) => {
    // Sign In and Create Account in the visitor's menu, then Logout in the signed-in one (S-01.04.02).
    const email = newEmail("postback");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.turnOffScript();

    await driver.openHomePage();
    await driver.chooseMenuItem("Sign In (Existing Users)");
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.isBoxTitleShown("Log In")).toBe(false);
    await driver.chooseMenuItem("Create Account (New Applicants)");
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.isBoxTitleShown("Create Account")).toBe(false);

    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.welcomeText()).toContain(email);
    await driver.chooseMenuItem("Logout");
    await driver.openHomePage();
    expect(await driver.welcomeText()).toContain(email);
  });
});

test.describe("[S-01.04.02] Header menu for a signed-in applicant", () => {
  test("[S-01.04.02] [A4] the header shows Welcome: followed by the name as typed at sign-in", async ({ driver }) => {
    // Letter case as typed: the account is made in lower case and signed in with capitals.
    const email = frameEmail("hdr");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    const typed = email.toUpperCase();
    await driver.openSignInPage();
    await driver.signIn({ name: typed, password: PASSWORD });
    expect(asShown(await driver.welcomeText())).toBe(`Welcome: ${typed}`);
    await driver.openSignInPage();
    expect(asShown(await driver.welcomeText())).toBe(`Welcome: ${typed}`);
  });

  test("[S-01.04.02] [A4] a character reference in the name is shown decoded", async ({ driver }) => {
    // B-16, kept: legacy writes the name into the page unencoded, so "&lt;i&gt;" is shown as "<i>" (OBS-08).
    const email = frameEmail("e&lt;i&gt;x");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    const shown = email.replace("&lt;i&gt;", "<i>");
    expect(asShown(await driver.welcomeText())).toBe(`Welcome: ${shown}`);
  });

  test("[S-01.04.02] the menu offers Logout, View Positions and In Progress Applications", async ({ driver }) => {
    const email = frameEmail("amenu");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.menuItems()).toEqual(APPLICANT_MENU);
    await driver.openSignInPage();
    expect(await driver.menuItems()).toEqual(APPLICANT_MENU);
  });
});

test.describe("[S-01.04.03] Home page", () => {
  test("[S-01.04.03] the home page shows the same three buttons, by name, to a visitor and to an applicant", async ({
    driver,
  }) => {
    const email = frameEmail("home");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openHomePage();
    for (const name of HOME_BUTTONS) expect(await driver.isButtonShown(name), name).toBe(true);
    expect(await driver.buttonCount()).toBe(HOME_BUTTONS.length);

    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    await driver.openHomePage();
    expect(await driver.welcomeText()).toContain(email);
    for (const name of HOME_BUTTONS) expect(await driver.isButtonShown(name), `${name}, signed in`).toBe(true);
    expect(await driver.buttonCount()).toBe(HOME_BUTTONS.length);
  });

  test("[S-01.04.03] the View Positions button is there to open the position list", async ({ driver }) => {
    // Where it leads is not built in the new application (system design, section 2: not preserved); what both
    // show is the button, by its name.
    await driver.openHomePage();
    expect(await driver.isButtonShown("View Positions")).toBe(true);
  });

  test("[S-01.04.03] the home page itself shows no sign-in, create-account or in-progress link", async ({ driver }) => {
    // Legacy's own such controls are hidden (Default.aspx:5,6,8,12); the menu's items show only on hover.
    await driver.openHomePage();
    for (const text of [
      ...VISITOR_MENU.slice(0, 3),
      "View Applications In Progress",
      "App (Applicant Tester)",
      "New User?",
    ]) {
      expect(await driver.isLinkShown(text), text).toBe(false);
    }
    expect(await driver.buttonCount()).toBe(HOME_BUTTONS.length);
    expect(await driver.isBoxTitleShown("Log In")).toBe(false);
  });

  test("[S-01.04.03] [A21] without script, a home button posts the home page back to itself", async ({ driver }) => {
    await driver.turnOffScript();
    for (const name of ["View Positions", "Admin Functions", "Committee Review"]) {
      await driver.openHomePage();
      await driver.pressButton(name);
      expect(await driver.isHomePageShown(), name).toBe(true);
      expect(await driver.welcomeText(), name).toContain(SIGNED_OUT_WELCOME);
    }
  });
});

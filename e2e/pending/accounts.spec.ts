// The parity suite of the slice, the part whose features are not built yet: an applicant creating an account,
// signing in and signing out. One describe per story, titled with its id; each test one acceptance criterion.
// Specs talk only to the driver (A24). Each describe moves into e2e/specs/accounts.spec.ts with the pull request
// that builds its feature.
import type { AccountDetails, Driver } from "../drivers/driver.ts";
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
const NAME_LABEL = "User Name/Email:";

/** A return address both applications can follow and a user can recognise: the error page, by its error type. */
const RETURN_ADDRESS = "/Error.aspx?reason=data";
const RETURN_PAGE_TEXT = "An Error Has Occured Of Type: Data Access Error";

/** An applicant page, as a visitor's bookmark names it. */
const APPLICANT_PAGE = "/Applicant/ViewApplicationsInProgress.aspx";

// ---- F-01.01 Create an account ---------------------------------------------------------------------------------

// The creation specs' own prefix.
const CREATE_PREFIX = "rr-c4-w2-";

/** A unique e-mail under the creation specs' prefix, at most 50 characters. */
function newEmail(tag: string): string {
  return uniqueEmail(tag, CREATE_PREFIX);
}

/** A unique e-mail under the creation specs' prefix of exactly this length, padded with "x" before the domain. */
function emailOfLength(tag: string, length: number): string {
  const domain = "@example.com";
  const local = newEmail(tag).slice(0, -domain.length);
  if (local.length > length - domain.length) throw new Error(`test data: "${local}" is too long for ${length}`);
  return `${local.padEnd(length - domain.length, "x")}${domain}`;
}

/** What a visitor types into the create-account form; question and answer are any accepted text. */
function account(email: string, more: Partial<AccountDetails> = {}): AccountDetails {
  return { email, password: PASSWORD, question: "rr-c4 question", answer: "rr-c4 answer", ...more };
}

// The texts legacy shows on the create-account page (Login/CreateUser.aspx, .aspx.cs) and the error page.
const EMAIL_LABEL = "E-mail:";
const NOT_CREATED = "Your account was not created. Please try again.";
const IN_USE = "The e-mail address that you entered is already in use. Please enter a different e-mail address.";

/**
 * Whether an applicant page asks this browser to sign in. A working sign-in is not asked again (legacy shows the
 * page, the new application its "not available" page); a sign-in legacy cannot match to its account is.
 */
async function applicantPageAsksForSignIn(driver: Driver): Promise<boolean> {
  await driver.openAddress(APPLICANT_PAGE);
  return driver.isBoxTitleShown("Log In");
}

test.describe("[S-01.01.05] No e-mail format check", () => {
  test("[S-01.01.05] an e-mail without @ creates a working account: it signs in and applicant pages do not ask again", async ({
    driver,
  }) => {
    const name = newEmail("noat").replace("@example.com", "-no-at-sign");
    await driver.openCreateAccountPage();
    await driver.createAccount(account(name));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(name);

    const other = await driver.openAnotherBrowser();
    await other.openSignInPage();
    await other.signIn({ name, password: PASSWORD });
    expect(await other.welcomeText()).toContain(name);
    expect(await applicantPageAsksForSignIn(other)).toBe(false);
    expect(await other.welcomeText()).toContain(name);
  });

  test("[S-01.01.05] [A3] an e-mail typed with spaces after it is trimmed: the account works with the address alone", async ({
    driver,
  }) => {
    // Trailing spaces only: leading ones are a legacy bug (D-04), under S-01.01.10.
    const email = newEmail("trail");
    await driver.openCreateAccountPage();
    await driver.createAccount(account(`${email}   `));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
    expect(await applicantPageAsksForSignIn(driver)).toBe(false);

    const other = await driver.openAnotherBrowser();
    await other.openSignInPage();
    await other.signIn({ name: email, password: PASSWORD });
    expect(await applicantPageAsksForSignIn(other)).toBe(false);
    expect(await other.welcomeText()).toContain(email);
  });
});

test.describe("[S-01.01.06] A new account is signed in at once", () => {
  test("[S-01.01.06] [A5] a new account goes to the return address, or to the home page when there is none", async ({
    driver,
  }) => {
    await driver.openCreateAccountPage(RETURN_ADDRESS);
    await driver.createAccount(account(newEmail("ret")));
    expect(await driver.isTextShown(RETURN_PAGE_TEXT)).toBe(true);

    const other = await driver.openAnotherBrowser();
    await other.openCreateAccountPage();
    await other.createAccount(account(newEmail("noret")));
    expect(await other.isHomePageShown()).toBe(true);
  });
});

test.describe("[S-01.01.10] Account stored but unusable after a long or padded e-mail", () => {
  test("[S-01.01.10] [A3] a later sign-in with the whole 60-character e-mail reaches the home page, but applicant pages ask again @legacy-only", async ({
    driver,
  }) => {
    const email = emailOfLength("long60in", 60);
    const creator = await driver.openAnotherBrowser();
    await creator.openCreateAccountPage();
    await creator.createAccount(account(email));

    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
    expect(await applicantPageAsksForSignIn(driver)).toBe(true);
  });

  test("[S-01.01.10] [A3] a later sign-in with the whole 60-character e-mail works on applicant pages too @new-only @document-status-404", async ({
    driver,
  }) => {
    const email = emailOfLength("long60in", 60);
    const creator = await driver.openAnotherBrowser();
    await creator.openCreateAccountPage();
    await creator.createAccount(account(email));

    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await applicantPageAsksForSignIn(driver)).toBe(false);
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.01.10] [A28] spaces around the password at creation are harmless: the password alone and the padded one sign in fully", async ({
    driver,
  }) => {
    const email = newEmail("pwaround");
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email, { password: `   ${PASSWORD}   ` }));
    expect(await driver.welcomeText()).toContain(email);
    expect(await applicantPageAsksForSignIn(driver)).toBe(false);

    for (const password of [PASSWORD, ` ${PASSWORD} `]) {
      const other = await driver.openAnotherBrowser();
      await other.openSignInPage();
      await other.signIn({ name: email, password });
      expect(await applicantPageAsksForSignIn(other), `"${password}"`).toBe(false);
      expect(await other.welcomeText(), `"${password}"`).toContain(email);
    }
  });
});

test.describe("[S-01.01.11] Creating an account while signed in", () => {
  test("[S-01.01.11] creating an account while signed in replaces the sign-in and goes to the home page or the return address", async ({
    driver,
  }) => {
    const first = newEmail("replaced");
    await driver.givenApplicantAccount({ email: first, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: first, password: PASSWORD });

    const second = newEmail("replacing");
    await driver.openCreateAccountPage();
    await driver.createAccount(account(second));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(second);
    expect(await driver.welcomeText()).not.toContain(first);

    await driver.openCreateAccountPage(RETURN_ADDRESS);
    await driver.createAccount(account(newEmail("replacing2")));
    expect(await driver.isTextShown(RETURN_PAGE_TEXT)).toBe(true);
  });
});

// ---- F-01.02 Sign in -------------------------------------------------------------------------------------------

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
});

test.describe("[S-01.02.06] Applicant pages require sign-in and return after it", () => {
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
});

// ---- F-01.03 Sign out ------------------------------------------------------------------------------------------

// ---- F-01.04 The frame: header, menu, home page, breadcrumb and footer -------------------------------------------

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
const DEVELOPED_BY = "Developed By The College Of Agricultural And Environmental Science Dean's Office";

test.describe("[S-01.04.04] Page frame: breadcrumb and footer", () => {
  test("[S-01.04.04] each page of the frame shows a breadcrumb from Home to the page's site-map title", async ({
    driver,
  }) => {
    const email = frameEmail("crumb");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openHomePage();
    expect(await driver.breadcrumb()).toBe("Home");
    await driver.openSignInPage();
    expect(await driver.breadcrumb()).toBe("Home > Login");
    await driver.openSignInPage(RETURN_ADDRESS);
    expect(await driver.breadcrumb()).toBe("Home > Login");
    await driver.openCreateAccountPage();
    expect(await driver.breadcrumb()).toBe("Home > Create User");

    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.breadcrumb()).toBe("Home");
    await driver.openSignInPage();
    expect(await driver.breadcrumb()).toBe("Home > Login");
    await driver.followLink("Home");
    expect(await driver.isHomePageShown()).toBe(true);
  });

  test("[S-01.04.04] the footer shows the version, the Questions or Comments? mail link and the Developed By line", async ({
    driver,
  }) => {
    // The version is the build date, 2.<year>.<month>.<day> without leading zeros; the contact address is
    // configured, so only its presence is read.
    const footer = /^CAESDO Recruitments Version: (2\.\d{4}\.[1-9]\d?\.[1-9]\d?) \| Questions or Comments\? (.+)$/;
    for (const open of [
      () => driver.openHomePage(),
      () => driver.openSignInPage(),
      () => driver.openCreateAccountPage(),
    ]) {
      await open();
      const shown = await driver.footerText();
      expect(shown).toMatch(footer);
      const [, version, last] = footer.exec(shown ?? "") ?? [];
      expect(last).toBe(DEVELOPED_BY);
      const link = await driver.mailLink("Questions or Comments?");
      expect(link.to).toContain("@");
      expect(link.subject).toBe(`[Recruitment] ${version} <your question or comment>`);
    }
  });
});

test.describe("[S-01.04.05] Pages load third-party scripts", () => {
  // Criteria 1 and 2 are not run: every test blocks the outside hosts, and the new application loads none of
  // the scripts (D-15, a regression pending Q-03). What both show is criterion 3's first half.
  test("[S-01.04.05] with the outside hosts unreachable, the pages still render and the menu still opens", async ({
    driver,
  }) => {
    await driver.openHomePage();
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.footerText()).toContain(DEVELOPED_BY);
    expect(await driver.menuItems()).toEqual(VISITOR_MENU);
    await driver.openSignInPage();
    expect(await driver.isBoxTitleShown("Log In")).toBe(true);
    expect(await driver.menuItems()).toEqual(VISITOR_MENU);
  });
});

// ---- F-01.07 The error page and unhandled errors -----------------------------------------------------------------

// The error page's texts (Error.aspx, RecruitmentConfiguration.ErrorMessage).
const ERROR_TYPE = "An Error Has Occured Of Type:";
const ERROR_HELP =
  "Please try your request again. If problems continue contact AppRequests@caes.ucdavis.edu for support.";
const HOMEPAGE_LINK = "Go to the Homepage";

// The framework's detail page legacy shows for an unhandled error (customErrors Off, Web.config:90).
const FRAMEWORK_ERROR = "Server Error in '/' Application.";
const STACK_TRACE = "Stack Trace:";
const DANGEROUS_FORM_VALUE = "A potentially dangerous Request.Form value was detected from the client";

/** Values that hold markup-like text by legacy's request-validation rule: "<" and a letter, "!", "/" or "?"; "&#". */
const MARKUP = ["<b>x", "a<!x", "a</x", "a<?x", "a&#65;"];
/** Values beside them that the rule lets through. */
const NOT_MARKUP = ["a<1", "a< b", "a>b", "a&b", "a&amp;b", "a<"];

test.describe("[S-01.07.01] Error page", () => {
  test("[S-01.07.01] the error page shows the error type, the help sentence and Go to the Homepage, with no menu or breadcrumb", async ({
    driver,
  }) => {
    await driver.openAddress("/Error.aspx?reason=data");
    expect(await driver.isTextShown(`${ERROR_TYPE} Data Access Error`)).toBe(true);
    expect(await driver.isTextShown(ERROR_HELP)).toBe(true);
    expect(await driver.isLinkShown(HOMEPAGE_LINK)).toBe(true);
    expect(await driver.isTextShown("Welcome:")).toBe(false);
    expect(await driver.breadcrumb()).toBeNull();
    expect(await driver.footerText()).toBeNull();
    await driver.followLink(HOMEPAGE_LINK);
    expect(await driver.isHomePageShown()).toBe(true);
  });

  test("[S-01.07.01] the error type follows the reason given, and is Unknown Error for any other reason or none", async ({
    driver,
  }) => {
    // The reasons are compared exactly, letter case included (RecruitmentConfiguration.cs:136-159).
    const types: [string, string][] = [
      ["?reason=auth", "Authentication Error"],
      ["?reason=data", "Data Access Error"],
      ["?reason=session", "Session Expiration"],
      ["?reason=file", "File Not Found Exception"],
      ["?reason=query", "Query String Not Valid"],
      ["?reason=querystring", "Invalid Selection"],
      ["?reason=validation", "Object Validation Error"],
      ["?reason=mail", "Email Send Error-- Could Not Reach All Recipients"],
      ["?reason=unknown", "Unknown Error"],
      ["?reason=rr-c4-other", "Unknown Error"],
      ["?reason=Data", "Unknown Error"],
      ["?reason=", "Unknown Error"],
      ["", "Unknown Error"],
    ];
    for (const [query, type] of types) {
      await driver.openAddress(`/Error.aspx${query}`);
      expect(await driver.isTextShown(`${ERROR_TYPE} ${type}`), query).toBe(true);
    }
  });

  test("[S-01.07.01] the error page is open to a visitor and to a signed-in applicant", async ({ driver }) => {
    const email = frameEmail("err");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openAddress("/Error.aspx?reason=auth");
    expect(await driver.isTextShown(`${ERROR_TYPE} Authentication Error`)).toBe(true);

    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    await driver.openAddress("/Error.aspx?reason=auth");
    expect(await driver.isTextShown(`${ERROR_TYPE} Authentication Error`)).toBe(true);
    expect(await driver.isBoxTitleShown("Log In")).toBe(false);
    await driver.openHomePage();
    expect(await driver.welcomeText()).toContain(email);
  });
});

test.describe("[S-01.07.02] Unhandled errors", () => {
  // Criterion 3 (what is logged, and that no mail is sent) is not seen from the pages: integration
  // [A11] tests hold it on the new side. The new application keeps no page state (D-19), so the tampered page
  // state can only be shown on legacy.
  test("[S-01.07.02] a tampered page state on account creation leads to Session Expiration @legacy-only", async ({
    driver,
  }) => {
    await driver.openCreateAccountPage();
    await driver.tamperWithPageState();
    await driver.createAccount(account(frameEmail("tamper")));
    expect(await driver.isTextShown(`${ERROR_TYPE} Session Expiration`)).toBe(true);
    expect(await driver.isTextShown(FRAMEWORK_ERROR)).toBe(false);
  });

  test("[S-01.07.02] a tampered page state on the sign-in page shows the framework's error detail @legacy-only", async ({
    driver,
  }) => {
    // The sign-in page is not one of legacy's common pages (login.aspx.cs, a plain Page): the error is not
    // turned into Session Expiration, and criterion 2's framework page with its detail is shown (B-06).
    await driver.openSignInPage();
    await driver.tamperWithPageState();
    await driver.signIn({ name: frameEmail("tamper"), password: PASSWORD });
    expect(await driver.isTextShown(FRAMEWORK_ERROR)).toBe(true);
    expect(await driver.isTextShown(STACK_TRACE)).toBe(true);
    expect(await driver.isTextShown(`${ERROR_TYPE} Session Expiration`)).toBe(false);
  });
});

test.describe("[S-01.07.03] Markup-like text is refused by request validation", () => {
  test("[S-01.07.03] [A17] markup-like text in a sign-in field is refused before the form is handled", async ({
    driver,
  }) => {
    // Refused: neither the sign-in form nor its failure message comes back, and nobody is signed in.
    const email = frameEmail("rv");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    const tries = [
      ...MARKUP.map((name) => ({ name, password: PASSWORD })),
      { name: email, password: `${PASSWORD}<b>x` },
    ];
    for (const details of tries) {
      await driver.openSignInPage();
      await driver.signIn(details);
      const label = `${details.name} / ${details.password}`;
      expect(await driver.isTextShown(FAILURE), label).toBe(false);
      expect(await driver.isBoxTitleShown("Log In"), label).toBe(false);
      expect(await driver.isFieldShown(NAME_LABEL), label).toBe(false);
    }
    await driver.openHomePage();
    expect(asShown(await driver.welcomeText())).toBe(SIGNED_OUT_WELCOME);
  });

  test("[S-01.07.03] [A17] text beside the markup-like forms is accepted and handled as usual", async ({ driver }) => {
    // An unknown name gets the ordinary failure message: the form was handled.
    for (const name of NOT_MARKUP) {
      await driver.openSignInPage();
      await driver.signIn({ name: `${FRAME_PREFIX}${name}`, password: PASSWORD });
      expect(await driver.isTextShown(FAILURE), name).toBe(true);
      expect(await driver.isBoxTitleShown("Log In"), name).toBe(true);
    }
  });

  test("[S-01.07.03] [A17] markup-like text in any field of the create-account form is refused, and no account is made", async ({
    driver,
  }) => {
    // E-mail, password (with its confirmation, which the browser compares first), question and answer. That no
    // account was made shows when the same address is then created cleanly: it is not "already in use".
    const cases: [string, (email: string) => AccountDetails][] = [
      ["e-mail", (email) => account(`${email}<b>x`)],
      ["password", (email) => account(email, { password: `${PASSWORD}<b>x` })],
      ["question", (email) => account(email, { question: "rr-c4 <b>question" })],
      ["answer", (email) => account(email, { answer: "rr-c4 <b>answer" })],
    ];
    for (const [field, details] of cases) {
      const email = frameEmail("rvc");
      await driver.openCreateAccountPage();
      await driver.createAccount(details(email));
      expect(await driver.isTextShown(NOT_CREATED), field).toBe(false);
      expect(await driver.isBoxTitleShown("Create Account"), field).toBe(false);
      expect(await driver.isFieldShown(EMAIL_LABEL), field).toBe(false);

      await driver.openCreateAccountPage();
      await driver.createAccount(account(email));
      expect(await driver.isTextShown(IN_USE), field).toBe(false);
      expect(await driver.welcomeText(), field).toContain(email);
    }
  });

  // D-05 (B-06): legacy shows every visitor the framework's error detail; the new application its error page.
  test("[S-01.07.03] [A17] markup-like text in the sign-in and create-account forms shows the framework's error detail @legacy-only", async ({
    driver,
  }) => {
    await driver.openSignInPage();
    await driver.signIn({ name: "<b>x", password: PASSWORD });
    expect(await driver.isTextShown(FRAMEWORK_ERROR)).toBe(true);
    expect(await driver.isTextShown(DANGEROUS_FORM_VALUE)).toBe(true);
    expect(await driver.isTextShown(STACK_TRACE)).toBe(true);
    expect(await driver.isTextShown(ERROR_TYPE)).toBe(false);

    await driver.openCreateAccountPage();
    await driver.createAccount(account(frameEmail("rvd"), { question: "rr-c4 <b>question" }));
    expect(await driver.isTextShown(FRAMEWORK_ERROR)).toBe(true);
    expect(await driver.isTextShown(DANGEROUS_FORM_VALUE)).toBe(true);
    expect(await driver.isTextShown(STACK_TRACE)).toBe(true);
    expect(await driver.isTextShown(ERROR_TYPE)).toBe(false);
  });

  test("[S-01.07.03] [A11] [A17] markup-like text in the sign-in and create-account forms shows the error page without internals @new-only", async ({
    driver,
  }) => {
    await driver.openSignInPage();
    await driver.signIn({ name: "<b>x", password: PASSWORD });
    expect(await driver.isTextShown(`${ERROR_TYPE} Unknown Error`)).toBe(true);
    expect(await driver.isTextShown(ERROR_HELP)).toBe(true);
    expect(await driver.isTextShown(STACK_TRACE)).toBe(false);
    expect(await driver.isTextShown(FRAMEWORK_ERROR)).toBe(false);

    await driver.openCreateAccountPage();
    await driver.createAccount(account(frameEmail("rvn"), { question: "rr-c4 <b>question" }));
    expect(await driver.isTextShown(`${ERROR_TYPE} Unknown Error`)).toBe(true);
    expect(await driver.isTextShown(ERROR_HELP)).toBe(true);
    expect(await driver.isTextShown(STACK_TRACE)).toBe(false);
    expect(await driver.isTextShown(FRAMEWORK_ERROR)).toBe(false);
  });
});

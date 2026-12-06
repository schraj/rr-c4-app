// The parity suite of the slice: an applicant creating an account, signing in and signing out. One describe per
// story, titled with its id; each test one acceptance criterion. Specs talk only to the driver (A24).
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
const KERBEROS = "If you have a Kerberos ID, click here to login.";
const NAME_LABEL = "User Name/Email:";
const PASSWORD_LABEL = "Password:";
const REMEMBER_LABEL = "Remember me next time.";

/** A return address both applications can follow and a user can recognise: the error page, by its error type. */
const RETURN_ADDRESS = "/Error.aspx?reason=data";
const RETURN_PAGE_TEXT = "An Error Has Occured Of Type: Data Access Error";

/** An applicant page, as a visitor's bookmark names it. */
const APPLICANT_PAGE = "/Applicant/ViewApplicationsInProgress.aspx";

// The creation specs' own prefix.
const CREATE_PREFIX = "rr-c4-w2-";

/** A unique e-mail under the creation specs' prefix, at most 50 characters. */
function newEmail(tag: string): string {
  return uniqueEmail(tag, CREATE_PREFIX);
}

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
const CONFIRM_LABEL = "Confirm Password:";
const QUESTION_LABEL = "Security Question:";
const ANSWER_LABEL = "Security Answer:";
const NOT_CREATED = "Your account was not created. Please try again.";
const IN_USE = "The e-mail address that you entered is already in use. Please enter a different e-mail address.";
const MISMATCH = "The Password and Confirmation Password must match.";
const PASSWORD_RULE = "Password length minimum: 8. Non-alphanumeric characters required: 1.";
const PASSWORD_HELP =
  "Your password must be at least 8 characters long and contain at least 1 'symbol(s)' (non-alphanumeric) such as !@#$%^&*()_+=;/? (anything that is not A-Z or 0-9).";
const AUTH_ERROR = "An Error Has Occured Of Type: Authentication Error";
const TOO_MANY = "Too many attempts. Please try again later.";
const REQUIRED_HINTS = [
  "E-mail is required.",
  "Password is required.",
  "Confirm Password is required.",
  "Security question is required.",
  "Security answer is required.",
];

/**
 * Whether an applicant page asks this browser to sign in. A working sign-in is not asked again (legacy shows the
 * page, the new application its "not available" page); a sign-in legacy cannot match to its account is.
 */
async function applicantPageAsksForSignIn(driver: Driver): Promise<boolean> {
  await driver.openAddress(APPLICANT_PAGE);
  return driver.isBoxTitleShown("Log In");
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
const DEVELOPED_BY = "Developed By The College Of Agricultural And Environmental Science Dean's Office";

// ---- F-01.01 Create an account -------------------------------------------------------------------------------

test.describe("[S-01.01.01] Create-account form asks for five required fields", () => {
  test("[S-01.01.01] [QR-20] the Create Account box asks for E-mail, Password, Confirm Password, Security Question and Security Answer", async ({
    driver,
  }) => {
    await driver.openCreateAccountPage();
    expect(await driver.isBoxTitleShown("Create Account")).toBe(true);
    for (const label of [EMAIL_LABEL, PASSWORD_LABEL, CONFIRM_LABEL, QUESTION_LABEL, ANSWER_LABEL]) {
      expect(await driver.isFieldShown(label), label).toBe(true);
    }
    expect(await driver.isButtonShown("Finish")).toBe(true);
  });

  test("[S-01.01.01] [A21] an empty field is marked * with its hint and the form is not sent", async ({ driver }) => {
    // Not sent: legacy's server empties both password fields when it answers a post; here the typed password stays.
    const email = newEmail("empty");
    const fields: [keyof AccountDetails, string][] = [
      ["email", "E-mail is required."],
      ["password", "Password is required."],
      ["confirmPassword", "Confirm Password is required."],
      ["question", "Security question is required."],
      ["answer", "Security answer is required."],
    ];
    for (const [field, hint] of fields) {
      // Each field in turn left empty, then holding only spaces, which counts as empty.
      for (const blank of ["", "   "]) {
        await driver.openCreateAccountPage();
        const typed = account(email, { confirmPassword: PASSWORD, [field]: blank });
        await driver.createAccount(typed);
        expect(await driver.shownRequiredMarkers(), `${field} "${blank}"`).toEqual([hint]);
        // The typed password that stays: the confirmation's when the password itself is the empty field.
        const [keptLabel, kept] = field === "password" ? [CONFIRM_LABEL, PASSWORD] : [PASSWORD_LABEL, typed.password];
        expect(await driver.fieldValue(keptLabel), `${field} "${blank}"`).toBe(kept);
        expect(await driver.isTextShown(NOT_CREATED), `${field} "${blank}"`).toBe(false);
      }
    }

    await driver.openCreateAccountPage();
    await driver.createAccount({ email: "", password: "", question: "", answer: "" });
    expect(await driver.shownRequiredMarkers()).toEqual(REQUIRED_HINTS);
    expect(await driver.isBoxTitleShown("Create Account")).toBe(true);
  });

  test("[S-01.01.01] the password rule is shown below the form, also after a refusal", async ({ driver }) => {
    await driver.openCreateAccountPage();
    expect(await driver.isTextShown(PASSWORD_HELP)).toBe(true);
    await driver.createAccount(account(newEmail("help"), { password: "Ab1!xyz" }));
    expect(await driver.isTextShown(PASSWORD_RULE)).toBe(true);
    expect(await driver.isTextShown(PASSWORD_HELP)).toBe(true);
  });

  test("[S-01.01.01] creations in quick succession from one browser are each accepted, with no check against automation", async ({
    driver,
  }) => {
    // Five stay under the new application's creation limit (20 an hour per client, A9); legacy has none (D-09).
    await driver.givenFreshLimits();
    for (let made = 1; made <= 5; made += 1) {
      const email = newEmail(`quick${made}`);
      await driver.openCreateAccountPage();
      await driver.createAccount(account(email));
      expect(await driver.isHomePageShown(), `creation ${made}`).toBe(true);
      expect(await driver.welcomeText(), `creation ${made}`).toContain(email);
    }
  });

  test("[S-01.01.01] [QR-13] repeated account creations from one client are refused for a while @new-only @document-status-429", async ({
    driver,
  }) => {
    // Twenty attempts take the hour's twenty points (a refused password counts, A9); the next is refused.
    await driver.givenFreshLimits();
    const email = newEmail("limit");
    for (let attempt = 1; attempt <= 20; attempt += 1) {
      await driver.openCreateAccountPage();
      await driver.createAccount(account(email, { password: "Ab1!xyz" }));
      expect(await driver.isTextShown(PASSWORD_RULE), `attempt ${attempt}`).toBe(true);
    }
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email));
    expect(await driver.isTextShown(TOO_MANY)).toBe(true);
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
  });

  test("[S-01.01.01] [A21] sign-in and account creation work with script turned off", async ({ driver }) => {
    const existing = newEmail("noscript-in");
    await driver.givenApplicantAccount({ email: existing, password: PASSWORD });
    await driver.turnOffScript();

    await driver.openSignInPage();
    await driver.signIn({ name: existing, password: PASSWORD });
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(existing);

    const created = newEmail("noscript-new");
    await driver.openCreateAccountPage();
    await driver.createAccount(account(created));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(created);
  });

  test("[S-01.01.01] [A21] without script, creation with an empty confirmation creates the account", async ({
    driver,
  }) => {
    // Legacy's server does not require "Confirm Password" (CreateUser.aspx.cs:30; OBS-11).
    const email = newEmail("noconfirm");
    await driver.turnOffScript();
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email, { confirmPassword: "" }));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.01.01] [A21] without script, a server refusal shows the * of each missing field, visible, with its title hint", async ({
    driver,
  }) => {
    await driver.turnOffScript();
    await driver.openCreateAccountPage();
    await driver.createAccount(account("", { password: "typed-then-emptied" }));
    expect(await driver.shownRequiredMarkers()).toEqual(["E-mail is required."]);
    expect(await driver.fieldValue(PASSWORD_LABEL)).toBe("");
    expect(await driver.isBoxTitleShown("Create Account")).toBe(true);

    await driver.openCreateAccountPage();
    await driver.createAccount({ email: "", password: "", question: "", answer: "" });
    expect(await driver.shownRequiredMarkers()).toEqual(REQUIRED_HINTS);
  });
});

test.describe("[S-01.01.02] Password must meet the length and symbol rule", () => {
  test("[S-01.01.02] [A26] a password shorter than 8 characters or without a symbol is refused with the password message and no account is created", async ({
    driver,
  }) => {
    const email = newEmail("pwrule");
    for (const password of ["Ab1!xyz", "Password1"]) {
      await driver.openCreateAccountPage();
      await driver.createAccount(account(email, { password }));
      expect(await driver.isTextShown(PASSWORD_RULE), password).toBe(true);
      expect(await driver.isBoxTitleShown("Create Account"), password).toBe(true);
    }
    // Nothing was created: the same address is still free.
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.01.02] [A28] spaces around the password are removed before the rule is checked: a short password padded with spaces is refused", async ({
    driver,
  }) => {
    await driver.openCreateAccountPage();
    await driver.createAccount(account(newEmail("pwpad7"), { password: "   Ab1!xyz   " }));
    expect(await driver.isTextShown(PASSWORD_RULE)).toBe(true);
  });

  test("[S-01.01.02] [A28] spaces around the password are removed before it is stored: the account signs in with the password alone", async ({
    driver,
  }) => {
    const email = newEmail("pwpad");
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email, { password: `  ${PASSWORD}  ` }));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);

    const other = await driver.openAnotherBrowser();
    await other.openSignInPage();
    await other.signIn({ name: email, password: PASSWORD });
    expect(await other.isHomePageShown()).toBe(true);
    expect(await other.welcomeText()).toContain(email);
  });

  test("[S-01.01.02] [A21] a password of only spaces is marked * as missing, with script and without, and no account is created", async ({
    driver,
  }) => {
    // Legacy's server repeats the required-field check, which trims (OBS-11 case 2), so the provider's
    // password message is never reached for a password of spaces.
    const email = newEmail("pwspaces");
    const spaces = "        ";
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email, { password: spaces }));
    expect(await driver.shownRequiredMarkers()).toEqual(["Password is required.", "Confirm Password is required."]);
    expect(await driver.isTextShown(PASSWORD_RULE)).toBe(false);

    const noScript = await driver.openAnotherBrowser();
    await noScript.turnOffScript();
    await noScript.openCreateAccountPage();
    await noScript.createAccount(account(email, { password: spaces }));
    expect(await noScript.shownRequiredMarkers()).toEqual(["Password is required.", "Confirm Password is required."]);
    expect(await noScript.isTextShown(PASSWORD_RULE)).toBe(false);

    await driver.openCreateAccountPage();
    await driver.createAccount(account(email));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.01.02] [A26] a space inside the password counts as the symbol", async ({ driver }) => {
    const email = newEmail("pwspace");
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email, { password: "Passw0rd rr" }));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.01.02] [A26] an accented letter does not count as the symbol", async ({ driver }) => {
    await driver.openCreateAccountPage();
    await driver.createAccount(account(newEmail("pwaccent"), { password: "Passwördé1" }));
    expect(await driver.isTextShown(PASSWORD_RULE)).toBe(true);
  });

  test("[S-01.01.02] [A26] a 300-character password is accepted at creation", async ({ driver }) => {
    // Signing in with it differs (D-18, under S-01.02.04).
    const email = newEmail("pw300");
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email, { password: `Aa1!${"p".repeat(296)}` }));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.01.02] [A26] no other strength rule: a password with no capital letter, or no letter at all, is accepted", async ({
    driver,
  }) => {
    for (const [tag, password] of [
      ["pwlow", "abcdefg!"],
      ["pwdig", "1234567!"],
    ] as const) {
      const email = newEmail(tag);
      await driver.openCreateAccountPage();
      await driver.createAccount(account(email, { password }));
      expect(await driver.isHomePageShown()).toBe(true);
      expect(await driver.welcomeText()).toContain(email);
      await driver.signOut();
    }
  });

  test("[S-01.01.02] [A26] a short password with a duplicate address gets the password message", async ({ driver }) => {
    const email = newEmail("pwdup");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email, { password: "Ab1!xyz" }));
    expect(await driver.isTextShown(PASSWORD_RULE)).toBe(true);
    expect(await driver.isTextShown(IN_USE)).toBe(false);
  });
});

test.describe("[S-01.01.03] Password confirmation must match", () => {
  test("[S-01.01.03] a confirmation that differs gives the mismatch message and no account is created", async ({
    driver,
  }) => {
    const email = newEmail("mismatch");
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email, { confirmPassword: `${PASSWORD}x` }));
    expect(await driver.isTextShown(MISMATCH)).toBe(true);
    expect(await driver.isBoxTitleShown("Create Account")).toBe(true);

    await driver.openCreateAccountPage();
    await driver.createAccount(account(email));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.01.03] [A21] with script, a confirmation that differs shows the mismatch message and the form is not sent", async ({
    driver,
  }) => {
    // Not sent: legacy's server empties both password fields when it answers a post; here the typed password stays.
    const typed = account(uniqueEmail("no-send", "rr-c4-wi5-"), { confirmPassword: `${PASSWORD}x` });
    await driver.openCreateAccountPage();
    await driver.createAccount(typed);
    expect(await driver.isTextShown(MISMATCH)).toBe(true);
    expect(await driver.fieldValue(PASSWORD_LABEL)).toBe(typed.password);
    expect(await driver.fieldValue(CONFIRM_LABEL)).toBe(typed.confirmPassword);
  });

  test("[S-01.01.03] [A28] the comparison is exact: a trailing space or another letter case does not match", async ({
    driver,
  }) => {
    for (const [password, confirmPassword] of [
      ["Abcdefg!", "Abcdefg! "],
      ["Abcdefg!", "abcdefg!"],
    ]) {
      await driver.openCreateAccountPage();
      await driver.createAccount(account(newEmail("exact"), { password, confirmPassword }));
      expect(await driver.isTextShown(MISMATCH), `"${confirmPassword}"`).toBe(true);
    }
  });

  test("[S-01.01.03] [A21] without script, the server gives the mismatch message and empties both password fields", async ({
    driver,
  }) => {
    const email = newEmail("mismatch-ns");
    await driver.turnOffScript();
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email, { confirmPassword: `${PASSWORD}x` }));
    expect(await driver.isTextShown(MISMATCH)).toBe(true);
    expect(await driver.isHomePageShown()).toBe(false);
    expect(await driver.fieldValue(PASSWORD_LABEL)).toBe("");
    expect(await driver.fieldValue(CONFIRM_LABEL)).toBe("");
    expect(await driver.fieldValue(EMAIL_LABEL)).toBe(email);

    // No account was made: the address signs nobody in.
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.isTextShown(FAILURE)).toBe(true);
  });

  test("[S-01.01.03] [A21] without script, a confirmation of only spaces is not compared and the account is created", async ({
    driver,
  }) => {
    const email = newEmail("blankconf");
    await driver.turnOffScript();
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email, { confirmPassword: "   " }));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });
});

test.describe("[S-01.01.04] An e-mail address can hold only one account", () => {
  test("[S-01.01.04] an address that already has an account is refused as already in use, and the account keeps its password", async ({
    driver,
  }) => {
    const email = newEmail("dup");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email, { password: "Other-passw0rd" }));
    expect(await driver.isTextShown(IN_USE)).toBe(true);
    expect(await driver.isBoxTitleShown("Create Account")).toBe(true);

    await driver.openSignInPage();
    await driver.signIn({ name: email, password: "Other-passw0rd" });
    expect(await driver.isTextShown(FAILURE)).toBe(true);
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.isHomePageShown()).toBe(true);
  });

  test("[S-01.01.04] [QR-05] an address that differs only in letter case is refused as already in use", async ({
    driver,
  }) => {
    const email = newEmail("dupcase");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email.toUpperCase()));
    expect(await driver.isTextShown(IN_USE)).toBe(true);
  });

  test("[S-01.01.04] [A3] an address typed with spaces around it is refused as already in use", async ({ driver }) => {
    const email = newEmail("duppad");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    for (const typed of [`${email}   `, `   ${email}`]) {
      await driver.openCreateAccountPage();
      await driver.createAccount(account(typed));
      expect(await driver.isTextShown(IN_USE), `"${typed}"`).toBe(true);
    }
  });

  test("[S-01.01.04] [A21] after the refusal the e-mail, question and answer stay as typed and both password fields are emptied", async ({
    driver,
  }) => {
    const email = newEmail("dupkept");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    const typed = account(`${email.toUpperCase()} `, { question: "  Kept question? ", answer: " Kept Answer " });
    await driver.openCreateAccountPage();
    await driver.createAccount(typed);
    expect(await driver.isTextShown(IN_USE)).toBe(true);
    expect(await driver.fieldValue(EMAIL_LABEL)).toBe(typed.email);
    expect(await driver.fieldValue(QUESTION_LABEL)).toBe(typed.question);
    expect(await driver.fieldValue(ANSWER_LABEL)).toBe(typed.answer);
    expect(await driver.fieldValue(PASSWORD_LABEL)).toBe("");
    expect(await driver.fieldValue(CONFIRM_LABEL)).toBe("");
  });
});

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
  test("[S-01.01.06] [A8] a new account is signed in at once, for the browser session only", async ({ driver }) => {
    const email = newEmail("session");
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
    expect(await applicantPageAsksForSignIn(driver)).toBe(false);

    await driver.closeAndReopenBrowser();
    await driver.openHomePage();
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
  });

  test("[S-01.01.06] [A4] the header shows Welcome: and the e-mail exactly as typed", async ({ driver }) => {
    const email = newEmail("astyped");
    const typed = `${email.slice(0, 12).toUpperCase()}${email.slice(12)}`;
    await driver.openCreateAccountPage();
    await driver.createAccount(account(typed));
    const welcome = await driver.welcomeText();
    expect(welcome).toContain("Welcome:");
    expect(welcome).toContain(typed);
    expect(welcome).not.toContain(email);
  });

  test("[S-01.01.06] no e-mail is sent when an account is created", async ({ driver }) => {
    const mark = await driver.markMailbox();
    const email = newEmail("nomail");
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email));
    expect(await driver.welcomeText()).toContain(email);
    expect(await driver.mailReceivedSince(mark, CREATE_PREFIX)).toEqual([]);
  });

  test("[S-01.01.06] [QR-20] create an account with the keyboard alone", async ({ driver }) => {
    const email = newEmail("keyboard");
    await driver.openCreateAccountPage();
    await driver.createAccountWithKeyboard(account(email));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });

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

test.describe("[S-01.01.09] Length limits on the account fields", () => {
  test("[S-01.01.09] [A26] [QR-06] an e-mail over 128 characters, a question over 255 or an answer over 128 is refused as not created", async ({
    driver,
  }) => {
    const cases: [string, AccountDetails][] = [
      ["e-mail 129", account(emailOfLength("e129", 129))],
      ["question 256", account(newEmail("q256"), { question: "q".repeat(256) })],
      ["answer 129", account(newEmail("a129"), { answer: "a".repeat(129) })],
    ];
    for (const [what, typed] of cases) {
      await driver.openCreateAccountPage();
      await driver.createAccount(typed);
      expect(await driver.isTextShown(NOT_CREATED), what).toBe(true);
      expect(await driver.isBoxTitleShown("Create Account"), what).toBe(true);
    }
  });

  test("[S-01.01.09] [A26] [QR-06] a question of 255 and an answer of 128 characters, with spaces around them, are accepted", async ({
    driver,
  }) => {
    const email = newEmail("qa-max");
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email, { question: `  ${"q".repeat(255)}  `, answer: ` ${"a".repeat(128)} ` }));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.01.09] [A21] no field limits the number of characters that can be typed", async ({ driver }) => {
    await driver.openCreateAccountPage();
    const long = `${CREATE_PREFIX}${"t".repeat(291)}`;
    for (const label of [EMAIL_LABEL, PASSWORD_LABEL, CONFIRM_LABEL, QUESTION_LABEL, ANSWER_LABEL]) {
      await driver.typeInto(label, long);
      expect(await driver.fieldValue(label), label).toBe(long);
    }
  });

  // D-01 (B-02): legacy stores only the first 50 characters of a longer e-mail.
  test("[S-01.01.09] [A3] an e-mail of 60 or 128 characters is stored as its first 50: those 50 sign in fully @legacy-only", async ({
    driver,
  }) => {
    for (const length of [60, 128]) {
      const email = emailOfLength(`cut${length}`, length);
      const browser = await driver.openAnotherBrowser();
      await browser.openCreateAccountPage();
      await browser.createAccount(account(email));
      await browser.openSignInPage();
      await browser.signIn({ name: email.slice(0, 50), password: PASSWORD });
      expect(await browser.isHomePageShown(), `${length}`).toBe(true);
      expect(await applicantPageAsksForSignIn(browser), `${length}`).toBe(false);
    }
  });

  test("[S-01.01.09] [A3] an e-mail of 60 or 128 characters is stored whole: its first 50 characters do not sign in @new-only", async ({
    driver,
  }) => {
    for (const length of [60, 128]) {
      const email = emailOfLength(`cut${length}`, length);
      const browser = await driver.openAnotherBrowser();
      await browser.openCreateAccountPage();
      await browser.createAccount(account(email));
      await browser.openSignInPage();
      await browser.signIn({ name: email.slice(0, 50), password: PASSWORD });
      expect(await browser.isTextShown(FAILURE), `${length}`).toBe(true);
      await browser.signIn({ name: email, password: PASSWORD });
      expect(await applicantPageAsksForSignIn(browser), `${length}`).toBe(false);
    }
  });
});

test.describe("[S-01.01.10] Account stored but unusable after a long or padded e-mail", () => {
  // D-01, D-04 (B-02, B-03): legacy stores the account, then cannot find it by the e-mail as typed.
  test("[S-01.01.10] [A3] creation with a 60-character e-mail or leading spaces ends on the Authentication Error page, not signed in @legacy-only", async ({
    driver,
  }) => {
    for (const typed of [emailOfLength("long60", 60), `   ${newEmail("lead")}`]) {
      const browser = await driver.openAnotherBrowser();
      await browser.openCreateAccountPage();
      await browser.createAccount(account(typed));
      expect(await browser.isTextShown(AUTH_ERROR), `"${typed}"`).toBe(true);
      await browser.openHomePage();
      expect(await browser.welcomeText(), `"${typed}"`).toContain(SIGNED_OUT_WELCOME);
    }
  });

  test("[S-01.01.10] [A3] creation with a 60-character e-mail or leading spaces signs in, and applicant pages do not ask again @new-only", async ({
    driver,
  }) => {
    for (const typed of [emailOfLength("long60", 60), `   ${newEmail("lead")}`]) {
      const browser = await driver.openAnotherBrowser();
      await browser.openCreateAccountPage();
      await browser.createAccount(account(typed));
      expect(await browser.isHomePageShown(), `"${typed}"`).toBe(true);
      expect(await browser.welcomeText(), `"${typed}"`).toContain(typed);
      expect(await applicantPageAsksForSignIn(browser), `"${typed}"`).toBe(false);
    }
  });

  // D-02 (B-02): legacy cuts a sign-in name to 50 characters before looking it up.
  test("[S-01.01.10] [A3] a 50-character e-mail followed by more characters signs in @legacy-only", async ({
    driver,
  }) => {
    const email = emailOfLength("fifty", 50);
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: `${email}.zz`, password: PASSWORD });
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(`${email}.zz`);
  });

  test("[S-01.01.10] [A3] a 50-character e-mail followed by more characters does not sign in @new-only", async ({
    driver,
  }) => {
    const email = emailOfLength("fifty", 50);
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: `${email}.zz`, password: PASSWORD });
    expect(await driver.isTextShown(FAILURE)).toBe(true);
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
  });

  // D-03 (B-02): legacy checks a new address for a duplicate by its first 50 characters.
  test("[S-01.01.10] [A3] a second long e-mail sharing the first 50 characters of an account's is refused as already in use @legacy-only", async ({
    driver,
  }) => {
    const first = emailOfLength("share", 60);
    const second = `${first.slice(0, 50)}xample.org`;
    const creator = await driver.openAnotherBrowser();
    await creator.openCreateAccountPage();
    await creator.createAccount(account(first));

    await driver.openCreateAccountPage();
    await driver.createAccount(account(second));
    expect(await driver.isTextShown(IN_USE)).toBe(true);
  });

  test("[S-01.01.10] [A3] a second long e-mail sharing the first 50 characters of an account's is a new account @new-only", async ({
    driver,
  }) => {
    const first = emailOfLength("share", 60);
    const second = `${first.slice(0, 50)}xample.org`;
    const creator = await driver.openAnotherBrowser();
    await creator.openCreateAccountPage();
    await creator.createAccount(account(first));

    await driver.openCreateAccountPage();
    await driver.createAccount(account(second));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(second);
  });

  // D-04 (B-03): an e-mail with leading spaces, at creation and at sign-in.
  test("[S-01.01.10] [A3] after a creation with leading spaces, a retry is already in use, the trimmed address works fully and the padded one is asked again on applicant pages @legacy-only", async ({
    driver,
  }) => {
    const email = newEmail("leadretry");
    const padded = `   ${email}`;
    await driver.openCreateAccountPage();
    await driver.createAccount(account(padded));
    expect(await driver.isTextShown(AUTH_ERROR)).toBe(true);

    await driver.openCreateAccountPage();
    await driver.createAccount(account(padded));
    expect(await driver.isTextShown(IN_USE)).toBe(true);

    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await applicantPageAsksForSignIn(driver)).toBe(false);

    const other = await driver.openAnotherBrowser();
    await other.openSignInPage();
    await other.signIn({ name: padded, password: PASSWORD });
    expect(await other.isHomePageShown()).toBe(true);
    expect(await other.welcomeText()).toContain(padded);
    expect(await applicantPageAsksForSignIn(other)).toBe(true);
  });

  test("[S-01.01.10] [A3] after a creation with leading spaces, the trimmed and the padded address both work fully @new-only", async ({
    driver,
  }) => {
    const email = newEmail("leadretry");
    const padded = `   ${email}`;
    await driver.openCreateAccountPage();
    await driver.createAccount(account(padded));
    expect(await driver.welcomeText()).toContain(padded);

    for (const name of [email, padded]) {
      const other = await driver.openAnotherBrowser();
      await other.openSignInPage();
      await other.signIn({ name, password: PASSWORD });
      expect(await other.welcomeText(), `"${name}"`).toContain(name);
      expect(await applicantPageAsksForSignIn(other), `"${name}"`).toBe(false);
    }
  });

  // D-21 (B-82): at creation, legacy stores the account but the sign-in ticket for a name padded past about 950
  // characters is too big for the browser to keep.
  test("[S-01.01.10] [A4] an e-mail padded with 1000 or 3000 trailing spaces is sent to the home page without a message, not signed in @legacy-only", async ({
    driver,
  }) => {
    for (const padding of [1000, 3000]) {
      const browser = await driver.openAnotherBrowser();
      await browser.openCreateAccountPage();
      await browser.createAccount(account(`${newEmail(`cpad${padding}`)}${" ".repeat(padding)}`));
      expect(await browser.isHomePageShown(), `${padding}`).toBe(true);
      expect(await browser.isTextShown(NOT_CREATED), `${padding}`).toBe(false);
      expect(await browser.welcomeText(), `${padding}`).toContain(SIGNED_OUT_WELCOME);
    }
  });

  test("[S-01.01.10] [A4] an e-mail padded with 1000 trailing spaces creates the account and signs in @new-only", async ({
    driver,
  }) => {
    const email = newEmail("cpad1000");
    await driver.openCreateAccountPage();
    await driver.createAccount(account(`${email}${" ".repeat(1000)}`));
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.01.10] [A4] an e-mail padded with 3000 trailing spaces is refused as not created @new-only", async ({
    driver,
  }) => {
    const email = newEmail("cpad3000");
    await driver.openCreateAccountPage();
    await driver.createAccount(account(`${email}${" ".repeat(3000)}`));
    expect(await driver.isTextShown(NOT_CREATED)).toBe(true);
    await driver.openHomePage();
    expect(await driver.welcomeText()).toContain(SIGNED_OUT_WELCOME);
  });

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
  test("[S-01.01.11] the create-account form is shown to someone signed in", async ({ driver }) => {
    const email = newEmail("signedin");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    await driver.openCreateAccountPage();
    expect(await driver.isBoxTitleShown("Create Account")).toBe(true);
    expect(await driver.isFieldShown(EMAIL_LABEL)).toBe(true);
    expect(await driver.welcomeText()).toContain(email);
  });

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

// ---- F-01.02 Sign in -----------------------------------------------------------------------------------------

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
    expect(await driver.isButtonShown("Finish")).toBe(false);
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

  test("[S-01.02.02] [A5] a return address given twice is followed as both values joined by a comma", async ({
    driver,
  }) => {
    // Legacy reads ReturnUrl as Request.QueryString does: every value, joined by ",". Here that is the error page
    // with the reason "data,x", whose type is Unknown Error; the first value alone would show Data Access Error.
    const email = uniqueEmail("twice");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openAddress(`/login.aspx?ReturnUrl=${encodeURIComponent(RETURN_ADDRESS)}&ReturnUrl=x`);
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.isTextShown(`${ERROR_TYPE} Unknown Error`)).toBe(true);
    expect(await driver.isTextShown(RETURN_PAGE_TEXT)).toBe(false);
    // The error page reached by the return address, not an error of the sign-in itself: the address carries it.
    expect(await driver.address()).toMatch(/[?&]reason=data(,|%2C)x$/i);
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

    // Nothing at all: not even the address changes (no "#" is added to it).
    await driver.openHomePage();
    const home = await driver.address();
    await driver.chooseMenuItem("Sign In (Existing Users)");
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.isBoxTitleShown("Log In")).toBe(false);
    expect(await driver.address()).toBe(home);
    await driver.chooseMenuItem("Create Account (New Applicants)");
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.isBoxTitleShown("Create Account")).toBe(false);
    expect(await driver.address()).toBe(home);

    await driver.openSignInPage();
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.welcomeText()).toContain(email);
    const signedIn = await driver.address();
    await driver.chooseMenuItem("Logout");
    expect(await driver.address()).toBe(signedIn);
    await driver.openHomePage();
    expect(await driver.welcomeText()).toContain(email);
  });

  test("[S-01.04.01] Sign In leads to the sign-in page without a return address, Create Account to account creation", async ({
    driver,
  }) => {
    // Chosen from a sign-in page that has a return address: the sign-in page it leads to has none, so the
    // sign-in lands on the home page, not on the return address (read by its error type, section 9).
    const email = frameEmail("menu");
    await driver.givenApplicantAccount({ email, password: PASSWORD });
    await driver.openSignInPage(RETURN_ADDRESS);
    await driver.chooseMenuItem("Sign In (Existing Users)");
    expect(await driver.isBoxTitleShown("Log In")).toBe(true);
    await driver.signIn({ name: email, password: PASSWORD });
    expect(await driver.isHomePageShown()).toBe(true);
    expect(await driver.isTextShown(RETURN_PAGE_TEXT)).toBe(false);
    await driver.signOut();

    await driver.chooseMenuItem("Create Account (New Applicants)");
    expect(await driver.isBoxTitleShown("Create Account")).toBe(true);
    expect(await driver.isFieldShown(EMAIL_LABEL)).toBe(true);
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

// What the new application shows where a feature is not built (DR-08, A22), and for an unknown path; read only by
// new-only specs.
const NOT_AVAILABLE = "Not available in this version";
const NOT_FOUND = "The page you asked for does not exist.";
/** The error page's type for an unexpected error, or a request refused by request validation. */
const UNKNOWN_ERROR = "An Error Has Occured Of Type: Unknown Error";

/**
 * Visits every page the new application builds, as a visitor and as a signed-in applicant: the home, sign-in and
 * creation pages, each unbuilt destination reached as a user reaches it (a link, a menu item, a home button), an
 * unknown path, a missing file under /assets/, the error page, and a page refused by request validation (status
 * 500). After each, `check` gets the page's name and a text that page shows. The new application's own checks of
 * its look and its policy (A10, A34) tour these pages.
 */
async function everyPageBuilt(driver: Driver, check: (page: string, shows: string) => Promise<void>): Promise<void> {
  for (const signedIn of [false, true]) {
    const who = signedIn ? "signed in" : "signed out";
    if (signedIn) {
      const email = frameEmail("tour");
      await driver.givenApplicantAccount({ email, password: PASSWORD });
      await driver.openSignInPage();
      await driver.signIn({ name: email, password: PASSWORD });
    }
    await driver.openHomePage();
    await check(`home, ${who}`, "View all available positions here.");
    await driver.openSignInPage();
    await check(`sign-in, ${who}`, REMEMBER_LABEL);
    await driver.followLink("Forgot Password?");
    await check(`Forgot Password?, ${who}`, NOT_AVAILABLE);
    if (!signedIn) {
      await driver.openSignInPage();
      await driver.followLink(KERBEROS);
      await check(`the Kerberos link, ${who}`, NOT_AVAILABLE);
    }
    await driver.openCreateAccountPage();
    await check(`creation, ${who}`, EMAIL_LABEL);
    for (const item of signedIn ? APPLICANT_MENU.slice(1) : VISITOR_MENU.slice(2)) {
      await driver.openHomePage();
      await driver.chooseMenuItem(item);
      const leadsToSignIn = !signedIn && item === "In Progress Applications";
      await check(`menu ${item}, ${who}`, leadsToSignIn ? REMEMBER_LABEL : NOT_AVAILABLE);
    }
    for (const button of HOME_BUTTONS) {
      await driver.openHomePage();
      await driver.pressButton(button);
      await check(`home button ${button}, ${who}`, NOT_AVAILABLE);
    }
    await driver.openAddress("/rr-c4-no-such-page");
    await check(`an unknown path, ${who}`, NOT_FOUND);
    await driver.openAddress("/assets/rr-c4-no-such-file.js");
    await check(`a missing file under /assets/, ${who}`, NOT_FOUND);
    await driver.openAddress(RETURN_ADDRESS);
    await check(`the error page, ${who}`, RETURN_PAGE_TEXT);
    await driver.openAddress("/login.aspx?rr-c4=<b>x");
    await check(`a page refused by request validation, ${who}`, UNKNOWN_ERROR);
  }
}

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

  // The new look (D-25, A34): the request check of the common fixture fails this test on a stylesheet request that
  // fails or answers 400 or more, and on any image or font request, on every page of the tour.
  test("[S-01.04.04] [A34] no stylesheet or image request fails on any page @new-only @document-status-404 @document-status-500", async ({
    driver,
  }) => {
    await everyPageBuilt(driver, async (page, shows) => {
      expect(await driver.isTextShown(shows), page).toBe(true);
    });
  });

  test("[S-01.04.04] [A34] every page has Simple.css's theme applied @new-only @document-status-404 @document-status-500", async ({
    driver,
  }) => {
    // Two values only Simple.css sets: its accent colour on the root, and its font stack on the page. Each page's
    // own text is read too, so a page that answers with an undeclared error fails the tour, not only its console.
    await everyPageBuilt(driver, async (page, shows) => {
      expect(await driver.isTextShown(shows), page).toBe(true);
      const theme = await driver.pageTheme();
      expect(theme.accent, page).toMatch(/^#[0-9a-f]{6}$/i);
      expect(theme.bodyFont, page).toContain("Nimbus Sans L");
    });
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

  // The common fixture fails a new-only test on any console error, which includes every CSP violation (D-10).
  test("[S-01.04.05] [A10] [QR-18] pages load with no CSP violation @new-only @document-status-404 @document-status-500", async ({
    driver,
  }) => {
    await everyPageBuilt(driver, async (page, shows) => {
      expect(await driver.isTextShown(shows), page).toBe(true);
    });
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
const REQUEST_TOO_LONG = "Maximum request length exceeded.";

/**
 * Texts that would show internals on an error page: legacy's detail page and its words for the two refusals, and
 * what an error's own name, message or stack shows in Node ("…Error: …", a stack line's "node:internal" or
 * "file:///" location, a module path). None of them is part of the error page's own text. They are read as
 * isTextShown reads (any letter case, white space trimmed), so each is long enough not to match ordinary words.
 */
const INTERNALS = [
  FRAMEWORK_ERROR,
  STACK_TRACE,
  DANGEROUS_FORM_VALUE,
  REQUEST_TOO_LONG,
  "Error:",
  "node:internal",
  "file:///",
  "node_modules",
  "request body",
];

/** The texts of INTERNALS the page shows. */
async function internalsShown(driver: Driver): Promise<string[]> {
  const shown: string[] = [];
  for (const text of INTERNALS) if (await driver.isTextShown(text)) shown.push(text);
  return shown;
}

/** Values that hold markup-like text by legacy's request-validation rule: "<" and a letter, "!", "/" or "?"; "&#". */
const MARKUP = ["<b>x", "a<!x", "a</x", "a<?x", "a&#65;"];
/** Values beside them that the rule lets through. */
const NOT_MARKUP = ["a<1", "a< b", "a>b", "a&b", "a&amp;b", "a<"];

// The body-limit specs' own prefix.
const LIMIT_PREFIX = "rr-c4-wi6-";

/**
 * A field value that makes the form's body larger than legacy's request limit, 11,000 KB (11,264,000 bytes,
 * Web.config maxRequestLength), as a visitor who pastes a very long text would. Each test sends one such form.
 */
const OVER_LIMIT = "x".repeat(11_300_000);

// A seeded faculty member's login ID on legacy's staff sign-on, and the name legacy's staff tables give it (the
// devlogin users of both legacy environments). It is the one account the suite creates without the rr-c4- prefix,
// as allowed for the shared test machine; it can be created once on a legacy instance, so a shared instance runs
// the pin once and CI's fresh instance runs it on every legacy job.
const STAFF_LOGIN = "fac01";
const STAFF_NAME = "Jamie Faculty (Synthetic)";
/** Committee review, which no applicant should reach (legacy's Review/Index.aspx), and its faculty heading. */
const COMMITTEE_REVIEW = "/Review/Index.aspx";
const COMMITTEE_REVIEW_TEXT = "Faculty Members And Reviewers: Review Candidates";
/** The staff area's first page on legacy (Authorized/AdminIndex.aspx), open to the staff roles only. */
const STAFF_AREA = "/Authorized/AdminIndex.aspx";

test.describe("[S-01.04.06] Applicant whose sign-in name matches a staff login", () => {
  test("[S-01.04.06] an account created with a faculty member's login as its e-mail shows that member's name and opens committee review @legacy-only", async ({
    driver,
  }) => {
    // B-01: legacy looks staff names, roles and committee membership up by the signed-in name, the e-mail as typed.
    await driver.openCreateAccountPage();
    await driver.createAccount(account(STAFF_LOGIN));
    expect(asShown(await driver.welcomeText())).toBe(`Welcome: ${STAFF_NAME}`);
    await driver.openAddress(COMMITTEE_REVIEW);
    expect(await driver.isTextShown(COMMITTEE_REVIEW_TEXT)).toBe(true);
    expect(await driver.isBoxTitleShown("Log In")).toBe(false);
  });

  test("[S-01.04.06] an account named as a staff login is an applicant like any other: its own name and the applicant menu in the header, committee review and the staff area not available @new-only @document-status-404", async ({
    driver,
  }) => {
    // The new application has no staff identities: the name is only an applicant's (DR-14, B-01). On legacy a
    // staff role behind the same name would show the staff menu and open every page under /Authorized/.
    await driver.openCreateAccountPage();
    await driver.createAccount(account(STAFF_LOGIN));
    expect(asShown(await driver.welcomeText())).toBe(`Welcome: ${STAFF_LOGIN}`);
    expect(await driver.menuItems()).toEqual(APPLICANT_MENU);
    await driver.openAddress(COMMITTEE_REVIEW);
    expect(await driver.isTextShown(NOT_AVAILABLE)).toBe(true);
    expect(await driver.isTextShown(COMMITTEE_REVIEW_TEXT)).toBe(false);
    await driver.openAddress(STAFF_AREA);
    expect(await driver.isTextShown(NOT_AVAILABLE)).toBe(true);
  });
});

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

  // A form larger than legacy's request limit is such a framework error (A26). Legacy's creation page, a common
  // page, turns it into Session Expiration (Old_App_Code/ApplicationPage.cs:48-69); no account is made.
  test("[S-01.07.02] [A26] a form over 11,000 KB on account creation leads to Session Expiration", async ({
    driver,
  }) => {
    const email = uniqueEmail("limit", LIMIT_PREFIX);
    await driver.openCreateAccountPage();
    await driver.createAccount(account(email, { answer: OVER_LIMIT }));
    expect(await driver.isTextShown(`${ERROR_TYPE} Session Expiration`)).toBe(true);
    expect(await driver.isTextShown(FRAMEWORK_ERROR)).toBe(false);

    await driver.openCreateAccountPage();
    await driver.createAccount(account(email));
    expect(await driver.isTextShown(IN_USE)).toBe(false);
    expect(await driver.welcomeText()).toContain(email);
  });

  // D-05 (B-06): on the sign-in page, a plain page, legacy shows every visitor the framework's error detail; the
  // new application its error page.
  test("[S-01.07.02] [A26] a form over 11,000 KB on the sign-in page shows the framework's error detail @legacy-only", async ({
    driver,
  }) => {
    await driver.openSignInPage();
    await driver.signIn({ name: `${LIMIT_PREFIX}${OVER_LIMIT}`, password: PASSWORD });
    expect(await driver.isTextShown(FRAMEWORK_ERROR)).toBe(true);
    expect(await driver.isTextShown(REQUEST_TOO_LONG)).toBe(true);
    expect(await driver.isTextShown(STACK_TRACE)).toBe(true);
    expect(await driver.isTextShown(ERROR_TYPE)).toBe(false);
  });

  test("[S-01.07.02] [A11] [A26] a form over 11,000 KB on the sign-in page shows the error page without internals @new-only @document-status-500", async ({
    driver,
  }) => {
    await driver.openSignInPage();
    await driver.signIn({ name: `${LIMIT_PREFIX}${OVER_LIMIT}`, password: PASSWORD });
    expect(await driver.isTextShown(`${ERROR_TYPE} Unknown Error`)).toBe(true);
    expect(await driver.isTextShown(ERROR_HELP)).toBe(true);
    expect(await internalsShown(driver)).toEqual([]);
    await driver.openHomePage();
    expect(asShown(await driver.welcomeText())).toBe(SIGNED_OUT_WELCOME);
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

  test("[S-01.07.03] [A11] [A17] markup-like text in the sign-in and create-account forms shows the error page without internals @new-only @document-status-500", async ({
    driver,
  }) => {
    await driver.openSignInPage();
    await driver.signIn({ name: "<b>x", password: PASSWORD });
    expect(await driver.isTextShown(`${ERROR_TYPE} Unknown Error`)).toBe(true);
    expect(await driver.isTextShown(ERROR_HELP)).toBe(true);
    expect(await internalsShown(driver)).toEqual([]);

    await driver.openCreateAccountPage();
    await driver.createAccount(account(frameEmail("rvn"), { question: "rr-c4 <b>question" }));
    expect(await driver.isTextShown(`${ERROR_TYPE} Unknown Error`)).toBe(true);
    expect(await driver.isTextShown(ERROR_HELP)).toBe(true);
    expect(await internalsShown(driver)).toEqual([]);
  });
});

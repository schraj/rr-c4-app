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
const PASSWORD_LABEL = "Password:";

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

  test("[S-01.01.01] [QR-13] repeated account creations from one client are refused for a while @new-only", async ({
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
    expect(await driver.fieldValue(PASSWORD_LABEL)).toBe("");
    expect(await driver.fieldValue(CONFIRM_LABEL)).toBe("");
    expect(await driver.fieldValue(EMAIL_LABEL)).toBe(email);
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

  test("[S-01.01.10] [A3] a later sign-in with the whole 60-character e-mail works on applicant pages too @new-only", async ({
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

// ---- F-01.02 Sign in -------------------------------------------------------------------------------------------

test.describe("[S-01.02.01] Sign-in form", () => {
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

test.describe("[S-01.04.01] Header menu for a visitor", () => {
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

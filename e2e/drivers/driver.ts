// What a spec may ask of an application: actions a user takes and what a user reads (docs/system-design.md,
// section 9). One implementation per application, legacy.ts and new.ts, over what both share in browser-driver.ts.
// Drivers navigate, fill and read; they never assert, retry, intercept requests or read a test route.
import type { BrowserContext, Page } from "@playwright/test";

/** What a visitor types into the sign-in form. A field left out is left empty. */
export interface SignInDetails {
  /** The "User Name/Email:" field, typed exactly as given (spaces and letter case kept). */
  name?: string;
  /** The "Password:" field, typed exactly as given. */
  password?: string;
  /** Whether "Remember me next time." is ticked. */
  rememberMe?: boolean;
}

/** What a visitor types into the create-account form. */
export interface AccountDetails {
  email: string;
  password: string;
  /** "Confirm Password:"; the password when left out. */
  confirmPassword?: string;
  question: string;
  answer: string;
}

/** An applicant account that setup makes before the test; question and answer are not read by any spec. */
export interface GivenAccount {
  email: string;
  password: string;
}

/** The theme the browser applied to the page, as two computed values only a stylesheet sets. */
export interface PageTheme {
  /** The value of the custom property `--accent` on the page's root element; "" when no stylesheet sets it. */
  accent: string;
  /** The font family the browser computed for the page's body. */
  bodyFont: string;
}

/** A `mailto:` link as a mail program reads it. */
export interface MailLink {
  /** The recipients, as the link names them. */
  to: string;
  /** The subject the message starts with. */
  subject: string;
}

export interface Driver {
  // ---- Setup. Each returns nothing to assert on and throws "setup: …" when it fails. --------------------------

  /**
   * An applicant account with this e-mail and password exists. Made in a browser of its own, which is closed
   * afterwards, so the browser under test stays signed out with no cookies.
   */
  givenApplicantAccount(account: GivenAccount): Promise<void>;
  /** Every attempt counter starts from zero (the new application's limits, DR-09); legacy has none. */
  givenFreshLimits(): Promise<void>;

  // ---- Going somewhere, as a visitor who types an address. ---------------------------------------------------

  /** Goes to the sign-in page by its address, with this return address when one is given. */
  openSignInPage(returnAddress?: string): Promise<void>;
  /**
   * Goes to the create-account page by its address, with this return address when one is given (legacy's
   * `ReturnUrl`, as the sign-in page passes it on).
   */
  openCreateAccountPage(returnAddress?: string): Promise<void>;
  /** Goes to the home page by its address. */
  openHomePage(): Promise<void>;
  /**
   * Goes to a page by a legacy address (path and query, for example `/Applicant/ViewApplicationsInProgress.aspx`),
   * as a visitor who follows an old bookmark. The new application answers legacy's addresses (A36).
   */
  openAddress(address: string): Promise<void>;

  // ---- Actions. ----------------------------------------------------------------------------------------------

  /**
   * Fills the sign-in form on the page shown and presses "Log In" with the mouse. Returns when the page the
   * application answers with has loaded, or at once when the browser's checks keep the form from being sent.
   */
  signIn(details: SignInDetails): Promise<void>;
  /**
   * Signs in with the keyboard alone: from the user-name field, types the name, Tab, types the password, Enter.
   * Returns when the page the application answers with has loaded.
   */
  signInWithKeyboard(details: SignInDetails): Promise<void>;
  /**
   * A page of another site, with no origin of its own, posts the sign-in form of this application, using the
   * form's fields as that site fetched them beforehand. The browser under test is the one that posts it.
   * Returns when the page the application answers with has loaded.
   */
  signInFromAnotherSite(details: SignInDetails): Promise<void>;
  /** Opens the "Welcome" menu by hovering over it and chooses "Logout"; returns when the next page has loaded. */
  signOut(): Promise<void>;
  /** Clicks the link with exactly this visible text; returns when the page it leads to has loaded. */
  followLink(text: string): Promise<void>;
  /**
   * Fills the create-account form on the page shown and presses "Finish" with the mouse. Returns when the page the
   * application answers with has loaded, or at once when the browser's checks keep the form from being sent.
   */
  createAccount(details: AccountDetails): Promise<void>;
  /**
   * Creates an account with the keyboard alone: from the "E-mail:" field, types each of the five fields in the
   * form's order with Tab between them, then Enter. Returns when the page the application answers with has loaded.
   */
  createAccountWithKeyboard(details: AccountDetails): Promise<void>;
  /** Types this text into the field with this label, replacing what it held, and sends nothing. */
  typeInto(label: string, text: string): Promise<void>;
  /**
   * Opens the "Welcome" menu by hovering over it and chooses this item. Returns when the page it leads to has
   * loaded, or, when script is turned off and the item is a script link, at once, since nothing happens.
   */
  chooseMenuItem(item: string): Promise<void>;
  /** Presses the button with exactly this name; returns when the page it leads to has loaded. */
  pressButton(name: string): Promise<void>;
  /**
   * Alters the hidden page state that the page shown sends back with its form (legacy's view state), as a visitor
   * who edits the page before sending it, and sends nothing. The new application keeps no page state (D-19), so
   * only legacy-only specs use it.
   */
  tamperWithPageState(): Promise<void>;
  /**
   * Turns script off in this browser, as a visitor who has disabled JavaScript. It applies from the next page
   * loaded; call it before going anywhere.
   */
  turnOffScript(): Promise<void>;
  /**
   * Closes the browser and opens it again: every cookie without an expiry is dropped; cookies with an expiry
   * stay. Never by cookie name, since the two applications' cookies have different names.
   */
  closeAndReopenBrowser(): Promise<void>;
  /** A second browser, with no cookies, on the same application. The fixture closes it after the test. */
  openAnotherBrowser(): Promise<Driver>;

  // ---- What a user reads. ------------------------------------------------------------------------------------

  /** Whether the page shows this box title: exactly one visible element, not a control, with exactly this text. */
  isBoxTitleShown(title: string): Promise<boolean>;
  /** Whether the page shows this sentence, visible, anywhere in its text. */
  isTextShown(text: string): Promise<boolean>;
  /** Whether the page shows a piece of text with exactly this wording on its own, such as the line "OR". */
  isExactTextShown(text: string): Promise<boolean>;
  /** Whether a visible field (text box or check box) carries this label, tied to it. */
  isFieldShown(label: string): Promise<boolean>;
  /** Whether a visible button has exactly this name. */
  isButtonShown(name: string): Promise<boolean>;
  /** Whether a visible link has exactly this text. */
  isLinkShown(text: string): Promise<boolean>;
  /** What the field with this label holds. */
  fieldValue(label: string): Promise<string>;
  /** Whether the check box with this label is ticked. */
  isChecked(label: string): Promise<boolean>;
  /** The hint (`title`) of each visible required-field marker "*" on the page, in page order. */
  shownRequiredMarkers(): Promise<string[]>;
  /** The text content of the header's "Welcome" item, unchanged: not trimmed, white space not collapsed. */
  welcomeText(): Promise<string>;
  /** Whether the home page is shown: its three buttons "View Positions", "Admin Functions" and "Committee Review". */
  isHomePageShown(): Promise<boolean>;
  /** How many visible buttons the page shows. */
  buttonCount(): Promise<number>;
  /** The address in the browser's address bar, whole: the fragment included. */
  address(): Promise<string>;
  /**
   * Opens the "Welcome" menu by hovering over it, and returns the items the hover shows, in page order, each by
   * its text with white space collapsed and trimmed.
   */
  menuItems(): Promise<string[]>;
  /** The breadcrumb trail at the top of the page (for example "Home > Login"), white space collapsed; null if none. */
  breadcrumb(): Promise<string | null>;
  /** The text of the page's footer, white space collapsed; null if the page has none. */
  footerText(): Promise<string | null>;
  /**
   * The mail link with exactly this visible text, as a mail program receives it: its recipients and its subject,
   * decoded. Throws when the link is not a mail link.
   */
  mailLink(text: string): Promise<MailLink>;
  /**
   * The theme the browser applied to the page shown (the new application's look, D-25). Only new-only specs read
   * it: legacy's look is not compared.
   */
  pageTheme(): Promise<PageTheme>;

  // ---- Mail, as a user reads it in the mail catcher (the "no mail" rule, docs/system-design.md section 9). ------

  /**
   * Checks that the mail catcher answers, and returns the catcher's own time, as a mark for mailReceivedSince.
   * Throws when the catcher does not answer.
   */
  markMailbox(): Promise<string>;
  /**
   * Waits the design's fixed 10 seconds, then returns every message the catcher received at or after the mark
   * whose recipient or text holds `containing` (a spec's prefix), each as "<recipients>: <subject>".
   */
  mailReceivedSince(mark: string, containing: string): Promise<string[]>;
}

export type NewContext = () => Promise<BrowserContext>;
export type DriverClass = new (page: Page, newContext: NewContext) => Driver;

// The page frame on the production build (S-01.04.04, S-01.04.05, DR-08, DR-12): the "not available" and not-found
// pages (A22), what every HTML page links and names (A34), its scripts (A10), /favicon.ico and /assets (A35), and the
// error pages: /Error, a refusal by request validation and an error raised in Express (A11, A17, A35).
import { rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import request from "supertest";
import type { Response } from "supertest";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import { insertAccount } from "../../server/core/testing.ts";
import { startTestApp } from "../support/app.ts";
import { account, createMigratedDatabase, removeAccounts } from "../support/core.ts";
import { insertBeforePages, raising } from "../support/express-stack.ts";
import { signInThroughPage } from "../support/pages.ts";

const PASSWORD = "Passw0rd!";
const NOT_AVAILABLE = "Not available in this version";
const NOT_FOUND = "Page not found";
const FOOTER = "CAESDO Recruitments Version: ";
const BREADCRUMB = 'aria-label="Breadcrumb"';

// The unbuilt destinations, listed here rather than read from the site map (A22): password reset, the position
// list, the staff area, committee review and the staff sign-in the Kerberos link leads to.
const DESTINATIONS = [
  "/Login/ResetPassword",
  "/viewPositions",
  "/Authorized/AdminIndex",
  "/Review/Index",
  "/cas/login",
];
// The applicant page of the site map, and its old address.
const APPLICANT_PAGE = "/Applicant/ViewApplicationsInProgress";
// Paths no route answers.
const UNKNOWN = ["/rr-c4-no-such-page", "/viewPositions/x", "/Review", "/assets/rr-c4-no-such-file.js"];
const UNKNOWN_APPLICANT = [
  "/Applicant/NoSuchPage",
  "/Applicant/App",
  "/Applicant/",
  "/Applicant/ViewApplicationsInProgress/x",
];

let database: Awaited<ReturnType<typeof createMigratedDatabase>>;
const closers: (() => Promise<void>)[] = [];
const written: string[] = [];

beforeAll(async () => {
  database = await createMigratedDatabase("rr_c4_page_frame");
});
afterAll(async () => {
  await database.drop();
});
afterEach(async () => {
  for (const close of closers.splice(0)) await close();
  await removeAccounts(database.db, written.splice(0));
});

function application() {
  const started = startTestApp({ db: database.settings });
  closers.push(started.close);
  return started;
}

/** An account of this test's own, signed in through the sign-in page; returns its e-mail and cookie. */
async function signedIn(started: ReturnType<typeof application>, local: string) {
  const email = `rr-c4-wi3-${local}@example.com`;
  written.push(email);
  const created = await insertAccount(started.core, account({ email, password: PASSWORD }));
  if (!created.ok) throw new Error(`setup: ${email} was not created (${created.reason})`);
  return { email, cookie: await signInThroughPage(started.app, { userName: email, password: PASSWORD }) };
}

function get(started: ReturnType<typeof application>, path: string, cookie?: string) {
  const sent = request(started.app).get(path).redirects(0);
  return cookie === undefined ? sent : sent.set("Cookie", cookie);
}

function titleOf(response: Response): string | undefined {
  return /<title>([^<]*)<\/title>/.exec(response.text)?.[1];
}

/** Whether the page carries the frame: the header's Welcome item, the breadcrumb and the footer. */
function frameOf(response: Response): { welcome: boolean; breadcrumb: boolean; footer: boolean } {
  return {
    welcome: response.text.includes("Welcome: "),
    breadcrumb: response.text.includes(BREADCRUMB),
    footer: response.text.includes(FOOTER),
  };
}

const FRAME = { welcome: true, breadcrumb: true, footer: true };
const NO_FRAME = { welcome: false, breadcrumb: false, footer: false };

// The error pages: legacy's error page with and without a reason, a page refused by request validation, and, on a
// server whose router raises an error at RAISED as Express would (A35), that error.
const ERROR_PAGES = ["/Error", "/Error?reason=data"];
const REFUSED = "/login?q=%3Cb%3Ex";
const RAISED = "/rr-c4-raise/page";

/** Makes the server raise an error, as Express would, for RAISED. */
function raisingAtRaised(started: ReturnType<typeof application>) {
  insertBeforePages(
    started.app,
    raising(
      () => new Error("rr-c4-wi6 raised in Express"),
      (path) => path === RAISED,
    ),
  );
}

/**
 * Every HTML page built, signed out and signed in, with the status each answers; the error raised in Express needs
 * `raisingAtRaised` first. `scripts` is false for the one page drawn without script, the error raised in Express.
 */
async function everyPage(started: ReturnType<typeof application>) {
  const { cookie } = await signedIn(started, `every-page-${Date.now().toString(36)}`);
  const pages: { path: string; cookie?: string; status: number; scripts: boolean }[] = [];
  for (const who of [undefined, cookie]) {
    for (const path of ["/", "/login", "/Login/CreateUser", ...ERROR_PAGES])
      pages.push({ path, cookie: who, status: 200, scripts: true });
    for (const path of [...DESTINATIONS, ...UNKNOWN, "/assets", "/assets/"])
      pages.push({ path, cookie: who, status: 404, scripts: true });
    pages.push({ path: REFUSED, cookie: who, status: 500, scripts: true });
    pages.push({ path: RAISED, cookie: who, status: 500, scripts: false });
  }
  pages.push(
    { path: APPLICANT_PAGE, cookie, status: 404, scripts: true },
    { path: "/Applicant/NoSuchPage", cookie, status: 404, scripts: true },
  );
  return pages;
}

test("[A22] each unbuilt destination shows the not-available title and 404, and an unknown path shows the not-found title", async () => {
  const started = application();
  const { email, cookie } = await signedIn(started, "destinations");
  for (const who of [undefined, cookie]) {
    const welcome = who === undefined ? "Welcome: View Login Options" : `Welcome: ${email}`;
    for (const path of [...DESTINATIONS, ...DESTINATIONS.map((p) => p.toUpperCase())]) {
      const page = await get(started, path, who);
      expect([page.status, titleOf(page)], path).toEqual([404, NOT_AVAILABLE]);
      expect(frameOf(page), path).toEqual(FRAME);
      expect(page.text, path).toContain(welcome);
      expect(page.text, path).toContain(`<span aria-current="page">${NOT_AVAILABLE}</span>`);
      // A home button posts to its destination; the post answers as the GET does, never 405.
      let post = request(started.app).post(path).type("form").send({}).redirects(0);
      if (who !== undefined) post = post.set("Cookie", who);
      const posted = await post;
      expect([posted.status, titleOf(posted)], `POST ${path}`).toEqual([404, NOT_AVAILABLE]);
      expect(frameOf(posted), `POST ${path}`).toEqual(FRAME);
    }
    for (const path of UNKNOWN) {
      const page = await get(started, path, who);
      expect([page.status, titleOf(page)], path).toEqual([404, NOT_FOUND]);
      // Legacy's not-found answer is the framework's page, outside its frame (Web.config:90).
      expect(frameOf(page), path).toEqual(NO_FRAME);
    }
  }
});

test("[A22] signed in, a site-map applicant page shows the not-available page and an unknown applicant path the not-found page", async () => {
  const started = application();
  const { email, cookie } = await signedIn(started, "applicant");
  for (const path of [APPLICANT_PAGE, APPLICANT_PAGE.toLowerCase(), `${APPLICANT_PAGE.toUpperCase()}?x=1`]) {
    const page = await get(started, path, cookie);
    expect([page.status, titleOf(page)], path).toEqual([404, NOT_AVAILABLE]);
    expect(frameOf(page), path).toEqual(FRAME);
    expect(page.text, path).toContain(`Welcome: ${email}`);
  }
  // The old address first loses its .aspx (A36).
  const old = await get(started, `${APPLICANT_PAGE}.aspx`, cookie).expect(301);
  const followed = await get(started, old.headers["location"] as string, cookie);
  expect([followed.status, titleOf(followed)]).toEqual([404, NOT_AVAILABLE]);
  for (const path of UNKNOWN_APPLICANT) {
    const page = await get(started, path, cookie);
    expect([page.status, titleOf(page)], path).toEqual([404, NOT_FOUND]);
    expect(frameOf(page), path).toEqual(NO_FRAME);
  }
});

test("[A35] /favicon.ico answers 204", async () => {
  const started = application();
  // Whether or not the build holds a file of that name.
  const file = fileURLToPath(new URL("../../build/client/favicon.ico", import.meta.url));
  for (const present of [false, true]) {
    if (present) writeFileSync(file, "rr-c4 icon");
    try {
      for (const sent of [request(started.app).get("/favicon.ico"), request(started.app).head("/favicon.ico")]) {
        const response = await sent.redirects(0);
        expect(response.status, `file present: ${present}`).toBe(204);
        expect(response.text ?? "", `file present: ${present}`).toBe("");
        expect(response.headers["content-security-policy"]).toContain("default-src 'self'");
      }
    } finally {
      rmSync(file, { force: true });
    }
  }
});

test("[A35] GET /assets is not redirected by the static middleware", async () => {
  const started = application();
  for (const path of ["/assets", "/assets/", "/assets/rr-c4-no-such-file.css"]) {
    const response = await get(started, path);
    expect([response.status, response.headers["location"]], path).toEqual([404, undefined]);
    expect(titleOf(response), path).toBe(NOT_FOUND);
    // helmet's policy, with the response's nonce, not the one Express's redirect would send.
    expect(response.headers["content-security-policy"], path).toMatch(/script-src 'self' 'nonce-[^']+'/);
    expect(response.headers["x-frame-options"], path).toBe("DENY");
  }
});

test("[A34] every HTML response links only the two stylesheets and no image", async () => {
  const started = application();
  raisingAtRaised(started);
  const home = await get(started, "/").expect(200);
  const stylesheetsOf = (response: Response) =>
    [...response.text.matchAll(/<link\b[^>]*>/g)]
      .map((m) => m[0])
      .filter((tag) => /\brel="stylesheet"/.test(tag))
      .map((tag) => /\bhref="([^"]*)"/.exec(tag)?.[1]);
  const expected = stylesheetsOf(home);
  expect(expected).toHaveLength(2);
  for (const { path, cookie, status } of await everyPage(started)) {
    const what = `${path} ${cookie === undefined ? "signed out" : "signed in"}`;
    const page = await get(started, path, cookie);
    expect(page.status, what).toBe(status);
    expect(page.headers["content-type"], what).toMatch(/^text\/html/);
    expect(stylesheetsOf(page), what).toEqual(expected);
    for (const tag of [...page.text.matchAll(/<link\b[^>]*>/g)].map((m) => m[0])) {
      expect(tag, what).toMatch(/\brel="(?:stylesheet|modulepreload)"/);
    }
    expect(page.text, what).not.toMatch(/<(?:img|svg|picture|object|embed)\b|\bposter=/i);
  }
});

test("[A34] the header, home and error pages show legacy's image words as text", async () => {
  const started = application();
  raisingAtRaised(started);
  const { cookie } = await signedIn(started, "image-words");
  for (const who of [undefined, cookie]) {
    for (const path of ["/", "/login", "/Login/CreateUser", ...DESTINATIONS]) {
      const page = await get(started, path, who);
      expect(page.text, path).toMatch(/<header>\s*<p>Recruitments<\/p>/);
      expect(page.text, path).toContain("<p>UC Davis, College of Agricultural and Environmental Sciences</p>");
    }
    const page = await get(started, APPLICANT_PAGE, cookie);
    expect(page.text).toMatch(/<header>\s*<p>Recruitments<\/p>/);
    // The error pages: "ERROR" as text, and a header with "Recruitments" only; no UC Davis line and no footer.
    for (const path of [...ERROR_PAGES, REFUSED, RAISED]) {
      const page = await get(started, path, who);
      expect(page.text, path).toMatch(/<header>\s*<p>Recruitments<\/p>\s*<\/header>/);
      expect(page.text, path).toContain("<p>ERROR</p>");
      expect(page.text, path).not.toContain("UC Davis, College of Agricultural and Environmental Sciences");
      expect(frameOf(page), path).toEqual(NO_FRAME);
    }
    const home = await get(started, "/", who).expect(200);
    const buttons = [...home.text.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)].map((m) =>
      (m[1] ?? "")
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    );
    expect(buttons).toEqual([
      "View Positions View all available positions here.",
      "Admin Functions",
      "Committee Review",
    ]);
  }
});

test("[S-01.04.05] [A10] no page loads a script from another origin, with or without the response's nonce", async () => {
  const started = application();
  raisingAtRaised(started);
  for (const { path, cookie, status, scripts: hasScripts } of await everyPage(started)) {
    const what = `${path} ${cookie === undefined ? "signed out" : "signed in"}`;
    const page = await get(started, path, cookie);
    expect(page.status, what).toBe(status);
    const nonce = /'nonce-([^']+)'/.exec(page.headers["content-security-policy"] ?? "")?.[1];
    expect(nonce, what).toBeDefined();
    const scripts = [...page.text.matchAll(/<script\b[^>]*>/g)].map((m) => m[0]);
    // Every page has scripts but the error raised in Express, which has none (A35).
    if (hasScripts) expect(scripts.length, what).toBeGreaterThan(0);
    else expect(scripts, what).toEqual([]);
    for (const tag of scripts) {
      expect(tag, what).toContain(`nonce="${nonce}"`);
      const src = /\bsrc="([^"]*)"/.exec(tag)?.[1];
      // A same-origin path: one leading "/", never "//", a scheme or a backslash.
      if (src !== undefined) expect(src, what).toMatch(/^\/(?![/\\])[^:]*$/);
    }
    for (const tag of [...page.text.matchAll(/<link\b[^>]*rel="modulepreload"[^>]*>/g)].map((m) => m[0])) {
      expect(/\bhref="([^"]*)"/.exec(tag)?.[1], what).toMatch(/^\/(?![/\\])[^:]*$/);
    }
    // Legacy's third-party scripts, by their hosts (D-15).
    expect(page.text, what).not.toMatch(/google|uservoice/i);
  }
});

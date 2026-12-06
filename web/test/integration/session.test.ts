// The sign-in session on the production build (A8, DR-03, QR-01, QR-02, QR-04): its lifetime and renewal, its
// cookie's attributes, the secret, and the refusal of a form posted from another site. The application's clock
// and iron-session's own time are moved together with Vitest's fake Date.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { sealData } from "iron-session";
import request from "supertest";
import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import { PLACEHOLDER_PREFIX } from "../../server/config.ts";
import { insertAccount } from "../../server/core/testing.ts";
import { startTestApp } from "../support/app.ts";
import { account, createMigratedDatabase, expectNoRows, removeAccounts } from "../support/core.ts";
import {
  FAILURE,
  SIGNED_OUT_HEADER,
  TOO_MANY,
  authCookie,
  authCookieLines,
  cookieAttributes,
  postCreate,
  postSignIn,
  signInThroughPage,
  welcomeText,
} from "../support/pages.ts";

const PASSWORD = "Passw0rd!";
const MINUTE = 60_000;
const START = new Date("2026-12-04T12:00:00Z").getTime();

let database: Awaited<ReturnType<typeof createMigratedDatabase>>;
const closers: (() => Promise<void>)[] = [];
const written: string[] = [];

beforeAll(async () => {
  database = await createMigratedDatabase("rr_c4_session");
});
afterAll(async () => {
  await database.drop();
});
afterEach(async () => {
  vi.useRealTimers();
  for (const close of closers.splice(0)) await close();
  await removeAccounts(database.db, written.splice(0));
});

function application(overrides: { sessionSecret?: string } = {}) {
  const started = startTestApp({ db: database.settings, ...overrides });
  closers.push(started.close);
  return started;
}

/** An account made through core's setup entry, below the attempt limits. */
async function givenAccount(local: string, app = application()): Promise<string> {
  const email = `rr-c4-wi4-${local}@example.com`;
  written.push(email);
  const result = await insertAccount(app.core, account({ email, password: PASSWORD }));
  if (!result.ok) throw new Error(`setup: ${email} was not created (${result.reason})`);
  return email;
}

function at(minutes: number, seconds = 0): void {
  vi.setSystemTime(START + minutes * MINUTE + seconds * 1000);
}

/** A GET of the sign-in page with this cookie: who the header shows, and the sign-in cookie lines it set. */
async function visit(app: ReturnType<typeof application>["app"], cookie: string) {
  const response = await request(app).get("/login").set("Cookie", cookie).expect(200);
  const welcome = /aria-haspopup="true">([^<]*)</.exec(response.text)?.[1] ?? "";
  return { welcome, lines: authCookieLines(response), response };
}

function hasNoExpiry(line: string): boolean {
  const attributes = cookieAttributes(line);
  return !attributes.has("max-age") && !attributes.has("expires");
}

test("[A8] [QR-01] session renewed only after half its lifetime and ends 120 idle minutes after the last renewal", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at(0);
  const { app } = application();
  const email = await givenAccount("qr01");
  const signedIn = await postSignIn(app, { userName: email, password: PASSWORD }).expect(302);
  const [line] = authCookieLines(signedIn);
  expect(line && hasNoExpiry(line)).toBe(true);
  const first = authCookie(signedIn);

  // Up to 60 minutes: signed in, not renewed.
  at(59);
  expect(await visit(app, first)).toMatchObject({ welcome: `Welcome: ${email}`, lines: [] });
  at(60);
  expect(await visit(app, first)).toMatchObject({ welcome: `Welcome: ${email}`, lines: [] });

  // A static file never renews, whatever the sign-in's age.
  at(61);
  const script = await request(app).get("/form-checks.js").set("Cookie", first).expect(200);
  expect(authCookieLines(script)).toEqual([]);

  // After 60 minutes a request renews it, still with no expiry.
  const renewal = await visit(app, first);
  expect(renewal.welcome).toBe(`Welcome: ${email}`);
  expect(renewal.lines).toHaveLength(1);
  expect(hasNoExpiry(renewal.lines[0] ?? "")).toBe(true);
  const renewed = authCookie(renewal.response);

  // The first cookie ends 120 minutes after the sign-in; the renewed one 120 minutes after its renewal.
  at(120);
  expect((await visit(app, first)).welcome).toBe(`Welcome: ${email}`);
  at(120, 1);
  expect((await visit(app, first)).welcome).toBe(SIGNED_OUT_HEADER);
  at(181);
  expect((await visit(app, renewed)).welcome).toBe(`Welcome: ${email}`);
  at(181, 1);
  expect((await visit(app, renewed)).welcome).toBe(SIGNED_OUT_HEADER);

  // Signing out and signing in never renew: their responses carry only their own cookie.
  at(0);
  const again = await signInThroughPage(app, { userName: email, password: PASSWORD });
  at(61);
  const out = await request(app).post("/logout").set("Cookie", again).redirects(0).expect(302);
  const outLines = authCookieLines(out);
  expect(outLines).toHaveLength(1);
  expect(outLines[0]).toMatch(/^rr_auth=;/);
  expect(cookieAttributes(outLines[0] ?? "").get("max-age")).toBe("0");
  const signInAgain = await postSignIn(app, { userName: email, password: PASSWORD, cookie: again }).expect(302);
  expect(authCookieLines(signInAgain)).toHaveLength(1);
});

test("[A8] [QR-02] remembered sign-in cookie expires 120 minutes after the last renewal", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at(0);
  const { app } = application();
  const email = await givenAccount("qr02");
  const signedIn = await postSignIn(app, { userName: email, password: PASSWORD, remember: true }).expect(302);
  const [line = ""] = authCookieLines(signedIn);
  expect(cookieAttributes(line).get("max-age")).toBe("7200");
  const first = authCookie(signedIn);

  // Renewed after 60 minutes, the cookie again expires 120 minutes later.
  at(90);
  const renewal = await visit(app, first);
  expect(renewal.welcome).toBe(`Welcome: ${email}`);
  expect(renewal.lines).toHaveLength(1);
  expect(cookieAttributes(renewal.lines[0] ?? "").get("max-age")).toBe("7200");
  const renewed = authCookie(renewal.response);

  at(210);
  expect((await visit(app, renewed)).welcome).toBe(`Welcome: ${email}`);
  at(210, 1);
  expect((await visit(app, renewed)).welcome).toBe(SIGNED_OUT_HEADER);
});

test("[A8] [QR-04] sign-in cookie attributes, before and after renewal", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at(0);
  const { app } = application();
  const email = await givenAccount("qr04");
  for (const remember of [false, true]) {
    at(0);
    const signedIn = await postSignIn(app, { userName: email, password: PASSWORD, remember }).expect(302);
    at(61);
    const renewal = await visit(app, authCookie(signedIn));
    for (const line of [...authCookieLines(signedIn), ...renewal.lines]) {
      const attributes = cookieAttributes(line);
      expect(attributes.has("httponly"), line).toBe(true);
      expect(attributes.has("secure"), line).toBe(true);
      expect(attributes.get("samesite"), line).toBe("Lax");
      expect(attributes.get("path"), line).toBe("/");
      // Host-only: no Domain attribute.
      expect(attributes.has("domain"), line).toBe(false);
    }
    expect(renewal.lines).toHaveLength(1);
  }
  // The creation page's sign-in, and its renewal.
  at(0);
  const created = `rr-c4-wi5-qr04@example.com`;
  written.push(created);
  const creation = await postCreate(app, { email: created }).expect(302);
  at(61);
  const renewal = await visit(app, authCookie(creation));
  expect(renewal.welcome).toBe(`Welcome: ${created}`);
  expect(renewal.lines).toHaveLength(1);
  for (const line of [...authCookieLines(creation), ...renewal.lines]) {
    const attributes = cookieAttributes(line);
    expect(attributes.has("httponly"), line).toBe(true);
    expect(attributes.has("secure"), line).toBe(true);
    expect(attributes.get("samesite"), line).toBe("Lax");
    expect(attributes.get("path"), line).toBe("/");
    expect(attributes.has("domain"), line).toBe(false);
  }
});

test("[A8] a tampered or expired cookie counts as signed out", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at(0);
  const { app } = application();
  const email = await givenAccount("tamper");
  const cookie = await signInThroughPage(app, { userName: email, password: PASSWORD, remember: true });
  expect(await welcomeText(app, cookie)).toBe(`Welcome: ${email}`);

  const value = cookie.slice("rr_auth=".length);
  const middle = Math.floor(value.length / 2);
  const tampered = `rr_auth=${value.slice(0, middle)}${value[middle] === "A" ? "B" : "A"}${value.slice(middle + 1)}`;
  expect(await welcomeText(app, tampered)).toBe(SIGNED_OUT_HEADER);
  expect(await welcomeText(app, "rr_auth=not-a-seal")).toBe(SIGNED_OUT_HEADER);
  // An applicant page asks again.
  const guarded = await request(app).get("/Applicant/x").set("Cookie", tampered).redirects(0).expect(302);
  expect(guarded.headers["location"]).toMatch(/^\/login\?ReturnUrl=/);

  at(121);
  expect(await welcomeText(app, cookie)).toBe(SIGNED_OUT_HEADER);
});

test("[A8] a new secret signs everyone out", async () => {
  const first = application({ sessionSecret: "a".repeat(32) + "first-secret" });
  const email = await givenAccount("secret", first);
  const cookie = await signInThroughPage(first.app, { userName: email, password: PASSWORD });

  const same = application({ sessionSecret: "a".repeat(32) + "first-secret" });
  expect(await welcomeText(same.app, cookie)).toBe(`Welcome: ${email}`);
  const changed = application({ sessionSecret: "b".repeat(32) + "next-secret" });
  expect(await welcomeText(changed.app, cookie)).toBe(SIGNED_OUT_HEADER);
});

test("[A8] the application refuses to start without SESSION_SECRET or with the example value", () => {
  const web = fileURLToPath(new URL("../../", import.meta.url));
  const start = (secret: string | undefined) => {
    const env: Record<string, string | undefined> = { ...process.env, PORT: "0", SESSION_SECRET: secret };
    if (secret === undefined) delete env["SESSION_SECRET"];
    return spawnSync(process.execPath, ["server/index.ts"], { cwd: web, env, encoding: "utf8", timeout: 30_000 });
  };
  for (const secret of [undefined, "", `${PLACEHOLDER_PREFIX}at-least-32-random-characters`, "too-short"]) {
    const started = start(secret);
    expect(started.status, String(secret)).not.toBe(0);
    expect(started.signal, String(secret)).toBeNull();
    expect(started.stderr, String(secret)).toContain("SESSION_SECRET");
  }
});

test("[A8] a form post from another origin or with Origin null is refused and changes nothing", async () => {
  const { app } = application();
  const email = await givenAccount("xsite");
  const cookie = await signInThroughPage(app, { userName: email, password: PASSWORD });

  for (const origin of ["http://evil.example", "null", "http://localhost:3001", "https://localhost:3000"]) {
    // Sign-in: refused, no cookie, nothing counted.
    for (let attempt = 0; attempt < 11; attempt += 1) {
      const refused = await postSignIn(app, { userName: email, password: "Wrong-passw0rd", origin });
      expect(refused.status, origin).toBe(400);
      expect(authCookieLines(refused), origin).toEqual([]);
      expect(refused.text, origin).not.toContain(FAILURE);
    }
    const right = await postSignIn(app, { userName: email, password: PASSWORD, origin });
    expect(right.status, origin).toBe(400);
    expect(authCookieLines(right), origin).toEqual([]);

    // Sign-out: refused, the cookie kept.
    const out = await request(app).post("/logout").set("Cookie", cookie).set("Origin", origin).redirects(0);
    expect(out.status, origin).toBe(400);
    expect(authCookieLines(out), origin).toEqual([]);
    expect(await welcomeText(app, cookie), origin).toBe(`Welcome: ${email}`);

    // Creation: refused, nothing stored, no cookie, the existing sign-in kept; six per origin are more than the
    // hour's creation budget in all.
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const created = `rr-c4-wi5-xsite-${attempt}@example.com`;
      for (const signedIn of [undefined, cookie]) {
        const refused = await postCreate(app, { email: created, origin, cookie: signedIn });
        expect(refused.status, origin).toBe(400);
        expect(authCookieLines(refused), origin).toEqual([]);
      }
      await expectNoRows(database.db, created);
    }
    expect(await welcomeText(app, cookie), origin).toBe(`Welcome: ${email}`);
  }
  // None of the refused attempts was counted: the page's own post still signs in, not refused as too many.
  const after = await postSignIn(app, { userName: email, password: PASSWORD });
  expect(after.status).toBe(302);
  expect(after.text).not.toContain(TOO_MANY);
  const createdAfter = "rr-c4-wi5-xsite-after@example.com";
  written.push(createdAfter);
  expect((await postCreate(app, { email: createdAfter })).status).toBe(302);
});

test("[A8] a cross-site post to /login or /logout with a sign-in older than 60 minutes is refused with 400 and sets no cookie", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at(0);
  const { app } = application();
  const email = await givenAccount("xsite-renewal");
  for (const remember of [false, true]) {
    at(0);
    const cookie = await signInThroughPage(app, { userName: email, password: PASSWORD, remember });
    at(61);
    for (const origin of ["http://evil.example", "null"]) {
      const signIn = await postSignIn(app, { userName: email, password: PASSWORD, cookie, origin });
      expect(signIn.status, `/login ${origin}`).toBe(400);
      expect(signIn.headers["set-cookie"], `/login ${origin}`).toBeUndefined();
      const out = await request(app).post("/logout").set("Cookie", cookie).set("Origin", origin).redirects(0);
      expect(out.status, `/logout ${origin}`).toBe(400);
      expect(out.headers["set-cookie"], `/logout ${origin}`).toBeUndefined();
    }
    // The renewal was due: the same sign-in is renewed by a page the application serves.
    expect((await visit(app, cookie)).lines, String(remember)).toHaveLength(1);
  }
});

test("[A8] a form post with no Origin header is accepted", async () => {
  const { app } = application();
  const email = await givenAccount("no-origin");
  const signedIn = await postSignIn(app, { userName: email, password: PASSWORD }).expect(302);
  expect(signedIn.headers["location"]).toBe("/");
  const cookie = authCookie(signedIn);
  expect(await welcomeText(app, cookie)).toBe(`Welcome: ${email}`);
  const out = await request(app).post("/logout").set("Cookie", cookie).redirects(0).expect(302);
  expect(out.headers["location"]).toBe("/");
  const created = "rr-c4-wi5-no-origin@example.com";
  written.push(created);
  const creation = await postCreate(app, { email: created }).expect(302);
  expect(creation.headers["location"]).toBe("/");
  expect(await welcomeText(app, authCookie(creation))).toBe(`Welcome: ${created}`);
});

// rr-c4-app#494: the action ran for every method but GET, so DELETE /logout signed out, and a loader changed to sign
// out would have passed every suite.
test("[S-01.03.01] only a post to /logout signs out: GET and every other method answer 404 and keep the sign-in", async () => {
  const { app } = application();
  const email = await givenAccount("logout-methods");
  const cookie = await signInThroughPage(app, { userName: email, password: PASSWORD });
  for (const method of ["get", "put", "patch", "delete"] as const) {
    for (const path of ["/logout", "/Logout", "/logout.data"]) {
      const answer = await request(app)[method](path).set("Cookie", cookie).redirects(0);
      expect(answer.status, `${method} ${path}`).toBe(404);
      expect(authCookieLines(answer), `${method} ${path}`).toEqual([]);
      expect(await welcomeText(app, cookie), `${method} ${path}`).toBe(`Welcome: ${email}`);
    }
  }
  // A post still signs out.
  const out = await request(app).post("/logout").set("Cookie", cookie).redirects(0);
  expect(out.status).toBe(302);
  expect(authCookieLines(out)).toHaveLength(1);
});

test("[A8] a cookie sealed with the secret but holding another ticket version counts as signed out", async () => {
  const { app, settings } = application();
  const seal = (v: number) =>
    sealData(
      { v, accountId: 1, name: "rr-c4-fix-ticket@example.com", remember: false, renewedAt: Date.now() },
      { password: settings.sessionSecret, ttl: 120 * 60 },
    );
  // The same ticket with this application's version signs in: the seal is right.
  expect(await welcomeText(app, `rr_auth=${await seal(1)}`)).toBe("Welcome: rr-c4-fix-ticket@example.com");
  for (const v of [0, 2]) {
    expect(await welcomeText(app, `rr_auth=${await seal(v)}`), `v ${v}`).toBe(SIGNED_OUT_HEADER);
  }
});

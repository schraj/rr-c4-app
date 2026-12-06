// The application behind a TLS proxy (rr-c4-app#480, #484, #492). With TRUSTED_PROXY_ADDRESSES naming the proxy, the
// client is the address the proxy appended to X-Forwarded-For, so clients keep their own attempt budgets; a peer not
// named keeps A9's rule, its forwarding headers ignored. A form posted from PUBLIC_BASE_URL's origin is accepted
// though the proxy forwards plain HTTP, whatever Host it forwards; the same host under another scheme is refused (A8).
// The tests' peer is 127.0.0.1 (Supertest), standing for the proxy.
import request from "supertest";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import type { Settings } from "../../server/config.ts";
import { insertAccount } from "../../server/core/testing.ts";
import { startTestApp } from "../support/app.ts";
import { account, createMigratedDatabase, expectNoRows, removeAccounts } from "../support/core.ts";
import { authCookie, authCookieLines, FAILURE, TOO_MANY, welcomeText } from "../support/pages.ts";

const PASSWORD = "Passw0rd!";
const SIGN_IN_PER_ACCOUNT_AND_CLIENT = 10;
const CREATION_PER_CLIENT = 20;
const PUBLIC = "https://recruit.example";

let database: Awaited<ReturnType<typeof createMigratedDatabase>>;
const closers: (() => Promise<void>)[] = [];
const written: string[] = [];

beforeAll(async () => {
  database = await createMigratedDatabase("rr_c4_proxy");
});
afterAll(async () => {
  await database.drop();
});
afterEach(async () => {
  for (const close of closers.splice(0)) await close();
  await removeAccounts(database.db, written.splice(0));
});

function application(overrides: Partial<Settings> = {}) {
  const started = startTestApp({ db: database.settings, ...overrides });
  closers.push(started.close);
  return started;
}

async function givenAccount(app: ReturnType<typeof application>, local: string): Promise<string> {
  const email = `rr-c4-fix-proxy-${local}@example.com`;
  written.push(email);
  const result = await insertAccount(app.core, account({ email, password: PASSWORD }));
  if (!result.ok) throw new Error(`setup: ${email} was not created (${result.reason})`);
  return email;
}

interface Sent {
  forwardedFor?: string;
  origin?: string;
  host?: string;
  cookie?: string;
}

function headers(sent: request.Test, via: Sent): request.Test {
  let out = sent;
  if (via.forwardedFor !== undefined) out = out.set("X-Forwarded-For", via.forwardedFor);
  if (via.origin !== undefined) out = out.set("Origin", via.origin);
  if (via.host !== undefined) out = out.set("Host", via.host);
  if (via.cookie !== undefined) out = out.set("Cookie", via.cookie);
  return out;
}

function signIn(app: ReturnType<typeof application>, userName: string, password: string, via: Sent = {}) {
  return headers(request(app.app).post("/login").type("form").redirects(0), via).send({
    UserName: userName,
    Password: password,
  });
}

function create(app: ReturnType<typeof application>, email: string, password: string, via: Sent = {}) {
  return headers(request(app.app).post("/Login/CreateUser").type("form").redirects(0), via).send({
    Email: email,
    Password: password,
    ConfirmPassword: password,
    Question: "q",
    Answer: "a",
  });
}

test("[A9] [QR-12] behind a trusted proxy, the clients it names keep their own sign-in budgets, and a client's own entries are not read", async () => {
  const started = application({ trustedProxies: ["127.0.0.1"] });
  const email = await givenAccount(started, "sign-in");
  const a = { forwardedFor: "203.0.113.10" };
  for (let attempt = 0; attempt < SIGN_IN_PER_ACCOUNT_AND_CLIENT; attempt += 1) {
    const wrong = await signIn(started, email, "Wrong-passw0rd", a);
    expect([wrong.status, wrong.text.includes(FAILURE)], `attempt ${attempt + 1}`).toEqual([200, true]);
  }
  const refused = await signIn(started, email, PASSWORD, a);
  expect([refused.status, refused.text.includes(TOO_MANY)]).toEqual([429, true]);
  // The same client, with an address of its own choosing written before the proxy's: still refused.
  expect((await signIn(started, email, PASSWORD, { forwardedFor: "198.51.100.1, 203.0.113.10" })).status).toBe(429);
  // Another client behind the same proxy signs in.
  expect((await signIn(started, email, PASSWORD, { forwardedFor: "203.0.113.20" })).status).toBe(302);
});

test("[A9] [QR-13] behind a trusted proxy, the clients it names keep their own creation budgets", async () => {
  const started = application({ trustedProxies: ["127.0.0.1"] });
  const a = { forwardedFor: "203.0.113.30" };
  for (let attempt = 0; attempt < CREATION_PER_CLIENT; attempt += 1) {
    // Refused by the password rule, which takes a creation point.
    expect((await create(started, `rr-c4-fix-proxy-rule-${attempt}@example.com`, "Ab1!xyz", a)).status).toBe(200);
  }
  const refused = await create(started, "rr-c4-fix-proxy-refused@example.com", PASSWORD, a);
  expect([refused.status, refused.text.includes(TOO_MANY)]).toEqual([429, true]);
  await expectNoRows(database.db, "rr-c4-fix-proxy-refused@example.com");
  const other = "rr-c4-fix-proxy-other@example.com";
  written.push(other);
  expect((await create(started, other, PASSWORD, { forwardedFor: "203.0.113.40" })).status).toBe(302);
});

test("[A9] [QR-12] a peer that is not a trusted proxy has its forwarding headers ignored", async () => {
  for (const trustedProxies of [[], ["192.0.2.1"]]) {
    const started = application({ trustedProxies });
    const email = await givenAccount(started, `untrusted-${trustedProxies.length}`);
    for (let attempt = 0; attempt < SIGN_IN_PER_ACCOUNT_AND_CLIENT; attempt += 1) {
      await signIn(started, email, "Wrong-passw0rd", { forwardedFor: `203.0.113.${attempt + 1}` });
    }
    // Every attempt came from the one peer: its budget for the account is used up, whatever the header said.
    const refused = await signIn(started, email, PASSWORD, { forwardedFor: "203.0.113.99" });
    expect(refused.status, JSON.stringify(trustedProxies)).toBe(429);
  }
});

test("[A8] behind a TLS proxy, forms posted from PUBLIC_BASE_URL's origin are accepted, whatever Host the proxy forwards", async () => {
  const started = application({ publicBaseUrl: new URL(PUBLIC) });
  const email = await givenAccount(started, "origin");
  for (const host of ["recruit.example", "localhost:3000", "10.0.0.5:3000"]) {
    const via = { origin: PUBLIC, host };
    const signedIn = await signIn(started, email, PASSWORD, via);
    expect(signedIn.status, host).toBe(302);
    const cookie = authCookie(signedIn);
    expect(await welcomeText(started.app, cookie), host).toBe(`Welcome: ${email}`);
    const out = await headers(request(started.app).post("/logout").redirects(0), { ...via, cookie });
    expect(out.status, host).toBe(302);
    expect(authCookieLines(out).length, host).toBe(1);
    const created = `rr-c4-fix-proxy-origin-${host.replace(/[^a-z0-9]/g, "-")}@example.com`;
    written.push(created);
    expect((await create(started, created, PASSWORD, via)).status, host).toBe(302);
  }
});

test("[A8] behind a TLS proxy, the public host under another scheme, another host, or Origin null is refused and changes nothing", async () => {
  const started = application({ publicBaseUrl: new URL(PUBLIC) });
  const email = await givenAccount(started, "other-origin");
  for (const origin of ["http://recruit.example", "https://evil.example", "https://recruit.example:8443", "null"]) {
    for (const host of ["recruit.example", "localhost:3000"]) {
      const via = { origin, host };
      const refused = await signIn(started, email, PASSWORD, via);
      expect(refused.status, `${origin} via ${host}`).toBe(400);
      expect(authCookieLines(refused), `${origin} via ${host}`).toEqual([]);
      const created = `rr-c4-fix-proxy-refused-${origin.length}-${host.length}@example.com`;
      expect((await create(started, created, PASSWORD, via)).status, `${origin} via ${host}`).toBe(400);
      await expectNoRows(database.db, created);
    }
  }
});

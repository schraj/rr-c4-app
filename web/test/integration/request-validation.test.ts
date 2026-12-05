// Legacy's request validation on the production build (A17, S-01.07.03, DR-05): which requests it refuses, that a
// refusal stores, counts and logs nothing, and where it runs: after the applicant-area guard, before anything in
// an action (A9's order).
import request from "supertest";
import type { Response } from "supertest";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import { insertAccount } from "../../server/core/testing.ts";
import { startTestApp } from "../support/app.ts";
import { account, createMigratedDatabase, removeAccounts } from "../support/core.ts";
import { FAILURE, TOO_MANY, authCookieLines, postCreate, postSignIn, signInThroughPage } from "../support/pages.ts";

const PASSWORD = "Passw0rd!";
const UNKNOWN = "An Error Has Occured Of Type: Unknown Error";
// DR-07's limits: sign-in per account and client, creation per client.
const PER_ACCOUNT_AND_CLIENT = 10;
const CREATIONS_PER_CLIENT = 20;
const MARKUP = "<b>x";

let database: Awaited<ReturnType<typeof createMigratedDatabase>>;
const closers: (() => Promise<void>)[] = [];
const written: string[] = [];

beforeAll(async () => {
  database = await createMigratedDatabase("rr_c4_request_validation");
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

function address(local: string): string {
  const email = `rr-c4-wi6-${local}@example.com`;
  written.push(email);
  return email;
}

async function givenAccount(started: ReturnType<typeof application>, email: string) {
  const result = await insertAccount(started.core, account({ email, password: PASSWORD }));
  if (!result.ok) throw new Error(`setup: ${email} was not created (${result.reason})`);
}

/** Every row of the three tables, to compare before and after. */
async function allRows() {
  return {
    accounts: await database.db.selectFrom("accounts").selectAll().orderBy("id").execute(),
    events: await database.db.selectFrom("account_events").selectAll().orderBy("id").execute(),
    profiles: await database.db.selectFrom("profiles").selectAll().orderBy("id").execute(),
  };
}

function expectRefused(response: Response, what: string) {
  expect(response.status, what).toBe(500);
  if (response.headers["content-type"]?.startsWith("text/html")) expect(response.text, what).toContain(UNKNOWN);
  expect(authCookieLines(response), what).toEqual([]);
}

test("[A17] a refused query value or form field on sign-in and creation stores nothing, counts nothing and logs nothing", async () => {
  const started = application();
  const email = address("refused");
  await givenAccount(started, email);
  const before = await allRows();

  // Sign-in: a form field, and a query value with a correct form, at the page address and its .data address.
  for (const path of ["/login", "/login.data"]) {
    expectRefused(await postSignIn(started.app, { path, userName: email, password: `${PASSWORD}${MARKUP}` }), path);
    expectRefused(await postSignIn(started.app, { path, userName: MARKUP, password: PASSWORD }), path);
    expectRefused(
      await postSignIn(started.app, { path, userName: email, password: PASSWORD, query: "?q=a%26%2365%3B" }),
      `${path} query`,
    );
  }
  // Creation: each field, and a query value with a correct form.
  for (const path of ["/Login/CreateUser", "/Login/CreateUser.data"]) {
    const fresh = address(`refused-create${path.length}`);
    for (const fields of [
      { email: `${fresh}${MARKUP}` },
      { email: fresh, password: `${PASSWORD}${MARKUP}` },
      { email: fresh, confirmPassword: `a</x` },
      { email: fresh, question: "a<!x" },
      { email: fresh, answer: "a<?x" },
      { email: fresh, query: `?ReturnURL=${encodeURIComponent(MARKUP)}` },
    ]) {
      expectRefused(await postCreate(started.app, { path, ...fields }), `${path} ${JSON.stringify(fields)}`);
    }
  }
  expect(await allRows()).toEqual(before);
  expect(started.records.filter((record) => record["level"] === 50)).toEqual([]);

  // Nothing was counted: the account still has its whole budget, and the client its creations.
  for (let attempt = 1; attempt <= PER_ACCOUNT_AND_CLIENT; attempt += 1) {
    const failed = await postSignIn(started.app, { userName: email, password: "Wrong-passw0rd" });
    expect([failed.status, failed.text.includes(FAILURE)], `failure ${attempt}`).toEqual([200, true]);
  }
  expect((await postSignIn(started.app, { userName: email, password: PASSWORD })).status).toBe(429);
  // A short password is refused by the password rule after the creation point is taken (A9, A26).
  for (let attempt = 1; attempt <= CREATIONS_PER_CLIENT; attempt += 1) {
    const refused = await postCreate(started.app, { email: address(`budget-${attempt}`), password: "short" });
    expect(refused.status, `creation ${attempt}`).toBe(200);
  }
  const limited = await postCreate(started.app, { email: address("budget-over"), password: "short" });
  expect([limited.status, limited.text.includes(TOO_MANY)]).toEqual([429, true]);
});

test("[A9] [A17] a signed-in visitor's Kerberos post with markup-like text gets the error page, not the unchanged form", async () => {
  const started = application();
  const email = address("kerberos");
  await givenAccount(started, email);
  const cookie = await signInThroughPage(started.app, { userName: email, password: PASSWORD });
  const kerberos = (fields: Record<string, string>, query = "") =>
    request(started.app)
      .post(`/login${query}`)
      .set("Cookie", cookie)
      .type("form")
      .redirects(0)
      .send({ kerberos: "1", ...fields });

  for (const [what, sent] of [
    ["user name", kerberos({ UserName: MARKUP, Password: PASSWORD })],
    ["password", kerberos({ UserName: email, Password: `Wrong${MARKUP}` })],
    ["query", kerberos({ UserName: email, Password: "Wrong-passw0rd" }, "?ReturnUrl=a%3C%2Fx")],
  ] as const) {
    const response = await sent;
    expect(response.status, what).toBe(500);
    expect(response.text, what).toContain(UNKNOWN);
    expect(response.text, what).not.toContain("User Name/Email:");
  }
  // Nothing was counted: the account's whole budget of failures is still there.
  for (let attempt = 1; attempt <= PER_ACCOUNT_AND_CLIENT; attempt += 1) {
    expect((await postSignIn(started.app, { userName: email, password: "Wrong-passw0rd" })).status).toBe(200);
  }
  expect((await postSignIn(started.app, { userName: email, password: PASSWORD })).status).toBe(429);
});

test("[A17] markup-like text in a query value or form field is refused on every page route, and not on static files, /health, /favicon.ico or unknown paths", async () => {
  const started = application();
  const email = address("every-route");
  await givenAccount(started, email);
  const cookie = await signInThroughPage(started.app, { userName: email, password: PASSWORD });
  const send = (method: "get" | "post", path: string, who: string | undefined, query: string, form: object) => {
    let sent = request(started.app)[method](`${path}${query}`).redirects(0);
    if (who !== undefined) sent = sent.set("Cookie", who);
    return method === "post" ? sent.type("form").send(form) : sent;
  };
  // [method, path, signed in only]: every page route, each of the "not available" destinations by GET and by the
  // post the home buttons send.
  const routes: ["get" | "post", string, boolean][] = [
    ["get", "/", false],
    ["post", "/", false],
    ["get", "/login", false],
    ["post", "/login", false],
    ["get", "/Login/CreateUser", false],
    ["post", "/Login/CreateUser", false],
    ["get", "/logout", false],
    ["post", "/logout", false],
    ["get", "/Error", false],
    ...["/Login/ResetPassword", "/viewPositions", "/Authorized/AdminIndex", "/Review/Index", "/cas/login"].flatMap(
      (path): ["get" | "post", string, boolean][] => [
        ["get", path, false],
        ["post", path, false],
      ],
    ),
    ["get", "/Applicant/ViewApplicationsInProgress", true],
  ];
  for (const [method, path, signedInOnly] of routes) {
    for (const who of signedInOnly ? [cookie] : [undefined, cookie]) {
      const what = `${method.toUpperCase()} ${path} ${who === undefined ? "signed out" : "signed in"}`;
      expectRefused(await send(method, path, who, `?q=${encodeURIComponent(MARKUP)}`, {}), `${what}, query`);
      if (method === "post") expectRefused(await send(method, path, who, "", { q: "a&#65;" }), `${what}, form`);
    }
  }
  // The signed-in visitor is still signed in: no refusal signed anybody out.
  expect((await send("get", "/", cookie, "", {})).text).toContain(`Welcome: ${email}`);

  // Not checked: answered as without the markup.
  const unchecked: [string, number][] = [
    ["/form-checks.js", 200],
    ["/favicon.ico", 204],
    ["/assets/rr-c4-no-such-file.js", 404],
    ["/rr-c4-no-such-page", 404],
  ];
  for (const [path, status] of unchecked) {
    const plain = await send("get", path, undefined, "", {});
    const marked = await send("get", path, undefined, `?q=${encodeURIComponent(MARKUP)}`, {});
    expect([marked.status, marked.headers["content-type"]], path).toEqual([status, plain.headers["content-type"]]);
  }
  // /health answers as without the markup: the same status (whatever the relay of this environment does; the mail
  // result is cached between the two polls) and the same JSON body, not the error page.
  const health = await send("get", "/health", undefined, "", {});
  const markedHealth = await send("get", "/health", undefined, `?q=${encodeURIComponent(MARKUP)}`, {});
  expect([200, 503]).toContain(health.status);
  expect(health.headers["content-type"]).toMatch(/^application\/json/);
  expect([markedHealth.status, markedHealth.headers["content-type"], markedHealth.body]).toEqual([
    health.status,
    health.headers["content-type"],
    health.body,
  ]);
  const unknownPost = await send("post", "/rr-c4-no-such-page", undefined, "", { q: MARKUP });
  expect(unknownPost.status).toBe(404);
});

test("[A17] a signed-out request to an applicant page with markup in its query is sent to sign-in", async () => {
  const started = application();
  for (const path of ["/Applicant/ViewApplicationsInProgress", "/Applicant/NoSuchPage", "/APPLICANT/x"]) {
    const query = `?q=${encodeURIComponent(MARKUP)}`;
    const response = await request(started.app).get(`${path}${query}`).redirects(0);
    expect([response.status, response.headers["location"]], path).toEqual([
      302,
      `/login?ReturnUrl=${encodeURIComponent(`${path}${query}`)}`,
    ]);
  }
});

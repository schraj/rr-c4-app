// The creation page and action on the production build (S-01.01.*): what is stored and what is answered (A1, A2),
// one account per address under a race (A3), the typed-name ceiling (A4), the return address (A5), a forged host
// (A6), the sign-in it makes (A8), the attempt limit reached through the page (A9, QR-13), the database failing
// (A25) and the password's length (A26). Tests that span both forms (sign-in and creation) are here too.
import { request as httpRequest } from "node:http";
import type { AddressInfo } from "node:net";
import { networkInterfaces } from "node:os";
import { sql } from "kysely";
import request from "supertest";
import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import type { DatabaseSettings } from "../../server/core/index.ts";
import { insertAccount } from "../../server/core/testing.ts";
import { startTestApp } from "../support/app.ts";
import {
  account,
  createMigratedDatabase,
  expectNoRows,
  lockTable,
  removeAccounts,
  rowsFor,
  timed,
} from "../support/core.ts";
import {
  FAILURE,
  IN_USE,
  MISMATCH,
  NOT_CREATED,
  PASSWORD_RULE,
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
import { insertBeforePages, raising } from "../support/express-stack.ts";
import { startTcpProxy, type TcpProxy } from "../support/tcp-proxy.ts";

const PASSWORD = "Passw0rd!";
// DR-07's limits: sign-in per account and client, creation per client.
const SIGN_IN_PER_ACCOUNT_AND_CLIENT = 10;
const CREATION_PER_CLIENT = 20;
const FORM_BOUND_MS = 6000;
const COOKIE_BOUND_BYTES = 4096;
const MINUTE = 60_000;
const START = new Date("2026-12-04T12:00:00Z").getTime();

let database: Awaited<ReturnType<typeof createMigratedDatabase>>;
const closers: (() => Promise<void>)[] = [];
const written: string[] = [];
const triggers: string[] = [];

beforeAll(async () => {
  database = await createMigratedDatabase("rr_c4_create_account");
});
afterAll(async () => {
  await database.drop();
});
afterEach(async () => {
  vi.useRealTimers();
  // Newest first: a table lock is released before the application that waits on it is closed.
  for (const close of closers.splice(0).reverse()) await close();
  for (const name of triggers.splice(0)) await sql`DROP TRIGGER ${sql.id(name)}`.execute(database.db);
  await removeAccounts(database.db, written.splice(0));
});

function application(options: { db?: DatabaseSettings } = {}) {
  const started = startTestApp({ db: options.db ?? database.settings });
  closers.push(started.close);
  return started;
}

/** An address of this test's own, remembered for clean-up. */
function address(local: string): string {
  const email = `rr-c4-wi5-${local}@example.com`;
  written.push(email);
  return email;
}

async function givenAccount(started: ReturnType<typeof application>, email: string, password = PASSWORD) {
  const result = await insertAccount(started.core, account({ email, password }));
  if (!result.ok) throw new Error(`setup: ${email} was not created (${result.reason})`);
}

async function proxied(): Promise<{ proxy: TcpProxy; db: DatabaseSettings }> {
  const proxy = await startTcpProxy({ host: database.settings.host, port: database.settings.port });
  closers.push(() => proxy.close());
  return { proxy, db: { ...database.settings, host: "127.0.0.1", port: proxy.port } };
}

/** Every row of the three tables, to compare before and after. */
async function allRows() {
  return {
    accounts: await database.db.selectFrom("accounts").selectAll().orderBy("id").execute(),
    events: await database.db.selectFrom("account_events").selectAll().orderBy("id").execute(),
    profiles: await database.db.selectFrom("profiles").selectAll().orderBy("id").execute(),
  };
}

/** A trigger that makes every insert into `table` fail with error 50001. */
async function failInserts(table: "accounts" | "account_events" | "profiles") {
  const name = `rr_c4_wi5_fail_${table}`;
  await sql`CREATE TRIGGER ${sql.id(name)} ON ${sql.table(table)} AFTER INSERT AS THROW 50001, 'injected failure', 1;`.execute(
    database.db,
  );
  triggers.push(name);
}

/** A response's text and headers, as one string to search. */
function everything(response: { text?: string; headers: object }): string {
  return `${response.text ?? ""}\n${JSON.stringify(response.headers)}`;
}

/** Whether a Location is a relative path with exactly one leading "/" (A5). */
function isSingleRooted(location: string | undefined): boolean {
  return location !== undefined && /^\/(?![/\\])/.test(location);
}

test("[A1] [QR-08] no password or answer in clear in the database, the log or any response", async () => {
  const started = application();
  const email = address("secrets");
  const password = "Clear-Text-Password-91!";
  const answer = "Clear-Text-Answer-73";
  const created = await postCreate(started.app, { email, password, answer });
  expect(created.status).toBe(302);
  const cookie = authCookie(created);

  // Every response a visitor gets around the account, except the refused creation forms (the next test's).
  const responses = [
    created,
    await postSignIn(started.app, { userName: email, password: "Wrong-Password-55!" }),
    await postSignIn(started.app, { userName: email, password }),
    await request(started.app).get("/Login/CreateUser").set("Cookie", cookie),
    await request(started.app).get("/").set("Cookie", cookie),
    await request(started.app).get("/login").set("Cookie", cookie),
    await request(started.app).post("/logout").set("Cookie", cookie).redirects(0),
  ];
  for (const response of responses) {
    for (const secret of [password, answer, answer.toUpperCase()]) expect(everything(response)).not.toContain(secret);
  }
  // A refused creation with the same secrets never puts the password back.
  const refused = await postCreate(started.app, { email, password, answer });
  expect(refused.text).toContain(IN_USE);
  expect(everything(refused)).not.toContain(password);

  // Through the page: one account, one create event and one blank profile, stored with hashes only.
  const rows = await rowsFor(database.db, email);
  expect([rows.accounts.length, rows.events.length, rows.profiles.length]).toEqual([1, 1, 1]);
  expect(rows.accounts[0]?.password_hash).toMatch(/^v1:\$argon2id\$/);
  expect(rows.accounts[0]?.security_answer_hash).toMatch(/^v1:\$argon2id\$/);
  const columns = await sql<{ table_name: string; column_name: string }>`
    SELECT TABLE_NAME AS table_name, COLUMN_NAME AS column_name FROM INFORMATION_SCHEMA.COLUMNS
    WHERE DATA_TYPE IN ('varchar', 'nvarchar', 'char', 'nchar', 'text', 'ntext')`.execute(database.db);
  expect(columns.rows.length).toBeGreaterThan(0);
  for (const secret of [password, answer, "Clear-Text"]) {
    for (const { table_name, column_name } of columns.rows) {
      const found = await sql<{ n: number }>`
        SELECT COUNT(*) AS n FROM ${sql.table(table_name)}
        WHERE UPPER(${sql.ref(column_name)}) LIKE ${`%${secret.toUpperCase()}%`}`.execute(database.db);
      expect(found.rows[0]?.n, `${table_name}.${column_name}`).toBe(0);
    }
  }
  // The log, of the whole application, holds neither secret nor the address.
  const logged = JSON.stringify(started.records);
  for (const secret of [password, answer, "Clear-Text", "Wrong-Password", email]) expect(logged).not.toContain(secret);
});

test("[A1] a refused creation shows the typed answer with Cache-Control no-store and never a password", async () => {
  const started = application();
  const existing = address("refused-existing");
  await givenAccount(started, existing);
  const answer = "Typed-Answer-4471";
  const password = "Typed-Secret-0451!";
  const confirmation = "Typed-Confirmation-0452!";
  const refusals: [string, ReturnType<typeof postCreate>, string][] = [
    ["duplicate", postCreate(started.app, { email: existing, password, answer }), IN_USE],
    [
      "password rule",
      postCreate(started.app, { email: address("refused-rule"), password: "Ab1!xyz", answer }),
      PASSWORD_RULE,
    ],
    [
      "mismatch",
      postCreate(started.app, { email: address("refused-mismatch"), password, confirmPassword: confirmation, answer }),
      MISMATCH,
    ],
    [
      "too long",
      postCreate(started.app, { email: address("refused-long"), password, question: "q".repeat(256), answer }),
      NOT_CREATED,
    ],
    ["missing", postCreate(started.app, { email: "", password, answer }), "E-mail is required."],
    ["data", postCreate(started.app, { email: existing, password, answer, path: "/Login/CreateUser.data" }), IN_USE],
  ];
  for (const [what, sent, message] of refusals) {
    const response = await sent;
    expect(response.status, what).toBe(200);
    expect(response.headers["cache-control"], what).toBe("no-store");
    expect(response.text, what).toContain(message);
    expect(response.text, what).toContain(answer);
    expect(everything(response), what).not.toContain(password);
    expect(everything(response), what).not.toContain(confirmation);
    if (what !== "data") expect(response.text, what).toMatch(new RegExp(`<input id="Answer"[^>]*value="${answer}"`));
  }
  // The attempt limit's refusal too (twenty attempts so far would be 6: use up the rest).
  for (let attempt = 0; attempt < CREATION_PER_CLIENT; attempt += 1) {
    await postCreate(started.app, { email: address(`refused-fill-${attempt}`), password: "Ab1!xyz", answer });
  }
  const limited = await postCreate(started.app, { email: address("refused-limited"), password, answer });
  expect(limited.status).toBe(429);
  expect(limited.headers["cache-control"]).toBe("no-store");
  expect(limited.text).toContain(TOO_MANY);
  expect(limited.text).toContain(answer);
  expect(everything(limited)).not.toContain(password);
  // The answer is put back only into the form that refused that post: the page asked for again has none.
  const again = await request(started.app).get("/Login/CreateUser").expect(200);
  expect(again.text).not.toContain(answer);
});

test('[A3] [QR-05] two simultaneous creations of one address on separate connections create one account, and the other is told "not created"', async () => {
  const started = application();
  const email = address("race");
  // A shared lock on the accounts table lets both lookups through, finding nothing, and holds both inserts, as two
  // creations that both counted before either inserted. Released, one insert waits on the other's key and fails on
  // the unique key when the first commits.
  const lock = await lockTable(database.db, "accounts", "shared");
  closers.push(lock.release); // released even when an assertion fails first
  const both = Promise.all([
    postCreate(started.app, { email }),
    postCreate(started.app, { email: email.toUpperCase() }),
  ]);
  await new Promise((resolve) => setTimeout(resolve, 1000));
  await lock.release();
  const responses = await both;
  expect(responses.map((r) => r.status).sort()).toEqual([200, 302]);
  const loser = responses.find((r) => r.status === 200);
  expect(loser?.text).toContain(NOT_CREATED);
  expect(loser?.text).not.toContain(IN_USE);
  expect(authCookieLines(loser!)).toEqual([]);
  const rows = await rowsFor(database.db, email);
  expect([rows.accounts.length, rows.events.length, rows.profiles.length]).toEqual([1, 1, 1]);
});

/** A name's size as the sealed cookie writes it: UTF-8, each character JSON escapes counted as its escape (A4). */
function escapedBytes(name: string): number {
  return Buffer.byteLength(JSON.stringify(name), "utf8") - 2;
}

/** The address padded with as many of `pad` as fit within 2,000 bytes as A4 counts them. */
function longestAccepted(email: string, pad: string): string {
  const room = 2000 - escapedBytes(email);
  return `${email}${pad.repeat(Math.floor(room / escapedBytes(pad)))}`;
}

test("[A4] the longest accepted names, padded with spaces, tabs, vertical tabs or U+3000, sign in at creation, at sign-in and on renewal, each with a Set-Cookie under 4096 bytes", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(START);
  const started = application();
  for (const [what, pad] of [
    ["space", " "],
    ["tab", "\t"],
    ["vertical-tab", "\u000B"],
    ["ideographic-space", "　"],
  ] as const) {
    vi.setSystemTime(START);
    const email = address(`longest-${what}`);
    const typed = longestAccepted(email, pad);
    expect(escapedBytes(typed), what).toBeGreaterThan(2000 - escapedBytes(pad));
    expect(escapedBytes(typed), what).toBeLessThanOrEqual(2000);

    const created = await postCreate(started.app, { email: typed });
    expect(created.status, what).toBe(302);
    const signedIn = await postSignIn(started.app, { userName: typed, password: PASSWORD });
    expect(signedIn.status, what).toBe(302);
    vi.setSystemTime(START + 61 * MINUTE);
    const renewal = await request(started.app).get("/login").set("Cookie", authCookie(signedIn)).expect(200);
    for (const [step, response] of [
      ["creation", created],
      ["sign-in", signedIn],
      ["renewal", renewal],
    ] as const) {
      const lines = authCookieLines(response);
      expect(lines, `${what} ${step}`).toHaveLength(1);
      expect(Buffer.byteLength(lines[0] ?? "", "utf8"), `${what} ${step}`).toBeLessThan(COOKIE_BOUND_BYTES);
    }
    // The renewed cookie still names the account, as typed.
    expect(await welcomeText(started.app, authCookie(renewal)), what).toContain(email);
  }
});

test('[A4] names padded with vertical tabs, under 2,000 bytes raw, are accepted just inside the escaped limit and refused just outside it, at creation (nothing stored, "not created") and at sign-in (the ordinary message)', async () => {
  const started = application();
  const inside = longestAccepted(address("vt-inside"), "\u000B");
  const outsideEmail = address("vt-outside");
  const outside = `${longestAccepted(outsideEmail, "\u000B")}\u000B`;
  expect(Buffer.byteLength(outside, "utf8")).toBeLessThan(2000);
  expect(escapedBytes(inside)).toBeLessThanOrEqual(2000);
  expect(escapedBytes(outside)).toBeGreaterThan(2000);

  const refused = await postCreate(started.app, { email: outside });
  expect(refused.status).toBe(200);
  expect(refused.text).toContain(NOT_CREATED);
  expect(authCookieLines(refused)).toEqual([]);
  await expectNoRows(database.db, outsideEmail);

  expect((await postCreate(started.app, { email: inside })).status).toBe(302);
  expect((await postSignIn(started.app, { userName: inside, password: PASSWORD })).status).toBe(302);
  const signInOutside = await postSignIn(started.app, { userName: `${inside}\u000B`, password: PASSWORD });
  expect(signInOutside.status).toBe(200);
  expect(signInOutside.text).toContain(FAILURE);
  expect(authCookieLines(signInOutside)).toEqual([]);
});

test("[A5] sign-in and creation redirect only to single-rooted local paths", async () => {
  const started = application();
  const own = started.settings.publicBaseUrl.origin;
  const email = address("return");
  await givenAccount(started, email);
  // [the return address, where sign-in goes, where creation goes]
  const cases: [string, string, string][] = [
    ["/Applicant/x?y=1", "/Applicant/x?y=1", "/Applicant/x?y=1"],
    ["Default.aspx", "/Default.aspx", "/Login/Default.aspx"],
    ["../x", "/x", "/x"],
    [`${own}/a?b=c`, "/a?b=c", "/a?b=c"],
    ["/%2F%2Fevil.example", "/%2F%2Fevil.example", "/%2F%2Fevil.example"],
    ["http://evil.example/x", "/", "/"],
    ["//evil.example/x", "/", "/"],
    ["///evil.example/x", "/", "/"],
    ["/\\evil.example/x", "/", "/"],
    ["\\\\evil.example\\x", "/", "/"],
    ["javascript:alert(1)", "/", "/"],
    ["/a\u0000b", "/", "/"],
    ["", "/", "/"],
  ];
  for (const [index, [value, fromSignIn, fromCreation]] of cases.entries()) {
    for (const name of ["ReturnUrl", "ReturnURL"]) {
      const query = `?${name}=${encodeURIComponent(value)}`;
      const signedIn = await postSignIn(started.app, { userName: email, password: PASSWORD, query });
      expect(signedIn.status, `sign-in ${query}`).toBe(302);
      expect(signedIn.headers["location"], `sign-in ${query}`).toBe(fromSignIn);
      expect(isSingleRooted(signedIn.headers["location"]), `sign-in ${query}`).toBe(true);
      if (name === "ReturnUrl") continue; // one creation per case keeps within the creation limit
      const created = await postCreate(started.app, { email: address(`return-${index}`), query });
      expect(created.status, `creation ${query}`).toBe(302);
      expect(created.headers["location"], `creation ${query}`).toBe(fromCreation);
      expect(isSingleRooted(created.headers["location"]), `creation ${query}`).toBe(true);
    }
  }
  // No return address at all: the home page.
  const plain = await postCreate(started.app, { email: address("return-none") });
  expect(plain.headers["location"]).toBe("/");
});

test("[A6] [QR-16] with a forged Host or X-Forwarded-Host, sign-in, creation and sign-out still answer 302 to the expected relative address, and no page or data response contains the forged host", async () => {
  const started = application();
  const forged = "evil.example";
  const email = address("forged-host");
  await givenAccount(started, email);
  const seen: { what: string; text: string }[] = [];
  for (const header of ["Host", "X-Forwarded-Host"]) {
    const set = <T extends { set(name: string, value: string): T }>(sent: T) => sent.set(header, forged);
    const query = `?ReturnUrl=${encodeURIComponent("/Applicant/x")}`;
    const offSite = `?ReturnUrl=${encodeURIComponent(`http://${forged}/x`)}`;

    const signIn = await set(request(started.app).post(`/login${query}`).type("form").redirects(0)).send({
      UserName: email,
      Password: PASSWORD,
    });
    expect([signIn.status, signIn.headers["location"]], `${header} sign-in`).toEqual([302, "/Applicant/x"]);
    const signInOff = await set(request(started.app).post(`/login${offSite}`).type("form").redirects(0)).send({
      UserName: email,
      Password: PASSWORD,
    });
    expect([signInOff.status, signInOff.headers["location"]], `${header} sign-in off-site`).toEqual([302, "/"]);

    const creation = (local: string, q: string) =>
      set(request(started.app).post(`/Login/CreateUser${q}`).type("form").redirects(0)).send({
        Email: address(`forged-${header}-${local}`),
        Password: PASSWORD,
        ConfirmPassword: PASSWORD,
        Question: "Favourite colour?",
        Answer: "Blue",
      });
    const created = await creation("return", query);
    expect([created.status, created.headers["location"]], `${header} creation`).toEqual([302, "/Applicant/x"]);
    const createdOff = await creation("off-site", offSite);
    expect([createdOff.status, createdOff.headers["location"]], `${header} creation off-site`).toEqual([302, "/"]);

    const out = await set(request(started.app).post("/logout").set("Cookie", authCookie(signIn)).redirects(0));
    expect([out.status, out.headers["location"]], `${header} sign-out`).toEqual([302, "/"]);

    const cookie = authCookie(created);
    // The "not available" pages carry the breadcrumb and the footer's mail link too (404, A22).
    const pages: [string, number][] = [
      ["/", 200],
      ["/login", 200],
      ["/Login/CreateUser", 200],
      ["/login.data", 200],
      ["/Login/CreateUser.data", 200],
      ["/viewPositions", 404],
      ["/Applicant/ViewApplicationsInProgress", 404],
      // The error pages: /Error with its link, and a refusal by request validation (A17).
      ["/Error?reason=data", 200],
      ["/login?q=%3Cb%3Ex", 500],
    ];
    for (const [page, status] of pages) {
      for (const signedIn of [undefined, cookie]) {
        // Signed out, an applicant page asks for sign-in (302); its Location is checked like the others.
        const expected = signedIn === undefined && page.startsWith("/Applicant/") ? 302 : status;
        let sent = set(request(started.app).get(page).redirects(0));
        if (signedIn !== undefined) sent = sent.set("Cookie", signedIn);
        const response = await sent;
        expect(response.status, `${header} ${page}`).toBe(expected);
        seen.push({ what: `${header} GET ${page}`, text: everything(response) });
      }
    }
    const refused = await set(request(started.app).post("/Login/CreateUser").type("form")).send({
      Email: email,
      Password: PASSWORD,
      ConfirmPassword: PASSWORD,
      Question: "q",
      Answer: "a",
    });
    expect(refused.text).toContain(IN_USE);
    seen.push({ what: `${header} refused creation`, text: everything(refused) });
    for (const response of [signIn, signInOff, created, createdOff, out]) {
      seen.push({ what: `${header} redirect`, text: everything(response) });
    }
  }
  // An error raised in Express (A35), drawn by the root, and the plain text of a hand-off that fails, here because
  // the clock every load context reads has stopped.
  const raisingError = () => new Error("rr-c4-wi6 raised in Express");
  insertBeforePages(started.app, raising(raisingError));
  const stopped = startTestApp(
    { db: database.settings },
    {
      now() {
        throw new Error("rr-c4-wi6 the clock has stopped");
      },
      elapsed: () => performance.now(),
    },
  );
  closers.push(stopped.close);
  insertBeforePages(stopped.app, raising(raisingError));
  for (const header of ["Host", "X-Forwarded-Host"]) {
    const raised = await request(started.app).get("/login").set(header, forged).redirects(0);
    expect([raised.status, raised.text.includes("<p>ERROR</p>")], `${header} raised`).toEqual([500, true]);
    seen.push({ what: `${header} raised in Express`, text: everything(raised) });
    const plain = await request(stopped.app).get("/login").set(header, forged).redirects(0);
    expect([plain.status, plain.headers["content-type"]], `${header} plain`).toEqual([
      500,
      "text/plain; charset=utf-8",
    ]);
    seen.push({ what: `${header} plain-text 500`, text: everything(plain) });
  }
  for (const { what, text } of seen) expect(text, what).not.toContain(forged);
});

test("[A6] a request whose Host header is not a usable host is answered 400, never 500, on every page and form", async () => {
  const started = application();
  const email = address("host-header");
  await givenAccount(started, email);
  const port = await listen(started.app, "127.0.0.1");
  // Sent raw, so that the header goes out exactly as written.
  const send = (method: "GET" | "POST", path: string, host: string, body = "") =>
    new Promise<number>((resolve, reject) => {
      const sent = httpRequest(
        {
          host: "127.0.0.1",
          port,
          path,
          method,
          headers: {
            Host: host,
            "Content-Type": "application/x-www-form-urlencoded",
            "Content-Length": Buffer.byteLength(body),
          },
        },
        (response) => {
          response.resume();
          resolve(response.statusCode ?? 0);
        },
      );
      sent.on("error", reject);
      sent.end(body);
    });
  const signIn = new URLSearchParams({ UserName: email, Password: PASSWORD }).toString();
  // [method, path, body, status]: every page and form 400; the legacy-address redirect and the built files, which
  // never build the request's URL, as usual.
  const requests: ["GET" | "POST", string, string, number][] = [
    ["GET", "/", "", 400],
    ["GET", "/login", "", 400],
    ["GET", "/Login/CreateUser", "", 400],
    ["GET", "/no-such-page", "", 400],
    ["POST", "/login", signIn, 400],
    ["POST", "/login.data", signIn, 400],
    ["GET", "/login.aspx", "", 301],
    ["GET", "/form-checks.js", "", 200],
  ];
  const tried: string[] = [];
  for (const host of [
    "[fe80::20d:3aff:fe12:2c4b%eth0]:3000",
    "a%b",
    "bad host",
    "x:99999",
    "y:99999@x",
    "[1:2]",
    "999.1.1.1",
  ]) {
    for (const [method, path, body, status] of requests) {
      expect(await send(method, path, host, body), `${host} ${method} ${path}`).toBe(status);
    }
    const create = new URLSearchParams({
      Email: address(`host-${tried.push(host)}`),
      Password: PASSWORD,
      ConfirmPassword: PASSWORD,
      Question: "q",
      Answer: "a",
    }).toString();
    expect(await send("POST", "/Login/CreateUser", host, create), host).toBe(400);
  }
  // Nothing was created, and nothing counted: the same client's usable requests still sign in.
  for (let index = 1; index <= tried.length; index += 1) await expectNoRows(database.db, address(`host-${index}`));
  for (const host of ["[fe80::20d:3aff:fe12:2c4b]:3000", "localhost", "evil.example:8080"]) {
    expect(await send("GET", "/login", host), host).toBe(200);
    expect(await send("POST", "/login", host, signIn), host).toBe(302);
  }
});

test("[A8] [S-01.01.11] creating an account while signed in replaces the sign-in with the new account, for the browser session only", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(START);
  const started = application();
  const first = address("replaced");
  await givenAccount(started, first);
  // A remembered sign-in, more than 60 minutes old, so that any request renewing it would write it again.
  const old = await signInThroughPage(started.app, { userName: first, password: PASSWORD, remember: true });
  vi.setSystemTime(START + 61 * MINUTE);

  const second = address("replacing");
  const created = await postCreate(started.app, { email: second, cookie: old });
  expect(created.status).toBe(302);
  expect(created.headers["location"]).toBe("/");
  // One sign-in cookie: the new account's, not remembered (no expiry), never a renewal of the old one.
  const lines = authCookieLines(created);
  expect(lines).toHaveLength(1);
  const attributes = cookieAttributes(lines[0] ?? "");
  expect(attributes.has("max-age")).toBe(false);
  expect(attributes.has("expires")).toBe(false);
  const header = await welcomeText(started.app, authCookie(created));
  expect(header).toBe(`Welcome: ${second}`);
  expect(header).not.toContain(first);
  // The cookie attributes of a sign-in (A8).
  expect(attributes.has("httponly")).toBe(true);
  expect(attributes.has("secure")).toBe(true);
  expect(attributes.get("samesite")).toBe("Lax");
  expect(attributes.get("path")).toBe("/");
  expect(attributes.has("domain")).toBe(false);
});

const SIGN_IN_SPELLINGS = [
  "/login",
  "/LOGIN",
  "/login/",
  "/login?index",
  "/login/?index",
  "/login.data",
  "/LOGIN.data",
  "/login/.data",
  "/login.data?index",
];
const CREATION_SPELLINGS = [
  "/Login/CreateUser",
  "/login/createuser",
  "/LOGIN/CREATEUSER",
  "/Login/CreateUser/",
  "/Login/CreateUser?index",
  "/Login/CreateUser/?index",
  "/Login/CreateUser.data",
  "/login/createuser.data",
  "/Login/CreateUser/.data",
  "/Login/CreateUser.data?index",
];

/** What a refusal says, in the page's HTML or in its .data form. */
function says(response: { text?: string }, text: string): boolean {
  return (response.text ?? "").includes(text);
}

test("[A9] [QR-12] [QR-13] on the production build, posts to each form's page and .data addresses in every spelling the router accepts (letter case, trailing slash, ?index) share one budget: the last allowed attempt and the first refusal, with its status", async () => {
  const started = application();
  const email = address("spellings");
  await givenAccount(started, email);

  // Sign-in: ten wrong passwords, spread over every spelling, are each answered; the next attempt is refused.
  for (let attempt = 0; attempt < SIGN_IN_PER_ACCOUNT_AND_CLIENT; attempt += 1) {
    const path = SIGN_IN_SPELLINGS[attempt % SIGN_IN_SPELLINGS.length] ?? "/login";
    const failed = await postSignIn(started.app, { userName: email, password: "Wrong-passw0rd", path });
    expect([failed.status, says(failed, FAILURE)], `sign-in ${attempt + 1} ${path}`).toEqual([200, true]);
  }
  for (const path of SIGN_IN_SPELLINGS) {
    const refused = await postSignIn(started.app, { userName: email, password: PASSWORD, path });
    expect([refused.status, says(refused, TOO_MANY)], `sign-in refused ${path}`).toEqual([429, true]);
    expect(authCookieLines(refused), path).toEqual([]);
  }

  // Creation: twenty attempts, spread over every spelling, are each answered; the next attempt is refused.
  for (let attempt = 0; attempt < CREATION_PER_CLIENT; attempt += 1) {
    const path = CREATION_SPELLINGS[attempt % CREATION_SPELLINGS.length] ?? "/Login/CreateUser";
    const answered = await postCreate(started.app, {
      email: address(`spelling-${attempt}`),
      password: "Ab1!xyz",
      path,
    });
    expect([answered.status, says(answered, PASSWORD_RULE)], `creation ${attempt + 1} ${path}`).toEqual([200, true]);
  }
  for (const path of CREATION_SPELLINGS) {
    const refusedEmail = address(`spelling-refused-${CREATION_SPELLINGS.indexOf(path)}`);
    const refused = await postCreate(started.app, { email: refusedEmail, path });
    expect([refused.status, says(refused, TOO_MANY)], `creation refused ${path}`).toEqual([429, true]);
    expect(authCookieLines(refused), path).toEqual([]);
    await expectNoRows(database.db, refusedEmail);
  }
});

/** A non-loopback IPv4 address of this machine, from which a second client can connect. */
function ownIPv4(): string {
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) if (entry.family === "IPv4" && !entry.internal) return entry.address;
  }
  throw new Error("setup: this machine has no IPv4 address other than loopback");
}

/**
 * This machine's own IPv6 addresses outside ::1's /64, from which more clients can connect: a link-local one with
 * its zone index, as Node reports such a peer ("fe80::…%eth0", all a GitHub runner has), and a global one where
 * there is one. Ethernet and Wi-Fi interfaces (en*, eth*) come first: a tunnel's link-local address (utun*) cannot
 * reach the machine's own listener.
 */
function ownIPv6(): string[] {
  const interfaces = Object.entries(networkInterfaces()).sort(
    ([a], [b]) => Number(!/^(en|eth)/.test(a)) - Number(!/^(en|eth)/.test(b)),
  );
  const linkLocal: string[] = [];
  const global: string[] = [];
  for (const [name, entries] of interfaces) {
    for (const entry of entries ?? []) {
      if (entry.family !== "IPv6" || entry.internal) continue;
      if (entry.address.startsWith("fe80:")) linkLocal.push(`${entry.address}%${name}`);
      else global.push(entry.address);
    }
  }
  const chosen = [linkLocal[0], global[0]].filter((address) => address !== undefined);
  if (chosen.length === 0) throw new Error("setup: this machine has no IPv6 address other than loopback");
  return chosen;
}

/**
 * Posts a form from the local address `from` to the listener on `port` at that same address, as a raw client, with
 * forwarding headers that name another client each time; they must not choose the bucket (A6, A9).
 */
function postFrom(from: string, port: number, path: string, fields: Record<string, string>) {
  const body = new URLSearchParams(fields).toString();
  return new Promise<{ status: number; text: string }>((resolve, reject) => {
    const sent = httpRequest(
      {
        host: from,
        localAddress: from,
        port,
        path,
        method: "POST",
        headers: {
          // The Host a browser sends: Node's client would otherwise name the peer address itself, which for a
          // link-local peer carries a zone index that no browser sends (and the application refuses, A6).
          Host: `localhost:${port}`,
          "Content-Type": "application/x-www-form-urlencoded",
          "Content-Length": Buffer.byteLength(body),
          "X-Forwarded-For": `198.51.100.${Math.floor(Math.random() * 250) + 1}`,
          "X-Real-IP": "203.0.113.7",
          Forwarded: "for=192.0.2.60",
        },
      },
      (response) => {
        let text = "";
        response.setEncoding("utf8");
        response.on("data", (chunk: string) => (text += chunk));
        response.on("end", () => resolve({ status: response.statusCode ?? 0, text }));
      },
    );
    sent.on("error", reject);
    sent.end(body);
  });
}

async function listen(app: ReturnType<typeof application>["app"], host: string): Promise<number> {
  const server = app.listen(0, host);
  closers.push(() => new Promise((resolve) => server.close(() => resolve())));
  await new Promise((resolve) => server.once("listening", resolve));
  return (server.address() as AddressInfo).port;
}

test("[A9] [QR-12] [QR-13] both forms from two real peers (IPv4, IPv4-mapped, IPv6 in two /64s), with forged forwarding headers, keep separate buckets", async () => {
  const started = application();
  const email = address("peers");
  await givenAccount(started, email);
  const v4Port = await listen(started.app, "127.0.0.1");
  const dualPort = await listen(started.app, "::");
  // 127.0.0.1 on an IPv4 listener and on a dual-stack one (seen as ::ffff:127.0.0.1) is one client; another IPv4
  // address, seen as IPv4-mapped, is another; ::1 is another, and so is each own IPv6 address in another /64
  // (link-local with its zone index, and global where the machine has one).
  type Peer = { from: string; port: number };
  const peers = {
    ipv4: { from: "127.0.0.1", port: v4Port },
    sameAsMapped: { from: "127.0.0.1", port: dualPort },
    otherMapped: { from: ownIPv4(), port: dualPort },
    loopbackV6: { from: "::1", port: dualPort },
  };
  const otherV6: Peer[] = ownIPv6().map((from) => ({ from, port: dualPort }));
  const signIn = (peer: Peer, password: string) =>
    postFrom(peer.from, peer.port, "/login", { UserName: email, Password: password });
  let made = 0;
  const create = (peer: Peer, password = PASSWORD) => {
    made += 1;
    return postFrom(peer.from, peer.port, "/Login/CreateUser", {
      Email: address(`peers-${made}`),
      Password: password,
      ConfirmPassword: password,
      Question: "q",
      Answer: "a",
    });
  };

  // Each round: a fresh peer uses up its sign-in bucket for the account and its creation bucket; the others keep
  // theirs, whatever the forwarding headers say.
  const rounds: [Peer, Peer[]][] = [
    [peers.ipv4, [peers.otherMapped, peers.loopbackV6]],
    ...otherV6.map((peer): [Peer, Peer[]] => [peer, [peers.loopbackV6]]),
  ];
  for (const [first, others] of rounds) {
    for (let attempt = 0; attempt < SIGN_IN_PER_ACCOUNT_AND_CLIENT; attempt += 1) {
      expect((await signIn(first, "Wrong-passw0rd")).status, `${first.from} sign-in ${attempt + 1}`).toBe(200);
    }
    expect((await signIn(first, PASSWORD)).status, first.from).toBe(429);
    for (let attempt = 0; attempt < CREATION_PER_CLIENT; attempt += 1) {
      expect((await create(first, "Ab1!xyz")).status, `${first.from} creation ${attempt + 1}`).toBe(200);
    }
    const refused = await create(first);
    expect([refused.status, refused.text.includes(TOO_MANY)], first.from).toEqual([429, true]);
    for (const other of others) {
      expect((await signIn(other, PASSWORD)).status, other.from).toBe(302);
      expect((await create(other)).status, other.from).toBe(302);
    }
  }
  // 127.0.0.1 is one client whether it arrives as IPv4 or IPv4-mapped.
  expect((await signIn(peers.sameAsMapped, PASSWORD)).status).toBe(429);
  expect((await create(peers.sameAsMapped)).status).toBe(429);
});

test("[A9] a confirmation mismatch takes no creation point", async () => {
  const started = application();
  // More mismatches and missing fields than the hour's budget: none is counted.
  for (let attempt = 0; attempt < CREATION_PER_CLIENT + 5; attempt += 1) {
    const mismatch = await postCreate(started.app, {
      email: address(`mismatch-${attempt}`),
      password: PASSWORD,
      confirmPassword: `${PASSWORD}x`,
    });
    expect([mismatch.status, says(mismatch, MISMATCH), says(mismatch, TOO_MANY)]).toEqual([200, true, false]);
    const missing = await postCreate(started.app, { email: "   ", password: PASSWORD });
    expect([missing.status, says(missing, TOO_MANY)]).toEqual([200, false]);
  }
  // The whole budget is still there: twenty attempts are answered, and the next is refused.
  for (let attempt = 0; attempt < CREATION_PER_CLIENT; attempt += 1) {
    const answered = await postCreate(started.app, { email: address(`mismatch-then-${attempt}`), password: "Ab1!xyz" });
    expect([answered.status, says(answered, PASSWORD_RULE)], `attempt ${attempt + 1}`).toEqual([200, true]);
  }
  const refused = await postCreate(started.app, { email: address("mismatch-refused") });
  expect([refused.status, says(refused, TOO_MANY)]).toEqual([429, true]);
});

test("[A25] [QR-10] database refused, pool exhausted, or query hanging: sign-in and creation answer within 6 s with their ordinary messages and change nothing", async () => {
  const { proxy, db } = await proxied();
  const started = application({ db });
  const existing = address("down-existing");
  expect((await postCreate(started.app, { email: existing })).status).toBe(302);
  const before = await allRows();

  const expectOrdinary = async (what: string) => {
    const creation = address(`down-${what}`);
    const [signedIn, created] = await Promise.all([
      timed(() => postSignIn(started.app, { userName: existing, password: PASSWORD })),
      timed(() => postCreate(started.app, { email: creation })),
    ]);
    for (const { ms } of [signedIn, created]) expect(ms, what).toBeLessThan(FORM_BOUND_MS);
    expect([signedIn.result.status, says(signedIn.result, FAILURE)], what).toEqual([200, true]);
    expect([created.result.status, says(created.result, NOT_CREATED)], what).toEqual([200, true]);
    for (const { result } of [signedIn, created]) {
      expect(authCookieLines(result), what).toEqual([]);
      expect(result.text, what).toContain(SIGNED_OUT_HEADER);
    }
  };

  // Refused, then hanging (a pooled connection that answers nothing).
  proxy.setMode("refuse");
  await expectOrdinary("refused");
  proxy.setMode("forward");
  expect((await postSignIn(started.app, { userName: existing, password: PASSWORD })).status).toBe(302);
  proxy.setMode("stall");
  await expectOrdinary("hanging");
  proxy.setMode("forward");

  // Pool exhausted: ten sign-ins hold every connection while a lock keeps their queries waiting.
  const lock = await lockTable(database.db, "accounts");
  closers.push(lock.release); // released even when an assertion fails first
  const holders = Array.from({ length: 10 }, (_, i) =>
    timed(() => postSignIn(started.app, { userName: `rr-c4-wi5-holder-${i}@example.com`, password: PASSWORD })),
  );
  await new Promise((resolve) => setTimeout(resolve, 300));
  await expectOrdinary("exhausted");
  for (const { ms } of await Promise.all(holders)) expect(ms).toBeLessThan(FORM_BOUND_MS);
  await lock.release();

  expect(await allRows()).toEqual(before);
});

test('[A25] a refused insert that is not a duplicate shows "not created"', async () => {
  const started = application();
  await failInserts("accounts");
  const email = address("refused-insert");
  const refused = await postCreate(started.app, { email });
  expect(refused.status).toBe(200);
  expect(refused.text).toContain(NOT_CREATED);
  expect(refused.text).not.toContain(IN_USE);
  expect(authCookieLines(refused)).toEqual([]);
  await expectNoRows(database.db, email);
});

test('[A25] a stall after the first insert of the creation transaction answers "not created" within 6 s, stores nothing, and the pool serves the next request once the database answers', async () => {
  const started = application();
  const email = address("stalled-insert");
  // The account insert goes through; the event insert waits on the lock past the deadline.
  const lock = await lockTable(database.db, "account_events");
  closers.push(lock.release); // released even when an assertion fails first
  const { result, ms } = await timed(() => postCreate(started.app, { email }));
  expect(ms).toBeLessThan(FORM_BOUND_MS);
  expect(result.status).toBe(200);
  expect(result.text).toContain(NOT_CREATED);
  expect(authCookieLines(result)).toEqual([]);
  await lock.release();
  // The closed connection's transaction was rolled back: nothing of it remains.
  await expectNoRows(database.db, email);
  // The pool hands out a working connection again: the same address is created and signs in through the pages.
  expect((await postCreate(started.app, { email })).status).toBe(302);
  expect((await postSignIn(started.app, { userName: email, password: PASSWORD })).status).toBe(302);
});

test("[A26] a 100,000-character password creates an account and signs in through both pages", async () => {
  const started = application();
  const email = address("long-password");
  const password = `${"Long-password-".repeat(7143)}!`.slice(0, 100_000);
  expect(password).toHaveLength(100_000);
  const created = await postCreate(started.app, { email, password });
  expect(created.status).toBe(302);
  expect(await welcomeText(started.app, authCookie(created))).toBe(`Welcome: ${email}`);
  const signedIn = await postSignIn(started.app, { userName: email, password });
  expect(signedIn.status).toBe(302);
  const shorter = await postSignIn(started.app, { userName: email, password: password.slice(0, 99_999) });
  expect([shorter.status, says(shorter, FAILURE)]).toEqual([200, true]);
});

test("[S-01.01.05] [A3] an e-mail without @, or typed with spaces after it, creates an account that signs in with the address alone and is not sent to sign in from applicant pages", async () => {
  const started = application();
  const withoutAt = address("no-at").replace("@", "-at-");
  written.push(withoutAt);
  const trimmed = address("trailing");
  for (const [typed, stored] of [
    [withoutAt, withoutAt],
    [`${trimmed}   `, trimmed],
  ] as const) {
    const created = await postCreate(started.app, { email: typed });
    expect(created.status, typed).toBe(302);
    const rows = await rowsFor(database.db, stored);
    expect(
      rows.accounts.map((a) => a.email),
      typed,
    ).toEqual([stored]);
    for (const cookie of [
      authCookie(created),
      await signInThroughPage(started.app, { userName: stored, password: PASSWORD }),
    ]) {
      // The applicant guard lets the visitor through (the page itself is not built: not found).
      const page = await request(started.app)
        .get("/Applicant/ViewApplicationsInProgress")
        .set("Cookie", cookie)
        .redirects(0);
      expect(page.status, typed).not.toBe(302);
      expect(page.headers["location"], typed).toBeUndefined();
    }
  }
});

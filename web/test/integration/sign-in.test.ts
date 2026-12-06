// The sign-in page and action on the production build (S-01.02.*): the server's own checks (A21), the attempt
// limits reached through the page (A9, A33, QR-12), the client's address (A6, A9), the database being down (A25),
// what is written (A2) and what is answered (A1, A21), the applicant guard (A22) and the Kerberos post (S-09.01.01).
import { request as httpRequest } from "node:http";
import type { AddressInfo } from "node:net";
import { networkInterfaces } from "node:os";
import request from "supertest";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import type { DatabaseSettings } from "../../server/core/index.ts";
import { insertAccount } from "../../server/core/testing.ts";
import { startTestApp } from "../support/app.ts";
import { account, createMigratedDatabase, expectNoRows, removeAccounts, timed } from "../support/core.ts";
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
  postCreate,
  postSignIn,
  signInThroughPage,
  welcomeText,
} from "../support/pages.ts";
import { startTcpProxy, type TcpProxy } from "../support/tcp-proxy.ts";

const PASSWORD = "Passw0rd!";
// DR-07's sign-in limit per account and client.
const PER_ACCOUNT_AND_CLIENT = 10;
const FORM_BOUND_MS = 6000;

let database: Awaited<ReturnType<typeof createMigratedDatabase>>;
const closers: (() => Promise<void>)[] = [];
const written: string[] = [];

beforeAll(async () => {
  database = await createMigratedDatabase("rr_c4_sign_in");
});
afterAll(async () => {
  await database.drop();
});
afterEach(async () => {
  for (const close of closers.splice(0)) await close();
  await removeAccounts(database.db, written.splice(0));
});

function application(options: { testRoutesEnabled?: boolean; db?: DatabaseSettings } = {}) {
  const started = startTestApp({ db: options.db ?? database.settings, testRoutesEnabled: options.testRoutesEnabled });
  closers.push(started.close);
  return started;
}

async function givenAccount(started: ReturnType<typeof application>, email: string, password = PASSWORD) {
  written.push(email);
  const result = await insertAccount(started.core, account({ email, password }));
  if (!result.ok) throw new Error(`setup: ${email} was not created (${result.reason})`);
  return email;
}

function address(local: string): string {
  return `rr-c4-wi4-${local}@example.com`;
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

test("[A21] a direct post with an empty field is refused by the server", async () => {
  const started = application();
  const email = await givenAccount(started, address("direct-empty"));
  const cases: [string, string, string[]][] = [
    ["", "Typed-passw0rd!", ["UserNameRequired"]],
    [email, "", ["PasswordRequired"]],
    [email, "     ", ["PasswordRequired"]],
    ["   ", "", ["UserNameRequired", "PasswordRequired"]],
  ];
  for (let round = 0; round < 3; round += 1) {
    for (const [userName, password, shown] of cases) {
      const label = JSON.stringify([userName, password]);
      const refused = await postSignIn(started.app, { userName, password });
      expect(refused.status, label).toBe(200);
      expect(authCookieLines(refused), label).toEqual([]);
      expect(refused.text, label).not.toContain(FAILURE);
      for (const marker of ["UserNameRequired", "PasswordRequired"]) {
        const tag = new RegExp(`<span id="${marker}"[^>]*>`).exec(refused.text)?.[0] ?? "";
        expect(tag.includes("data-shown"), `${label} ${marker}`).toBe(shown.includes(marker));
      }
      // The password is emptied and the user name kept as typed.
      expect(refused.text, label).toMatch(/<input id="Password"(?![^>]*value=)[^>]*type="password"/);
    }
  }
  // Refused before core: nothing was counted, so the right pair still signs in.
  await postSignIn(started.app, { userName: email, password: PASSWORD }).expect(302);

  // The creation form: each required field, and the confirmation's "*" whenever it is blank (legacy runs every
  // validator on a post), though a blank confirmation alone is not refused.
  const created = address("direct-empty-create");
  written.push(created);
  const markers = [
    "EmailRequired",
    "PasswordRequired",
    "ConfirmPasswordRequired",
    "QuestionRequired",
    "AnswerRequired",
  ];
  const creations: [Parameters<typeof postCreate>[1], string[]][] = [
    [{ email: "" }, ["EmailRequired"]],
    [{ email: "   " }, ["EmailRequired"]],
    [{ email: created, password: "", confirmPassword: "" }, ["PasswordRequired", "ConfirmPasswordRequired"]],
    [{ email: created, password: "     ", confirmPassword: "     " }, ["PasswordRequired", "ConfirmPasswordRequired"]],
    [{ email: created, question: " " }, ["QuestionRequired"]],
    [{ email: created, answer: "" }, ["AnswerRequired"]],
    [{ email: "", password: "", confirmPassword: "", question: "", answer: "" }, markers],
  ];
  // Three rounds: more refusals than the hour's creation budget.
  for (let round = 0; round < 3; round += 1) {
    for (const [form, shown] of creations) {
      const label = JSON.stringify(form);
      const refused = await postCreate(started.app, form);
      expect(refused.status, label).toBe(200);
      expect(authCookieLines(refused), label).toEqual([]);
      for (const message of [NOT_CREATED, IN_USE, PASSWORD_RULE, TOO_MANY])
        expect(refused.text, label).not.toContain(message);
      for (const marker of markers) {
        const tag = new RegExp(`<span id="${marker}"[^>]*>`).exec(refused.text)?.[0] ?? "";
        expect(tag.includes("data-shown"), `${label} ${marker}`).toBe(shown.includes(marker));
      }
      // Both password fields are emptied.
      for (const id of ["Password", "ConfirmPassword"]) {
        expect(refused.text, `${label} ${id}`).toMatch(
          new RegExp(`<input id="${id}"(?![^>]*value=)[^>]*type="password"`),
        );
      }
    }
  }
  await expectNoRows(database.db, created);
  // A blank confirmation alone is not refused by the server (legacy's CreateUser.aspx.cs:30 omits it).
  const blankConfirmation = await postCreate(started.app, { email: created, confirmPassword: "  " });
  expect(blankConfirmation.status).toBe(302);
  expect(await welcomeText(started.app, authCookie(blankConfirmation))).toBe(`Welcome: ${created}`);
});

test("[A21] no response carries a typed password", async () => {
  const started = application();
  const email = await givenAccount(started, address("no-echo"));
  const typed = "Typed-Secret-0451!";
  const responses = [
    await postSignIn(started.app, { userName: email, password: typed }),
    await postSignIn(started.app, { userName: "", password: typed }),
    await postSignIn(started.app, { userName: address("unknown-no-echo"), password: typed, remember: true }),
    await postSignIn(started.app, { userName: email, password: typed, path: "/login.data" }),
    await postSignIn(started.app, { userName: email, password: typed, query: "?ReturnUrl=%2fApplicant%2fx" }),
  ];
  for (let attempt = 0; attempt < PER_ACCOUNT_AND_CLIENT; attempt += 1) {
    responses.push(await postSignIn(started.app, { userName: email, password: typed }));
  }
  // The last of these is the attempt limit's refusal (429).
  expect(responses.at(-1)?.status).toBe(429);
  for (const response of responses) {
    expect(response.text).not.toContain(typed);
    expect(response.text).not.toContain(encodeURIComponent(typed));
    expect(JSON.stringify(response.headers)).not.toContain(typed);
  }
  // A success answers with a redirect, which carries no password either.
  const other = await givenAccount(started, address("no-echo-success"), typed);
  const success = await postSignIn(started.app, { userName: other, password: typed });
  expect(success.status).toBe(302);
  expect(JSON.stringify(success.headers)).not.toContain(typed);
  expect(success.text ?? "").not.toContain(typed);

  // The creation page: its refusals, its .data answers, the attempt limit's refusal and a success.
  const confirmation = "Typed-Confirm-0452!";
  const fresh = (local: string) => {
    const created = address(`no-echo-${local}`);
    written.push(created);
    return created;
  };
  const creations = [
    await postCreate(started.app, { email: other, password: typed }),
    await postCreate(started.app, { email: fresh("rule"), password: "Ab1!xyz" }),
    await postCreate(started.app, { email: fresh("mismatch"), password: typed, confirmPassword: confirmation }),
    await postCreate(started.app, { email: "", password: typed, confirmPassword: confirmation }),
    await postCreate(started.app, { email: other, password: typed, path: "/Login/CreateUser.data" }),
    await postCreate(started.app, {
      email: fresh("data-mismatch"),
      password: typed,
      confirmPassword: confirmation,
      path: "/Login/CreateUser.data",
    }),
  ];
  expect(creations[0]?.text).toContain(IN_USE);
  expect(creations[2]?.text).toContain(MISMATCH);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    creations.push(
      await postCreate(started.app, { email: fresh(`fill-${attempt}`), password: `${typed}-${attempt}`.slice(0, 7) }),
    );
  }
  const limited = await postCreate(started.app, { email: fresh("limited"), password: typed });
  expect(limited.status).toBe(429);
  creations.push(limited);
  const createdSuccess = await postCreate(application().app, { email: fresh("created"), password: typed });
  expect(createdSuccess.status).toBe(302);
  creations.push(createdSuccess);
  for (const response of creations) {
    for (const secret of [typed, confirmation]) {
      expect(response.text ?? "").not.toContain(secret);
      expect(response.text ?? "").not.toContain(encodeURIComponent(secret));
      expect(JSON.stringify(response.headers)).not.toContain(secret);
    }
  }
});

test("[A1] hashing under load leaves other requests answering", async () => {
  const started = application();
  const server = started.app.listen(0, "127.0.0.1");
  closers.push(() => new Promise((resolve) => server.close(() => resolve())));
  await new Promise((resolve) => server.once("listening", resolve));
  const target = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  // Forty wrong sign-ins at once, each hashed (unknown names are checked against the dummy hash, A1).
  let finished = 0;
  let firstFinished: () => void = () => undefined;
  const hashingUnderWay = new Promise<void>((resolve) => (firstFinished = resolve));
  const load = Array.from({ length: 40 }, (_, index) =>
    request(target)
      .post("/login")
      .type("form")
      .send({ UserName: address(`load-${index}`), Password: "Wrong-passw0rd" })
      .then((response) => {
        finished += 1;
        firstFinished();
        return response.status;
      }),
  );
  // /health is polled from the moment the forty are sent until all have answered, as its pollers would: every
  // answer within the second, and at least three answers, so the burst is long enough to be measured.
  const polls: number[] = [];
  const polling = (async () => {
    while (finished < 40) {
      const { result: polled, ms: polledMs } = await timed(() => request(target).get("/health"));
      expect([200, 503]).toContain(polled.status);
      polls.push(polledMs);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  })();
  // Once the first has been hashed, the others are being hashed: a page and /health, asked for now, answer meanwhile
  // (a /health answer, 200 or 503, within the second its pollers allow, section 11).
  await hashingUnderWay;
  let finishedWhenAnswered = 0;
  const [{ result: page, ms }, { result: health, ms: healthMs }] = await Promise.all([
    timed(() => request(target).get("/login")).then((answer) => {
      finishedWhenAnswered = finished;
      return answer;
    }),
    timed(() => request(target).get("/health")),
  ]);
  expect(page.status).toBe(200);
  expect(ms).toBeLessThan(1000);
  expect([200, 503]).toContain(health.status);
  expect(healthMs).toBeLessThan(1000);
  expect(finishedWhenAnswered).toBeLessThan(40);
  expect(await Promise.all(load)).toEqual(Array.from({ length: 40 }, () => 200));
  await polling;
  expect(polls.length).toBeGreaterThanOrEqual(3);
  expect(Math.max(...polls)).toBeLessThan(1000);
});

test("[A9] [A33] on the production build, a block reached through the page is cleared by the test route's reset, and the next page attempt passes", async () => {
  const started = application({ testRoutesEnabled: true });
  const email = await givenAccount(started, address("reset"));
  for (let attempt = 1; attempt <= PER_ACCOUNT_AND_CLIENT; attempt += 1) {
    const failed = await postSignIn(started.app, { userName: email, password: `Wrong-passw0rd-${attempt}` });
    expect(failed.status, `attempt ${attempt}`).toBe(200);
    expect(failed.text, `attempt ${attempt}`).toContain(FAILURE);
  }
  const refused = await postSignIn(started.app, { userName: email, password: PASSWORD });
  expect(refused.status).toBe(429);
  expect(refused.text).toContain(TOO_MANY);
  expect(authCookieLines(refused)).toEqual([]);

  await request(started.app).post("/__test/limits/reset").expect(204);
  const passed = await postSignIn(started.app, { userName: email, password: PASSWORD });
  expect(passed.status).toBe(302);
  expect(await welcomeText(started.app, authCookie(passed))).toBe(`Welcome: ${email}`);
});

/** A non-loopback IPv4 address of this machine, from which a second client can connect. */
function otherIPv4(): string {
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) if (entry.family === "IPv4" && !entry.internal) return entry.address;
  }
  throw new Error("setup: this machine has no IPv4 address other than loopback");
}

/** Posts the sign-in form to a listener at this address and port, from the same address, as a raw client. */
function postFrom(from: string, port: number, fields: Record<string, string>): Promise<number> {
  const body = new URLSearchParams(fields).toString();
  return new Promise((resolve, reject) => {
    const sent = httpRequest(
      {
        host: from,
        localAddress: from,
        port,
        path: "/login",
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": Buffer.byteLength(body) },
      },
      (response) => {
        response.resume();
        resolve(response.statusCode ?? 0);
      },
    );
    sent.on("error", reject);
    sent.end(body);
  });
}

test("[A9] [QR-12] IPv4 clients of an application listening on :: fall in separate buckets", async () => {
  const started = application();
  const email = await givenAccount(started, address("dual-stack"));
  const server = started.app.listen(0, "::");
  closers.push(() => new Promise((resolve) => server.close(() => resolve())));
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  const second = otherIPv4();

  // The first client, 127.0.0.1 (reported as ::ffff:127.0.0.1), uses up its bucket for the account.
  for (let attempt = 0; attempt < PER_ACCOUNT_AND_CLIENT; attempt += 1) {
    expect(await postFrom("127.0.0.1", port, { UserName: email, Password: "Wrong-passw0rd" })).toBe(200);
  }
  expect(await postFrom("127.0.0.1", port, { UserName: email, Password: PASSWORD })).toBe(429);
  // The second IPv4 client has a bucket of its own.
  expect(await postFrom(second, port, { UserName: email, Password: PASSWORD })).toBe(302);
});

test("[A6] X-Forwarded-For does not change the client's limiter key", async () => {
  const started = application();
  const email = await givenAccount(started, address("forwarded"));
  for (let attempt = 0; attempt < PER_ACCOUNT_AND_CLIENT; attempt += 1) {
    const failed = await request(started.app)
      .post("/login")
      .type("form")
      .set("X-Forwarded-For", `198.51.100.${attempt + 1}`)
      .send({ UserName: email, Password: "Wrong-passw0rd" });
    expect(failed.status).toBe(200);
  }
  const refused = await request(started.app)
    .post("/login")
    .type("form")
    .set("X-Forwarded-For", "203.0.113.99, 198.51.100.200")
    .send({ UserName: email, Password: PASSWORD });
  expect(refused.status).toBe(429);
  expect(refused.text).toContain(TOO_MANY);
});

test("[A25] [QR-10] [S-01.02.04] with the database unreachable, the sign-in page answers within 6 s with the ordinary failure message and signs nobody in", async () => {
  const { proxy, db } = await proxied();
  const started = application({ db });
  const email = await givenAccount(started, address("down"));
  for (const mode of ["refuse", "stall"] as const) {
    proxy.setMode(mode);
    const { result, ms } = await timed(() => postSignIn(started.app, { userName: email, password: PASSWORD }));
    expect(ms, mode).toBeLessThan(FORM_BOUND_MS);
    expect(result.status, mode).toBe(200);
    expect(result.text, mode).toContain(FAILURE);
    expect(authCookieLines(result), mode).toEqual([]);
    expect(result.text, mode).toContain(SIGNED_OUT_HEADER);
    proxy.setMode("forward");
  }
});

test("[A25] a signed-in visitor keeps the frame while the database is down", async () => {
  const { proxy, db } = await proxied();
  const started = application({ db });
  const email = await givenAccount(started, address("frame-down"));
  const cookie = await signInThroughPage(started.app, { userName: email, password: PASSWORD });
  proxy.setMode("refuse");
  // The frame (header, breadcrumb, footer) reads only the sign-in cookie and configuration, never the database.
  for (const [path, status] of [
    ["/", 200],
    ["/login", 200],
    ["/Applicant/ViewApplicationsInProgress", 404],
  ] as const) {
    const page = await request(started.app).get(path).set("Cookie", cookie);
    expect(page.status, path).toBe(status);
    expect(page.text, path).toContain(`Welcome: ${email}`);
    expect(page.text, path).toContain(">Logout<");
    expect(page.text, path).toContain('aria-label="Breadcrumb"');
    expect(page.text, path).toContain("CAESDO Recruitments Version: ");
    expect(page.text, path).toContain(">Questions or Comments?<");
  }
});

test("[A2] [QR-07] signing in and out writes no event", async () => {
  const started = application();
  const email = await givenAccount(started, address("no-write"));
  const before = await allRows();
  await postSignIn(started.app, { userName: email, password: "Wrong-passw0rd" }).expect(200);
  await postSignIn(started.app, { userName: address("unknown-no-write"), password: PASSWORD }).expect(200);
  const cookie = await signInThroughPage(started.app, { userName: email, password: PASSWORD, remember: true });
  await request(started.app).post("/logout").set("Cookie", cookie).redirects(0).expect(302);
  expect(await allRows()).toEqual(before);
});

test("[A27] [S-01.02.08] an account made inactive in the database still signs in through the sign-in page", async () => {
  const started = application();
  const email = await givenAccount(started, address("inactive"));
  await database.db.updateTable("accounts").set({ is_active: false }).where("email", "=", email).execute();
  const row = await database.db
    .selectFrom("accounts")
    .select("is_active")
    .where("email", "=", email)
    .executeTakeFirst();
  expect(row?.is_active).toBe(false);
  const cookie = await signInThroughPage(started.app, { userName: email, password: PASSWORD });
  expect(await welcomeText(started.app, cookie)).toBe(`Welcome: ${email}`);
});

test("[A33] [QR-06] an account created through core directly at A17's and A3's boundaries signs in through the sign-in page", async () => {
  const started = application();
  // A3: an e-mail of exactly 128 characters. A17: "<" before a digit or a space, and "&" not before "#", are
  // accepted; core takes them in the e-mail and the password alike.
  const local = "rr-c4-wi4-a<1&b< c";
  const domain = "@example.com";
  const email = `${local}${"x".repeat(128 - local.length - domain.length)}${domain}`;
  expect(email).toHaveLength(128);
  const password = "Pa<1 &b!x";
  await givenAccount(started, email, password);
  const signedIn = await postSignIn(started.app, { userName: `  ${email.toUpperCase()}  `, password: ` ${password} ` });
  expect(signedIn.status).toBe(302);
  expect(await welcomeText(started.app, authCookie(signedIn))).toContain(
    email.toUpperCase().replaceAll("&", "&amp;").replaceAll("<", "&lt;"),
  );
});

test("[A4] a typed name over 2,000 bytes is refused with the ordinary message", async () => {
  const started = application();
  const email = await givenAccount(started, address("ceiling"));
  // Spaces count one byte each; the name itself fits well inside the ceiling.
  const within = await postSignIn(started.app, {
    userName: `${email}${" ".repeat(2000 - email.length)}`,
    password: PASSWORD,
  });
  expect(within.status).toBe(302);
  const over = await postSignIn(started.app, {
    userName: `${email}${" ".repeat(2001 - email.length)}`,
    password: PASSWORD,
  });
  expect(over.status).toBe(200);
  expect(over.text).toContain(FAILURE);
  expect(authCookieLines(over)).toEqual([]);
});

test("[A22] signed out, any applicant path in any case leads to sign-in with path and query kept", async () => {
  const started = application();
  const cases = [
    "/Applicant/ViewApplicationsInProgress",
    "/applicant/viewapplicationsinprogress?x=1&y=%2F",
    "/APPLICANT/NoSuchPage",
    "/Applicant/deeper/still/Page?ApplicationID=11",
    "/Applicant/",
  ];
  for (const path of cases) {
    const response = await request(started.app).get(path).redirects(0);
    expect(response.status, path).toBe(302);
    expect(response.headers["location"], path).toBe(`/login?ReturnUrl=${encodeURIComponent(path)}`);
  }
  // A legacy address first loses its .aspx (A36), then asks for sign-in.
  const legacy = await request(started.app).get("/Applicant/ViewApplicationsInProgress.aspx?x=1").redirects(0);
  expect(legacy.status).toBe(301);
  const guarded = await request(started.app)
    .get(legacy.headers["location"] as string)
    .redirects(0);
  expect(guarded.headers["location"]).toBe(
    `/login?ReturnUrl=${encodeURIComponent("/Applicant/ViewApplicationsInProgress?x=1")}`,
  );
  // The sign-in page it leads to hides the staff sign-in line.
  const page = await request(started.app)
    .get(guarded.headers["location"] as string)
    .expect(200);
  expect(page.text).not.toContain("If you have a Kerberos ID, click here to login.");
});

test("[A9] a signed-in visitor's Kerberos post with the budget used up returns the form unchanged and counts nothing", async () => {
  const started = application();
  const email = await givenAccount(started, address("kerberos"));
  const cookie = await signInThroughPage(started.app, { userName: email, password: PASSWORD });
  const kerberos = (fields: Record<string, string>) =>
    request(started.app)
      .post("/login")
      .set("Cookie", cookie)
      .type("form")
      .redirects(0)
      .send({ kerberos: "1", ...fields });

  // Nine failures, then Kerberos posts, even with a wrong password, take nothing from the account's budget.
  for (let attempt = 1; attempt < PER_ACCOUNT_AND_CLIENT; attempt += 1) {
    await postSignIn(started.app, { userName: email, password: "Wrong-passw0rd" }).expect(200);
  }
  const form = await request(started.app).get("/login").set("Cookie", cookie).expect(200);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const unchanged = await kerberos({ UserName: email, Password: "Wrong-passw0rd" });
    expect(unchanged.status).toBe(200);
    expect(unchanged.text).not.toContain(FAILURE);
    expect(unchanged.text).not.toContain(TOO_MANY);
    expect(authCookieLines(unchanged)).toEqual([]);
    const strip = (html: string) =>
      html.replace(/nonce[-=]"?[A-Za-z0-9+/=]+"?/g, "nonce").replace(/<script[\s\S]*$/, "");
    expect(strip(unchanged.text)).toBe(strip(form.text));
  }
  // The tenth failure is still allowed; the eleventh attempt is refused.
  const tenth = await postSignIn(started.app, { userName: email, password: "Wrong-passw0rd" });
  expect(tenth.status).toBe(200);
  expect(tenth.text).toContain(FAILURE);
  expect((await postSignIn(started.app, { userName: email, password: PASSWORD })).status).toBe(429);

  // With the budget used up, the Kerberos post still returns the form unchanged.
  const usedUp = await kerberos({ UserName: email, Password: PASSWORD });
  expect(usedUp.status).toBe(200);
  expect(usedUp.text).not.toContain(TOO_MANY);
  expect(await welcomeText(started.app, cookie)).toBe(`Welcome: ${email}`);
});

// The test-only setup routes (A12, QR-15, DR-09) on the production build: off unless the setting is exactly
// "true", and, when on, working on the one core instance the application built at start-up (A33).
import request from "supertest";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import { readSettings } from "../../server/config.ts";
import type { Core } from "../../server/core/index.ts";
import { startTestApp } from "../support/app.ts";
import { client, createMigratedDatabase, removeAccounts, rowsFor, signIn } from "../support/core.ts";

let database: Awaited<ReturnType<typeof createMigratedDatabase>>;
const closers: (() => Promise<void>)[] = [];
const written: string[] = [];
const PASSWORD = "Passw0rd!";
const ROUTES = ["/__test/accounts", "/__test/limits/reset"];
const UNKNOWN = "/__no-such-page";
const METHODS = ["get", "post", "put", "patch", "delete", "options", "head"] as const;
// DR-07's sign-in limit per account and client.
const SIGN_IN_PER_ACCOUNT_AND_CLIENT = 10;

beforeAll(async () => {
  database = await createMigratedDatabase("rr_c4_test_routes");
});
afterAll(async () => {
  await database.drop();
});
afterEach(async () => {
  for (const close of closers.splice(0)) await close();
  await removeAccounts(database.db, written.splice(0));
});

/** The application as server/index.ts builds it, with TEST_ROUTES_ENABLED as given (undefined: unset). */
function application(setting: string | undefined) {
  const env: Record<string, string | undefined> = { ...process.env, TEST_ROUTES_ENABLED: setting };
  if (setting === undefined) delete env["TEST_ROUTES_ENABLED"];
  const settings = readSettings(env);
  const started = startTestApp({ testRoutesEnabled: settings.testRoutesEnabled, db: database.settings });
  closers.push(started.close);
  return started;
}

function address(local: string): string {
  const email = `rr-c4-wi2-${local}@example.com`;
  written.push(email);
  return email;
}

/** A body with the nonce, which differs between any two responses, and the requested path taken out. */
function comparable(text: string, path: string): string {
  return text.replace(/nonce[-=]"?[A-Za-z0-9+/=]+"?/g, "nonce").replaceAll(path, "<path>");
}

/** Signs in wrongly through core until the per-account-and-client bucket refuses. */
async function blockThroughCore(core: Core, email: string, from: string): Promise<void> {
  for (let i = 0; i < SIGN_IN_PER_ACCOUNT_AND_CLIENT; i++) {
    const result = await core.attemptSignIn(signIn(email, "wrong!"), client(from));
    expect(result).toEqual({ ok: false, reason: "invalid" });
  }
  expect(await core.attemptSignIn(signIn(email, PASSWORD), client(from))).toEqual({ ok: false, reason: "limited" });
}

async function createThroughRoute(app: Parameters<typeof request>[0], email: string): Promise<void> {
  await request(app)
    .post("/__test/accounts")
    .send({ email, password: PASSWORD, question: "Q?", answer: "A" })
    .expect(201);
}

test("[A12] [QR-15] with the setting unset, false or malformed, posts to both test routes get 404 and change no account or counter", async () => {
  // A blocked account, made through a core with the routes on, so that a reset getting through would show.
  const email = address("off");
  const setup = application("true");
  await createThroughRoute(setup.app, email);

  for (const setting of [undefined, "", "false", "TRUE", "True", "1", "yes", " true", "true "]) {
    const { app, core } = application(setting);
    const label = JSON.stringify(setting ?? "unset");
    await blockThroughCore(core, email, "192.0.2.30");
    const other = `rr-c4-wi2-never-${Math.random().toString(36).slice(2, 8)}@example.com`;

    for (const route of ROUTES) {
      for (const method of METHODS) {
        // HEAD carries no body.
        const body = method === "head" ? undefined : { email: other, password: PASSWORD, question: "Q?", answer: "A" };
        const unknown = await request(app)[method](UNKNOWN).send(body);
        const answer = await request(app)[method](route).send(body);
        const where = `${label} ${method.toUpperCase()} ${route}`;
        // React Router answers OPTIONS on any unknown path with 405; every other method gets the not-found page.
        expect(answer.status, where).toBe(method === "options" ? 405 : 404);
        expect(answer.status, where).toBe(unknown.status);
        expect(answer.headers["content-type"], where).toBe(unknown.headers["content-type"]);
        expect(comparable(answer.text ?? "", route), where).toBe(comparable(unknown.text ?? "", UNKNOWN));
      }
    }
    if (setting === undefined) {
      // The ordinary not-found page, as React Router draws it for an unknown path.
      const page = await request(app).post("/__test/accounts").send({});
      expect(page.headers["content-type"]).toContain("text/html");
      expect(page.headers["content-security-policy"]).toBeDefined();
    }
    // Nothing was created, and the counter was not cleared.
    expect((await rowsFor(database.db, other)).accounts).toEqual([]);
    expect(await core.attemptSignIn(signIn(email, PASSWORD), client("192.0.2.30")), label).toEqual({
      ok: false,
      reason: "limited",
    });
  }
});

test("[A12] with the setting true, both test routes work", async () => {
  const { app, core } = application("true");

  // Creation: the page's rules, stored as the page stores them, signing in through core.
  const email = address("on");
  await createThroughRoute(app, email);
  const rows = await rowsFor(database.db, email);
  expect(rows.accounts).toHaveLength(1);
  expect(rows.events).toHaveLength(1);
  expect(rows.profiles).toHaveLength(1);
  expect(await core.attemptSignIn(signIn(email, PASSWORD), client("192.0.2.40"))).toMatchObject({ ok: true });

  // A success answers with nothing a spec could read.
  const second = await request(app)
    .post("/__test/accounts")
    .send({ email: address("on-2"), password: PASSWORD, question: "Q?", answer: "A" })
    .expect(201);
  expect(second.text).toBe("");

  // Refusals: the rules' reason code, with a 4xx status.
  const refusals: [Record<string, unknown> | string, number, Record<string, unknown>][] = [
    [{ email, password: PASSWORD, question: "Q?", answer: "A" }, 409, { reason: "duplicate" }],
    [{ email: email.toUpperCase(), password: PASSWORD, question: "Q?", answer: "A" }, 409, { reason: "duplicate" }],
    [{ email: address("rule"), password: "password", question: "Q?", answer: "A" }, 422, { reason: "password-rule" }],
    [{ email: address("markup"), password: "<b>x1!", question: "Q?", answer: "A" }, 422, { reason: "markup" }],
    [
      { email: address("missing"), password: PASSWORD, question: "  ", answer: "" },
      422,
      { reason: "missing", missing: ["question", "answer"] },
    ],
    [
      { email: address("too-long"), password: PASSWORD, question: "Q".repeat(300), answer: "A" },
      422,
      { reason: "not-created" },
    ],
    [{ email: address("shape"), password: PASSWORD, question: "Q?" }, 400, { reason: "malformed" }],
    [{ email: address("type"), password: 12345678, question: "Q?", answer: "A" }, 400, { reason: "malformed" }],
    ['{"email": ', 400, { reason: "malformed" }],
  ];
  for (const [body, status, reason] of refusals) {
    const sent = request(app).post("/__test/accounts").set("Content-Type", "application/json");
    const answer = await sent.send(typeof body === "string" ? body : JSON.stringify(body));
    expect(answer.status, JSON.stringify(body)).toBe(status);
    expect(answer.body, JSON.stringify(body)).toEqual(reason);
  }
  for (const local of ["rule", "markup", "missing", "too-long", "shape", "type"]) {
    expect((await rowsFor(database.db, `rr-c4-wi2-${local}@example.com`)).accounts, local).toEqual([]);
  }

  // Below the attempt limiter: more creations from one client than the page allows in an hour (20).
  for (let i = 0; i < 21; i++) await createThroughRoute(app, address(`many-${i}`));

  // The reset route clears every counter.
  const blocked = address("reset");
  await createThroughRoute(app, blocked);
  await blockThroughCore(core, blocked, "192.0.2.41");
  const reset = await request(app).post("/__test/limits/reset").expect(204);
  expect(reset.text).toBe("");
  expect(await core.attemptSignIn(signIn(blocked, PASSWORD), client("192.0.2.41"))).toMatchObject({ ok: true });

  // Only POST: another method on a test route is an unknown path.
  await request(app).get("/__test/accounts").expect(404);
  await request(app).get("/__test/limits/reset").expect(404);
});

test("[A12] [A33] the test routes use the one core built at start-up: a block reached through core is cleared by the reset route", async () => {
  const { app, core } = application("true");
  const email = address("one-core");
  await createThroughRoute(app, email);
  await blockThroughCore(core, email, "192.0.2.50");

  // A second application has a core of its own: its reset leaves the first one's counters alone.
  const other = application("true");
  await request(other.app).post("/__test/limits/reset").expect(204);
  expect(await core.attemptSignIn(signIn(email, PASSWORD), client("192.0.2.50"))).toEqual({
    ok: false,
    reason: "limited",
  });

  // The application's own reset route clears the block its core holds.
  await request(app).post("/__test/limits/reset").expect(204);
  expect(await core.attemptSignIn(signIn(email, PASSWORD), client("192.0.2.50"))).toMatchObject({ ok: true });
});

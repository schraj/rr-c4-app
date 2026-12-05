// The account rules through core's own handle, against a real database (A1-A4, A19, A26-A28, A33).
import { sql } from "kysely";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import type { Clock } from "../../server/core/index.ts";
import { messages } from "../../server/messages.ts";
import {
  account,
  client,
  createMigratedDatabase,
  expectNoRows,
  lockTable,
  openTestCore,
  removeAccounts,
  rowsFor,
  signIn,
  type TestCore,
} from "../support/core.ts";

let database: Awaited<ReturnType<typeof createMigratedDatabase>>;
let testCore: TestCore;
const written: string[] = [];
const here = client("192.0.2.10");

beforeAll(async () => {
  database = await createMigratedDatabase("rr_c4_core_accounts");
});
afterAll(async () => {
  await database.drop();
});
afterEach(async () => {
  await testCore?.close();
  await removeAccounts(database.db, written.splice(0));
});

function open(clock?: Clock) {
  testCore = openTestCore(database.settings, clock);
  return testCore.core;
}

/** An address of this test's own, remembered for clean-up. */
function address(local: string): string {
  const email = `rr-c4-wi1-${local}@example.com`;
  written.push(email);
  return email;
}

test("[A1] [QR-08] no password or answer in clear in the database or core's log, after creation and failed and successful sign-ins", async () => {
  const core = open();
  const email = address("secrets");
  const password = "Clear-Text-Password-91!";
  const answer = "Clear-Text-Answer-73";
  expect((await core.createApplicantAccount(account({ email, password, answer }), here)).ok).toBe(true);
  expect(await core.attemptSignIn(signIn(email, "Wrong-Password-55!"), here)).toEqual({ ok: false, reason: "invalid" });
  expect((await core.attemptSignIn(signIn(email, password), here)).ok).toBe(true);
  // A refused creation of the same address, with the same secrets.
  expect(await core.createApplicantAccount(account({ email, password, answer }), here)).toEqual({
    ok: false,
    reason: "duplicate",
  });

  // Every text column of every table, in any letter case.
  const columns = await sql<{ table_name: string; column_name: string }>`
    SELECT TABLE_NAME AS table_name, COLUMN_NAME AS column_name FROM INFORMATION_SCHEMA.COLUMNS
    WHERE DATA_TYPE IN ('varchar', 'nvarchar', 'char', 'nchar', 'text', 'ntext')`.execute(database.db);
  expect(columns.rows.length).toBeGreaterThan(0);
  for (const secret of [password, answer, answer.toUpperCase(), "Clear-Text"]) {
    for (const { table_name, column_name } of columns.rows) {
      const found = await sql<{ n: number }>`
        SELECT COUNT(*) AS n FROM ${sql.table(table_name)}
        WHERE UPPER(${sql.ref(column_name)}) LIKE ${`%${secret.toUpperCase()}%`}`.execute(database.db);
      expect(found.rows[0]?.n, `${table_name}.${column_name}`).toBe(0);
    }
  }
  const stored = (await rowsFor(database.db, email)).accounts[0];
  expect(stored?.password_hash).toMatch(/^v1:\$argon2id\$/);
  expect(stored?.security_answer_hash).toMatch(/^v1:\$argon2id\$/);
  expect(JSON.stringify(testCore.records)).not.toMatch(/Clear-Text|Wrong-Password/i);
});

test("[A2] [QR-07] a created account has one create event, a blank profile and is active", async () => {
  const core = open();
  const email = address("created");
  const result = await core.createApplicantAccount(account({ email, question: "  First pet?\t" }), here);
  expect(result).toEqual({ ok: true, accountId: expect.any(Number), typedEmail: email });
  const rows = await rowsFor(database.db, email);
  expect(rows.accounts).toEqual([
    expect.objectContaining({
      id: result.ok && result.accountId,
      email,
      is_active: true,
      security_question: "First pet?",
    }),
  ]);
  expect(rows.events).toEqual([expect.objectContaining({ kind: "create" })]);
  expect(rows.profiles).toEqual([
    expect.objectContaining({ first_name: "", last_name: "", address1: "", city: "", state: "" }),
  ]);
});

test("[A2] [QR-07] signing in writes no event", async () => {
  const core = open();
  const email = address("no-event");
  await core.createApplicantAccount(account({ email }), here);
  const before = await rowsFor(database.db, email);
  expect((await core.attemptSignIn(signIn(email, "Passw0rd!"), here)).ok).toBe(true);
  expect(await core.attemptSignIn(signIn(email, "Passw0rd?"), here)).toEqual({ ok: false, reason: "invalid" });
  expect(await rowsFor(database.db, email)).toEqual(before);
  const total = async (table: "accounts" | "account_events" | "profiles") =>
    (
      await database.db
        .selectFrom(table)
        .select((eb) => eb.fn.countAll<number>().as("n"))
        .executeTakeFirst()
    )?.n;
  const counts = [await total("accounts"), await total("account_events"), await total("profiles")];
  await core.attemptSignIn(signIn(email, "Passw0rd!"), here);
  await core.attemptSignIn(signIn("rr-c4-wi1-nobody@example.com", "Passw0rd!"), here);
  expect([await total("accounts"), await total("account_events"), await total("profiles")]).toEqual(counts);
});

test("[A19] [A2] created_at and the create event's time come from the injected clock", async () => {
  const fixed = new Date("2031-02-03T04:05:06.000Z");
  const core = open({ now: () => fixed, elapsed: () => performance.now() });
  const email = address("clock");
  expect((await core.createApplicantAccount(account({ email }), here)).ok).toBe(true);
  const rows = await rowsFor(database.db, email);
  expect(rows.accounts[0]?.created_at).toEqual(fixed);
  expect(rows.events[0]?.at).toEqual(fixed);
});

test("[A3] creation, sign-in and the limiter treat padded and case-varied spellings of one address as one", async () => {
  const core = open();
  const email = address("Mixed.Case");
  expect((await core.createApplicantAccount(account({ email: `　 ${email}\t` }), here)).ok).toBe(true);
  // Stored trimmed, with its letter case kept.
  expect((await rowsFor(database.db, email)).accounts.map((a) => a.email)).toEqual([email]);
  // Creation: another spelling is the same address.
  for (const spelling of [email.toUpperCase(), ` ${email.toLowerCase()} `, `\u0085${email}`]) {
    expect(await core.createApplicantAccount(account({ email: spelling }), here)).toEqual({
      ok: false,
      reason: "duplicate",
    });
  }
  // Sign-in: every spelling finds it.
  for (const spelling of [email.toUpperCase(), `  ${email.toLowerCase()} `]) {
    expect(await core.attemptSignIn(signIn(spelling, "Passw0rd!"), here)).toMatchObject({
      ok: true,
      typedName: spelling,
    });
  }
  // The limiter: failures under ten spellings fill one per-account-and-client bucket.
  const spellings = [email, email.toUpperCase(), email.toLowerCase(), ` ${email}`, `${email} `];
  for (let i = 0; i < 10; i++) {
    expect(await core.attemptSignIn(signIn(spellings[i % spellings.length] ?? email, "wrong!"), here)).toEqual({
      ok: false,
      reason: "invalid",
    });
  }
  expect(await core.attemptSignIn(signIn(email.toLowerCase(), "Passw0rd!"), here)).toEqual({
    ok: false,
    reason: "limited",
  });
});

test("[A3] the migrated database refuses a second address differing only in case", async () => {
  const email = address("unique");
  const row = (e: string) => ({
    email: e,
    password_hash: "v1:x",
    security_question: "q",
    security_answer_hash: "v1:y",
    is_active: true,
    created_at: new Date("2030-01-01T00:00:00Z"),
  });
  await database.db.insertInto("accounts").values(row(email)).execute();
  await expect(database.db.insertInto("accounts").values(row(email.toUpperCase())).execute()).rejects.toMatchObject({
    number: 2627,
  });
  // Trailing spaces collide too, as SQL Server compares them; the trim makes leading spaces collide as well.
  await expect(
    database.db
      .insertInto("accounts")
      .values(row(`${email}  `))
      .execute(),
  ).rejects.toMatchObject({
    number: 2627,
  });
  expect((await rowsFor(database.db, email)).accounts).toHaveLength(1);
});

test("[A3] [QR-05] two simultaneous creations of one address on separate connections create one account, and the other is told not-created", async () => {
  const core = open();
  const email = address("race");
  // A shared lock on the accounts table lets both lookups through, finding nothing, and holds both inserts, as two
  // creations that both counted before either inserted. Released, one insert waits on the other's key and fails on
  // the unique key when the first commits.
  const lock = await lockTable(database.db, "accounts", "shared");
  const results = Promise.all([
    core.createApplicantAccount(account({ email }), client("192.0.2.11")),
    core.createApplicantAccount(account({ email: email.toUpperCase() }), client("192.0.2.12")),
  ]);
  await new Promise((resolve) => setTimeout(resolve, 1000));
  await lock.release();
  const outcomes = await results;
  expect(outcomes.filter((r) => r.ok)).toHaveLength(1);
  expect(outcomes.filter((r) => !r.ok)).toEqual([{ ok: false, reason: "not-created" }]);
  expect(messages.createAccount["not-created"]).toBe("Your account was not created. Please try again.");
  const rows = await rowsFor(database.db, email);
  expect([rows.accounts.length, rows.events.length, rows.profiles.length]).toEqual([1, 1, 1]);
});

test("[A4] core refuses a typed name over the ceiling: at sign-in as invalid, at creation as not-created, storing nothing", async () => {
  const core = open();
  const email = address("ceiling");
  // Padded to exactly 2,000 bytes: accepted at creation and at sign-in.
  const atCeiling = email + " ".repeat(2000 - email.length);
  expect((await core.createApplicantAccount(account({ email: atCeiling }), here)).ok).toBe(true);
  expect(await core.attemptSignIn(signIn(atCeiling, "Passw0rd!"), here)).toMatchObject({
    ok: true,
    typedName: atCeiling,
  });
  // One byte more, or a vertical tab (six bytes as written) in place of a space: refused, as a wrong password.
  for (const over of [`${atCeiling} `, `${email}\u000B${" ".repeat(2000 - email.length - 1)}`]) {
    expect(await core.attemptSignIn(signIn(over, "Passw0rd!"), here)).toEqual({ ok: false, reason: "invalid" });
  }
  const other = address("ceiling-over");
  expect(await core.createApplicantAccount(account({ email: other + " ".repeat(2001 - other.length) }), here)).toEqual({
    ok: false,
    reason: "not-created",
  });
  await expectNoRows(database.db, other);
});

test("[A26] a 100,000-character password creates an account and signs in through core", async () => {
  const core = open();
  const email = address("long-password");
  const password = `${"Long-password-".repeat(7143)}!`.slice(0, 100_000);
  expect(password).toHaveLength(100_000);
  expect((await core.createApplicantAccount(account({ email, password }), here)).ok).toBe(true);
  expect((await core.attemptSignIn(signIn(email, password), here)).ok).toBe(true);
  expect(await core.attemptSignIn(signIn(email, password.slice(0, 99_999)), here)).toEqual({
    ok: false,
    reason: "invalid",
  });
});

test("[A27] an account made inactive in the database still signs in through core", async () => {
  const core = open();
  const email = address("inactive");
  await core.createApplicantAccount(account({ email }), here);
  await database.db.updateTable("accounts").set({ is_active: false }).where("email", "=", email).execute();
  expect((await rowsFor(database.db, email)).accounts[0]?.is_active).toBe(false);
  expect(await core.attemptSignIn(signIn(email, "Passw0rd!"), here)).toMatchObject({ ok: true });
});

test("[A28] spaces around the password are ignored at creation and at sign-in", async () => {
  const core = open();
  const email = address("padded-password");
  expect((await core.createApplicantAccount(account({ email, password: "  Passw0rd!\t" }), here)).ok).toBe(true);
  for (const typed of ["Passw0rd!", "　Passw0rd! ", "  Passw0rd!\t"]) {
    expect(await core.attemptSignIn(signIn(email, typed), here)).toMatchObject({ ok: true });
  }
  // Inner white space is part of the password.
  expect(await core.attemptSignIn(signIn(email, "Pass w0rd!"), here)).toEqual({ ok: false, reason: "invalid" });
});

test("[A33] [QR-06] an account created through core directly at A17's and A3's boundaries signs in through core", async () => {
  const core = open();
  // Just inside request validation ("<" before a digit or a space, "&" not before "#", "<" at the end), and an
  // e-mail of exactly 128 characters after trimming, padded around.
  const local = "rr-c4-wi1-a<1&b< c";
  const email = `${local}${"x".repeat(128 - local.length - "@example.com".length)}@example.com`;
  expect(email).toHaveLength(128);
  written.push(email);
  const typed = `\t ${email}  `;
  const fields = { email: typed, password: "p<1 &amp; w0rd<", question: "Q < 2 & 3?", answer: "a&b<" };
  expect((await core.createApplicantAccount(account(fields), here)).ok).toBe(true);
  expect(await core.attemptSignIn(signIn(typed, fields.password), here)).toMatchObject({ ok: true, typedName: typed });
  expect(await core.attemptSignIn(signIn(email, fields.password), here)).toMatchObject({ ok: true });
  // One character more is refused, and nothing is stored.
  const longer = `y${email}`;
  expect(await core.createApplicantAccount(account({ ...fields, email: longer }), here)).toEqual({
    ok: false,
    reason: "not-created",
  });
  await expectNoRows(database.db, longer);
});

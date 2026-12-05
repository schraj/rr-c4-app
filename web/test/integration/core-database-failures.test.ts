// How core behaves when the database refuses, stalls, answers slowly or refuses an insert (A2, A11, A25, QR-10).
// The database is made to misbehave through a TCP proxy, table locks and triggers in a database of this file's
// own; no container is stopped or paused.
import { sql } from "kysely";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import type { Core } from "../../server/core/index.ts";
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
  timed,
  type TestCore,
} from "../support/core.ts";
import { startTcpProxy, type TcpProxy } from "../support/tcp-proxy.ts";

const FORM_BOUND_MS = 6000;

let database: Awaited<ReturnType<typeof createMigratedDatabase>>;
let testCore: TestCore;
let proxy: TcpProxy | undefined;
const written: string[] = [];
const triggers: string[] = [];
const here = client("203.0.113.10");

beforeAll(async () => {
  database = await createMigratedDatabase("rr_c4_core_db_failures");
});
afterAll(async () => {
  await database.drop();
});
afterEach(async () => {
  await testCore?.close();
  await proxy?.close();
  proxy = undefined;
  for (const name of triggers.splice(0)) await sql`DROP TRIGGER ${sql.id(name)}`.execute(database.db);
  await removeAccounts(database.db, written.splice(0));
});

function address(local: string): string {
  const email = `rr-c4-wi1-${local}@example.com`;
  written.push(email);
  return email;
}

function open(): Core {
  testCore = openTestCore(database.settings);
  return testCore.core;
}

/** Core reaching the database through a proxy the test controls. */
async function openThroughProxy(): Promise<Core> {
  proxy = await startTcpProxy({ host: database.settings.host, port: database.settings.port });
  testCore = openTestCore({ ...database.settings, host: "127.0.0.1", port: proxy.port });
  return testCore.core;
}

/** A trigger that makes every insert into `table` fail with error 50001 and a message holding `marker`. */
async function failInserts(table: "accounts" | "account_events" | "profiles", marker = "injected failure") {
  const name = `rr_c4_fail_${table}`;
  await sql`CREATE TRIGGER ${sql.id(name)} ON ${sql.table(table)} AFTER INSERT AS THROW 50001, ${sql.lit(marker)}, 1;`.execute(
    database.db,
  );
  triggers.push(name);
}

const notCreatedText = "Your account was not created. Please try again.";
const signInFailedText = "Your login attempt was not successful. Please try again.";

test("[A25] [QR-10] database refused, pool exhausted, or query hanging: attemptSignIn and createApplicantAccount answer within 6 s and change nothing", async () => {
  // Refused: nothing listens behind the proxy's connections.
  let core = await openThroughProxy();
  const existing = address("down-existing");
  expect((await core.createApplicantAccount(account({ email: existing }), here)).ok).toBe(true);
  proxy?.setMode("refuse");
  const refusedEmail = address("down-refused");
  const refused = await Promise.all([
    timed(() => core.attemptSignIn(signIn(existing, "Passw0rd!"), here)),
    timed(() => core.createApplicantAccount(account({ email: refusedEmail }), here)),
  ]);
  expect(refused.map((r) => r.result)).toEqual([
    { ok: false, reason: "unavailable" },
    { ok: false, reason: "unavailable" },
  ]);
  for (const { ms } of refused) expect(ms).toBeLessThan(FORM_BOUND_MS);
  await testCore.close();
  await proxy?.close();

  // Hanging: the connection is open, the database answers nothing.
  core = await openThroughProxy();
  expect((await core.attemptSignIn(signIn(existing, "Passw0rd!"), here)).ok).toBe(true); // a pooled connection
  proxy?.setMode("stall");
  const hangingEmail = address("down-hanging");
  const hanging = await Promise.all([
    timed(() => core.attemptSignIn(signIn(existing, "Passw0rd!"), here)),
    timed(() => core.createApplicantAccount(account({ email: hangingEmail }), here)),
  ]);
  expect(hanging.map((r) => r.result)).toEqual([
    { ok: false, reason: "unavailable" },
    { ok: false, reason: "unavailable" },
  ]);
  for (const { ms } of hanging) expect(ms).toBeLessThan(FORM_BOUND_MS);
  await testCore.close();
  await proxy?.close();
  proxy = undefined;

  // Pool exhausted: ten operations hold every connection while a lock keeps their queries waiting.
  core = open();
  const lock = await lockTable(database.db, "accounts");
  const holders = Array.from({ length: 10 }, (_, i) =>
    timed(() =>
      core.attemptSignIn(signIn(`rr-c4-wi1-holder-${i}@example.com`, "Passw0rd!"), client(`203.0.113.${20 + i}`)),
    ),
  );
  await new Promise((resolve) => setTimeout(resolve, 300));
  const exhaustedEmail = address("down-exhausted");
  const exhausted = await Promise.all([
    timed(() => core.attemptSignIn(signIn(existing, "Passw0rd!"), here)),
    timed(() => core.createApplicantAccount(account({ email: exhaustedEmail }), here)),
  ]);
  expect(exhausted.map((r) => r.result)).toEqual([
    { ok: false, reason: "unavailable" },
    { ok: false, reason: "unavailable" },
  ]);
  for (const { ms } of [...exhausted, ...(await Promise.all(holders))]) expect(ms).toBeLessThan(FORM_BOUND_MS);
  await lock.release();

  // What a user is shown, and that nothing was stored or changed.
  expect([messages.signIn.unavailable, messages.createAccount.unavailable]).toEqual([signInFailedText, notCreatedText]);
  for (const email of [refusedEmail, hangingEmail, exhaustedEmail]) await expectNoRows(database.db, email);
  const rows = await rowsFor(database.db, existing);
  expect([rows.accounts.length, rows.events.length, rows.profiles.length]).toEqual([1, 1, 1]);
});

test("[A25] a slow acquisition followed by a slow query still answers within 6 s", async () => {
  const email = address("slow-both");
  expect((await open().createApplicantAccount(account({ email }), here)).ok).toBe(true);
  await testCore.close();

  // Every packet of a new connection's handshake arrives late, then the query waits on a lock.
  const core = await openThroughProxy();
  if (proxy) proxy.delayMs = 100;
  const lock = await lockTable(database.db, "accounts");
  const releaseLater = new Promise((resolve) => setTimeout(resolve, 2500)).then(() => lock.release());
  const { result, ms } = await timed(() => core.attemptSignIn(signIn(email, "Passw0rd!"), here));
  await releaseLater;
  expect(ms).toBeGreaterThan(2500);
  expect(ms).toBeLessThan(FORM_BOUND_MS);
  expect(result).toMatchObject({ ok: true });
});

test("[A25] a query that takes 2 s still signs in and still creates", async () => {
  const core = open();
  const email = address("slow-query");
  const created = await (async () => {
    const lock = await lockTable(database.db, "accounts");
    setTimeout(() => void lock.release(), 2000);
    return timed(() => core.createApplicantAccount(account({ email }), here));
  })();
  expect(created.result).toMatchObject({ ok: true });
  expect(created.ms).toBeGreaterThan(1900);

  const lock = await lockTable(database.db, "accounts");
  setTimeout(() => void lock.release(), 2000);
  const signedIn = await timed(() => core.attemptSignIn(signIn(email, "Passw0rd!"), here));
  expect(signedIn.result).toMatchObject({ ok: true });
  expect(signedIn.ms).toBeGreaterThan(1900);
});

test("[A25] a stall after the first insert of the creation transaction answers not-created within 6 s, stores nothing, and the pool serves the next request once the database answers", async () => {
  const core = open();
  const email = address("stalled-insert");
  // The account insert goes through; the event insert waits on the lock past the deadline.
  const lock = await lockTable(database.db, "account_events");
  const { result, ms } = await timed(() => core.createApplicantAccount(account({ email }), here));
  expect(result).toEqual({ ok: false, reason: "not-created" });
  expect(messages.createAccount[result.ok ? "not-created" : result.reason]).toBe(notCreatedText);
  expect(ms).toBeLessThan(FORM_BOUND_MS);
  await lock.release();
  // The closed connection's transaction was rolled back: nothing of it remains.
  await expectNoRows(database.db, email);
  // The pool hands out a working connection again.
  expect(await core.createApplicantAccount(account({ email }), here)).toMatchObject({ ok: true });
  expect(await core.attemptSignIn(signIn(email, "Passw0rd!"), here)).toMatchObject({ ok: true });
});

test("[A25] a refused insert that is not a duplicate gives not-created", async () => {
  const core = open();
  await failInserts("accounts");
  const email = address("refused-insert");
  expect(await core.createApplicantAccount(account({ email }), here)).toEqual({ ok: false, reason: "not-created" });
  await expectNoRows(database.db, email);
});

/** Runs `during` while the accounts table cannot be read: the database answers, and refuses the lookup (error 208). */
async function withAccountsHidden(during: () => Promise<void>) {
  await sql`EXEC sp_rename 'dbo.accounts', 'accounts_hidden'`.execute(database.db);
  try {
    await during();
  } finally {
    await sql`EXEC sp_rename 'dbo.accounts_hidden', 'accounts'`.execute(database.db);
  }
}

test("[A25] a database refusal of the sign-in lookup that is not an outage fails the sign-in as a wrong password does, as legacy's provider does", async () => {
  const core = open();
  const email = address("refused-lookup-sign-in");
  expect((await core.createApplicantAccount(account({ email }), here)).ok).toBe(true);
  await withAccountsHidden(async () => {
    expect(await core.attemptSignIn(signIn(email, "Passw0rd!"), here)).toEqual({ ok: false, reason: "invalid" });
  });
  expect(testCore.records).toContainEqual(
    expect.objectContaining({ operation: "sign-in", outcome: "invalid", errorNumber: 208 }),
  );
  expect(JSON.stringify(testCore.records)).not.toContain(email);
});

test("[A25] a database refusal of the duplicate lookup that is not an outage gives not-created, as legacy's one procedure does", async () => {
  const core = open();
  const email = address("refused-lookup-create");
  await withAccountsHidden(async () => {
    expect(await core.createApplicantAccount(account({ email }), here)).toEqual({ ok: false, reason: "not-created" });
  });
  expect(testCore.records).toContainEqual(
    expect.objectContaining({ operation: "create-account", outcome: "not-created", errorNumber: 208 }),
  );
  await expectNoRows(database.db, email);
});

test("[A11] [A25] a database failure is logged by its error number, never its message", async () => {
  const core = open();
  const marker = "rr-c4-marker-in-the-message";
  await failInserts("profiles", marker);
  const email = address("logged-failure");
  expect(await core.createApplicantAccount(account({ email }), here)).toEqual({ ok: false, reason: "not-created" });
  expect(testCore.records).toContainEqual(
    expect.objectContaining({ operation: "create-account", outcome: "not-created", errorNumber: 50001 }),
  );
  const logged = JSON.stringify(testCore.records);
  expect(logged).not.toContain(marker);
  expect(logged).not.toContain(email);
});

test("[A2] [QR-10] a failure after the account insert leaves no rows", async () => {
  const core = open();
  await failInserts("account_events");
  const email = address("fail-after-account");
  expect(await core.createApplicantAccount(account({ email }), here)).toEqual({ ok: false, reason: "not-created" });
  await expectNoRows(database.db, email);
});

test("[A2] [QR-10] a failure after the event insert leaves no rows", async () => {
  const core = open();
  await failInserts("profiles");
  const email = address("fail-after-event");
  expect(await core.createApplicantAccount(account({ email }), here)).toEqual({ ok: false, reason: "not-created" });
  await expectNoRows(database.db, email);
  // No event was left behind for any account.
  expect(
    await database.db
      .selectFrom("account_events")
      .select("id")
      .where("account_id", "not in", database.db.selectFrom("accounts").select("id"))
      .execute(),
  ).toEqual([]);
});

test("checkDatabase answers whether the database answers, within its deadline", async () => {
  const core = await openThroughProxy();
  expect(await core.checkDatabase()).toBe(true);
  proxy?.setMode("stall");
  const stalled = await timed(() => core.checkDatabase(1000));
  expect(stalled.result).toBe(false);
  expect(stalled.ms).toBeLessThan(1500);
  proxy?.setMode("refuse");
  expect(await core.checkDatabase()).toBe(false);
  proxy?.setMode("forward");
  expect(await core.checkDatabase()).toBe(true);
});

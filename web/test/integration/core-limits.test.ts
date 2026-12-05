// The attempt limits inside core's operations (A9, A33, QR-12, QR-13), at the real numbers of policy.ts. The
// limiter's windows are moved with Vitest's fake timers, which the clock passed to core follows (A19).
import * as argon2 from "argon2";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import type { ClientAddress, Core } from "../../server/core/index.ts";
import { startTcpProxy, type TcpProxy } from "../support/tcp-proxy.ts";
import {
  account,
  client,
  createMigratedDatabase,
  openTestCore,
  removeAccounts,
  signIn,
  type TestCore,
} from "../support/core.ts";

// verify is wrapped in a spy, to count the attempts that reach the password check.
vi.mock(import("argon2"), async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, verify: vi.fn(original.verify) };
});
const passwordChecks = () => vi.mocked(argon2.verify).mock.calls.length;

let database: Awaited<ReturnType<typeof createMigratedDatabase>>;
let testCore: TestCore;
let proxy: TcpProxy | undefined;
const written: string[] = [];
const PASSWORD = "Passw0rd!";

// DR-07's numbers, written here rather than read from policy.ts, so that a change to the policy fails these tests.
const SIGN_IN_PER_ACCOUNT_AND_CLIENT = 10;
const SIGN_IN_PER_ACCOUNT = 50;
const SIGN_IN_PER_CLIENT = 100;
const SIGN_IN_BLOCK_SECONDS = 15 * 60;
const CREATION_PER_CLIENT = 20;
const CREATION_WINDOW_SECONDS = 60 * 60;

beforeAll(async () => {
  database = await createMigratedDatabase("rr_c4_core_limits");
});
afterAll(async () => {
  await database.drop();
});
beforeEach(() => {
  // Only Date is faked: the database driver and the pool keep their real timers.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.mocked(argon2.verify).mockClear();
});
afterEach(async () => {
  vi.useRealTimers();
  await testCore?.close();
  await proxy?.close();
  proxy = undefined;
  await removeAccounts(database.db, written.splice(0));
});

function open(): Core {
  testCore = openTestCore(database.settings);
  return testCore.core;
}

async function created(core: Core, local: string): Promise<string> {
  const email = `rr-c4-wi1-${local}@example.com`;
  written.push(email);
  const result = await core.createApplicantAccount(account({ email, password: PASSWORD }), client("198.51.100.250"));
  if (!result.ok) throw new Error(`setup: the account was not created (${result.reason})`);
  return email;
}

/** `count` attempts, one after another; the reasons they got. */
async function attempts(
  core: Core,
  count: number,
  name: (i: number) => string,
  from: (i: number) => ClientAddress,
  password = "wrong!",
) {
  const reasons: string[] = [];
  for (let i = 0; i < count; i++) {
    const result = await core.attemptSignIn(signIn(name(i), password), from(i));
    reasons.push(result.ok ? "ok" : result.reason);
  }
  return reasons;
}

const times = (n: number, reason: string) => Array.from({ length: n }, () => reason);
const minutes = (n: number) => n * 60_000;

test("[A9] [QR-12] 50 parallel wrong sign-ins let at most the per-account-and-client limit reach the password check", async () => {
  const core = open();
  const email = await created(core, "parallel");
  vi.mocked(argon2.verify).mockClear();
  const from = client("198.51.100.1");
  const results = await Promise.all(
    Array.from({ length: 50 }, () => core.attemptSignIn(signIn(email, "wrong!"), from)),
  );
  expect(passwordChecks()).toBe(SIGN_IN_PER_ACCOUNT_AND_CLIENT);
  expect(results.filter((r) => !r.ok && r.reason === "invalid")).toHaveLength(SIGN_IN_PER_ACCOUNT_AND_CLIENT);
  expect(results.filter((r) => !r.ok && r.reason === "limited")).toHaveLength(50 - SIGN_IN_PER_ACCOUNT_AND_CLIENT);
  // Refused even with the right password.
  expect(await core.attemptSignIn(signIn(email, PASSWORD), from)).toEqual({ ok: false, reason: "limited" });
});

test("[A9] [QR-12] each sign-in bucket blocks at its number, gives points back on success and expires", async () => {
  const core = open();

  // Per account and client: successes in between take no point.
  const pairEmail = await created(core, "bucket-pair");
  const pair = client("198.51.100.2");
  const signInPair = (password: string) =>
    attempts(
      core,
      1,
      () => pairEmail,
      () => pair,
      password,
    );
  for (let i = 0; i < SIGN_IN_PER_ACCOUNT_AND_CLIENT - 1; i++) {
    expect(await signInPair("wrong!")).toEqual(["invalid"]);
    expect(await signInPair(PASSWORD)).toEqual(["ok"]);
  }
  // Ten minutes into the window, the tenth failure, then the refusal: the block runs 15 minutes from here, past the
  // end of the window that holds the failures.
  vi.advanceTimersByTime(minutes(10));
  expect(await signInPair("wrong!")).toEqual(["invalid"]);
  expect(await signInPair(PASSWORD)).toEqual(["limited"]);
  vi.advanceTimersByTime(minutes(6));
  expect(await signInPair(PASSWORD)).toEqual(["limited"]);
  // Another client is not refused by this bucket.
  expect(
    await attempts(
      core,
      1,
      () => pairEmail,
      () => client("198.51.100.3"),
      PASSWORD,
    ),
  ).toEqual(["ok"]);
  // The block lasts 15 minutes from the refusal.
  vi.advanceTimersByTime(SIGN_IN_BLOCK_SECONDS * 1000 - minutes(6) - 1000);
  expect(await signInPair(PASSWORD)).toEqual(["limited"]);
  vi.advanceTimersByTime(2000);
  expect(await signInPair(PASSWORD)).toEqual(["ok"]);

  // Per account, from any client: nine failures from each of six clients, then one more client.
  const accountEmail = await created(core, "bucket-account");
  const accountFrom = (i: number) => client(`198.51.101.${Math.floor(i / 9) + 1}`);
  expect(await attempts(core, SIGN_IN_PER_ACCOUNT, () => accountEmail, accountFrom)).toEqual(
    times(SIGN_IN_PER_ACCOUNT, "invalid"),
  );
  expect(
    await attempts(
      core,
      1,
      () => accountEmail,
      () => client("198.51.101.200"),
      PASSWORD,
    ),
  ).toEqual(["limited"]);
  expect(testCore.records).toContainEqual(expect.objectContaining({ msg: "a per-account sign-in block started" }));
  expect(JSON.stringify(testCore.records)).not.toContain(accountEmail);
  vi.advanceTimersByTime(SIGN_IN_BLOCK_SECONDS * 1000 + 1000);
  expect(
    await attempts(
      core,
      1,
      () => accountEmail,
      () => client("198.51.101.201"),
      PASSWORD,
    ),
  ).toEqual(["ok"]);

  // Per client: unknown names, ten each, then a successful sign-in, which gives its point back.
  const crowd = client("198.51.100.9");
  const unknown = (i: number) => `rr-c4-wi1-nobody-${Math.floor(i / 10)}@example.com`;
  expect(await attempts(core, SIGN_IN_PER_CLIENT - 1, unknown, () => crowd)).toEqual(
    times(SIGN_IN_PER_CLIENT - 1, "invalid"),
  );
  expect(
    await attempts(
      core,
      1,
      () => pairEmail,
      () => crowd,
      PASSWORD,
    ),
  ).toEqual(["ok"]);
  expect(
    await attempts(
      core,
      1,
      () => "rr-c4-wi1-last@example.com",
      () => crowd,
    ),
  ).toEqual(["invalid"]);
  expect(
    await attempts(
      core,
      1,
      () => pairEmail,
      () => crowd,
      PASSWORD,
    ),
  ).toEqual(["limited"]);
  vi.advanceTimersByTime(SIGN_IN_BLOCK_SECONDS * 1000 + 1000);
  expect(
    await attempts(
      core,
      1,
      () => pairEmail,
      () => crowd,
      PASSWORD,
    ),
  ).toEqual(["ok"]);
});

test("[A9] [QR-12] case variants of an unknown name share one bucket", async () => {
  const core = open();
  const name = "rr-c4-wi1-Nobody.Here@Example.com";
  const variants = [name, name.toUpperCase(), name.toLowerCase(), ` ${name}\t`, `　${name.toUpperCase()}`];
  const from = client("198.51.100.20");
  expect(
    await attempts(
      core,
      SIGN_IN_PER_ACCOUNT_AND_CLIENT,
      (i) => variants[i % variants.length] ?? name,
      () => from,
    ),
  ).toEqual(times(SIGN_IN_PER_ACCOUNT_AND_CLIENT, "invalid"));
  expect(
    await attempts(
      core,
      1,
      () => "RR-C4-WI1-nobody.here@example.COM",
      () => from,
    ),
  ).toEqual(["limited"]);
  // A different unknown name has a bucket of its own.
  expect(
    await attempts(
      core,
      1,
      () => "rr-c4-wi1-somebody-else@example.com",
      () => from,
    ),
  ).toEqual(["invalid"]);
});

test("[A9] [QR-12] clients in one IPv6 /64 share one bucket", async () => {
  const core = open();
  const email = await created(core, "ipv6");
  const inPrefix = (i: number) => client(`2001:db8:5:7::${(i + 1).toString(16)}`);
  expect(await attempts(core, SIGN_IN_PER_ACCOUNT_AND_CLIENT, () => email, inPrefix)).toEqual(
    times(SIGN_IN_PER_ACCOUNT_AND_CLIENT, "invalid"),
  );
  expect(
    await attempts(
      core,
      1,
      () => email,
      () => client("2001:db8:5:7:ffff:ffff:ffff:ffff"),
      PASSWORD,
    ),
  ).toEqual(["limited"]);
  // The next /64 is another client.
  expect(
    await attempts(
      core,
      1,
      () => email,
      () => client("2001:db8:5:8::1"),
      PASSWORD,
    ),
  ).toEqual(["ok"]);
});

test("[A9] the order of checks: the client point before the name ceiling, no account point for an over-long name, no password check when a bucket refuses", async () => {
  const core = open();
  const email = await created(core, "order");
  // An over-long typed name (this account's address padded past 2,000 bytes) fails as a wrong password does, with no
  // password check...
  const overLong = `${email}${" ".repeat(2001 - email.length)}`;
  const from = client("198.51.100.30");
  vi.mocked(argon2.verify).mockClear();
  expect(
    await attempts(
      core,
      SIGN_IN_PER_CLIENT,
      () => overLong,
      () => from,
      PASSWORD,
    ),
  ).toEqual(times(SIGN_IN_PER_CLIENT, "invalid"));
  expect(passwordChecks()).toBe(0);
  // ...having taken the client point: the client's bucket is now used up.
  expect(
    await attempts(
      core,
      1,
      () => email,
      () => from,
      PASSWORD,
    ),
  ).toEqual(["limited"]);
  // It took no account point: more over-long attempts than the per-account number, from many clients, leave the
  // account's buckets untouched.
  const many = (i: number) => client(`198.51.102.${i + 1}`);
  expect(await attempts(core, SIGN_IN_PER_ACCOUNT + 5, () => overLong, many, PASSWORD)).toEqual(
    times(SIGN_IN_PER_ACCOUNT + 5, "invalid"),
  );
  expect(
    await attempts(
      core,
      1,
      () => email,
      () => client("198.51.102.200"),
      PASSWORD,
    ),
  ).toEqual(["ok"]);

  // When a bucket refuses, the password is not checked, and the points taken for that attempt are given back.
  const blocked = client("198.51.100.31");
  expect(
    await attempts(
      core,
      SIGN_IN_PER_ACCOUNT_AND_CLIENT,
      () => email,
      () => blocked,
    ),
  ).toEqual(times(SIGN_IN_PER_ACCOUNT_AND_CLIENT, "invalid"));
  vi.mocked(argon2.verify).mockClear();
  expect(
    await attempts(
      core,
      5,
      () => email,
      () => blocked,
      PASSWORD,
    ),
  ).toEqual(times(5, "limited"));
  expect(passwordChecks()).toBe(0);
  // Those five refused attempts gave back their client points: the client still has 100 - 10 - 1 attempts left.
  const unknown = (i: number) => `rr-c4-wi1-order-${Math.floor(i / 10)}@example.com`;
  expect(await attempts(core, SIGN_IN_PER_CLIENT - SIGN_IN_PER_ACCOUNT_AND_CLIENT, unknown, () => blocked)).toEqual(
    times(SIGN_IN_PER_CLIENT - SIGN_IN_PER_ACCOUNT_AND_CLIENT, "invalid"),
  );
  expect(
    await attempts(
      core,
      1,
      () => "rr-c4-wi1-order-x@example.com",
      () => blocked,
    ),
  ).toEqual(["limited"]);
});

test("[A9] an attempt that fails because the database cannot be reached keeps its points", async () => {
  proxy = await startTcpProxy({ host: database.settings.host, port: database.settings.port });
  testCore = openTestCore({ ...database.settings, host: "127.0.0.1", port: proxy.port });
  const core = testCore.core;
  const email = await created(core, "unreachable");
  proxy.setMode("refuse");
  const from = client("198.51.100.40");
  expect(
    await attempts(
      core,
      SIGN_IN_PER_CLIENT,
      () => email,
      () => from,
      PASSWORD,
    ),
  ).toEqual(times(SIGN_IN_PER_CLIENT, "unavailable"));
  proxy.setMode("forward");
  expect(
    await attempts(
      core,
      1,
      () => email,
      () => from,
      PASSWORD,
    ),
  ).toEqual(["limited"]);
  expect(
    await attempts(
      core,
      1,
      () => email,
      () => client("198.51.100.41"),
      PASSWORD,
    ),
  ).toEqual(["ok"]);
});

test("[A33] [QR-12] attemptSignIn called directly refuses at each bucket's number", async () => {
  const core = open();
  // Per account and client.
  const email = await created(core, "direct");
  const one = client("198.51.100.50");
  expect(
    await attempts(
      core,
      SIGN_IN_PER_ACCOUNT_AND_CLIENT + 1,
      () => email,
      () => one,
    ),
  ).toEqual([...times(SIGN_IN_PER_ACCOUNT_AND_CLIENT, "invalid"), "limited"]);
  // Per account.
  const email2 = await created(core, "direct-account");
  const spread = (i: number) => client(`198.51.103.${i + 1}`);
  expect(await attempts(core, SIGN_IN_PER_ACCOUNT + 1, () => email2, spread)).toEqual([
    ...times(SIGN_IN_PER_ACCOUNT, "invalid"),
    "limited",
  ]);
  // Per client.
  const crowd = client("198.51.100.51");
  const unknown = (i: number) => `rr-c4-wi1-direct-${Math.floor(i / 10)}@example.com`;
  expect(await attempts(core, SIGN_IN_PER_CLIENT + 1, unknown, () => crowd)).toEqual([
    ...times(SIGN_IN_PER_CLIENT, "invalid"),
    "limited",
  ]);
});

test("[A9] [QR-13] creation limit per client expires", async () => {
  const core = open();
  const from = client("198.51.100.60");
  // A short password is refused after the point is taken, so these attempts store nothing.
  const tryCreate = () =>
    core.createApplicantAccount(account({ email: "rr-c4-wi1-nobody@example.com", password: "short" }), from);
  for (let i = 0; i < CREATION_PER_CLIENT; i++)
    expect(await tryCreate()).toEqual({ ok: false, reason: "password-rule" });
  expect(await tryCreate()).toEqual({ ok: false, reason: "limited" });
  // Another client has its own bucket.
  expect(
    await core.createApplicantAccount(account({ email: "x@example.com", password: "short" }), client("198.51.100.61")),
  ).toEqual({
    ok: false,
    reason: "password-rule",
  });
  // The refusal lasts until the hour that holds the twenty attempts ends.
  vi.advanceTimersByTime(CREATION_WINDOW_SECONDS * 1000 - minutes(1));
  expect(await tryCreate()).toEqual({ ok: false, reason: "limited" });
  vi.advanceTimersByTime(minutes(1) + 1000);
  expect(await tryCreate()).toEqual({ ok: false, reason: "password-rule" });
});

test("[A33] [QR-13] createApplicantAccount called directly refuses the 21st creation in an hour", async () => {
  const core = open();
  const from = client("198.51.100.70");
  const results = [];
  for (let i = 0; i < CREATION_PER_CLIENT + 1; i++) {
    const email = `rr-c4-wi1-many-${i}@example.com`;
    written.push(email);
    results.push(await core.createApplicantAccount(account({ email }), from));
  }
  expect(results.slice(0, CREATION_PER_CLIENT).every((r) => r.ok)).toBe(true);
  expect(results[CREATION_PER_CLIENT]).toEqual({ ok: false, reason: "limited" });
  // The refused attempt stored nothing.
  expect(
    await database.db
      .selectFrom("accounts")
      .select("id")
      .where("email", "=", `rr-c4-wi1-many-${CREATION_PER_CLIENT}@example.com`)
      .execute(),
  ).toEqual([]);
});

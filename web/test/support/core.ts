// Helpers for the tests of core: a migrated database of the test's own, a core instance on it with a logger the
// test can read, checked input, client addresses, and the rows a test wrote.
import { Writable } from "node:stream";
import { sql, type Kysely } from "kysely";
import { expect } from "vitest";
import { clientAddressOf } from "../../server/client-address.ts";
import { systemClock } from "../../server/clock.ts";
import {
  checkFormInput,
  type ClientAddress,
  type Clock,
  type Core,
  type CreateAccountFields,
  type CreateAccountInput,
  type DatabaseSettings,
  type SignInInput,
} from "../../server/core/index.ts";
import type { Database } from "../../server/core/db/tables.ts";
import { closeCore, openCore } from "../../server/core/open.ts";
import { createLogger } from "../../server/logger.ts";
import { createScratchDatabase, openTestDatabase, testDatabaseSettings } from "./db.ts";
import { npmScript } from "./scripts.ts";

/** A freshly migrated database of the test file's own, so its locks and triggers touch nobody else. */
export async function createMigratedDatabase(prefix: string) {
  const scratch = await createScratchDatabase(prefix);
  await npmScript("db:migrate", { DB_NAME: scratch.name });
  const db = openTestDatabase(scratch.name) as unknown as Kysely<Database>;
  return {
    name: scratch.name,
    settings: testDatabaseSettings(scratch.name),
    db,
    drop: async () => {
      await db.destroy();
      await scratch.drop();
    },
  };
}

export interface TestCore {
  core: Core;
  /** Every record core logged, parsed. */
  records: Record<string, unknown>[];
  close(): Promise<void>;
}

export function openTestCore(db: DatabaseSettings, clock: Clock = systemClock): TestCore {
  const records: Record<string, unknown>[] = [];
  const sink = new Writable({
    write(chunk: Buffer, _encoding, done) {
      for (const line of chunk.toString("utf8").split("\n"))
        if (line.trim()) records.push(JSON.parse(line) as Record<string, unknown>);
      done();
    },
  });
  const core = openCore({ settings: { db }, clock, logger: createLogger(sink) });
  return { core, records, close: () => closeCore(core) };
}

export function client(address: string): ClientAddress {
  return clientAddressOf({ remoteAddress: address });
}

export function signIn(userName: string, password: string): SignInInput {
  const checked = checkFormInput("sign-in", { userName, password });
  if (!checked.ok) throw new Error(`setup: the sign-in input was refused (${checked.reason})`);
  return checked.input;
}

export function account(fields: Partial<CreateAccountFields> & { email: string }): CreateAccountInput {
  const checked = checkFormInput("create-account", {
    password: "Passw0rd!",
    question: "Favourite colour?",
    answer: "Blue",
    ...fields,
  });
  if (!checked.ok) throw new Error(`setup: the creation input was refused (${checked.reason})`);
  return checked.input;
}

/** The rows of the account with this e-mail (compared as the column compares), with its events and profile. */
export async function rowsFor(db: Kysely<Database>, email: string) {
  const accounts = await db.selectFrom("accounts").selectAll().where("email", "=", email).execute();
  const ids = accounts.map((a) => a.id);
  if (ids.length === 0) return { accounts, events: [], profiles: [] };
  const events = await db.selectFrom("account_events").selectAll().where("account_id", "in", ids).execute();
  const profiles = await db.selectFrom("profiles").selectAll().where("account_id", "in", ids).execute();
  return { accounts, events, profiles };
}

/** Removes the accounts with these e-mails and everything that refers to them. */
export async function removeAccounts(db: Kysely<Database>, emails: string[]): Promise<void> {
  if (emails.length === 0) return;
  const ids = db.selectFrom("accounts").select("id").where("email", "in", emails);
  await db.deleteFrom("profiles").where("account_id", "in", ids).execute();
  await db.deleteFrom("account_events").where("account_id", "in", ids).execute();
  await db.deleteFrom("accounts").where("email", "in", emails).execute();
}

export async function expectNoRows(db: Kysely<Database>, email: string): Promise<void> {
  expect(await rowsFor(db, email)).toEqual({ accounts: [], events: [], profiles: [] });
}

/**
 * Holds an exclusive lock on a table from a connection of the test's own, so that core's queries on it wait until
 * `release` is called: a database that answers slowly, or not at all.
 */
export async function lockTable(db: Kysely<Database>, table: keyof Database) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let locked!: () => void;
  const isLocked = new Promise<void>((resolve) => (locked = resolve));
  const done = db.transaction().execute(async (trx) => {
    await sql`SELECT TOP 0 * FROM ${sql.table(table)} WITH (TABLOCKX, HOLDLOCK)`.execute(trx);
    locked();
    await released;
  });
  await Promise.race([isLocked, done]);
  return {
    release: async () => {
      release();
      await done;
    },
  };
}

/** Milliseconds taken by `work`, with its result. */
export async function timed<T>(work: () => Promise<T>): Promise<{ result: T; ms: number }> {
  const start = performance.now();
  const result = await work();
  return { result, ms: performance.now() - start };
}

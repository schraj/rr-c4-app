// The application's database: one pool with A25's timeouts, and the deadline every operation runs under.
import { sql, type Kysely } from "kysely";
import { createKysely, type DatabaseSettings } from "./connection.ts";
import { withinDeadline } from "./deadline.ts";
import { isUnavailable } from "./errors.ts";
import type { Database } from "./tables.ts";
import {
  ACQUIRE_TIMEOUT_MS,
  CANCEL_TIMEOUT_MS,
  CONNECT_TIMEOUT_MS,
  OPERATION_DEADLINE_MS,
  POOL_MAX,
  REQUEST_TIMEOUT_MS,
} from "./timing.ts";

export interface AppDatabase {
  /** Runs one sign-in's or creation's database work under the operation deadline (A25). */
  operation<T>(work: (db: Kysely<Database>) => Promise<T>): Promise<T>;
  /** Whether the database answers SELECT 1 within `deadlineMs` (A15). */
  answers(deadlineMs: number): Promise<boolean>;
  close(): Promise<void>;
}

export function openDatabase(settings: DatabaseSettings): AppDatabase {
  const db = createKysely<Database>(
    settings,
    { connectTimeoutMs: CONNECT_TIMEOUT_MS, requestTimeoutMs: REQUEST_TIMEOUT_MS },
    { max: POOL_MAX, acquireTimeoutMs: ACQUIRE_TIMEOUT_MS, cancelTimeoutMs: CANCEL_TIMEOUT_MS },
  );
  return {
    operation: (work) => withinDeadline(OPERATION_DEADLINE_MS, () => work(db), isUnavailable),
    async answers(deadlineMs) {
      try {
        await withinDeadline(deadlineMs, () => sql`SELECT 1`.execute(db), isUnavailable);
        return true;
      } catch {
        return false;
      }
    },
    close: () => db.destroy(),
  };
}

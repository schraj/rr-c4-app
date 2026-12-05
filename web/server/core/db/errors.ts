// Tells the database's failures apart (A25): a duplicate key, a database that cannot be reached, and any other
// refusal by the server. Messages are never read or kept: error 2628 echoes the value that failed (A11).
import { TimeoutError } from "tarn";
import { ConnectionError, RequestError } from "tedious";
import { DeadlineExceeded } from "./deadline.ts";

export type DatabaseFailure = "duplicate" | "unavailable" | "refused";

// Unique constraint and unique index violations.
const DUPLICATE_NUMBERS = new Set([2627, 2601]);
// A request that ended because the connection or the time ran out, not because the server refused it.
const UNAVAILABLE_REQUEST_CODES = new Set(["ETIMEOUT", "ECLOSE", "ESOCKET", "ECANCEL", "EINVALIDSTATE"]);

function classifyOne(error: unknown): DatabaseFailure | undefined {
  if (error instanceof DeadlineExceeded || error instanceof TimeoutError || error instanceof ConnectionError)
    return "unavailable";
  if (error instanceof RequestError) {
    if (error.number !== undefined && DUPLICATE_NUMBERS.has(error.number)) return "duplicate";
    if (error.code !== undefined && UNAVAILABLE_REQUEST_CODES.has(error.code)) return "unavailable";
    return "refused";
  }
  return undefined;
}

// Kysely passes on tedious's several errors for one request as an array.
function parts(error: unknown): unknown[] {
  return Array.isArray(error) ? error : [error];
}

/** The kind of database failure, or undefined for an error that did not come from the database. */
export function classifyDatabaseError(error: unknown): DatabaseFailure | undefined {
  const kinds = parts(error).map(classifyOne);
  for (const kind of ["duplicate", "unavailable", "refused"] as const) if (kinds.includes(kind)) return kind;
  return undefined;
}

export function isUnavailable(error: unknown): boolean {
  return classifyDatabaseError(error) === "unavailable";
}

/** What may be logged of a database error: its class and its number or code, never its message (A11). */
export function loggableDatabaseError(error: unknown): { errorClass: string; errorNumber: number | string | null } {
  const first = parts(error)[0];
  // tedious's errors keep Error's own name, so the class is read from the constructor.
  const errorClass = first instanceof Error ? first.constructor.name : typeof first;
  if (first instanceof RequestError) return { errorClass, errorNumber: first.number ?? first.code ?? null };
  if (first instanceof ConnectionError) return { errorClass, errorNumber: first.code ?? null };
  return { errorClass, errorNumber: null };
}

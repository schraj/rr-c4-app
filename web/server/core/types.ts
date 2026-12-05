// The types at core's boundary: what callers pass in (settings, the clock, a logger, a client address, checked
// form input) and the handle they get back. Results and reason codes are in results.ts.
import type { CreateAccountResult, SignInResult } from "./results.ts";

/** Where the database is and how to sign in to it; server/config.ts reads these from the environment. */
export interface DatabaseSettings {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  trustServerCertificate: boolean;
}

/** The one source of the current time (A19). server/clock.ts makes the instance; core never reads time itself. */
export interface Clock {
  now(): Date;
  /** Milliseconds on a clock that never goes back, for durations and deadlines (A25). */
  elapsed(): number;
}

/** The part of a logger core uses. core imports no logging library (A33); the server passes its own logger. */
export interface CoreLogger {
  info(fields: object, message: string): void;
  warn(fields: object, message: string): void;
}

export interface CoreSettings {
  db: DatabaseSettings;
}

declare const clientAddressBrand: unique symbol;

/**
 * The client's address as the socket's peer reports it. Only clientAddressOf in server/client-address.ts makes one
 * (A9); core groups it into a limiter key itself (limits/client-key.ts).
 */
export type ClientAddress = string & { readonly [clientAddressBrand]: true };

declare const checkedBrand: unique symbol;

/** The sign-in form's credentials, exactly as typed. */
export interface SignInFields {
  userName: string;
  password: string;
}

/** The creation form's fields that reach core, exactly as typed. "Confirm Password" stays with the form. */
export interface CreateAccountFields {
  email: string;
  password: string;
  question: string;
  answer: string;
}

/** Sign-in credentials that checkFormInput has accepted; core's operations take nothing else (A33). */
export type SignInInput = Readonly<SignInFields> & { readonly [checkedBrand]: "sign-in" };

/** Creation fields that checkFormInput has accepted; core's operations take nothing else (A33). */
export type CreateAccountInput = Readonly<CreateAccountFields> & { readonly [checkedBrand]: "create-account" };

/**
 * The one core instance's operations. The database and the limiter are held in its closure, never as members, so
 * nothing outside core can reach them through it (A33).
 */
export interface Core {
  attemptSignIn(input: SignInInput, client: ClientAddress): Promise<SignInResult>;
  createApplicantAccount(input: CreateAccountInput, client: ClientAddress): Promise<CreateAccountResult>;
  /** Whether the database answers SELECT 1 within the deadline given (A15). */
  checkDatabase(deadlineMs?: number): Promise<boolean>;
}

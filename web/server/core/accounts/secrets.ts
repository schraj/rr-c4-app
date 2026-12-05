// Hashing and verifying passwords and security answers (A1, A28, DR-01): argon2id with the library's defaults,
// stored with a format version so that a later change can tell old hashes from new.
import { argon2id, hash, verify } from "argon2";
import { normaliseAnswer, trimDotNet } from "./normalise.ts";

const VERSION = "v1:";

/**
 * Verified when a name matches no account, so that both failures do the same work. Made once with the library's
 * defaults (argon2id, m=65536, t=3, p=4) from a random value nobody knows; a test checks its settings against a
 * fresh hash's.
 */
export const DUMMY_HASH =
  "v1:$argon2id$v=19$m=65536,t=3,p=4$C5zt5b3NPqdIx1Ff+eCZTA$yUStbYrTUOOQ8Q5Nea2R2++hmUNDtCv6KeHPartlews";

async function hashVersioned(secret: string): Promise<string> {
  return VERSION + (await hash(secret, { type: argon2id }));
}

async function verifyVersioned(stored: string, secret: string): Promise<boolean> {
  if (!stored.startsWith(VERSION)) throw new Error("a stored hash has an unknown format version");
  return verify(stored.slice(VERSION.length), secret);
}

/** The password is trimmed before hashing, as legacy's provider trims it (A28). */
export function hashPassword(password: string): Promise<string> {
  return hashVersioned(trimDotNet(password));
}

export function hashAnswer(answer: string): Promise<string> {
  return hashVersioned(normaliseAnswer(answer));
}

/**
 * Verifies a typed password against an account's hash, or against the dummy hash when no account matched, which
 * always fails. The password is trimmed first (A28).
 */
export async function verifyPassword(stored: string | undefined, password: string): Promise<boolean> {
  const matches = stored === undefined ? false : await verifyVersioned(stored, trimDotNet(password));
  return stored !== undefined && matches;
}

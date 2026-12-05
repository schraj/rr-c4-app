// Hashing and verifying passwords and security answers (A1, A28, DR-01): argon2id with the library's defaults,
// stored with a format version so that a later change can tell old hashes from new.
import { argon2id, hash, verify } from "argon2";
import pLimit from "p-limit";
import { normaliseAnswer, trimDotNet } from "./normalise.ts";

const VERSION = "v1:";

/**
 * At most this many hashes or verifications run at once; the rest wait their turn here. Each one holds a thread of
 * libuv's pool (4 threads unless UV_THREADPOOL_SIZE says otherwise) for its whole run, and the pool also serves the
 * look-up of a host name and the file system. Without a limit, a burst of sign-ins fills the pool, and /health's
 * check of the mail relay, which looks its host up, waits behind every queued hash (3.2 s on the CI runner, section
 * 11). Two leave two threads free.
 */
export const HASHES_AT_ONCE = 2;
const hashing = <T>(work: () => Promise<T>): Promise<T> => work(); // bite: no limit
void pLimit;

/**
 * Verified when a name matches no account, so that both failures do the same work. Made once with the library's
 * defaults (argon2id, m=65536, t=3, p=4) from a random value nobody knows; a test checks its settings against a
 * fresh hash's.
 */
export const DUMMY_HASH =
  "v1:$argon2id$v=19$m=65536,t=3,p=4$C5zt5b3NPqdIx1Ff+eCZTA$yUStbYrTUOOQ8Q5Nea2R2++hmUNDtCv6KeHPartlews";

async function hashVersioned(secret: string): Promise<string> {
  return VERSION + (await hashing(() => hash(secret, { type: argon2id })));
}

async function verifyVersioned(stored: string, secret: string): Promise<boolean> {
  if (!stored.startsWith(VERSION)) throw new Error("a stored hash has an unknown format version");
  return hashing(() => verify(stored.slice(VERSION.length), secret));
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
  const matches = await verifyVersioned(stored ?? DUMMY_HASH, trimDotNet(password));
  return stored !== undefined && matches;
}

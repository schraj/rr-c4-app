// Sign-in (A9's order): the client point, the typed-name ceiling, the lookup, the account points, then the
// password. Signing in writes nothing (A2), and does not read the active flag (A27).
import { findAccountByEmail, type StoredAccount } from "../db/accounts.ts";
import { classifyDatabaseError, loggableDatabaseError } from "../db/errors.ts";
import type { SignInRefusal, SignInResult } from "../results.ts";
import type { ClientAddress, SignInInput } from "../types.ts";
import type { Dependencies } from "./dependencies.ts";
import { normaliseEmail } from "./normalise.ts";
import { isLookedUpAtSignIn, withinTypedNameCeiling } from "./rules.ts";
import { verifyPassword } from "./secrets.ts";

function refused(reason: SignInRefusal): SignInResult {
  return { ok: false, reason };
}

export async function attemptSignIn(
  deps: Dependencies,
  input: SignInInput,
  client: ClientAddress,
): Promise<SignInResult> {
  const points = deps.limiter.signInAttempt(client);
  if (!(await points.takeClient())) return refused("limited");
  // A longer name fails as a wrong password does, having taken only the client point (A4, A9).
  if (!withinTypedNameCeiling(input.userName)) return refused("invalid");

  const name = normaliseEmail(input.userName);
  let account: StoredAccount | undefined;
  if (isLookedUpAtSignIn(name)) {
    try {
      account = await deps.database.operation((db) => findAccountByEmail(db, name));
    } catch (error) {
      if (classifyDatabaseError(error) !== "unavailable") throw error;
      // The points taken so far are kept (A9).
      deps.logger.warn({ operation: "sign-in", ...loggableDatabaseError(error) }, "the database could not be reached");
      return refused("unavailable");
    }
  }

  // Unknown names share a bucket by their upper-cased normal form, so letter case does not give new attempts.
  const accountKey = account ? `account:${account.id}` : `name:${name.toUpperCase()}`;
  const taken = await points.takeAccount(accountKey);
  if (!taken.allowed) {
    if (taken.accountBlockStarted) {
      deps.logger.warn({ accountId: account?.id ?? null }, "a per-account sign-in block started");
    }
    await points.giveBack();
    return refused("limited");
  }

  // An unknown name is verified against the dummy hash, so both failures do the same work (A1).
  const verified = await verifyPassword(account?.passwordHash, input.password);
  if (!account || !verified) return refused("invalid");
  await points.giveBack();
  await deps.database.operation((db) => db.insertInto("account_events").values({ account_id: account.id, kind: "create", at: deps.clock.now() }).execute());
  return { ok: true, accountId: account.id, typedName: input.userName };
}

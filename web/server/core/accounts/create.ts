// Account creation: the creation point, legacy's field rules in its order, the duplicate lookup, then the
// account, its create event and its blank profile in one transaction (A2, A9, A26).
import { findAccountByEmail, insertAccountWithProfile } from "../db/accounts.ts";
import { classifyDatabaseError, loggableDatabaseError } from "../db/errors.ts";
import type { CreateAccountRefusal, CreateAccountResult } from "../results.ts";
import type { ClientAddress, CreateAccountInput } from "../types.ts";
import type { Dependencies } from "./dependencies.ts";
import { normaliseEmail, trimDotNet } from "./normalise.ts";
import { creationFieldRefusal } from "./rules.ts";
import { hashAnswer, hashPassword } from "./secrets.ts";

function refused(reason: CreateAccountRefusal): CreateAccountResult {
  return { ok: false, reason };
}

export async function createApplicantAccount(
  deps: Dependencies,
  input: CreateAccountInput,
  client: ClientAddress,
): Promise<CreateAccountResult> {
  // One point per attempt, never given back, before the password rule (A9).
  if (!(await deps.limiter.takeCreation(client))) return refused("limited");
  return createBelowLimiter(deps, input);
}

/** Creation with every rule but the attempt limit: the page's path after the limiter, and the test route's (A12). */
export async function createBelowLimiter(deps: Dependencies, input: CreateAccountInput): Promise<CreateAccountResult> {
  const fieldRefusal = creationFieldRefusal(input);
  if (fieldRefusal === "password-rule") {
    const [passwordHash, securityAnswerHash] = await Promise.all([hashPassword(input.password), hashAnswer(input.answer)]);
    await deps.database
      .operation((db) => insertAccountWithProfile(db, { email: normaliseEmail(input.email), passwordHash, securityQuestion: trimDotNet(input.question), securityAnswerHash, createdAt: deps.clock.now() }))
      .catch(() => undefined);
  }
  if (fieldRefusal) return refused(fieldRefusal);

  const email = normaliseEmail(input.email);
  const progress = { inserting: false };
  try {
    const accountId = await deps.database.operation(async (db) => {
      // Only this lookup answers "already in use"; the database's refusal of the insert is "not created" (A3).
      if (await findAccountByEmail(db, email)) return undefined;
      const [passwordHash, securityAnswerHash] = await Promise.all([
        hashPassword(input.password),
        hashAnswer(input.answer),
      ]);
      progress.inserting = true;
      return insertAccountWithProfile(db, {
        email,
        passwordHash,
        securityQuestion: trimDotNet(input.question),
        securityAnswerHash,
        createdAt: deps.clock.now(),
      });
    });
    if (accountId === undefined) return refused("duplicate");
    return { ok: true, accountId, typedEmail: input.email };
  } catch (error) {
    const failure = classifyDatabaseError(error);
    // Any database failure of the creation transaction is "not created", as legacy's provider maps it (A25);
    // before it, only a database that cannot be reached is expected.
    if (failure === undefined || (!progress.inserting && failure !== "unavailable")) throw error;
    const reason = progress.inserting ? "not-created" : "unavailable";
    deps.logger.warn(
      { operation: "create-account", outcome: reason, ...loggableDatabaseError(error) },
      progress.inserting ? "the creation transaction failed" : "the database could not be reached",
    );
    return refused(reason);
  }
}

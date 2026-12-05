// Builds the one core instance (DR-11, A33). Only server/index.ts imports this module in production.
import { createApplicantAccount } from "./accounts/create.ts";
import type { Dependencies } from "./accounts/dependencies.ts";
import { attemptSignIn } from "./accounts/sign-in.ts";
import { openDatabase } from "./db/database.ts";
import { HEALTH_CHECK_DEADLINE_MS } from "./db/timing.ts";
import { internals, internalsOf } from "./internals.ts";
import { createLimiter } from "./limits/limiter.ts";
import type { Clock, Core, CoreLogger, CoreSettings } from "./types.ts";

export interface CoreOptions {
  settings: CoreSettings;
  clock: Clock;
  logger: CoreLogger;
}

/**
 * Opens the database pool (it connects on first use) and the limiter, and returns the handle: an object of functions
 * whose database and limiter stay in this closure.
 */
export function openCore({ settings, clock, logger }: CoreOptions): Core {
  const deps: Dependencies = { database: openDatabase(settings.db), limiter: createLimiter(), clock, logger };
  const core: Core = {
    attemptSignIn: (input, client) => attemptSignIn(deps, input, client),
    createApplicantAccount: (input, client) => createApplicantAccount(deps, input, client),
    checkDatabase: (deadlineMs = HEALTH_CHECK_DEADLINE_MS) => deps.database.answers(deadlineMs),
    limiter: deps.limiter,
  } as Core;
  internals.set(core, deps);
  return core;
}

/** Closes the database pool, at shutdown. */
export function closeCore(core: Core): Promise<void> {
  return internalsOf(core).database.close();
}

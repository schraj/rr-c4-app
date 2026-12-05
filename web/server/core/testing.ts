// Setup for the test-only routes (A12, DR-09): creation below the attempt limiter, and clearing the counters.
// Only server/testing/routes.ts imports this module in production.
import { createBelowLimiter } from "./accounts/create.ts";
import { internalsOf } from "./internals.ts";
import type { CreateAccountResult } from "./results.ts";
import type { Core, CreateAccountInput } from "./types.ts";

/** Creates an account through every rule of the page's creation except the attempt limit. */
export function insertAccount(core: Core, input: CreateAccountInput): Promise<CreateAccountResult> {
  return createBelowLimiter(internalsOf(core), input);
}

/** Clears every counter of this core instance. */
export function resetLimits(core: Core): void {
  internalsOf(core).limiter.reset();
}

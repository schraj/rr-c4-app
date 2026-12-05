// The one entry to the shared rules (DR-11, A33). Everything outside core/ imports core only from here,
// apart from the exceptions A33 names (core/open.ts, core/testing.ts, core/db/config.ts).
export { normaliseEmail, trimDotNet } from "./accounts/normalise.ts";
export { checkFormInput, isDangerousRequestValue } from "./validation.ts";
export type { FormCheck } from "./validation.ts";
export type { DatabaseSettings } from "./db/connection.ts";
export type {
  ClientAddress,
  Clock,
  Core,
  CoreLogger,
  CoreSettings,
  CreateAccountFields,
  CreateAccountInput,
  SignInFields,
  SignInInput,
} from "./types.ts";
export type { CreateAccountRefusal, CreateAccountResult, SignInRefusal, SignInResult } from "./results.ts";

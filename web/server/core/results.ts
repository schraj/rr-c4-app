// What core's two operations answer: success, or a refusal with a reason code, never a text. server/messages.ts
// turns each operation's codes into legacy's texts (A33).

/**
 * Sign-in refusals: `invalid` (a wrong e-mail or password, an unknown or over-long name), `limited` (an attempt
 * bucket refused), `unavailable` (the database could not be reached).
 */
export const SIGN_IN_REFUSALS = ["invalid", "limited", "unavailable"] as const;
export type SignInRefusal = (typeof SIGN_IN_REFUSALS)[number];

/**
 * Creation refusals: `password-rule` (too short, or no character that is not a letter or digit), `not-created` (a
 * field too long, or the creation transaction failed), `duplicate` (the lookup before the insert found the
 * address), `limited` (the creation bucket refused), `unavailable` (the database could not be reached before
 * anything was written).
 */
export const CREATE_ACCOUNT_REFUSALS = ["password-rule", "not-created", "duplicate", "limited", "unavailable"] as const;
export type CreateAccountRefusal = (typeof CREATE_ACCOUNT_REFUSALS)[number];

export type SignInResult =
  | { ok: true; accountId: number; typedName: string }
  | { ok: false; reason: SignInRefusal };

export type CreateAccountResult =
  | { ok: true; accountId: number; typedEmail: string }
  | { ok: false; reason: CreateAccountRefusal };

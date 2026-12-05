// The attempt limits (DR-07, A9), written once. They are constants, not configuration; the tests run at them.

const MINUTE = 60;

/** The window and the length of a refusal of every sign-in bucket, in seconds. */
export const SIGN_IN_WINDOW_SECONDS = 15 * MINUTE;
export const SIGN_IN_BLOCK_SECONDS = 15 * MINUTE;

/** Sign-in attempts allowed in a window: per account and client, per account, per client. */
export const SIGN_IN_PER_ACCOUNT_AND_CLIENT = 10;
export const SIGN_IN_PER_ACCOUNT = 50;
export const SIGN_IN_PER_CLIENT = 100;

/** Creation attempts allowed per client in a window; a refusal lasts until the window ends. */
export const CREATION_PER_CLIENT = 2000;
export const CREATION_WINDOW_SECONDS = 60 * MINUTE;

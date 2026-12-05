// Legacy's texts for each reason code core's operations return, by operation (A33). The types require a text for
// every code, so a new code cannot reach a page without one.
import type { CreateAccountRefusal, SignInRefusal } from "./core/index.ts";

const signInFailed = "Your login attempt was not successful. Please try again.";
const notCreated = "Your account was not created. Please try again.";
// The one new text: the attempt limits are a floor item legacy lacks (DR-07, an approved change).
const limited = "Too many attempts. Please try again later.";

export const messages: {
  signIn: Record<SignInRefusal, string>;
  createAccount: Record<CreateAccountRefusal, string>;
} = {
  signIn: {
    invalid: signInFailed,
    limited,
    // Legacy's provider answers a database it cannot reach as a failed sign-in (A25).
    unavailable: signInFailed,
  },
  createAccount: {
    "password-rule": "Password length minimum: 8. Non-alphanumeric characters required: 1.",
    "not-created": notCreated,
    duplicate: "The e-mail address that you entered is already in use. Please enter a different e-mail address.",
    limited,
    unavailable: notCreated,
  },
};

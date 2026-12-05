// "Confirm Password" on the creation form (S-01.01.03, A21, A28). It stays with the form, as legacy's page
// compares it before calling its provider (CreateUser.aspx:75-77, .aspx.cs:30), so it never reaches core.
//
// Legacy's server-side validators trim with .NET's String.Trim. Core's one implementation of that trim is exported
// only as normaliseEmail (A3, A33), so it is used here for the confirmation's blankness too.
import { normaliseEmail } from "./core/index.ts";

/** Whether the confirmation is blank after trimming: not compared, and its "*" is shown after a post. */
export function isBlankConfirmation(confirmation: string): boolean {
  return normaliseEmail(confirmation) === "";
}

/**
 * Whether the confirmation differs from the password, as legacy's CompareValidator decides: a blank confirmation
 * is not compared; any other is compared with the password as typed, before any trimming, by ordinal comparison.
 */
export function confirmationDiffers(password: string, confirmation: string): boolean {
  return !isBlankConfirmation(confirmation) && confirmation.trim().toLowerCase() !== password.trim().toLowerCase();
}

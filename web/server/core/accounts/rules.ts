// Legacy's field rules for creation and sign-in (A4, A26): the password rule, the lengths, the typed-name ceiling.
// Lengths are counted in UTF-16 units, as legacy counts them, except the typed-name ceiling, counted in bytes.
import { normaliseEmail, trimDotNet } from "./normalise.ts";

// Legacy's membership settings (Web.config: minRequiredPasswordLength, minRequiredNonalphanumericCharacters).
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MIN_NON_ALPHANUMERIC = 1;

// Legacy's provider limits, after trimming (CAESDOMembershipProvider: e-mail, question and answer at creation; the
// name at sign-in).
export const EMAIL_MAX_LENGTH = 128;
export const QUESTION_MAX_LENGTH = 255;
export const ANSWER_MAX_LENGTH = 128;
export const SIGN_IN_NAME_MAX_LENGTH = 255;

/** The longest typed name accepted, in bytes as the sealed cookie writes it (A4). */
export const TYPED_NAME_MAX_BYTES = 2000;

// .NET's Char.IsLetterOrDigit: the letter categories and decimal digits, in any script.
const LETTER_OR_DIGIT = /^[\p{L}\p{Nd}]$/u;
const HIGH_SURROGATE = /^[\uD800-\uDBFF]$/;
const LOW_SURROGATE = /^[\uDC00-\uDFFF]$/;

/**
 * Whether the UTF-16 unit at `index` is a letter or digit as .NET's Char.IsLetterOrDigit(string, index) classes it:
 * a high surrogate is classed by the whole character it starts; a low surrogate on its own is neither.
 */
function isLetterOrDigitAt(value: string, index: number): boolean {
  const unit = value.charAt(index);
  if (HIGH_SURROGATE.test(unit) && LOW_SURROGATE.test(value.charAt(index + 1))) {
    return LETTER_OR_DIGIT.test(value.slice(index, index + 2));
  }
  return LETTER_OR_DIGIT.test(unit);
}

/** Legacy's password rule, on the trimmed password: long enough, with enough characters that are not letters or digits. */
export function meetsPasswordRule(password: string): boolean {
  const trimmed = trimDotNet(password);
  if (trimmed.length < PASSWORD_MIN_LENGTH) return false;
  let others = 0;
  for (let i = 0; i < trimmed.length; i++) if (!isLetterOrDigitAt(trimmed, i)) others++;
  return others >= PASSWORD_MIN_NON_ALPHANUMERIC;
}

/** The typed name's size as the sealed cookie writes it: UTF-8, each character JSON escapes counted as its escape. */
export function typedNameBytes(typed: string): number {
  return Buffer.byteLength(JSON.stringify(typed), "utf8") - 2;
}

export function withinTypedNameCeiling(typed: string): boolean {
  return typedNameBytes(typed) <= TYPED_NAME_MAX_BYTES;
}

export interface CreationFields {
  email: string;
  password: string;
  question: string;
  answer: string;
}

/**
 * Legacy's checks at creation before the duplicate lookup, in its order (A26): the password rule; then the e-mail,
 * question and answer lengths after trimming; then the typed e-mail's ceiling (A4). The password has no upper limit.
 */
export function creationFieldRefusal(fields: CreationFields): "password-rule" | "not-created" | undefined {
  if (!meetsPasswordRule(fields.password)) return "password-rule";
  if (fields.password.length > 1000) return "not-created";
  if (normaliseEmail(fields.email).length > EMAIL_MAX_LENGTH) return "not-created";
  if (trimDotNet(fields.question).length > QUESTION_MAX_LENGTH) return "not-created";
  if (trimDotNet(fields.answer).length > ANSWER_MAX_LENGTH) return "not-created";
  if (!withinTypedNameCeiling(fields.email)) return "not-created";
  return undefined;
}

/** At sign-in a name longer than legacy's limit after trimming is not looked up: it is treated as unknown (A26). */
export function isLookedUpAtSignIn(normalisedName: string): boolean {
  return normalisedName.length <= SIGN_IN_NAME_MAX_LENGTH;
}

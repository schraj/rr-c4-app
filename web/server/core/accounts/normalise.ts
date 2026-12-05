// The trim legacy applies (.NET's String.Trim) and the normal forms built on it (A3, A28, DR-01 appendix D).

// .NET's String.Trim removes the characters Char.IsWhiteSpace accepts: U+0009 to U+000D, U+0085, and the
// separators (U+0020, U+00A0, U+1680, U+2000 to U+200A, U+2028, U+2029, U+202F, U+205F, U+3000). JavaScript's own
// trim differs: it also removes U+FEFF and keeps U+0085, so it is not used.
const DOTNET_WHITE_SPACE =
  "\\u0009-\\u000D\\u0020\\u0085\\u00A0\\u1680\\u2000-\\u200A\\u2028\\u2029\\u202F\\u205F\\u3000";
const LEADING = new RegExp(`^[${DOTNET_WHITE_SPACE}]+`, "u");
const TRAILING = new RegExp(`[${DOTNET_WHITE_SPACE}]+$`, "u");

/** Removes white space from both ends, as .NET's String.Trim does. */
export function trimDotNet(value: string): string {
  return value.replace(LEADING, "").replace(TRAILING, "");
}

/** Whether nothing but .NET white space is left: legacy's required-field rule. */
export function isBlank(value: string): boolean {
  return trimDotNet(value).length === 0;
}

/**
 * The e-mail as stored, looked up and counted by the limiter: trimmed, letter case kept (A3). Uniqueness without
 * regard to case is the database's (the column's collation).
 */
export function normaliseEmail(typed: string): string {
  return trimDotNet(typed).slice(0, 50);
}

/** The security answer as hashed: trimmed, then upper-cased (DR-01 appendix D, Q-36). */
export function normaliseAnswer(typed: string): string {
  return trimDotNet(typed).toUpperCase();
}

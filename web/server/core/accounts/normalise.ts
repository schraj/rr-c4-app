// The trim legacy applies (.NET's String.Trim) and the normal forms built on it (A3, A28, DR-01 appendix D).

// .NET's String.Trim removes the characters Char.IsWhiteSpace accepts: U+0009 to U+000D, U+0085, and the
// separators (U+0020, U+00A0, U+1680, U+2000 to U+200A, U+2028, U+2029, U+202F, U+205F, U+3000). JavaScript's own
// trim differs: it also removes U+FEFF and keeps U+0085, so it is not used.
const DOTNET_WHITE_SPACE = new Set(
  "\u0009\u000A\u000B\u000C\u000D\u0020\u0085\u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A\u2028\u2029\u202F\u205F\u3000",
);

/**
 * Removes white space from both ends, as .NET's String.Trim does. Each end is walked once, so the time grows with
 * the text's length; a pattern for trailing white space backtracks over a long inner run in time that grows with
 * its square. Every character of the set is a single UTF-16 code unit.
 */
export function trimDotNet(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && DOTNET_WHITE_SPACE.has(value.charAt(start))) start += 1;
  while (end > start && DOTNET_WHITE_SPACE.has(value.charAt(end - 1))) end -= 1;
  return value.slice(start, end);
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
  return trimDotNet(typed);
}

/** The security answer as hashed: trimmed, then upper-cased (DR-01 appendix D, Q-36). */
export function normaliseAnswer(typed: string): string {
  return trimDotNet(typed).toUpperCase();
}

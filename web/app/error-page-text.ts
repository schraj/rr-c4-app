// The error page's sentences, as legacy's Error.aspx shows them (S-01.07.01).
export const ERROR_TYPE_PREFIX = "An Error Has Occured Of Type:";
export const UNKNOWN_ERROR = "Unknown Error";
export const ERROR_HELP =
  "Please try your request again. If problems continue contact AppRequests@caes.ucdavis.edu for support.";
export const HOME_LINK_TEXT = "Go to the Homepage";
export const HOME_PATH = "/";

// The type shown for each reason, legacy's table (RecruitmentConfiguration.cs:136-159).
const TYPES = new Map([
  ["unknown", UNKNOWN_ERROR],
  ["data", "Data Access Error"],
  ["auth", "Authentication Error"],
  ["querystring", "Invalid Selection"],
  ["session", "Session Expiration"],
  ["file", "File Not Found Exception"],
  ["query", "Query String Not Valid"],
  ["validation", "Object Validation Error"],
  ["mail", "Email Send Error-- Could Not Reach All Recipients"],
]);

/** The type for a reason, compared exactly, letter case included; "Unknown Error" for any other reason or none. */
export function errorTypeOf(reason: string | null): string {
  return (reason !== null && TYPES.get(reason)) || UNKNOWN_ERROR;
}

/**
 * The reason in an address's query, read as legacy's Request.QueryString["reason"] reads it: the name in any letter
 * case, and several values joined by ",", so that a repeated reason is no reason in the table; null when absent.
 */
export function reasonOf(url: URL): string | null {
  const values = [...url.searchParams].filter(([name]) => name.toLowerCase() === "reason").map(([, value]) => value);
  return values.length === 0 ? null : values.join(",");
}

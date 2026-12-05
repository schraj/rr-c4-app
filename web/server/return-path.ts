// Where a visitor goes after signing in (A5, S-01.02.06): the return address, only when it stays on this site.
// The value is resolved as legacy resolves it, against the address of the page that received the post, so a
// relative "Default.aspx" from /login gives /Default.aspx (which redirects to the home page, A36). The site is
// PUBLIC_BASE_URL's origin, never the request's host (A6).

import { queryValueOf } from "../app/query-value.ts";
import { siteMap } from "../app/site-map.ts";

const HOME_PATH = siteMap.home;

/**
 * The return address a page was asked with: its `ReturnUrl` query value, read as legacy's Request.QueryString reads
 * it (the sign-in page sends `ReturnUrl`, legacy's own links `ReturnURL`; a repeated one is its values joined by ",").
 */
export function returnAddressOf(url: URL): string | null {
  return queryValueOf(url, "ReturnUrl");
}

// A backslash, or any control character (C0, DEL or C1), anywhere in the raw value.
const REFUSED_CHARACTERS = /[\\\u0000-\u001f\u007f-\u009f]/;

/** The path and query to send the visitor to: the return address when it is on this site, otherwise `/`. */
export function safeReturnPath(returnAddress: string | null, receivingPath: string, publicBaseUrl: URL): string {
  if (returnAddress === null || returnAddress === "" || REFUSED_CHARACTERS.test(returnAddress)) return HOME_PATH;
  let resolved: URL;
  try {
    resolved = new URL(returnAddress, new URL(receivingPath, publicBaseUrl));
  } catch {
    return HOME_PATH;
  }
  if (resolved.origin !== publicBaseUrl.origin) return HOME_PATH;
  const path = `${resolved.pathname}${resolved.search}`;
  // The Location sent is relative and has exactly one leading "/" (A5).
  return isSingleRootedPath(path) ? path : HOME_PATH;
}

/** Whether a Location starts with exactly one "/", followed by neither "/" nor "\". */
export function isSingleRootedPath(path: string): boolean {
  return path.startsWith("/") && path[1] !== "/" && path[1] !== "\\";
}

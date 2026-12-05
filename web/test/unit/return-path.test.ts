// Where a visitor goes after signing in (A5): only to an address on this site, resolved as legacy resolves it.
import { expect, test } from "vitest";
import { isSingleRootedPath, returnAddressOf, safeReturnPath } from "../../server/return-path.ts";

const BASE = new URL("http://localhost:3000");
const SIGN_IN = "/login";
const CREATE = "/Login/CreateUser";

test("[A5] safeReturnPath follows same-site, relative and absolute same-origin addresses and refuses off-site, protocol-relative, scheme, backslash and control-character forms", () => {
  const followed: [string, string, string][] = [
    // Root-relative paths, with their query (OBS-08).
    ["/Applicant/ViewApplicationsInProgress.aspx", SIGN_IN, "/Applicant/ViewApplicationsInProgress.aspx"],
    ["/Error.aspx?reason=data", SIGN_IN, "/Error.aspx?reason=data"],
    // Relative paths, resolved against the page that received the post (OBS-11, OBS-13).
    ["Default.aspx", SIGN_IN, "/Default.aspx"],
    ["Default.aspx", CREATE, "/Login/Default.aspx"],
    ["../x?y=1", CREATE, "/x?y=1"],
    // Absolute addresses to this site.
    ["http://localhost:3000/Applicant/x", SIGN_IN, "/Applicant/x"],
    ["HTTP://LOCALHOST:3000/a?b=c", SIGN_IN, "/a?b=c"],
    // An encoded slash stays encoded, inside a single-rooted path.
    ["/%2F%2Fevil.example", SIGN_IN, "/%2F%2Fevil.example"],
  ];
  for (const [value, page, expected] of followed) {
    expect(safeReturnPath(value, page, BASE), `${value} from ${page}`).toBe(expected);
  }
  const refused = [
    null,
    "",
    "http://example.com/x",
    "https://localhost:3000/x",
    "http://localhost:3001/x",
    "//example.com/x",
    "///example.com/x",
    "/\\example.com/x",
    "\\\\example.com\\x",
    "/a\\b",
    "javascript:alert(1)",
    "data:text/html,x",
    "mailto:a@example.com",
    "\t//example.com",
    "/x\u0000",
    "/x\r\nSet-Cookie: a=b",
    "/x\u007f",
    "/x\u0085",
    "http://localhost:3000//example.com/x",
  ];
  for (const value of refused) {
    for (const page of [SIGN_IN, CREATE]) {
      expect(safeReturnPath(value, page, BASE), `${JSON.stringify(value)} from ${page}`).toBe("/");
    }
  }
});

test("[A5] no accepted value yields a Location starting with // or /\\", () => {
  const pieces = [
    "/",
    "//",
    "\\",
    "/\\",
    ".",
    "..",
    "x",
    "%2F",
    "%5C",
    "?",
    "#",
    ":",
    "@",
    "http:",
    "localhost:3000",
    " ",
    "\t",
    "　",
  ];
  const values = new Set<string>();
  for (const a of pieces) for (const b of pieces) for (const c of pieces) values.add(`${a}${b}${c}`);
  for (const value of values) {
    for (const page of [SIGN_IN, CREATE]) {
      const location = safeReturnPath(value, page, BASE);
      expect(isSingleRootedPath(location), `${JSON.stringify(value)} gave ${location}`).toBe(true);
      expect(location.startsWith("//") || location.startsWith("/\\"), JSON.stringify(value)).toBe(false);
    }
  }
});

test('[A5] the return address is read as legacy\'s Request.QueryString reads it: the name in any case, a repeated one joined by ","', () => {
  expect(returnAddressOf(new URL("http://x/login?returnurl=%2Fa"))).toBe("/a");
  expect(returnAddressOf(new URL("http://x/login?ReturnUrl=%2Fa&RETURNURL=%2Fb"))).toBe("/a,/b");
  expect(returnAddressOf(new URL("http://x/login?other=1"))).toBeNull();
  expect(
    safeReturnPath(
      returnAddressOf(new URL("http://x/login?ReturnUrl=%2Fa&ReturnUrl=%2Fb")),
      "/login",
      new URL("http://x"),
    ),
  ).toBe("/a,/b");
});

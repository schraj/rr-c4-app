# DR-06: Addresses and the return address

Status: approved by the operator (his review of 2026-12-04 on commit `86f92c5`, pull request #423). **Replaced by [DR-13](DR-13-addresses-without-aspx.md)** after his answer to question #419, "We should remove the .aspx". Its decision and summary stay as approved, as a record; DR-13 governs the addresses, and DR-06's return-address check and relative redirects stand within it.

## Decision

The new application answers at legacy's addresses and reads the return address from `ReturnUrl` in any letter case. One server-side check follows a return address only when it resolves to a path on this site, and every redirect is relative.

## Summary

- **Chosen:** legacy's paths and parameter. Links legacy's own pages emit (for example `ReturnURL` links) keep working, and the address bar shows what it showed before. No regression is added.
- **Cost:**
  - `.aspx` paths in a Node application look odd to a newcomer. The README explains why.
  - The return-address check resolves the value against the site's configured origin (`PUBLIC_BASE_URL`), against the path of the page that received it, as legacy does: `Default.aspx` leads to `/Default.aspx` from sign-in and `/Login/Default.aspx` from creation (OBS-13), and an absolute address to this site is followed (OBS-11). It refuses every off-site, scheme, backslash and control-character form, as legacy does (OBS-08), and checks the final `Location`.
- **Rejected:**
  - New paths with permanent redirects from the old ones. The address bar would differ and the parameter would be renamed, which is a regression with no allowed kind, and alias code would be needed for nothing a user asked.
  - New paths without redirects. This would also break the sign-in links legacy's own pages send.
- **Specs never compare addresses.** They read the page a user lands on, as the parity contract requires; a followed return address is shown with `/Error.aspx?reason=<x>`, which both applications have.
- **Revisit if:** the operator rules that address-bar paths are not observable behaviour.

## Read first in the briefing

Walkthrough 1, step 4 (`ReturnURL` from a position page, kept through account creation) and steps 8–9 (signing in); glossary entry "Return address".

---

## Appendix A: the alternatives

Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md` (for DR-11, added after the operator's first review, `records/DSN-02-dr11-subagent-inputs.md`); `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).

### DR-06-a: As legacy, keep legacy's addresses and return-address parameter

#### The alternative

The new application answers at legacy's own addresses (`/login.aspx`, `/Login/CreateUser.aspx`, `/Default.aspx` and `/`, `/Error.aspx?reason=…`) and reads the return address from the `ReturnUrl` query parameter, matching the name in any letter case as ASP.NET does (`ReturnURL` and `returnurl` work too). Anonymous requests under `/Applicant/` are sent to `/login.aspx?ReturnUrl=<path>`.

#### What would be built

- **One route table** (`server/src/routes/paths.ts`) holding the legacy paths as constants. Every link, redirect and test driver imports them from there. Express 5.x (5.3.0 current) matches routes without regard to case by default (`caseSensitive: false`), which matches IIS: `/LOGIN.ASPX` works on both. The `.` in a path is a literal in path-to-regexp v8. `/` and `/Default.aspx` serve the same home page, as IIS's default document does.
- **If DR-02 chooses an SPA:** React Router 8.x routes use the same constants. Vite 8.x's dev fallback rewrites any `GET` that accepts `text/html` to `index.html`, whatever the extension (checked in `htmlFallback.ts` on Vite `main`), so `.aspx` paths need no extra configuration. In production, Express serves `index.html` for these paths with `Content-Type: text/html` set explicitly, so `nosniff` (QR-18) has nothing to guess.
- **`returnAddress.ts`** (about 30 lines with unit tests) has two jobs:
  1. Read the parameter case-insensitively. Express 5's default query parser keeps the exact letter case of a key, so a plain `req.query.ReturnUrl` would miss `ReturnURL`. That is the name the position pages use and `CreateUser.aspx` receives (OBS-03).
  2. Accept the value only when it is a same-site path: it starts with one `/` and the next character is neither `/` nor `\`. Anything else, including an absolute URL, gives `/Default.aspx` (OBS-03).
- **The applicant-area guard** is middleware on `/Applicant/*`. It redirects an anonymous visitor to `/login.aspx?ReturnUrl=` plus the path and query, percent-encoded with lowercase hex (`%2fApplicant%2f…`) as `HttpUtility.UrlEncode` produces. For a signed-in applicant, it hands over to DR-08's "not built" handling.
- **Redirects** are relative `Location` values built from the constants, never from `Host` (QR-16).

#### How it meets the requirements

- **S-01.01.06, S-01.01.11:** after creation the user goes to `ReturnURL` or `/Default.aspx`, the same targets legacy chooses through `FormsAuthentication.RedirectFromLoginPage` (`Login/CreateUser.aspx.cs:47`).
- **S-01.02.01:** the "New User?" link is `/Login/CreateUser.aspx` and drops the return address, as legacy does. "Forgot Password?" points to legacy's reset path, which DR-08 covers as not built.
- **S-01.02.02, S-01.02.06:** the return address is honoured, off-site addresses go home, and `/APPLICANT/…` keeps its letter case (OBS-03).
- **S-01.02.07:** the Kerberos/CAS sentence is hidden when the return address contains `/applicant/` in any case (`login.aspx.cs:39-48`). The raw parameter is read under the same name, so this test is identical on both applications.
- **S-01.03.01:** sign-out goes to `/Default.aspx` (`MasterPage.master.cs:143`).
- **S-01.04.01-03:** the menu and home links have legacy's targets. "In Progress Applications" is `/Applicant/ViewApplicationsInProgress.aspx`, which leads to sign-in with that return address, as on legacy.
- **S-01.07.01:** `/Error.aspx?reason=auth|data|…` maps a reason to its type exactly as `Error.aspx.cs:16-22` does.
- **QR-16:** relative redirects only, and an integration test sends a forged `Host` header.
- **QR-18:** the content type is set explicitly.
- **Parity suite:** both drivers navigate to the same paths and return `location.pathname + search` as the browser shows it. A spec such as "after sign-in the user is on `/viewPositions.aspx`" therefore compares literally equal strings, with no translation in either driver (parity contract, lines 22 and 29). The specs that rely on this are those for S-01.02.06 and S-01.07.01 and the off-site redirect cases. Under new paths, the drivers would either return different strings, which shows up as a difference, or map them, which is forbidden.

**Where it does not meet a requirement:** none of the slice's stories, but the addresses carry a technology name (`.aspx`) that no longer describes the system. That has no cost to users and a small one to readability.

#### Differences from legacy a user could observe

- **None in the addresses themselves.**
- The return-address check is stricter if legacy follows `/\host` (see Risks). If it does, that is a fix of an exposure (open redirect). It would be a `legacy-bug` with a legacy pin when a spec can show it, otherwise a question item.
- The server's 404 page for unknown paths is out of this decision and covered by "framework error page text is not expected".

#### Cost

- **Build:** lowest of the alternatives. There are no redirect rules. There is one constants file, the return-address helper and the guard, about half a day.
- **Run:** nothing extra.
- **Test:** cheapest for parity. The drivers share navigation code, which cuts code that would otherwise drift. The legacy job's cost is unchanged.
- **Reverse later:** moderate and well-contained. Moving to clean paths is a change to one constants file plus 301 redirects from the old paths (that is alternative b), so bookmarks and the links in mails already sent still work. Keeping legacy paths now never strands an outside link. Choosing new paths first and reverting would break links handed out in between.
- **Coexistence:** legacy's unbuilt pages (position details) link to `/login.aspx?ReturnURL=…` and `/Login/CreateUser.aspx?ReturnURL=…`. If the two applications are ever served side by side behind one host, those links reach the new sign-in with no rewrite rules.

#### Risks and unknowns

- **How strictly .NET 4.0 checks the return address.** `FormsAuthentication.GetReturnUrl` relies on `IsPathOnSameServer`. Only absolute and `//` forms were observed (OBS-03). `/\example.com`, `%2f%2fexample.com` and `%5c` variants were not tried.
  - Spike: a legacy-only Playwright run of those three values, under one hour, under the `rr-c4-` prefix.
  - If legacy refuses them, the helper matches legacy exactly.
  - If legacy follows them, the new application still refuses them, and the difference is recorded as a fix of an exposure (a `legacy-bug` with a pin).
- **Lowercase percent-encoding (`%2f`).** It only matters if a spec reads the sign-in page's address after the guard. The helper reproduces it, and a unit test pins it.
- **A repeated parameter** (`ReturnUrl=a&ReturnUrl=b`). ASP.NET joins the values with a comma, which the check then refuses, so the user goes home. The new application should do the same, and a unit test covers it.
- **The parameter in any letter case** is an easy thing to get wrong. A parity spec uses `ReturnURL` on create and `ReturnUrl` on sign-in, so both forms are tested on both applications.
- **Perception:** reviewers may read `.aspx` in a Node application as clutter. The decision record must say this is deliberate: it gives link compatibility and driver-free parity.

### DR-06-b: New paths with permanent redirects from legacy's paths

#### The alternative

The new application uses plain paths (`/sign-in`, `/create-account`, `/`, `/error`) and one return-address parameter, `returnUrl`. A redirect table answers legacy's paths (`/login.aspx`, `/Login/CreateUser.aspx`, `/Default.aspx`, `/Error.aspx`) with a 301 to the new path, matching the path in any letter case. It keeps the query string and carries `ReturnUrl`/`ReturnURL` over as `returnUrl`. Old bookmarks, links in mail already sent and links from other sites keep working.

#### What would be built

- **One route table** (`server/src/routes/paths.ts`): a constant that maps each page to its new path and its legacy aliases, e.g. `signIn: { path: '/sign-in', legacy: ['/login.aspx'] }`. Every link, form action and redirect in the server and the React pages is built from this table and is never typed by hand.
- **Legacy-alias middleware** (`server/src/http/legacyRedirects.ts`, about 40 lines, Express 5.x). It answers GET and HEAD on an alias with `301`, a **relative** `Location` (QR-16), and `Cache-Control: max-age=86400` so a browser does not cache the 301 forever (see reversal). It looks up query keys without regard to case, as ASP.NET does: `ReturnUrl`, `ReturnURL` and `returnurl` all become `returnUrl`. `reason` is kept for `/error`. Other methods on an alias get the ordinary 404. Express matches routes case-insensitively by default (`caseSensitive: false`), and the table lowercases the path before lookup, so `/LOGIN.ASPX` behaves as it does on IIS.
- **Return-address check** (`server/src/http/returnAddress.ts`): one function used by sign-in, account creation and the alias middleware. It accepts only a value that resolves to the same origin when parsed against a fixed placeholder base with `new URL()`. Absolute, protocol-relative (`//x`) and backslash forms (`/\x`) fall back to `/`, as legacy sends off-site addresses to home (OBS-03). An accepted return address that is itself a legacy alias (`/Default.aspx`, `/PositionDetails.aspx?…`, the form legacy's own pages build at `RecruitmentWeb/PositionDetails.aspx:108`) is followed. The alias redirect or the not-built handling of DR-08 then answers it, so a return address is never rewritten in two places.
- **Applicant area** keeps the prefix `/applicant/`, so the rule "hide the Kerberos sentence when the return address contains `/applicant/`, any case" (S-01.02.07) applies unchanged to both old and new forms.
- No new dependency. No database tables.

#### How it meets the requirements

- **S-01.01.01–.11 (create):** the form is at `/create-account?returnUrl=…`. On success (S-01.01.06, .11) it redirects to the checked return address or `/`. `/Login/CreateUser.aspx?ReturnURL=%2fviewPositions.aspx` arrives with the return address intact.
- **S-01.02.01:** the "New User?" link goes to `/create-account` *without* the return address, as legacy does. This is kept even though it looks wrong.
- **S-01.02.02, .04, .08:** sign-in at `/sign-in`. On success it redirects to the return address or `/`. On failure it stays on `/sign-in` with the query string kept.
- **S-01.02.06:** off-site return addresses go to `/`. An applicant page (not built) would redirect to `/sign-in?returnUrl=/applicant/…`.
- **S-01.02.07:** met (see "Applicant area" above). The staff branches are not built.
- **S-01.03.01:** "Logout" goes to `/`.
- **S-01.04.01–.03:** the menu entries "Sign In (Existing Users)" and "Create Account (New Applicants)" point to the new paths without a return address. Home is `/`, and `/Default.aspx` redirects to it.
- **S-01.07.01:** the error page is at `/error?reason=auth|data|…` and shows the same type texts. `/Error.aspx?reason=x` redirects there.
- **QR-16 (floor):** every `Location` is relative and built from the route table, never from `Host`. The test `[QR-16]` sends a forged `Host` to an alias and to sign-in.
- **QR-18:** the redirect responses carry the security headers too, because the header middleware runs before the alias middleware.
- **QR-15:** test-only routes are not aliased.
- **Does not meet:** a user can see a different path in the address bar. This is not one of the allowed kinds (see below).

#### Differences from legacy a user could observe

1. **Address-bar paths and the parameter name** (`/sign-in?returnUrl=` instead of `/login.aspx?ReturnUrl=`). No allowed kind covers this. It is a defect under neither half of the rule, and it is not a floor item. It must be listed in `docs/differences.md` as a **regression, with the recommendation to accept it** (or as a `question` for the owner). This is the alternative's honest cost.
2. **One extra redirect step** when an old path is opened. The page reached is the same. This is part of the same regression entry.
3. **POST to an old path** (only possible from a cached legacy page) gets 404 instead of a postback. This is part of the same entry.
4. Off-site return addresses, the no-return-address "New User?" link, and case-insensitive paths are **unchanged**.

#### Cost

- **Build:** small. It is one table, one middleware and one checking function, plus about 10 integration tests (each alias, case, both parameter spellings, off-site, backslash, forged Host).
- **Run:** none.
- **Test / parity:** specs never touch URLs (parity contract). Each driver maps "open sign-in with return address X" to its own path, which is navigation, not translation. Drivers must recognise the page by what it shows (heading, form), not by its URL. The "sends to home after sign-in" specs then compare like with like. One spec cannot be a parity spec: "an old link `/login.aspx?ReturnUrl=…` still works". It is `one-side-only` on the new application, because on legacy it is not a redirect at all. Its return address must point to a page both applications have, so in this slice only home or the sign-in and create-account pages. No extra CI minutes.
- **To reverse later:**
  - *To legacy paths:* swap the table's `path` and `legacy` entries and reverse the redirects. Drivers change one line per page. Browsers that cached an old 301 could otherwise loop; the 1-day `max-age` is there to bound that. Nothing is deployed, so today there are no such browsers.
  - *To drop the redirects (DR-06-c):* delete the middleware.
  - Each direction is under a day's work, because every path comes from one table.

#### Risks and unknowns

- **The regression entry may be refused** by the reviewer or owner. Then this alternative collapses into DR-06-a, at the reversal cost above.
- **Legacy's exact acceptance of odd return addresses** is not established: backslashes, encoded `%2f%2f`, and `javascript:` values given relative to the app. If the new check is stricter, a spec on legacy would show it. A stricter check is defensible as a `legacy-bug` (open redirect, exposure) only if legacy can be shown to follow an off-site address.
  - *Spike:* at most 1 hour, legacy-only Playwright against the VM under a `rr-c4-` prefix. Feed 6 crafted `ReturnUrl` values and record each `Location`.
  - *Results:* all go to home → copy that behaviour. Any goes off-site → the stricter check becomes a `legacy-bug` with a legacy pin.
- **Links to pages that are not built** (`/viewPositions.aspx` as a return address) depend on DR-08's choice. The redirect table must not invent new paths for pages that do not exist yet.

### DR-06-c: New paths only, no redirects from legacy's paths

#### The alternative

The new application answers only on its own paths: `/` (home), `/sign-in`, `/create-account`, `/sign-out` (POST), `/error?reason=…`. Legacy's `.aspx` paths are not recognised and get the ordinary not-found page. The return address is a single query parameter, `returnUrl`, on `/sign-in` and `/create-account`. Only a same-site relative path is honoured; anything else sends the user home, as legacy does (OBS-03).

#### What would be built

- **One route table** (`src/shared/routes.ts`) that both the server and the React front import: `{ home: '/', signIn: '/sign-in', createAccount: '/create-account', signOut: '/sign-out', error: '/error' }`. A helper builds `signIn({ returnUrl })`. No path string appears anywhere else (lint rule: no string literal starting with `/` outside `routes.ts` in `src/`).
- **Routing** stays with whatever DR-02 picks (Express 5 routes, or React Router 7 routes). Both match without regard to case and ignore a trailing slash by default. That keeps legacy's case-insensitive behaviour (IIS) for the new paths at no cost.
- **Return-address check** (`src/server/returnUrl.ts`, about 15 lines). The value is parsed with WHATWG `new URL(value, 'http://internal.invalid')` and accepted only if the resulting origin is that placeholder origin and the raw value starts with `/` but not `//` or `/\`. The redirect is then sent as the relative `pathname + search`. The request's `Host` is never read (QR-16). The legacy parameter's spelling varies (`ReturnUrl`, `ReturnURL`). The new app reads only `returnUrl`, matched exactly.
- **Error page** at `/error`, keeping legacy's `reason` values (`auth`, `data`, `session`, `file`, `query`, `querystring`, `validation`, `mail`) and their texts (S-01.07.01).
- **Not-found page** for any other path, including `/login.aspx`: a plain page with a "Go to the Homepage" link, status 404.
- **Drivers**: the new driver's `openSignIn({ returnTo })`, `openCreateAccount(...)` and `openErrorPage(reason)` build new paths from `routes.ts`. The legacy driver builds `.aspx` paths. Specs name pages, never URLs (parity contract: "a spec never touches a selector, URL or framework detail").

#### How it meets the requirements

- **S-01.01.06, S-01.02.02**: success goes to the return address or to `/`. Covered.
- **S-01.02.06**: an off-site address (absolute or `//host`) goes home. That is covered on both targets with the same input value. For an *on-site* return address, the spec needs a page that exists on both apps. The applicant area and the position list are not built, so the spec uses the error page with a reason: `returnTo = errorPage('query')`. That is `/Error.aspx?reason=query` on legacy and `/error?reason=query` on new, and both should show "Query String Not Valid". The first criterion (applicant pages send you to sign-in) cannot be shown until an applicant page exists. It depends on DR-08.
- **S-01.02.07**: the Kerberos sentence is hidden when the return address contains `/applicant/`. If the new app's future applicant area keeps the prefix `/applicant/`, the same rule carries over unchanged. This alternative reserves that prefix. Nothing under it is built.
- **S-01.02.01, S-01.04.01**: the "New User?" link and the menu's "Sign In"/"Create Account" links go to `/create-account` and `/sign-in` without a return address, as legacy does.
- **S-01.03.01**: Logout ends at `/`.
- **S-01.07.01**: `/error?reason=…` with the same reason table.
- **QR-16**: met by design. All redirects are relative, and nothing reads `Host`. An integration test with a forged `Host` checks every redirect (`Location` never absolute).
- **QR-18**: unaffected. The headers are applied to the not-found page too.
- **QR-04**: the cookie path stays `/`.
- **Not met**: any criterion that is literally about legacy's address (none in the slice's stories name the `.aspx` path itself). A user with a bookmark to `/login.aspx` is not served.

#### Differences from legacy a user could observe

1. **Addresses in the address bar differ** (`/sign-in` instead of `/login.aspx`, etc.). None of the allowed kinds fits: this is not a floor item, not an owner item and not a defect fix. It must be listed in `docs/differences.md` as a **regression, with the recommendation to accept** it. Reason: no story names the path, and nothing is deployed.
2. **Old bookmarks and outside links** to `/login.aspx`, `/Login/CreateUser.aspx`, `/Default.aspx` and `/Error.aspx` give "not found" instead of the page. This is also a **regression**, and the more serious one. Recommendation: accept it while nothing is deployed, and add redirects (DR-06-b) before any cut-over.
3. **The return parameter's name and spelling**: `returnUrl` only, matched exactly, where legacy accepts any case. This is visible only in the address bar. It is a regression, recommended to accept.
4. **Unknown paths** give the new app's not-found page instead of IIS's. Framework error-page text is not expected to match.

#### Cost

- **Build**: the lowest of the three. There is no redirect table, no rewriting of legacy query strings, and no tests for redirects. About half a day, mostly the return-address check and its tests.
- **Run**: nothing extra.
- **Test**: drivers map page names to paths on each side, which both drivers need anyway. The parity suite needs no special handling. One integration test covers return-address acceptance and rejection (`/x`, `//evil`, `/\evil`, `http://evil`, `javascript:`). CI cost is unchanged.
- **Reverse later**: cheap in one direction and moderate in the other.
  - Adding redirects from legacy paths later (moving to b) is additive: a small redirect table plus tests, about half a day. No existing route changes.
  - Moving to legacy paths (a) means changing `routes.ts` and the new driver. Because path strings live only in `routes.ts` (enforced by lint), that is mechanical.

#### Risks and unknowns

- **The differences list carries three regressions** that need the owner's acceptance. If he refuses, the fix is DR-06-b (additive). The risk is to the record, not to the code.
- **Driver mapping looks like translation.** A reviewer may read "page = error/query" being resolved to different URLs per target as the driver hiding a difference. The defence is that this is navigation input, which the contract puts in the driver, not output read back. Every assertion about results stays on page content.
- **Cut-over or coexistence**: new paths do not collide with legacy's. A reverse proxy could therefore route `/sign-in` to the new app and `*.aspx` to legacy on one host. But legacy pages link to `/login.aspx?ReturnURL=…` (e.g. position details, S-02 stories), and those links would keep reaching legacy's sign-in, not the new one. Only redirects (b) or legacy paths (a) fix that. Nothing is deployed in this run.
- **Spike**: none needed. A 30-minute check of the chosen router's case-insensitivity, trailing-slash handling and encoded-slash handling (`%2F`, `%5C` in `returnUrl`) settles the open details. If the router turns out case-sensitive, set its option. If `%5C` decoding lets `/\evil` through, reject backslashes before parsing.

## Appendix B: the attack

Written by a separate subagent that wrote none of the alternatives, testing each against the named requirements. Story criteria are cited as they stood before record REV-02 moved the criteria that need the campus sign-on to S-09.01.01; for example, S-01.02.07 criterion 2 (and S-01.04.01 crit. 3 and S-01.04.03 crit. 2, their CAS parts) are now criteria of S-09.01.01.

### Attack on DR-06: addresses (URLs) and the return address

Read: `context.md`, `decisions.md`, DR-06-a/b/c, `requirements.json` (E-01), `docs/quality-requirements.md` (QR-04, QR-16, QR-18), `records/OBS-03`, B-08, `parity-contract.md`. Library facts checked with `npm view` and by running `encodeurl@2` and WHATWG `URL` in Node. I sent no HTTP to the legacy VM.

#### Facts checked

- **Current versions (npm):** Express 5.3.0, which uses router ^2.2.0 and so path-to-regexp ^8; react-router 8.5.3; vite 8.4.1.
  - Case-insensitive matching by default and a literal `.` are correct in all three.
  - c says "React Router 7"; the current major is 8. That does not affect c's argument.
- **Backslashes.** `res.redirect` passes `Location` through `encodeurl@2`, which **does not encode `\`**: `/\evil.com` goes out unchanged. It does encode a tab (`/%09/evil.com`). The framework does not neutralise backslash forms.
- **How browsers parse.** WHATWG `URL` strips tabs and newlines and treats `\` as `/`. `new URL('/\t/evil.com', base)` and `new URL('/\\evil.com', base)` both resolve to origin `http://evil.com` (I ran both).
- **Legacy (OBS-03).**
  - Absolute and `//` return addresses go to `/Default.aspx`.
  - On-site paths keep their letter case.
  - The guard emits lowercase `%2f`.
  - The menu's "Sign In" and "Create Account" drop the return address.
  - Backslash, tab and encoded forms were **not observed**. All three alternatives say so correctly.

#### Gaps common to all three

- **The applicant-area guard is required now.** S-01.04.01 criterion 3 and S-01.02.06 criterion 1 are in the slice: "In Progress Applications" must lead to sign-in with that page as the return address. So the guard is needed even though nothing behind it is built.
  - a builds it.
  - b only says an applicant page "would redirect".
  - c wrongly says criterion 1 "cannot be shown until an applicant page exists".
  - After sign-in the user lands on DR-08's not-built handling. None of the three states this coupling.
- **S-01.02.07 criterion 2 is unanswered.** It says a return address under `/Authorized/` or `/Review/` goes straight to CAS. Staff sign-on is not built, and none of the three says what the new application does instead. Each needs a recorded `one-side-only` or not-built entry.
- **QR-16 (floor) and QR-18 hold in all three.** Every `Location` is relative and built from constants; a forged-`Host` test is named in each. Headers apply to redirects and 404s.

#### DR-06-a: keep legacy's paths and `ReturnUrl`

| Requirement | Verdict | Reason |
|---|---|---|
| First priority / difference kinds | **holds** | No observable address difference. a is the only alternative that adds no regression. |
| S-01.01.06, .11, S-01.02.02, S-01.03.01, S-01.02.01, S-01.04.01-03, S-01.02.07 crit. 1, S-01.07.01 | holds | The targets and links are identical to legacy's (`CreateUser.aspx.cs:47`, `MasterPage.master.cs:143`). The guard is built. |
| S-01.02.06 crit. 3 (off-site) | **at risk** | See the check below. |
| Economy | at risk (minor) | Lowercase-hex reproduction and the repeated-parameter rule are justified only if specs read URLs. |
| Parity contract | **fails as argued** | a's main claimed benefit is that drivers return `pathname + search` and specs compare URL strings. The contract says "a spec never touches a selector, URL or framework detail". Planning a spec around `ReturnURL` versus `ReturnUrl` also puts URLs in specs. The legitimate benefit is smaller: navigation inputs are shared and the new driver needs no path table. |

**The return-address check is wrong as written.** a accepts a value when it starts with one `/` and the next character is neither `/` nor `\`.
- That accepts `/\t/evil.com`.
- Through `res.redirect` the tab is encoded, so a server-side redirect is safe.
- If DR-02 chooses an SPA and the client navigates to the return address, the browser strips the tab and goes to `evil.com`. That is an open redirect, an exposure contrary to S-01.02.06 criterion 3.
- **Fix:** adopt b/c's origin comparison. Run it once, on the server. Keep a's prefix test as a second guard.

**Unsupported claim.** a says a repeated `ReturnUrl=a&ReturnUrl=b` is "joined with a comma and refused". That is plausible from `NameValueCollection`, but it was not observed. Either pin it with the spike below, or drop it: no story asks for it.

**Couplings.**
- **DR-02.** Plain forms would bind the form action to `.aspx` permanently. That is acceptable.
- **DR-08.** Return addresses such as `/viewPositions.aspx` reach a not-built page on the new application. That holds under every alternative, not only a.

#### DR-06-b: new paths with 301s from legacy's

| Requirement | Verdict | Reason |
|---|---|---|
| First priority / difference kinds | **fails** | The address bar shows different paths and a different parameter name. No allowed kind covers this, so it is a regression by definition, and b admits it. The gain is readability only. |
| S-01.01.06, S-01.02.02, S-01.03.01, S-01.07.01 | holds | The same page is reached. Old links still work. |
| S-01.02.06 crit. 1 / S-01.04.01 crit. 3 | **at risk** | The guard is not specified. |
| Return-address check | holds | Origin comparison with `new URL()` rejects the tab and backslash forms (verified). |
| Economy | **fails (minor)** | The alias middleware, query-key rewriting, the `Cache-Control` policy on 301s and about 10 integration tests exist only because b chose new paths. No story, QR or statement asks for them. |
| Testing | **wrong claim** | b calls "an old link still works" `one-side-only`. Legacy can run it: `/login.aspx?ReturnUrl=X` is plain sign-in there. A driver action such as `followBookmarkedSignInLink(X)` makes it a parity test. Calling it one-side-only would misuse the kind. |

**Hidden costs.**
- Two parameter spellings live forever: `ReturnURL` arrives through the aliases and `returnUrl` is native.
- Re-encoding during the rewrite changes `%2f` to `%2F`. That is harmless, but it needs a test.
- If DR-08-c links unbuilt pages to legacy, the aliases must never shadow a legacy path that DR-08 links to.

#### DR-06-c: new paths only, no redirects

| Requirement | Verdict | Reason |
|---|---|---|
| First priority / difference kinds | **fails** | There are three regressions. The worst: `/login.aspx` returns 404, so an applicant who follows a link that legacy's own pages emit (`ReturnURL` links from position details) **cannot sign in from it**. That is a lost capability, not a cosmetic difference. |
| S-01.02.06 crit. 1 | **fails as written** | c defers it, but S-01.04.01 criterion 3 needs the guard now. |
| S-01.02.06 crit. 2-3, S-01.01.06, S-01.03.01, S-01.07.01 | holds | c proves "lands on the return address" with the error page plus a reason, read by its content. Both applications have that page, so no unbuilt page is touched. This is the best answer of the three; adopt it whichever alternative wins. |
| Return-address check | holds | The strongest of the three: origin comparison, a prefix test, and a redirect to the parsed `pathname + search`. |
| Economy | **at risk** | The lint rule "no string literal starting with `/` outside `routes.ts`" goes beyond any requirement. It will fire on regexes, asset paths and tests unless scoped carefully. As a gate, it needs its own reviewed pull request. |
| Parity | holds | The driver maps a page name to a path, which is navigation input. c names the translation risk correctly. |

**Hidden cost.** If the owner refuses the regressions, c becomes b. The code change is additive, but `docs/differences.md`, the specs and the design-changes log all churn.

#### Conclusion

**DR-06-a survives best.** It is the only alternative that adds no difference outside the allowed kinds, which is decisive under the first priority, and it is the cheapest to build. Two conditions apply.

1. **Replace a's character check with b/c's origin comparison, run once on the server.** As written, a admits `/\t/evil.com`, which becomes an open redirect if DR-02 navigates client-side.
2. **Drop the "specs compare URLs" argument; the contract forbids it.** Use c's error-page-with-reason technique instead. Keep lowercase `%2f` and the repeated-parameter handling only if a content-reading spec needs them.

Whichever alternative wins, the record must also state what happens with S-01.02.07 criterion 2 and where the guard lands (DR-08).

**What would change this.** If the operator rules that address-bar paths are not observable behaviour for the differences rule, or accepts the regression at a gate, then b is the more maintainable choice. c never beats b, because it strands the links legacy's own pages emit.

**Spike.** Under an hour, legacy-only Playwright, prefix `rr-c4-`, one writer, reading only `Location`. Feed the sign-in page these return addresses: `/\example.com`, `/%5cexample.com`, `%2f%2fexample.com`, `/%09/example.com`, `javascript:alert(1)`, a repeated `ReturnUrl`, and `/Authorized/x`.
- If any goes off-site, the stricter check is a `legacy-bug` with a legacy pin.
- If none does, the check matches legacy exactly.
- `/Authorized/x` settles S-01.02.07 criterion 2.

## Change log

- Created with the design pull request.
- Revised in the same pull request after the design attack (`docs/design-attack.md`).
- Approved by the operator in his review of 2026-12-04 on `86f92c5`.
- After the approval (commit `ec7ec8d`, logged in `docs/design-changes.md`): appendix A's note on the subagents' inputs names record DSN-02.
- After the operator's answer to #419: the status line names DR-13, which replaces this record (logged in `docs/design-changes.md`).

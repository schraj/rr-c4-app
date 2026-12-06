# DR-03: Sign-in session

Status: approved by the operator (his review of 2026-12-04 on commit `86f92c5`, pull request #423).

## Decision

A sign-in is a sealed cookie made by `iron-session`, with no session store, lasting 120 minutes from its last renewal; a request renews it only after 60 minutes, signing out never does, and "Remember me" makes the cookie persistent.

## Summary

- **Chosen:** a sealed cookie through one maintained library. There is no table and no read per request. It behaves like legacy's forms ticket, including the half-lifetime renewal (QR-01, QR-02). Several browsers can be signed in at once, and signing out ends only the browser that signs out (QR-03).
- **Cost:** a cookie copied before sign-out stays valid until it expires. Legacy's ticket behaves the same way, so this is not a difference; nor is a renewal of a sign-in over 60 minutes old that was already in flight when the user signed out. The cookie is `Secure`, so the application must be served over HTTPS or on `localhost`, and changing the secret signs everyone out. Password change and reset (not built) will need a version number on the account to end other sign-ins. Three functions own all session handling (`signIn`, `signOut`, `currentUser`, statement A7), so a later move to server sessions changes one module.
- **Rejected:**
  - Server sessions in SQL Server. No maintained SQL Server store fits, so it means a hand-written store, more code, and a database read per request that nothing asks for.
  - JSON Web Tokens with refresh tokens. 250–350 lines, two cookies, and an expiry behaviour that matches neither legacy nor QR-01.
- **Revisit if:** password change or reset, or "sign out everywhere", is built; or the reviewer judges that a ticket still valid after sign-out exposes data.

## Read first in the briefing

Walkthrough 1, steps 7–9 (sign out, then sign in again); glossary entries "Sign-in name" and "Remember me" (the box itself is not ticked in any walkthrough step).

---

## Appendix A: the alternatives

Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md` (for DR-11, added after the operator's first review, `records/DSN-02-dr11-subagent-inputs.md`); `parity-contract.md` is the parity skill's contract (archived at handover in the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/.claude/skills/parity-e2e/references/`).

### DR-03-a — As legacy: a self-contained, signed and encrypted cookie ticket

#### The alternative

The sign-in is a sealed ticket (encrypted and authenticated) carried whole in one HttpOnly cookie, as ASP.NET forms authentication does in legacy (`RecruitmentWeb/Web.config:93`, `protection="All"`). The server stores no sessions. Each ticket expires 120 minutes after the last request and is re-sealed as the user goes. With "Remember me" the cookie is persistent, otherwise it lasts for the browser session.

#### What would be built

- **Library:** `iron-session` 9.1.x (npm, Nov 2026; needs Node ≥ 22.13, ESM; depends on `iron-webcrypto` and `cookie`). It seals with the Iron format, AES-256-CBC plus HMAC-SHA256. Its `getIronSession(req, res, options)` works with plain Node, Express or Fastify request and response objects, so it does not depend on the outcome of DR-02. Nothing is hand-written for crypto.
- **One module, `server/src/auth/session.ts`** (the only place that touches the cookie):
  - Ticket payload `{ v: 1, accountId, name, persistent, issuedAt, lastSeenAt }`. Times are numbers (iron-session v9 rejects `Date`). `name` is the e-mail **as typed at sign-in**, which the header shows (S-01.02.08).
  - `signIn(res, account, typedName, remember)`, `signOut(res)` (`session.destroy()`, which sends an expired cookie) and `currentUser(req, res)`.
  - Middleware runs on every request. If `now - lastSeenAt > 120 min`, the ticket is treated as empty and the cookie is destroyed. Otherwise `lastSeenAt` is renewed and the ticket re-sealed. The idle limit is checked from our own timestamp, not only from Iron's `ttl` (set to 120 min as a backstop), so a session cookie with no expiry date still ends after 120 idle minutes (QR-01). A persistent ticket gets `cookieOptions.maxAge = 7200` each time it is re-sealed. A non-persistent one is written with no `maxAge`/`expires`, which makes it a browser-session cookie.
  - Cookie: name from configuration (default `rr_auth`), `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` **on by default**. Local and CI runs over HTTP switch it off explicitly in configuration (floor: no unsafe default in the repository).
  - The key comes from `SESSION_KEYS`, a JSON map of numbered keys of at least 32 characters each, so keys can be rotated (`{2:…,1:…}`). There is no default: the server refuses to start without it. `onUnsealError` logs `invalid` and `unknown-password` (but not `expired`) with the request path, never the cookie value (QR-08, QR-09).
- **Database:** no session table. Sign-in reads the account; requests do not.

#### How it meets the requirements

- **S-01.02.02 / QR-01:** a sign-in without "Remember me" uses a session cookie and ends after 120 idle minutes. Every request renews it. Integration test `[QR-01]` uses fake timers (`Date.now`) and checks a request at 119 minutes (accepted, renewed) and one after 121 minutes of idleness (refused).
- **S-01.02.03 / QR-02:** a remembered sign-in uses a persistent cookie with `Max-Age` 7200, re-issued on use. Nothing else is remembered: the user name is not stored in the cookie for pre-filling.
- **S-01.01.06, S-01.01.11:** creating an account calls `signIn(…, remember=false)`. Creating one while signed in overwrites the cookie, so the new account replaces the old one, as in legacy.
- **S-01.03.01 / QR-03:** sign-out destroys only this browser's cookie. Other browsers keep independent tickets, exactly the behavior seen in OBS-05. Sign-out also ends a remembered sign-in.
- **S-01.02.04, S-01.02.08:** a failed sign-in writes no cookie. An inactive account still signs in (the ticket does not check `isActive`).
- **S-01.02.06:** the middleware gives route guards `currentUser`. The return address belongs to DR-06.
- **QR-04:** HttpOnly, `Path=/`, SameSite=Lax. Integration test `[QR-04]` checks the `Set-Cookie` attributes.
- **QR-08:** the ticket holds no password or answer, and the cookie value is never logged.
- **QR-10:** when the database is down, sign-in fails before any cookie is written, so no one is signed in.
- **QR-16:** the cookie has no `Domain` attribute and is never derived from `Host`.
- **QR-12/13 (DR-07):** these are not met by this decision. The attempt counters need their own store, because a stateless ticket cannot count failures.
- **QR-11:** not affected. There is no session store to check.

#### Differences from legacy a user could observe

- **None in the slice.** Lifetimes, remember-me, several browsers at once and sign-out of one browser only all match. The cookie name, the encryption and the ticket format are internals.
- One edge differs: ASP.NET renews a sliding ticket only after half the timeout has passed (framework behavior). This design renews on every request. The only effect is that a cookie's `Expires` moves sooner. A user cannot see this, and the 120-minute idle end cannot be waited for in a parity spec. I would record it as `one-side-only` for the idle-expiry integration test only. If the reviewer wants exact framework behavior, renewing "only when `lastSeenAt` is older than 60 min" is a one-line change.
- The roles cookie `.ASPXROLES` is not reproduced, because staff roles are not built.

#### Cost

- **Build:** small. One dependency, one module (about 120 lines) and three integration tests. No migration.
- **Run:** no state and no store to monitor. Each request does one decrypt and one encrypt (microseconds). Keys are the only secret to manage and rotate.
- **Test:** parity specs run unchanged on both targets. To "close the browser", a spec drops the context's cookies that have no expiry and keeps the persistent ones; that is needed for every alternative. Unit and integration tests need no database for session logic. CI cost is unchanged.
- **Reverse later:** low now, moderate after go-live. Swapping to server-side sessions (DR-03-b) means replacing `session.ts` behind the same three functions and adding one table. Everyone is signed out once, which costs at most 120 minutes of sign-ins, since remembered tickets also last only 120 minutes. No other module changes if the three-function boundary is kept. That boundary would become a design statement.

#### Risks and unknowns

- **No server-side revocation (the main weakness).** After sign-out, a stolen copy of the cookie stays valid until its 120 idle minutes run out. Legacy has the same weakness, so it is no difference, but it is weaker than a server session. "Sign out everywhere", and ending other sessions after a password change or reset (not built), cannot be done without adding state. The mitigation, if those features come, is a per-account `sessionVersion` column carried in the ticket and checked against the account on each authenticated request. That reintroduces one database read per request. Revisit when password change or reset is built, or if the owner wants forced sign-out.
- **Key handling:** a leaked key lets anyone forge any sign-in. Keys must stay out of the repository and be rotated by numbered key.
- **Library behavior to confirm (spike, at most 1 hour):** does iron-session 9 write a true session cookie (no `Expires`/`Max-Age`) when `maxAge` is left undefined through `updateConfig`, and does re-saving on each request keep it a session cookie? Yes: build as above. No: set the cookie through `sealData` and `cookie.serialize` in the same module (the library still does the crypto), or choose `@fastify/secure-session` 8.x if DR-02 picks Fastify.
- **Cookie size:** the payload is small (under 300 bytes sealed), well within one cookie, so chunking is not needed.

### DR-03-b: Server-side sessions in SQL Server

#### The alternative

A signed-in browser holds only an opaque random session id in an HttpOnly cookie; the sign-in itself (account id, the name as typed at sign-in, expiry, whether it is remembered) is a row in a `Sessions` table in the application's SQL Server database. Each request renews the row's expiry by 120 minutes; "Remember me" also gives the cookie a matching `Expires`; sign-out deletes the row.

#### What would be built

- **`express-session` 1.19.0** (npm, Nov 2026), the conventional Node session middleware, configured with `resave: false`, `saveUninitialized: false` (visitors who are not signed in get no cookie and cause no database reads), `rolling: true`, cookie `{ httpOnly: true, sameSite: 'lax', path: '/', secure: <config, default true> }`, `secret` from configuration (an array, so it can be rotated). It draws the id from 24 random bytes (`uid-safe`) and signs the cookie. If DR-02 picks Fastify, the same design uses `@fastify/session` 11.x with the same store.
- **Table** `Sessions (Id nvarchar(64) PK, AccountId int FK → accounts, SignedInName nvarchar(255), Remembered bit, ExpiresUtc datetime2, Data nvarchar(max))`, created by a migration (DR-04). It has an index on `ExpiresUtc`.
- **A store module** `server/src/auth/sessionStore.ts`, about 80 lines, that implements the `express-session` Store interface (`get`, `set`, `touch`, `destroy`) on the application's own data layer and connection pool. The application passes the current time to every query, so tests can control the clock. `get` returns nothing when `ExpiresUtc <= now`. A timer in the process deletes expired rows every 10 minutes.
  - I would not use the maintained store **`connect-mssql-v2` 6.0.0**, and I checked its published code to decide this. Its `get` does not filter on `expires` (`dist/src/store.js`, `SELECT session FROM … WHERE sid = @sid`), and `express-session` does not check expiry on load either. A non-remembered sign-in would therefore outlive 120 idle minutes until the next sweep. The package also depends on `mssql ^11` (the current release is 12.8.4) and opens a second connection pool. Its last release was June 2025. These are the design's stated reasons for hand-writing the store; a reviewer should weigh them against the economy rule.
- **`server/src/auth/session.ts`** holds `signIn(req, account, typedName, remember)`, `signOut(req)` and `currentUser(req)`. `signIn` calls `req.session.regenerate()`, which protects against session fixation and replaces an existing sign-in (S-01.01.11). It sets `cookie.maxAge = 120 min` only when the user ticked "Remember me". `signOut` calls `req.session.destroy()` and clears the cookie. Pages and routes read the sign-in only through `currentUser`.

#### How it meets the requirements

- **S-01.02.02, S-01.02.03, QR-01, QR-02:** A sign-in without "Remember me" uses a cookie with no `Expires`, so closing the browser ends it. The row expires 120 minutes after the last request. A remembered sign-in has a cookie whose `Expires` is reset to now + 120 min on every response (`rolling`), and the row renews the same way. Both are tested in integration with a controlled clock. The parity specs close the browser by keeping only the persistent cookies.
- **S-01.01.06:** Account creation calls `signIn(…, remember=false)`.
- **S-01.03.01, QR-03:** Each browser has its own row. Sign-out deletes only that row, so another browser stays signed in. The remembered case is covered too.
- **S-01.02.08, S-01.04.02:** The header reads `SignedInName`, the name exactly as typed.
- **QR-04:** The cookie is HttpOnly, path `/`, SameSite=Lax. This is tested in integration.
- **QR-08:** The row holds no password.
- **QR-10:** If the database is down, sign-in cannot write its row and fails with the error page; no one is signed in. A browser that is already signed in also gets the error page, because `get` fails. Legacy does the same in effect: its header looks the identity up in the database for a signed-in user (`MasterPage.master.cs:47-67`).
- **QR-15:** A test-only route can create a session for setup the same way. Specs still read the result only through pages.
- **QR-12 (DR-07)** is not affected.

#### Differences from legacy a user could observe

- **Renewal timing.** ASP.NET forms authentication renews the ticket only after more than half the timeout has passed (`slidingExpiration`; `Web.config:93`). An idle legacy sign-in can therefore end 60 to 120 minutes after the last request. QR-01's "each request renews" is an inference. To match legacy, the store could renew only when less than 60 minutes remain, which also halves the writes. Either way the behaviour cannot be waited for in a parity spec, so it is `one-side-only` (integration test on the new application only).
- **Sign-out is final on the server.** A copy of the cookie stops working after sign-out; legacy's ticket stays valid until it expires. A user cannot see this through the pages. It is an internal that the brief exempts from exact matching; if a reviewer counts it as a fix, it is an `unobservable-fix` (`MasterPage.master.cs:138-144` only clears the cookie).
- The cookie name and attributes differ (legacy: `FormsAuthDB.AspxAuth`, not `Secure`). Users do not see this.

#### Cost

- **Build:** small. It is one middleware, one table, the 80-line store and three functions.
- **Run:** one indexed read for each request that carries a cookie, plus one write for each renewing request, and a sweep. That is negligible at this application's size. There is no key material beyond the cookie-signing secret.
- **Test:** store unit and integration tests run against real SQL Server, which CI already provides as a service container. The parity specs are the same as for any other mechanism.
- **Reverse:** medium-low. The code is confined to `auth/` behind `currentUser`. Changing the mechanism signs everyone out once and drops one table. Moving from this design to a cookie ticket loses server-side revocation, which a future password reset or change would want ("end other sign-ins").

#### Risks and unknowns

- Hand-writing the store goes against the economy rule; the reason is stated above.
- **Write load and contention on `Sessions`** under many simultaneous requests is not a concern at this scale.
- **Proposed spike (at most 2 hours):** Can `connect-mssql-v2` be used as it is, subclassed with an expiry-filtered `get` and sharing the application's `mssql` 12 pool?
  - If yes, use the maintained library plus a one-method override.
  - If no, keep the store module described above.

### DR-03-c — JSON Web Tokens: short-lived access token plus refresh token

#### The alternative

A sign-in issues a signed access token (JWT, 5 minutes) and an opaque refresh token (random, rotated on use, 120-minute idle life) recorded in SQL Server. Both travel in HttpOnly cookies, never in page script. A server middleware verifies the access token on every request without touching the database and, when it has expired, quietly exchanges the refresh token for a new pair in the same request.

#### What would be built

- **Library:** `jose` 6.2.x (panva; maintained, no dependencies) for signing and verifying HS256 tokens. The framework's cookie support handles cookies (`@fastify/cookie` 11.x, or Express 5 `res.cookie` with `cookie-parser` 1.4.x, depending on DR-02).
- **Access token** claims: `sub` (account id), `name` (the e-mail as typed at sign-in, which the header shows, S-01.02.08), `fam` (sign-in family id), `iat`, `exp` = `iat` + 300 s. It is signed with a key read from configuration (`AUTH_SIGNING_KEYS`, with a `kid` so keys can be rotated). There is **no default key in the repository**: the server refuses to start without one (floor: no unsafe default).
- **Table `SignIns`** (one row per browser sign-in): `Id` (family), `AccountId`, `TypedName nvarchar(255)`, `Persistent bit`, `RefreshHash binary(32)` (SHA-256 of the current refresh token), `PreviousHash` and `RotatedAt` (a 30-second grace window for parallel requests), `IdleExpiresAt datetime2`, `CreatedAt`, `RevokedAt`.
- **Module `auth/session.ts`:** `startSignIn(account, typedName, remember)`, `authenticate(req)` (verify the access token, otherwise rotate the refresh token), `endSignIn(fam)`. It takes a clock, so tests can control time.
- **Cookies:** `rr_at` and `rr_rt`, both `HttpOnly; Path=/; SameSite=Lax`, `Secure` when the configured base address is https. Without "Remember me" both are session cookies (no expiry). With it, both get `Max-Age=7200`, reset at each rotation.

#### How it meets the requirements

- **S-01.01.06, S-01.01.11:** a successful creation calls `startSignIn(…, remember=false)`. When the browser is already signed in, the old family is revoked and replaced, and the header shows the new e-mail.
- **S-01.02.02, S-01.02.03, QR-01, QR-02:** the session-only or persistent cookies match legacy's cookie (OBS-01). Each rotation pushes `IdleExpiresAt` 120 minutes on. An active browser rotates at least every 5 minutes, so the sign-in ends between 115 and 120 minutes after the last request. This differs from a strict "120 minutes after the last request" in QR-01. Legacy's own framework sliding renews only after half the timeout has passed, so legacy ends 60–120 minutes after the last request; this alternative is inside legacy's own range. The integration tests with a controlled clock (`jose`'s `currentDate` option plus the injected clock) can hold this.
- **S-01.02.04, S-01.02.05, QR-12:** not affected (DR-07). A failed sign-in issues nothing.
- **S-01.02.06:** with no valid access token and no usable refresh token, the visitor counts as anonymous and the usual redirect with `ReturnUrl` follows (DR-06).
- **S-01.03.01, QR-03:** "Logout" (a POST) revokes only this browser's family and clears both cookies. Another browser has its own family and stays signed in. A remembered sign-in is ended the same way.
- **S-01.04.01/02:** the header reads `name` from the verified token, with no database read per page.
- **QR-04:** HttpOnly, `Path=/`, SameSite=Lax. Integration test as written.
- **QR-08:** only a hash of the refresh token is stored, and tokens are never logged.
- **QR-10:** if the `SignIns` insert fails, no cookie is set and no one is signed in. If a rotation fails because the database is down, the error page is shown. The cookies are kept and the user is not signed out.
- **QR-11, QR-16, QR-18:** unaffected. No token carries a URL.

#### Differences from legacy a user could observe

- None intended. Cookie names and contents differ, which is an internal detail.
- The idle end at 115–120 minutes (legacy: 60–120) cannot be waited for in a parity test. It would be `one-side-only`, held by integration tests on the new side.
- A token copied out of a browser keeps working for up to 5 minutes after sign-out. Legacy's forms ticket stays valid for up to 120 minutes, because it cannot be revoked at all (inferred from the framework's design, not observed), so this is not a regression.

#### Cost

- **Build:** larger than a plain session. Two token kinds, rotation, the reuse grace window, a key setting and key rotation, plus the middleware's refresh path: about 250–350 lines plus tests, against about 100 for an opaque session id.
- **Run:** most requests need no database read. One write about every 5 minutes for each active browser. Expired `SignIns` rows need a clean-up job, which is scheduled work the slice otherwise avoids; the alternative is to delete them lazily at sign-in.
- **Test:** unit tests for the token round trip, expiry and a tampered signature; integration tests for rotation, reuse and the grace window, idle expiry and revocation (QR-01..04, QR-10). Parity specs are unaffected. Closing the browser is simulated by dropping the session cookies, and that works for one cookie or two. No extra CI minutes.
- **Reverse:** medium. Switching to b (server sessions) keeps the `SignIns` table almost as is: drop the JWT layer and look the session up on each request. Switching to a (sealed cookie) drops the table. Either switch signs everyone out once.

#### Risks and unknowns

- **Economy (biggest weakness).** No story needs what JWTs are for: stateless checks across services, or third-party or mobile clients. The application is single-origin and the refresh token is kept server-side anyway, so this is really a server session with a stateless 5-minute cache in front. The conventional choice for a same-origin browser application is a session cookie, and the design would have to justify the extra parts under the economy rule.
- **Parallel requests at expiry.** Several tabs or requests can present the same refresh token at once. Without the grace window, reuse detection would revoke the family and sign the user out wrongly.
  - Spike: Playwright fires 10 parallel requests just after the access token expires, then 10 more after a rotation; no more than 2 hours.
  - If none is signed out, keep rotation with the grace window.
  - If the race cannot be made safe, drop rotation (one fixed refresh token per sign-in). That is option b in all but name, and b should be chosen.
- **Key handling.** A leaked signing key allows forged sign-ins for any account until the key is rotated. Server sessions do not have this exposure.
- **Clock skew** between processes: the slice runs one process, so it does not arise now.

### As built

`auth/session.ts` wraps iron-session's cookie writing (`session.ts:59-74`) so that a sign-in or a sign-out replaces a renewal the root middleware already wrote in the same response: the renewal runs before the action (`app/root.tsx`), and iron-session has no option to replace an earlier `Set-Cookie` of the same name. Renewing after the action, and only when the action wrote no cookie, would remove the wrapper. (Noted at stage 9.6, economy review E-43.)

## Appendix B: the attack

Written by a separate subagent that wrote none of the alternatives, testing each against the named requirements. Story criteria are cited as they stood before record REV-02 moved the criteria that need the campus sign-on to S-09.01.01; for example, S-01.02.07 criterion 2 (and S-01.04.01 crit. 3 and S-01.04.03 crit. 2, their CAS parts) are now criteria of S-09.01.01.

### Attack on DR-03: sign-in session mechanism

Checked against E-01 stories, QR-01..20, legacy `Web.config:93`, `MasterPage.master.cs:28-67,138-144`, OBS-01/05, and the published sources of `iron-session@9.1.1`, `express-session@1.19.0`, `connect-mssql-v2@6.0.0` (unpacked and read). All versions named are current on npm (connect-mssql-v2 last released 2025-06, needs `mssql ^11`).

#### Findings that apply to all three

1. **QR-01 does not describe legacy.** QR-01 says "each request renews the 120 minutes". Legacy (`Web.config:93`) uses the framework default, which renews only once more than half the timeout has passed, so an idle sign-in ends 60–120 min after the last request. a and b renew on every request (matches QR-01, not legacy); c ends at 115–120 (matches neither). It is `one-side-only` either way, but QR-01's wording must be settled in the design PR, choosing renew-after-half (legacy) or renew-always on purpose.
2. **QR-10 conflicts with S-01.02.04.** S-01.02.04 says that when the database is unreachable at sign-in, legacy shows the *ordinary failure message* (the provider swallows the error). QR-10 says the error page. Every alternative cites QR-10 and promises the error page. For the consistency review.
3. **S-01.04.06 needs a database read on every request whatever the mechanism.** Legacy's header looks the signed-in name up in the staff table on every page (`MasterPage.master.cs:32-34,47-67`). If DR-08 builds that story, a's and c's "no read per request" advantage disappears; if not, it must be listed as not built.
4. **The "close the browser" simulation** (drop the cookies that have no expiry; Playwright `storageState` keeps session cookies with `expires: -1`) is needed for every alternative. It must not filter by cookie name, since the names differ.

#### DR-03-a: sealed cookie ticket (iron-session)

| Requirement | Verdict | Reason |
|---|---|---|
| S-01.02.02 / QR-01 | holds (subject to finding 1) | Own `lastSeenAt` check plus Iron `ttl`. |
| S-01.02.03 / QR-02 | holds | Persistent `Max-Age=7200`, re-issued. |
| S-01.01.06, S-01.01.11 | holds | Overwriting the cookie replaces the sign-in. |
| S-01.03.01 / QR-03 | **at risk** | See the logout race below. |
| S-01.02.08, S-01.04.02 | holds | Typed name in the ticket. |
| QR-04, QR-16 | holds | Library defaults are HttpOnly, Lax, `/`, Secure. No Domain attribute. |
| QR-08 | holds | No secret in the ticket; `onUnsealError` reasons `expired`/`invalid`/`unknown-password` confirmed in source. |
| QR-10 | holds (finding 2 aside) | |
| Floor: unsafe default | holds | No default key; Secure on by default. |
| Economy | holds best | One maintained dependency, no table, no store. |

**Claims checked.** The spike's question is answered by the source. `getSessionConfig` only computes `maxAge` when the key is *absent* (`dist/index.js:226`: `if (!("maxAge" in …cookieOptions))`). `serializeCookie` drops an explicit `maxAge: undefined` (`:113-118`), so `cookieOptions: { maxAge: undefined }` yields a true session cookie, and `updateConfig` re-runs the same config path (`:252`). The `Date` rule (`:72`), the numbered-key map and `getIronSession(req, res, options)` (`:388-399`) are also confirmed.

**Hidden costs and faults.**
- **Logout race (a real fault).** Because a re-seals on *every* request, any request in flight when "Logout" is answered gets its own response carrying a fresh, valid ticket. If that response lands after the logout response, the browser is signed in again. Legacy has it only in the second half of the timeout. Under DR-02-b (parallel fetches) it becomes likely, and a flaky `[QR-03]` spec counts as unresolved under no-retry. **Mitigation:** renew only when the ticket is older than 60 minutes (this also matches legacy, finding 1), and never renew on the logout route.
- A stolen cookie can be kept alive indefinitely by its holder, because every use slides it. (understated by a; same in legacy).
- Re-sealing needs `session.save()` before headers are flushed. With streamed server rendering (DR-02-c, `renderToPipeableStream`) this has to be done in middleware before rendering. The library throws loudly otherwise (`:156`).
- With the database down, a signed-in browser keeps working (legacy errors, point 3): `one-side-only`.
- No revocation. Password change and reset (not built), and a later "end other sign-ins", force a `sessionVersion` column. That is a migration plus a read per request: b in all but name.

#### DR-03-b: server sessions in SQL Server (express-session + own store)

| Requirement | Verdict | Reason |
|---|---|---|
| QR-01, QR-02, S-01.02.02/03 | holds (finding 1) | The row expiry is set by the store, independent of the cookie. |
| S-01.01.06/11 | holds | `regenerate()` also blocks session fixation. |
| S-01.03.01 / QR-03 | holds, *if* `touch` is an UPDATE that never inserts | A response carrying the cookie of a destroyed sid is harmless. |
| QR-04, QR-16 | holds | express-session's own default is `secure: false`, so the app must set `true` explicitly as stated. Over HTTP express-session then silently withholds the cookie, a loud enough failure in development. |
| QR-08 | holds | |
| QR-10 | holds; closest to legacy | Signed-in pages fail when the database is down, as legacy's header lookup does. |
| QR-15 / DR-09 | holds | |
| Economy | **at risk** | It hand-writes a store although a maintained one exists. |

**Claims checked.**
- **Confirmed:** `connect-mssql-v2`'s `get` is `SELECT session … WHERE sid = @sid` with no expiry filter (`dist/src/store.js:191`). Cleanup compares with the *server's* `GETDATE()` while Node writes `expires` (`:305`), so the two clocks are mixed.
- **Confirmed:** express-session does not check expiry on load (`Store.createSession`, `session/store.js:86-102`).
- **Confirmed:** with `rolling`, `shouldSetCookie` re-sends the cookie on every response (`index.js:479-488`).

The reason for hand-writing stands, but the 80-line estimate omits mapping `Data` JSON to the typed columns.

**Hidden costs and faults.**
- The store's `set` must not resurrect a session destroyed by a concurrent request. express-session calls `set` for any modified session, so code outside `signIn` must never write to the session. (numbered statement).
- The 10-minute sweep timer is scheduled work and a test open handle; lazy deletion is cheaper.
- **Coupled to DR-02.** express-session is Express-only. Fastify needs `@fastify/session`, a different Store contract. React Router framework mode would conventionally use its own `createSessionStorage`, and Next.js has no express-session at all. The store has to be rewritten per framework.
- **Coupled to DR-04.** The store sits on the app's data layer. With Prisma (DR-04-c) it is written again.
- **Coupled to DR-07-b.** If attempt counters also live in SQL Server, the two share one pattern, which the "same problem, same way" rule favours.
- Server-side sign-out is a behaviour change, even though it cannot be seen. The brief exempts hashing and storage, not revocation, so expect an `unobservable-fix` (`FormsAuthentication.SignOut` at `MasterPage.master.cs:140`) needing the reviewer's agreement.

#### DR-03-c: JWT access token plus rotating refresh token

| Requirement | Verdict | Reason |
|---|---|---|
| QR-01 | **fails as written** | It ends 115–120 min after the last request, and a request does not renew the session until the 5-minute token expires. "Inside legacy's range" is true, but it is a third behaviour, chosen for the mechanism and not for the user. |
| QR-02 | at risk | Both cookies' expiry is moved only at a rotation, so a remembered sign-in can end up to 5 min early. |
| S-01.03.01 / QR-03 | at risk | A rotation in flight before revocation can leave the browser signed in for up to 5 minutes after Logout, with the header showing the name. The parallel-request grace window adds state and races. |
| QR-04, QR-08, QR-16 | holds | Secure is derived from the configured base address, which is a good idea any alternative could copy. |
| Economy | **fails** | Self-admitted: no story needs stateless tokens; 250–350 lines, two cookies, writes every 5 min, a cleanup job, forgeable on key leak. |
| Testing rules | at risk | The proposed rotation spike (10 parallel requests) is the kind of timing-dependent test that turns flaky under no-retry. |

Its facts hold (jose `currentDate` exists); it fails on economy and QR-01.

#### Verdict

**a survives best, with two amendments**:
1. Renew only when the ticket is older than 60 minutes, which also matches legacy. Settle QR-01's wording to match.
2. Never renew on the logout route.

The "three functions in `auth/session.ts`" boundary (`signIn`, `signOut`, `currentUser`) should become a numbered statement, so a later move to b stays a single-module change. a is cheapest, least coupled (iron-session runs under every DR-02 option), and, amended, closest to legacy.

**What would flip it to b:**
- the reviewer judges that a ticket staying valid after sign-out "exposes data" under the defects rule;
- password reset or change, or "end other sign-ins", comes into scope;
- DR-08 builds S-01.04.06, which brings a database read on every request anyway, so a's main saving disappears.

c should be rejected on economy in every case.

**Spikes:**
- a: none needed on paper. A 15-minute test, before the build PR, that `cookieOptions: { maxAge: undefined }` emits no `Expires`/`Max-Age` after `updateConfig` and re-save.
- If b is chosen: b's own 1-hour spike on subclassing `connect-mssql-v2`; a clean "yes" is unlikely (`^11` dependency, server-clock sweep).

## Change log

- Created with the design pull request.
- Revised in the same pull request after the design attack (`docs/design-attack.md`).
- Approved by the operator in his review of 2026-12-04 on `86f92c5`.
- After the approval (commit `ec7ec8d`, logged in `docs/design-changes.md`): appendix A's note on the subagents' inputs names record DSN-02.
- After the approval: commit `ec7ec8d` edited this record's decision and summary for the separate API then proposed, which the rules forbid for an approved record; `b5a6860` restored them as approved and marked the parts the API would replace (`docs/design-changes.md`).
- After the operator chose shared rules (#424), DR-11 no longer amends this record; its status line says approved only.
- Stage 9.6 (economy review E-43): appendix A's note "As built" on the cookie wrapper in `auth/session.ts`. Decision and summary unchanged.
- At handover (logged in `docs/design-changes.md`): appendix A's note on the parity contract names where the process files were archived, in the knowledge base.

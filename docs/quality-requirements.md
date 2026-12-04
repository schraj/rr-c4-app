# Quality requirements — applicant accounts slice

True at: legacy `31ee882` (code) and the running legacy application as observed 2026-12-04 UTC; requirements as published in this repository's issues.

These are the guarantees the slice (an applicant creating an account, signing in and signing out) and its foundation must keep that are **not a user action**: limits, what is recorded and kept, behaviour under failure, concurrency, accessibility as legacy has it, plus the operator's security and operation floor. User actions are the stories (`S-01.…`) in `requirements/requirements.json`; a quality requirement does not restate a story, it points to it.

Each requirement says how it was observed in legacy (code reference at `31ee882`, or a record of the running application in the knowledge base `schraj/rr-c4-notes`, `records/OBS-…`) and names the test that will hold it. The test titles carry the `[QR-…]` number; a requirement whose test does not exist at the end of the run is reported as **not met**. Test locations are fixed by the design (`docs/system-design.md`, "Test strategy"); until then they are written as *kind: title*.

Kinds of test used below: **parity** — a Playwright spec that runs on both applications; **e2e (new)** — a Playwright spec that runs on the new application only; **integration** — a backend test against a real SQL Server (and mail catcher); **unit** — a backend or frontend test without outside services.

Floor items are marked **floor**. Where a floor item changes something a user can see, it is listed in `docs/differences.md` as `approved-change`.

## Sign-in lifetime and sessions

| # | Requirement | How it was observed in legacy | Test that will hold it |
|---|---|---|---|
| QR-01 | A sign-in without "Remember me" lasts until the browser is closed (a cookie with no expiry), and ends after 120 minutes without a request; each request renews the 120 minutes. | `RecruitmentWeb/Web.config:93` (`forms … timeout="120"`, framework default sliding expiry); OBS-01 (cookie without expiry). The 120-minute idle end cannot be waited for in a test. | parity: `[S-01.02.03] [QR-01] a sign-in without remember-me does not survive closing the browser`; integration: `[QR-01] session expires after 120 idle minutes and is renewed by a request` (clock controlled). |
| QR-02 | A sign-in with "Remember me" survives closing the browser and expires 120 minutes after the last request (persistent cookie, renewed like any sign-in). | OBS-01 (persistent cookie, expiry 120 min after sign-in); `Web.config:93`. | parity: `[S-01.02.03] [QR-02] a remembered sign-in survives closing the browser`; integration: `[QR-02] remembered sign-in cookie expires 120 minutes after the last request`. |
| QR-03 | One account may be signed in from several browsers at once; signing out ends only the browser that signs out. | OBS-05 (two contexts; sign-out in one left the other signed in). | parity: `[S-01.03.01] [QR-03] signing out in one browser leaves another browser signed in`. |
| QR-04 | The sign-in cookie cannot be read by page scripts (HttpOnly) and is sent only to this application's path. | `Web.config:93` (`path="/"`); ASP.NET forms cookies are HttpOnly by framework default (inferred, not based on an observation); the session cookie was seen `HttpOnly; SameSite=Lax` (OBS-01, response headers). | integration: `[QR-04] sign-in cookie is HttpOnly, path /, SameSite=Lax`. |

## Accounts: identity, limits and what is kept

| # | Requirement | How it was observed in legacy | Test that will hold it |
|---|---|---|---|
| QR-05 | At most one account exists per e-mail address, compared without regard to letter case, also when two creations of the same address arrive at the same time. | Case-insensitive duplicate refused (OBS-01); proc `usp_InsertAccount` counts then inserts (`Recruitment.Sql/Create Scripts/CreateScheema.sql:1108-1152`), and the `Accounts.Email` column carries the unique constraint `UniqueEmail` (`CreateScheema.sql:167-170`; case-insensitive under the default collation, inferred), so a simultaneous second creation fails at the insert (the user would see "Your account was not created. Please try again.", inferred). A simultaneous race cannot be produced reliably from the pages. | parity: `[S-01.01.03] [QR-05] an address that differs only in letter case is refused as already in use`; integration: `[QR-05] two simultaneous creations of one address create one account`. |
| QR-06 | Field limits are those of the stories `S-01.01.09` and `S-01.01.10` (e-mail, security question ≤ 255, security answer ≤ 128, password ≤ 128 characters after trimming); a value beyond a limit never leaves an account that cannot be signed in to with what the user typed. | Provider limits `Recruitment.Providers/CAESDOMembershipProvider.cs:333-361`; e-mail column `nvarchar(50)` (`CreateScheema.sql:155,1111`); truncation observed (OBS-01, bug B-02). The e-mail limit of the new application is decided in the design. | parity: `[S-01.01.09] [QR-06] …` (one test per limit, titles fixed when the specs are written); unit: `[QR-06] field limits`. |
| QR-07 | Creating an account is recorded with its time (legacy: an `AccountTracking` row of type `Create`), and the record is kept. | `CreateScheema.sql:1137-1151`. Not visible to the user. | integration: `[QR-07] creating an account records a creation event with its time`. |
| QR-08 | Passwords and security answers are never stored or written to a log in clear; a password is stored only as a salted, slow hash. (Exact algorithm is not expected to match legacy: legacy uses salted SHA-1, `CAESDOMembershipProvider.cs:833-845`.) | Code as cited; no observation possible. | unit: `[QR-08] password hash is salted and verifies`; integration: `[QR-08] no password or answer in clear in the database or the log`. |

## Behaviour under failure, and what is logged

| # | Requirement | How it was observed in legacy | Test that will hold it |
|---|---|---|---|
| QR-09 | An unexpected error on any page shows the user an error page and is recorded server-side with its time and request path; the user is not shown internal details (stack trace, SQL). The literal text of the error page is not expected to match legacy. | Legacy records unhandled errors with ELMAH to the database (`Web.config:67-86`, `Elmah.SqlErrorLog`, filtering 404s, request-validation and cryptographic errors); `customErrors mode="Off"` (`Web.config:90`) shows framework detail pages. Showing internals is an exposure; see `docs/differences.md`. | integration: `[QR-09] an unexpected error is logged with path and time and the response shows no internals`. |
| QR-10 | When the database cannot be reached, signing in and creating an account fail with the error page; no account is half-created and no one is signed in. | Story `S-01.01.08`; legacy shows a framework error (code: provider throws, `CAESDOMembershipProvider.cs`; not observed — the VM's database cannot be stopped from here). | integration: `[S-01.01.08] [QR-10] database down: sign-in and creation fail cleanly`. |
| QR-11 | **floor** The application reports itself unhealthy when it cannot reach its database or its mail relay, through a health endpoint a monitor can poll; healthy otherwise. | Floor item; legacy has no health endpoint. | integration: `[QR-11] health is unhealthy without database`, `[QR-11] health is unhealthy without mail relay`, `[QR-11] health is healthy with both`. |

## Abuse limits (floor)

| # | Requirement | How it was observed in legacy | Test that will hold it |
|---|---|---|---|
| QR-12 | **floor** Repeated failed sign-ins are limited: after a number of failures for one account or from one client within a window, further attempts are refused for a while, with a message, even with the right password. Numbers are set in the design. | Legacy has no limit: 12 wrong passwords then the right one signed in (OBS-02; `CAESDOMembershipProvider.cs:41-42`, bug B-04). Observable change → `approved-change`. | e2e (new): `[S-01.02.05] [QR-12] repeated failed sign-ins are refused for a while`; integration: `[QR-12] sign-in limit counts per account and per client and expires`. |
| QR-13 | **floor** Repeated account creations from one client are limited in the same way. | Legacy: none (NoBot control present but never checked, `RecruitmentWeb/Login/CreateUser.aspx:6`, `.cs:25-56`). Observable change → `approved-change`. | e2e (new): `[QR-13] repeated account creations from one client are refused for a while`; integration: `[QR-13] creation limit per client expires`. |
| QR-14 | **floor** Password reset and password change limit repeated attempts. | Not built in this slice (password reset and change are recorded as not built); stays a requirement for when they are built. | none in this run: reported as **not built** (not as not met). |

## Configuration and safe defaults (floor)

| # | Requirement | How it was observed in legacy | Test that will hold it |
|---|---|---|---|
| QR-15 | **floor** Test-only routes (used by specs to set up data on the new application) are off unless switched on by configuration; switched off, they answer as if they did not exist. | Floor item; legacy has none. | integration: `[QR-15] test routes answer 404 unless enabled`. |
| QR-16 | **floor** No link or redirect is built from a request's `Host` header; the public base address comes from configuration, and redirects within the application are relative. | Floor item; legacy builds redirects with the framework (relative to the request), and its off-site return addresses are refused (OBS-03). | integration: `[QR-16] a forged Host header does not appear in any redirect or link`. |
| QR-17 | **floor** The script that creates required reference data creates no accounts (no test or demo sign-ins). | Floor item; legacy's seed (`CreateScheema.sql` and seed data) is outside the slice. | integration: `[QR-17] reference-data script creates no accounts`. |
| QR-18 | **floor** Every response carries a content security policy, forbids framing (`frame-ancestors 'none'` and `X-Frame-Options: DENY`) and forbids content sniffing (`X-Content-Type-Options: nosniff`). | Legacy sends none of these (OBS-01, response headers). Not visible on the page → `approved-change` listed for completeness. | e2e (new): `[QR-18] pages carry the security headers`; integration: `[QR-18] API responses carry the security headers`. |
| QR-19 | **floor** Mail is sent over an encrypted, authenticated connection when the relay offers one (STARTTLS required when advertised; credentials used when configured), and the relay's certificate is verified unless configuration says otherwise. No mail is sent by this slice; the rule binds the mail connection the foundation sets up (the health check uses it). | Floor item; legacy's `mailSettings` (`Web.config:34-38`) are outside the slice. Legacy sends no mail on account creation (OBS-01). | integration: `[QR-19] mail connection upgrades to TLS when offered and authenticates`. |

## Accessibility as legacy has it

| # | Requirement | How it was observed in legacy | Test that will hold it |
|---|---|---|---|
| QR-20 | Every input on the sign-in and create-account forms has a visible label tied to it (a screen reader announces it); the forms can be filled and submitted with the keyboard alone (Enter submits); error messages are shown as text on the page. | `RecruitmentWeb/Login/CreateUser.aspx` (`asp:Label AssociatedControlID` for each field); `login.aspx:16-24` (framework `Login` control renders `<label for>`); OBS-01 screenshots. | parity: specs locate every field by its label (a missing label fails them); parity: `[S-01.02.02] [QR-20] sign in with the keyboard alone`. |

## Not quality requirements of this slice

- Anything of password reset or change, the application itself, positions, references, staff and committee work: not built (see `docs/system-design.md`, "What is deferred or not built").
- Sign-in of staff through the campus sign-on: not built; the sign-in page's staff option is a story (`S-01.02.07`).

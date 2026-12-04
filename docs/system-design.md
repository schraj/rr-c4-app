# System design: applicant accounts slice

True at: requirements as published in this repository's issues (with the changes in `rr-c4-notes` record REV-02), quality requirements `docs/quality-requirements.md`, legacy commit `31ee882`. Status: approved by the operator on 2026-12-04 at commit `86f92c5`. Revised since at his request: the rules are shared through one in-process boundary, `web/server/core/` (DR-11). A separate API service was proposed and withdrawn when he answered that shared rules are fine. Every change after his approval is listed in `docs/design-changes.md`, and the revision awaits his review (`docs/design-review-log.md`).

This document says how the new application is built: a rewrite in TypeScript (React in front, Node behind, SQL Server) of one slice of the legacy Recruitments application. The slice is **an applicant creating an account, signing in (including a wrong password and "Remember me") and signing out**, with the foundation those need. Read `docs/domain-briefing.md` first; each decision record names the sections that matter to it.

How to read it:

- **Commitments** are marked **[C]**. They protect something for a user or the owner: access, data, secrets, availability, or behaviour a user sees. The operator approves these.
- Everything else is the builder's choice, recorded so that a newcomer can follow it.
- Numbered statements (`A1`, `A2`, …) are the rules the build must keep; each names the test or check that fails if it is broken. They are collected in section 15.
- Decisions that would be costly to reverse have a record each in `docs/decisions/`.

## Commitments at a glance

These are the statements and decisions the operator approves. Section 15 gives each one with its test.

**Changed since the operator's approval** (for DR-11, shared rules, and for findings of the second attack on text he approved), so to be approved again: the commitments A2, A3, A4, A9, A10, A12, A13, A15, A25 and A26, and the new A33; DR-11 itself, and DR-02 where DR-11 amends its summary; and D-21 and D-22 in `docs/differences.md`. Each change, these included, is an entry in `docs/design-changes.md`, which also lists the rest (statements that are not commitments, sections, and the quality requirements' wording).

- **Data:**
  - Passwords and security answers are only ever stored as slow hashes (A1, DR-01).
  - Creating an account is all-or-nothing (A2).
  - An e-mail is never cut short, and it is unique without regard to letter case (A3).
- **Access:**
  - Return addresses lead only within the site (A5).
  - The sign-in cookie is sealed, script-proof and limited to 120 minutes as legacy's is, and signing out ends only that browser (A8, DR-03).
  - Applicant pages ask a signed-out visitor to sign in (A22).
  - An inactive account still signs in, as on legacy, pending Q-01 (A27).
  - Test-only routes are off unless switched on (A12, DR-09).
- **Secrets:** none in the repository, and the session secret has no default (A8, A20).
- **Availability and the floor:**
  - Attempt limits that cannot be bypassed by another way of posting (A9, DR-07), which hold only while the application runs as one process (A13).
  - Security headers everywhere (A10).
  - No link or redirect is built from `Host` (A6).
  - Mail over TLS with the certificate checked (A14, DR-10).
  - `/health` reports the database and the relay (A15).
  - The reference data holds no accounts (A16).
- **Reuse (DR-11):** the rules that decide account creation and sign-in (request validation and the required fields of the credentials, lengths, the typed-name ceiling, the password rule, the trim, duplicates, verification) and the attempt limits live in `web/server/core/`, in one instance, and are applied to every caller; a caller cannot skip them. Later applicant account features (password reset and change) reuse them through that boundary's one entry. Only the confirmation and the page's markers stay with each form (A33).
- **Behaviour a user sees:**
  - Legacy's addresses, texts and frame (DR-06, DR-08).
  - Forms that work as legacy's do, with or without script (A21, DR-02).
  - The name shown as typed (A4).
  - Legacy's refusal of markup-like input (A17).
  - Errors that show no internals (A11).
  - Legacy's messages when the database is down (A25).
  - Legacy's field limits, with a password accepted at creation always usable at sign-in (A26), and spaces around a password ignored, as legacy ignores them (A28).
  - Only the fixes DR-05 lists. Every difference, including the three regressions proposed (D-15, third-party scripts; D-20, signed-in pages while the database is down; D-22, a name padded with white space or control characters that the sealed cookie writes as more than two bytes, such as U+3000 or a vertical tab), is listed in `docs/differences.md`.
  - The acceptance criteria the slice cannot meet because their destination is not built are named in section 2. They are not counted as preserved.

## 1. Context and constraints

**What exists.** Legacy is an ASP.NET WebForms application (.NET Framework 4.0, NHibernate, SQL Server) at commit `31ee882` of `schraj/recruitments-legacy`. Applicants create their own account (an e-mail and a password) and sign in on legacy's own sign-in page. Staff sign in through the campus sign-on (CAS). The slice touches only the applicant side: briefing section 1.1, walkthrough 1, steps 1, 4, 7–9 and 26 (the other steps are pages this slice does not build).

**Fixed by the operator.** These are not decisions:

- TypeScript at both ends, React in front, Node behind, SQL Server.
- No organizational standards are given.
- Nothing is deployed. CI runs on GitHub-hosted runners: legacy runs on `windows-2022` through `schraj/recruitments-legacy-env@v2`, and the new application runs on Linux with SQL Server as a service container and the mail catcher started by a workflow step after checkout (section 8).

**Asked by the operator in his design review**, and decided in DR-11 (not a constraint): "a separate API so that all of the functionality of the app (not just the applicant part) can reuse these apis". Asked whether later parts need the operations over HTTP or only the same rules ([#424](https://github.com/schraj/rr-c4-app/issues/424)), he answered: "shared rules are fine."

**First priority.** Within the slice, an applicant can do in the new application what they can do in legacy. The only differences allowed are those of the four kinds in `docs/differences.md`:

- `approved-change`
- `legacy-bug`
- `unobservable-fix`
- `one-side-only`

**The security and operation floor.** It applies to what is built, whatever legacy does: QR-11 to QR-19.

- Attempt limits.
- Mail over TLS with authentication where the relay offers it.
- No unsafe defaults: test routes are off unless switched on, and no link is built from the `Host` header.
- The reference-data script creates no accounts.
- Security headers.
- Health reports unhealthy without the database or the mail relay.

**Economy.**

- Build only what a story, a quality requirement or a statement here asks for.
- Use the conventional choice unless this document says why not.
- Solve the same problem the same way everywhere.
- Never hand-write what a maintained library named here does.

**Defects rule.** Fix a legacy defect only if it loses, corrupts or exposes data, or blocks the user from finishing. Keep every other observable behaviour, including behaviour that looks wrong (DR-05).

## 2. The requirements it answers

| Feature | Stories | Built? |
|---|---|---|
| F-01.01 Create an applicant account | S-01.01.01 – S-01.01.11 | built. S-01.01.08 criterion 3 (creation needs the staff permission database) is not reproduced: the staff part is not built, so there is no staff database. It is reported as not preserved (see the note at the top of `docs/differences.md`). |
| F-01.02 Sign in with e-mail and password | S-01.02.01 – S-01.02.08 | built. In S-01.02.07, the Kerberos link does nothing for someone signed in, as on legacy; for anyone else it leads to "not available" (DR-08), because staff sign-in (S-09.01.01) is not built. |
| F-01.03 Sign out | S-01.03.01 | built |
| F-01.04 Header, menu, home page and page frame | S-01.04.01 – S-01.04.04 | built, with links to unbuilt features leading to "not available" (DR-08) |
| F-01.04 | S-01.04.05 (pages load third-party scripts) | **built without the scripts**: the pages exist, the scripts are removed. A proposed regression pending Q-03 (#5) (D-15). |
| F-01.04 | S-01.04.06 (applicant named like a staff login) | **not built**: there are no staff roles in the slice. An applicant account holds applicant access only (DR-05; question #2, Q-02 #4). |
| F-01.07 Error page and unhandled errors | S-01.07.01 – S-01.07.03 | built. S-01.07.02 criterion 1 (a tampered or expired page state leads to "Session Expiration") has no counterpart, because the new application keeps no page state (D-19). |
| F-01.05, F-01.06 Password reset and change | all | **not built** (section 13) |

**Criteria the slice cannot meet, because the page they lead to is not built.** Each is reported as *not preserved* in `docs/parity-final.md`, with its reason, and is not hidden by a driver or an exception. What can be tested of the same criterion is tested.

| Story, criterion | What legacy does | What the new application does | What is tested on both |
|---|---|---|---|
| S-01.02.06 crit. 2, first half | After sign-in from an applicant page, the visitor lands on that page. | The visitor lands on the same address, which shows "Not available in this version". | That a return address is followed, with `/Error.aspx?reason=<x>` as the return address, read by the error type shown (section 9). |
| S-01.02.01 crit. 3, second half | "Forgot Password?" leads to password reset. | It leads to "Not available in this version" (F-01.05 is not built). | The link and its text. |
| S-01.04.03 crit. 2 | "View Positions" opens the public position list. | It leads to "Not available in this version" (E-02 is not built). | That the image link is present, with its text. |
| S-01.04.01 crit. 3 and S-01.04.02 crit. 2, for the destinations of "In Progress Applications" and "View Positions" | They open the applicant's applications and the position list. | "Not available in this version". | The menu items and, signed out, the sign-in page with the return address. |

An acceptance-criterion-level test plan, one row per criterion of every slice story (target, action, what is read, exception if any), is the first output of stage 7 (`parity-e2e write`). It is checked against this section before the first spec is proven on legacy, and preservation is counted per criterion.

Quality requirements QR-01 to QR-20 all apply. QR-14 (limits on password reset and change) is not built, because its features are not built. Section 15 maps each requirement to the statements and tests that hold it, and `docs/trace.md` will be generated from the tests.

## 3. Decisions

DR-01 to DR-10 were approved by the operator on 2026-12-04 at `86f92c5`; their decisions and summaries stand as approved. DR-11, added at his request after that review, amends the summary of one of them, DR-02, as listed below the table. Ranked by cost of reversal first and by how unsure the choice was second. Cost: **H** means data or many files would have to change; **M**, several modules and their tests; **L**, one module. Unsure: **H** means an open question could reverse it; **M**, a question bears on part of it; **L**, settled by a spike or the brief. Each record holds the decision, a summary, the briefing sections to read first, and as appendices the alternatives (each written separately) and the attack on them.

| Rank | Record | Decision | Cost | Unsure | Commitment |
|---|---|---|---|---|---|
| 1 | [DR-01](decisions/DR-01-account-store.md) | Own account, event and profile tables. E-mail trimmed, case kept, `nvarchar(128)`, unique without regard to case. argon2id hashes for the password and the security answer. One transaction per creation. | H: stored hashes cannot be re-derived | M: Q-36 (how answers compare) | [C] |
| 2 | [DR-02](decisions/DR-02-application-shape.md) | Express 5 serving React Router 8 in framework mode: pages rendered on the server and hydrated in the browser; every form a full-page post (`reloadDocument`) to a server action that checks the input again. | H: every page and form | M: #418 (what "React in front" means) | [C] (forms work as legacy's do) |
| 3 | [DR-05](decisions/DR-05-legacy-defects.md) | Which legacy defects the defects rule covers, and how each is classed: B-02, B-03, B-06, B-81, B-82 and B-83 fixed as `legacy-bug`; B-05 and B-18 as `unobservable-fix`; every other observable behaviour kept. The rule itself is the brief's, not a choice. | M: specs, differences and code per defect | M: each judgment is the reviewer's to confirm | [C] |
| 4 | [DR-06](decisions/DR-06-addresses.md) | Legacy's paths and `ReturnUrl`. One server-side return-address check. Every redirect is relative. | M: routes, links and specs | M: #419 | [C] |
| 5 | [DR-03](decisions/DR-03-sign-in-session.md) | Sealed cookie (`iron-session`), with no server store. 120 minutes, renewed only after 60, never on sign-out. "Remember me" gives a persistent cookie. | M: one module and the session tests | L: no question bears on it; the spike showed the library works | [C] |
| 6 | [DR-04](decisions/DR-04-data-access.md) | Kysely on `tedious`. TypeScript migrations run by `kysely-ctl`. Time comes from an injected clock. | M: the data layer | L: spike SPK-02 | — |
| 7 | [DR-11](decisions/DR-11-shared-rules.md) | No separate API. The rules that decide account creation and sign-in, the attempt limits and the account store sit in `web/server/core/`, in one instance, entered only through its index, and the application calls them in-process. An HTTP API is added over `core` only when a client outside this process needs one. Not reviewed by the operator. | M: the boundary's paths and its lint (a path-resolving rule plus built-in rules), each rule with a fixture | L: answered in #424 | [C] (A33) |
| 8 | [DR-07](decisions/DR-07-attempt-limits.md) | `rate-limiter-flexible`, in memory, with one process. Count before the password check; keys per account and client, per account, and per client. | L: one module | M: #417 (one process) | [C] |
| 9 | [DR-08](decisions/DR-08-page-frame.md) | Legacy's frame. Unbuilt links lead to one "not available" page (404). `/Applicant/…` is guarded. | L: the site map | M: #420 | [C] (the frame a user sees) |
| 10 | [DR-09](decisions/DR-09-test-setup.md) | Test-only routes `/__test/…` behind `TEST_ROUTES_ENABLED` (off by default). Counters are cleared before every test; the suite runs with one worker. | L: two routes and the driver's setup actions | L: the brief names the means | [C] (off by default) |
| 11 | [DR-10](decisions/DR-10-mail-and-health.md) | Nodemailer with TLS required, the certificate checked and `forceAuth`. `/health` checks the database and the relay. The application starts while they are down. | L: one module | L: spike SPK-02 | [C] |

**What DR-11 changes in approved text.** Where an approved record and DR-11 differ, DR-11 and this document govern; each change is an entry in `docs/design-changes.md`.

| Where | As approved | Since DR-11 |
|---|---|---|
| DR-02, summary (amended) | "Three rules must be kept, held by A6, A9 and A10: the limiter sits in the actions; …" | The limiter sits inside `core`'s `attemptSignIn` and `createApplicantAccount`, which each action calls once. What the rule protected, that every way of posting a form is counted, still holds, and so is any later caller of `core` (A9). |
| A9 (section 15) | "inside the server code that handles the form" | Inside `core`'s two functions, as above. |
| Section 6, the test route (DR-09) | "`/__test/accounts` … creates an account through the same domain function the page uses, bypassing the attempt limits." | It calls `insertAccount`, `core`'s creation below the limiter, which only `web/server/testing/routes.ts` may import (A12). No production function takes a flag that skips the limits. DR-09's decision and summary stand as approved: while switched on, the routes still bypass two floor limits. |
| DR-07 | — | Not amended. Its numbers, keys, library and single process stand as approved; only the place its limiter is called moved, which DR-02 named. |

## 4. Parts and boundaries

One Node process (A13) serves everything. There is one npm workspace for the application, `web/`, and one for the parity suite, `e2e/`. Inside the application, the rules sit behind one boundary, `web/server/core/`, which the application calls in-process (DR-11, A33).

```mermaid
flowchart LR
  B[Browser] -->|HTTP| X[Express: headers, static files, /health, /__test when enabled]
  X --> RR[React Router request handler]
  RR --> R[Route modules: pages, loaders, actions]
  R --> S[auth/session, validation]
  R --> D[core: accounts, limits, validation, db]
  S --> D
  D --> DB[(SQL Server via Kysely)]
  X --> H[health] --> D
  X --> T[test routes, when enabled] --> D
  H --> M[mail/transport] --> SMTP[(Mail relay)]
```

```
web/
  app/                    React Router: root.tsx (frame), routes/*.tsx (pages and their actions), components/, site-map.ts,
                          context.ts (the load-context keys), entry.server.tsx (passes the nonce to the renderer)
  public/form-checks.js   the browser-side form checks: a classic script, not part of React (A21)
  server/
    index.ts              starts Express (headers, static, health, test routes) and mounts app.ts; builds the one clock and the one
                          core (openCore), and hands both to the load context, the test routes, the session and health
    app.ts                the server bundle's entry: React Router's request handler and getLoadContext
    config.ts             reads and validates every setting once
    errors.ts             classes a thrown error before anything logs it (A11)
    clock.ts, logger.ts   the one clock (A19), passed to core, the session and health; the logger
    client-address.ts     clientAddressOf(socket): the only maker of a ClientAddress, the socket's peer (A9)
    single-process.ts     the refusal to run as a cluster worker (A13)
    core/                 the shared rules (DR-11, A33): plain TypeScript, no Express, React Router, React or cookies
      index.ts            the only entry: checkFormInput, isDangerousRequestValue (A17's rule, for the page middleware),
                          normaliseEmail, and the types (Core, ClientAddress, inputs, results, reason codes); nothing else (A33)
      open.ts             openCore: builds the one instance; importable only by server/index.ts and the tests (A33)
      testing.ts          insertAccount (creation below the limiter) and resetLimits, importable only by testing/routes.ts (A12)
      accounts/           the account rules: the password and field rules, the trim, the typed-name ceiling, creation and verification
      limits/             attempt limiter (rate-limiter-flexible); policy.ts holds the numbers; client-key.ts groups addresses (A9)
      validation.ts       legacy's request-validation rule and the required-field rule (A17), applied by checkFormInput
      db/                 Kysely instance, table types, repositories, migrations/, config.ts (migrationConfig(dbSettings) for the
                          migration tool), schema.expected.json, seed.ts (A18, A23, A25)
    auth/session.ts       signIn, signOut, currentUser: the only user of iron-session (A7)
    messages.ts           legacy's texts, by operation and reason code, checked complete by its type (A33)
    validation/           the request-validation middleware for page routes, applying core's isDangerousRequestValue (A17)
    mail/transport.ts     the only place a Nodemailer transport is built (A14)
    health/               /health (A15)
    testing/routes.ts     /__test/*: exports only mountTestRoutes, which server/index.ts calls when enabled (A12)
  kysely.config.ts        kysely-ctl's configuration: passes readDatabaseSettings() from server/config.ts (the DB_* settings only,
                          validated as at start-up) to core/db/config.ts's migrationConfig: the migrations folder and connection (A23)
  test/unit/, test/integration/, test/lint/ (each lint rule's fixture as a named test), test/support/db.ts (the tests' own
                          database connection, for reading rows and the schema; production code may not import test/)
scripts/                  setup-local, dev-certs.sh, merge-check.sh, and the repository checks of section 8
e2e/                      parity suite: specs/accounts.spec.ts, drivers/{driver,legacy,new}.ts, fixtures.ts, lint/, parity-exceptions.yaml
```

**Boundaries.**

- **Route modules** handle HTTP and pages. Request validation runs first, as middleware on every page route, as legacy's does (A17). Then, on the sign-in page, a signed-in visitor's Kerberos post (`kerberos=1`) returns the form unchanged before anything else in the action runs: no other check, no call to `core`, no count (S-09.01.01 crit. 4). Otherwise each sign-in or creation action reads the form and calls `checkFormInput`, which applies request validation (A17) and the required fields to the credentials again, for `core`'s sake; it answers with the fields that are missing, and the page draws legacy's "*" for them. At creation the action then compares "Confirm Password" with the password. It calls one function of `core` with the checked input and turns the result into the page or a redirect, with the text from `messages.ts`. The "*" markers and the error page are drawn by the page, as on legacy; `core` only decides. Actions hold no rules of their own.
- **`core` holds the rules** that decide creation and sign-in: request validation and the required fields of the credentials, lengths, the typed-name ceiling, the password rule, the trim, duplicates, verification and the attempt limits (A33). Its two operations accept only input made by `checkFormInput` (a branded type), so a later caller cannot skip those checks. The confirmation stays with the form, as legacy's page compares it before calling its provider.
  - **One instance.** `server/index.ts` builds `core` once, with `openCore({ settings, clock, logger })` from `core/open.ts`, and hands the same handle to React Router's load context and to the test routes. No other production module may import `core/open.ts`. The handle is an object of functions (`attemptSignIn`, `createApplicantAccount`, `checkDatabase`); the database and the limiter are held in its closure, never as members. `core/testing.ts` reaches them through a map private to `core`.
  - **What it is given.** The clock and the logger are passed in; `core` imports no logging library and reads no time of its own (A19). Each call carries a `ClientAddress`, which only `clientAddressOf` in `server/client-address.ts` makes, from the socket's peer (A9).
  - **What it returns.** A result with a reason code, never a text. Each operation has its own codes: sign-in answers `invalid` (a wrong e-mail or password, an unknown or over-long name), `limited` or `unavailable`; creation answers `password-rule`, `not-created`, `duplicate`, `limited` or `unavailable`. `duplicate` comes only from the lookup before the insert; a unique-key refusal of the insert itself (2627, 2601) is `not-created` (A3). `messages.ts` maps each operation's codes to legacy's texts, and its type requires a text for each code that operation can return, so `unavailable` gives the sign-in text at sign-in and the creation text at creation (A25).
  - **Its boundary.** Everything outside `core` imports it only through `core/index.ts`, with four named exceptions: `server/index.ts` (`core/open.ts`), the test routes (`core/testing.ts`), the migration tool's configuration (`core/db/config.ts`), and the tests under `web/test/`, which are exempt from every boundary rule. Production code never imports `web/test/` (A33).
- **Only `core/db/`** talks to the database (A23).
- **Only `auth/session.ts`** touches the sign-in cookie (A7).
- **Only `mail/transport.ts`** builds a mail connection (A14).
- **Server-only code stays out of the browser bundle.** Route modules import `server/` only from their loaders and actions, which React Router's build removes from the browser bundle.
- **The nonce, the client address, the signed-in user and the `core` handle** reach route modules through React Router's load context, set by the Express handler.

**Errors.** A `core` function returns a result for the outcomes a user can see: refused, with a reason code that `messages.ts` turns into legacy's text, or succeeded. It throws only on the unexpected. Two outcomes are expected even though they come from the database: a database that cannot be reached at sign-in or creation, and any failure of the creation transaction. Both give legacy's ordinary message (A25).

Errors that are thrown are classed once, in one function (`server/errors.ts`), before anything is logged:

- a request-validation refusal (A17) and a not-found are **not logged**, as legacy's error log filters them (S-01.07.02 crit. 3);
- everything else is **logged once**, by Express's last error handler, which React Router's `handleError` hands it to; the error boundary only renders.

No error e-mail is sent (S-01.07.02 crit. 3). Log lines go to standard output through `pino`; where they are kept is the host's concern, since nothing is deployed (QR-09).

## 5. Data model

Three tables, owned by the new application. Legacy's tables are not copied (DR-01), and no legacy data is migrated (out of scope).

```mermaid
erDiagram
    accounts ||--o{ account_events : "has"
    accounts ||--|| profiles : "has one"
    accounts {
        int id PK
        nvarchar_128 email "trimmed, case kept, UNIQUE, collation SQL_Latin1_General_CP1_CI_AS"
        varchar_255 password_hash "argon2id PHC string"
        nvarchar_255 security_question "trimmed"
        varchar_255 security_answer_hash "argon2id of the normalised answer (Q-36)"
        bit is_active "1 at creation; not read at sign-in (S-01.02.08)"
        datetime2 created_at "from the injected clock, UTC"
    }
    account_events {
        int id PK
        int account_id FK
        varchar_16 kind "CHECK (kind IN ('create'))"
        datetime2 at "UTC"
    }
    profiles {
        int id PK
        int account_id FK "UNIQUE"
        nvarchar_50 first_name "NOT NULL, '' when blank"
        nvarchar_50 last_name "NOT NULL, ''"
        nvarchar_100 address1 "NOT NULL, ''"
        nvarchar_50 city "NOT NULL, ''"
        nvarchar_50 state "NOT NULL, ''"
    }
```

- **The e-mail** is trimmed, and its letter case is kept. It is unique by a unique constraint on a case-insensitive column collation; the collation is set in a raw-SQL migration (DR-04). Its length is at most 128, counted in UTF-16 units. That limit is checked in code before any query (A3), and the database refuses anything longer with error 2628, never truncating.
- **The profile's columns** follow legacy's `Profiles` shape for the fields the slice creates (legacy `CreateScheema.sql:298-317`; lengths as legacy declares them). The other legacy profile fields (phone, address 2, zip, country, …) are added by the feature that first uses them, not now (economy).
- **Account events** record creation only (QR-07). Sign-in and sign-out record nothing, as in legacy (S-01.01.07, criterion 4).
- **Attempt counters** are not in the database (DR-07).
- **Sessions** are not in the database (DR-03).
- **Reference data**: the slice needs none. The reference-data script `db:seed` exists because the pipeline runs it. It inserts nothing and creates no account (A16, QR-17).
- **Migrations** live in `web/server/core/db/migrations/`. An applied migration is never edited (A18).

## 6. Interfaces

**Pages and form posts.** All are at legacy's addresses (DR-06). Path matching ignores letter case.

| Address | GET | POST | Story |
|---|---|---|---|
| `/` and `/Default.aspx` | home page | — | S-01.04.03 |
| `/login.aspx?ReturnUrl=…` | sign-in form, also for someone signed in | sign in: success → 302 to the return path or `/Default.aspx`; failure → the form again (200) with the message; over the attempt limit → the form again with the limit message (429). The Kerberos link posts here as `kerberos=1` when the visitor is signed in, and the form comes back unchanged (S-09.01.01 crit. 4). | S-01.02.* |
| `/Login/CreateUser.aspx?ReturnURL=…` | creation form | create: success → signed in (not remembered, replacing any current sign-in), 302 to the return path or `/Default.aspx`; refusal → the form again (200) with the message; over the attempt limit → the form again with the limit message (429) | S-01.01.* |
| `/logout` | — (404) | sign out: the cookie is cleared, never renewed, then 302 to `/Default.aspx`. Posted by the "Logout" menu link's script. | S-01.03.01 |
| `/Error.aspx?reason=…` | the error page: "An Error Has Occured Of Type: …" with the type from its own table of reasons (S-01.07.01 crit. 2, "Unknown Error" otherwise), the help text and "Go to the Homepage"; no menu or breadcrumb; open to anyone | — | S-01.07.01 |
| `/Applicant/…` (any, any letter case) | not signed in, existing or not: 302 to `/login.aspx?ReturnUrl=<path and query>`; signed in: the "not available" page for a site-map page, the not-found page otherwise | — | S-01.02.06, S-01.03.01 |
| every link to an unbuilt feature (see the site map) | "Not available in this version", status 404, with a title of its own | — | DR-08 |
| any other path | not-found page, status 404 | — | S-01.07.* |
| `/health` | 200 `{"status":"healthy"}`, or 503 with the failing dependency named | — | QR-11 |
| `/__test/…` | only when `TEST_ROUTES_ENABLED=true`; otherwise the same as an unknown path, for every method | — | DR-09, QR-15 |

An unexpected error on any page gives the same page as `/Error.aspx` with no reason ("Unknown Error"), with status 500 at the address that failed (A11). Legacy shows the framework's error detail instead (B-06, D-05).

**The menu and the home page.** "Sign In (Existing Users)", "Create Account (New Applicants)" and "Logout" are legacy postback links: one component, `ScriptLink`, renders each as a link whose click is handled by a script listener (no inline handler, so the CSP holds). Without script they do nothing, as on legacy. The three home-page images are legacy image buttons with a cross-page post (`Default.aspx:7,10,13`): without script they post the home page back to itself, which shows it again; with script they post to their destination. The new home page does the same: each image is a submit button in a form posting to `/Default.aspx` (a POST there shows the home page), and the same script listener sends the post to the destination instead. Every destination of these images answers a POST as it answers a GET. Every other menu item is a plain link, as on legacy. (C-22, X-16; the behaviour of each control with script on and off is pinned in the parity specs.)

**Messages and labels** are legacy's exact texts, taken from the stories. For example:

- "Your login attempt was not successful. Please try again."
- "Your account was not created. Please try again."
- "User Name/Email:" and "Remember me next time."

The one new text is the attempt-limit refusal, "Too many attempts. Please try again later." (DR-07, an `approved-change`).

**Test-only routes** (DR-09). Each is a POST taking JSON:

- `/__test/accounts` with `{ email, password, question, answer }` creates an account through `core`'s `insertAccount`: the same rules as the page, below the attempt limiter (A12), in the same `core` instance the pages use.
- `/__test/limits/reset` clears every counter of that instance.

Specs use these routes only through the driver's `given…` setup actions, never to read results. A `given…` action returns nothing a spec can assert on; if the route refuses, it throws an error whose message starts with `setup:`, so a failed setup is never mistaken for a result.

**Configuration** (environment variables, read and validated once at start-up by ``web/server/config.ts``; a missing required value stops the start with a message naming it):

| Setting | Default | Notes |
|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | required (port 1433) | `DB_TRUST_SERVER_CERT` defaults to `false` |
| `SESSION_SECRET` | required, at least 32 characters | no default; the placeholder in `.env.example` is refused at start (A8, A20). Changing it signs everyone out (DR-03). |
| `MAIL_HOST`, `MAIL_PORT` | required (port 587) | |
| `MAIL_USER`, `MAIL_PASSWORD` | unset | both or neither, or the start is refused; when set, authentication is forced (A14) |
| `MAIL_REQUIRE_TLS` | `true` | `false` only for a relay without TLS, and refused at start when credentials are set (A14) |
| `MAIL_TLS_CA_FILE` | unset | a CA to trust for the relay's certificate |
| `TEST_ROUTES_ENABLED` | `false` | A12 |
| `PORT` | 3000 | |
| `CONTACT_EMAIL` | required | the footer's "Questions or Comments?" mail link (S-01.04.04). The footer's version, `2.<year>.<month>.<day>`, is the build date, written by the build. |
| `PUBLIC_BASE_URL` | `http://localhost:3000` | the application's own origin. A5 uses it to recognise an absolute return address to this site, which legacy follows (OBS-11); future mail links will come from it (QR-16). Never taken from a request. |

## 7. Security

| Concern | How | Statement |
|---|---|---|
| Passwords and answers | argon2id (`argon2`), never logged. A password is never put in a response. The security answer is put back only into the creation form that refused that same post (S-01.01.04 crit. 2), and that response carries `Cache-Control: no-store`. Unknown names are verified against a dummy hash with the same cost settings, so the work done does not reveal whether an account exists. | A1 [C] |
| Sign-in cookie | sealed (`iron-session`, AES-256-CBC + HMAC); `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure`, host-only. The secret comes only from configuration; there is no default. Browsers accept a `Secure` cookie over plain HTTP only on `localhost`, so the README says the application is served over HTTPS or on `localhost` (risk in section 11). | A8 [C] |
| Cross-site form posts | `SameSite=Lax` on the sign-in cookie, plus React Router's built-in check that a form post's `Origin` matches the page's own (actions refuse cross-origin posts). Behind a proxy that rewrites `Host`, this check needs `allowedActionOrigins` (risk in section 11). Refusing a post from another site is a fix under the defects rule, `legacy-bug` D-23 (B-83): legacy has no anti-forgery protection, so another site can sign a visitor into an account of its choosing and receive what they then enter. The check also refuses `Origin: null`, which a sandboxed frame on another site sends; React Router's own check is extended for that in the server entry, if it does not already refuse it. A post with no `Origin` header is accepted. No anti-forgery token is added: the origin check suffices for these forms. | A8 |
| Return address | `safeReturnPath` only (A5). The final `Location` is checked, not only the parsed value. | A5 [C] |
| Host header | No application code takes an origin or a host from the request: not from `Host`, `X-Forwarded-Host` or `request.url`. (React Router's adapter reads `Host` to build `request.url`; the application never uses that origin.) `trust proxy` is off. | A6 [C] |
| Attempt limits | DR-07, inside `core`'s `attemptSignIn` and `createApplicantAccount` (DR-11), counted before the password check. | A9 [C] |
| Security headers | `helmet` on every response. The CSP is `default-src 'self'`; `script-src 'self'` `'nonce-<random per request>'`; `style-src 'self'`; `img-src 'self'`; `form-action 'self'`; `frame-ancestors 'none'`; `base-uri 'self'`; `object-src 'none'`. Also `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`. | A10 [C] |
| Error detail | Users see only the error page. The server logs the time, path, method, error class and a message and stack from which values are removed (database messages echo the value, so they are replaced by their error number), never form values. Tests run against the production build. | A11 [C] |
| Markup-like input | Legacy's request-validation refusal is kept (DR-05) on the page routes, after the sign-in guard, as legacy's order is: `<` followed by an ASCII letter, `!`, `/` or `?`, or `&#`, in any query value or form field, gives the error page with status 500 before the action runs. It is not logged as an error. It is not a security control: React escapes all output. It is kept because users can see it. | A17 [C] |
| Test routes | Mounted only when `TEST_ROUTES_ENABLED=true`. | A12 [C] |
| Mail | TLS required by default, certificate verified, authentication forced when credentials are set, and credentials never sent without TLS. | A14 [C] |
| Secrets in the repository | None that protects anything. `.env.example` carries placeholders, which the application refuses. CI's test containers use throwaway values that protect nothing, and the session secret is generated per job. | A20 [C] |
| Personal data in logs | No e-mail address, password or answer is logged. Request paths are logged without their query string. | A11 [C] |
| Third-party scripts | Legacy loads Google Analytics and the Google loader on every page, and UserVoice on staff pages only. The new application loads no third-party script. This is a listed regression, pending Q-03 (#5) (D-15). | A10 |

## 8. Build, CI and local run

**Tools.**

| Tool | Version | Notes |
|---|---|---|
| Node | 26 | the current release on the runners; it is set in `.nvmrc` and `engines` |
| npm workspaces | — | |
| TypeScript | 7, or the newest release the tools below accept | the scaffold type-checks both sides and runs every ESLint rule on its fixture; if `typescript-eslint`, React Router's type generation or `kysely-ctl` cannot use TypeScript 7, the scaffold pins the newest one they can, and says so in `docs/design-changes.md` (risk in section 11) |
| Vite | 8 | through React Router's build |
| Vitest | — | unit and integration tests |
| Playwright | 1.65 | |
| ESLint | — | `import-x/no-restricted-paths` from `eslint-plugin-import-x`, with `eslint-import-resolver-typescript`, for every boundary that is about files (A12, A23, A33): it compares resolved paths, so a relative, deep or aliased spelling of the same file is caught, and `web/test/` is exempt from it. Built-in `no-restricted-imports` only for package names (A7, A23, A33) and `no-restricted-syntax` for A7 (the cookie name), A9, A19 and A33 (dynamic `import()`), plus one rule of the project's own, `no-request-host` (A6). Each rule has a fixture that breaks it, run as a named test (`web/test/lint/`, item 6). (`single-process`, A13, is a repository check, not an ESLint rule, because it also reads workflows, scripts and the README.) |
| pino | — | the server's logger (A11). The conventional structured logger for Node. |
| entities | — | decodes HTML character entities in the header name the way a browser does (A4, B-16 kept) |
| Prettier | — | |

`argon2` loads its prebuilt binary. npm 11 does not run install scripts that are not allowed, so the repository allows argon2's script explicitly in its npm configuration.

**The server build** carries the wiring the DR-02 spike needed (SPK-01): the server bundle's entry is `web/server/app.ts`, set through `environments.ssr.build.rolldownOptions.input` (Vite 8 ignores the top-level `build.rollupOptions.input`), so that the load-context keys in `app/context.ts` are one module instance on both sides of the handler. The nonce flows Express → `getLoadContext` → `entry.server.tsx` (`<ServerRouter nonce>` and `renderToPipeableStream({ nonce })`). The scaffold proves the production bundle with one integration test before any feature work: `[A10] [QR-18] a production page's scripts carry the response's nonce, and two responses have different nonces`.

**Local run.** The README gives the exact commands. From a clean checkout:

1. `cp .env.example .env`, then `npm run setup:local`. That script writes a random `SESSION_SECRET` and a random database password into `.env`, and runs `scripts/dev-certs.sh`. `dev-certs.sh` makes a throwaway certificate authority and a certificate for `localhost`, under `.local/certs/` (ignored by git).
2. `npm run services:up`. This creates the SQL Server 2022 container and the smtp4dev container (`docker create`). It copies the mail certificate into smtp4dev (`docker cp`), so it works where Docker cannot see a bind mount, as on an external drive on macOS. Then it starts both containers.
   - smtp4dev offers STARTTLS with that certificate, and the application trusts it through `MAIL_TLS_CA_FILE=.local/certs/ca.pem`.
   - SQL Server presents its own self-signed certificate. `.env` sets `DB_TRUST_SERVER_CERT=true` for this local container only; the default stays `false`.
3. `npm ci`
4. `npm run db:migrate`, then `npm run db:seed`.
5. `npm run build && npm start`. Open `http://localhost:3000/`. There is also `npm run dev`, but tests never use it (A11).

Sign in with an account you create at `/Login/CreateUser.aspx` ("Create Account" in the menu). The reference data includes none (A16).

**Tests.**

| Command | Runs | Needs |
|---|---|---|
| `npm run test:unit` | the unit tests, server and browser-side (Vitest) | nothing |
| `npm run test:integration` | the integration tests against the production server build | the SQL Server container; mail is an in-process `smtp-server` |
| `npm run e2e:new` | the Playwright suite against the new application | the containers and a running build with `TEST_ROUTES_ENABLED=true` |
| `npm run e2e:legacy` | the same suite against the legacy VM | the VM |
| `npm run lint` | ESLint (with the project's rules), the spec lint, type checks, and the repository checks | nothing |

**CI.** It follows the `ci-pipeline` skill's Node template (`ci-node.yml`), with the changes below. The template was written for one target and does not meet the run brief's CI rules. Each change is committed to `.claude/` with its reason, as a process change, and each gate change comes in a pull request of its own, reviewed by a subagent that did not write it.

1. **Cheap jobs first.** `server` runs the unit and integration tests, with SQL Server as a service container. Its database password is a throwaway value written in the workflow. `client` runs the type check and the browser-side unit tests. `lint` runs everything under `npm run lint`. Each job fails on zero tests: `--pass-with-no-tests` is removed. The template's two jobs both pointed at `web/` and both ran `test:ci`; here they are split as above.
2. **One new-target job.** `e2e-new` builds the application and starts smtp4dev with `docker create`, `docker cp` and `docker start`, after checkout. A service container cannot be used for smtp4dev, because it starts before checkout, so the certificate is not yet on disk. The job then runs the whole Playwright suite once against the new application and uploads one JUnit report, tagged with the head commit. The comparison reads that report alone. The evidence gate and the trace read it together with the JUnit reports of `server`, `client` and `lint` for the same head commit, since most statements are held by integration tests (each report is produced once per commit). The template's `e2e` and `parity-new` jobs are merged into this one. It starts only after `server`, `client` and `lint` pass.
3. **The legacy job** (`e2e-legacy`, `windows-2022`) runs:
   - on a pull request that changes `e2e/`, limited to the spec files changed or importing what changed (with one spec file, that is the whole file);
   - on a pull request labelled `parity-full`, the whole suite;
   - on a schedule every 3 hours on `main`, the whole suite, only when `main` has moved since the last scheduled run that passed.

   It never runs on a plain push to `main`. It needs `server`, `client` and `lint`. It is one shard: the slice has one spec file, and a second shard would be empty.

   Before the environment action, it uninstalls the runner's newer `nuget.commandline`. It runs the install step twice, the second time only if the first failed. If both fail, the job ends with the outcome `infrastructure` (a step output and a job summary line), not a test result.
4. **No cancelled Windows work.** Workflows that contain the legacy job use `concurrency` with `cancel-in-progress: false`. A pushed commit queues behind a running legacy job; it does not cancel it.
5. **The comparison** (`compare`, after `e2e-new` and any `e2e-legacy`) uses this run's legacy report when the legacy job ran. Otherwise it downloads the report of the last whole-suite legacy run on `main` that passed, through the Actions API (`actions: read`). It names that run's id and commit in its summary. If no such run exists yet, the comparison reports "no legacy baseline". That is only allowed before the first scheduled run has passed; after that it is a failure.

   The comparison fails when:
   - any legacy shard did not end in success;
   - a report has zero executed tests;
   - a title is duplicated;
   - an expected title is missing;
   - a difference is not excused by an exceptions entry naming that exact test.
6. **New checks in `lint`.** `test-routes-setting` (A12), `migrations-append-only` (A18), `secret-scan` (A20, gitleaks), `single-process` (A13), the ESLint rules (including `no-request-host`, A6) and the spec lint (A24). Each check has a fixture that breaks it. Each fixture runs as a named Vitest test titled with its statement (`[A33] a deep relative import that leaves core is refused`, and so on), in `web/test/lint/` for the ESLint rules and the repository checks, and `lint` publishes that JUnit report for the head commit.
7. **Gate changes the brief requires** (each a pull request of its own, reviewed by a subagent that did not write it):
   - **`design-change-check`.** For each commit after the approving review that changes `docs/system-design.md` or `docs/decisions/`, it finds the entries that commit added to `docs/design-changes.md` in its own diff, and fails unless they name every section, statement and record the commit changed. A commit cannot hold its own hash, so entries are matched by the commit's diff, and the check prints the hash; an entry's "Commit" field may be filled in by a later commit. `ec7ec8d`, whose entries came in the next commit (`b5a6860`), is the one known exception, and the check reports it by name. It also fails, from the end of stage 9, when an entry has no reviewer's class.
   - **The exceptions file.** It moves from the skill's format to the brief's: one entry per test, by its full title. Each entry has a target, a kind (`legacy-bug`, `unobservable-fix`, `one-side-only` or `approved-change`; the criteria of section 2 get no entry, because they are reported as not preserved), its `docs/differences.md` entry, its reason and the reviewer's approval. The comparison script rejects an entry that matches no test, more than one test, or the wrong side.
   - **The contract format.** A contract criterion names its statements (`A…`) and its quality requirements (`QR-…`). The evidence gate checks that each named test exists in the head commit's JUnit report and passed.
8. **Merge check.** `scripts/merge-check.sh <PR>` reads, for the pull request's current head commit:
   - every job's conclusion;
   - whether the legacy job was needed and passed;
   - the conclusion of the last scheduled legacy run on `main`, with infrastructure outcomes set aside.

   It prints "mergeable" or the reason not. It is run before every merge, as the merge rule asks, because branch protection is not set.

The scaffold carries one real spec, `[S-01.02.01] the sign-in page shows the Log In box`, which runs on both applications.

## 9. Test strategy, and what parity cannot cover

| Kind | Tool | Runs against | Holds |
|---|---|---|---|
| Unit | Vitest | no outside services | pure rules: `normaliseEmail`, `safeReturnPath`, the request-validation rule, password rules, configuration validation, hashing |
| Integration | Vitest + Supertest | a real SQL Server (CI service container) and an in-process SMTP server (`smtp-server`), against the production build of the server. Tests set the `Cookie` header themselves, since Supertest's cookie jar does not send a `Secure` cookie over HTTP. | QR-01..QR-19 that no user can see, plus the statements in section 15 |
| Parity | Playwright, one spec file for the slice (`e2e/specs/accounts.spec.ts`), one driver per application | legacy (VM locally, `windows-2022` in CI) and the new application | every acceptance criterion a user can observe |
| E2E, new only | Playwright, tagged `@new-only`; the legacy project skips them (`grepInvert: /@new-only/`, and the new project skips `@legacy-only`), so the comparison sees them as not run on that side, each with one exceptions entry | the new application | floor behaviour a user sees and legacy lacks: the attempt-limit messages (QR-12, QR-13) and pages loading without a CSP violation (QR-18) |

**Rules for the parity specs.** These are the parity contract plus the run brief:

- Specs talk only to drivers.
- Drivers navigate, fill and read. They never translate one application's output into the other's, never answer a request, and never read results from a test route. Where the two applications show something differently, the spec fails and the difference is listed.
- There are no retries on either target, and the suite runs with **one worker** (`workers: 1`), because `givenFreshLimits()` clears every counter. The spec lint checks both settings (A24).
- **Setup.**
  - On the new application, setup goes through the `given…` actions (DR-09).
  - On legacy, it goes through legacy's pages, with the agent's `rr-c4-` prefix, in a browser context of its own that is closed afterwards. Creating an account on legacy signs that context in, and the context under test must not start signed in.
  - Both drivers leave the actor in the same state: signed out, with no cookies.
- **The host block.** Every browser is launched with a resolver rule that maps every host except the application under test to nothing. The common fixture (not a driver, so A24 holds) also adds `context.route` to every context, which aborts any request whose origin (scheme, host and port) is not the application's before it leaves. It adds a listener as a detector, in case the block leaks:
  - a request to another host **that gets a response** fails the test, since the block leaked;
  - a top-level navigation to another host fails the test;
  - a request that is merely attempted and refused by the block does not fail it. Legacy's pages ask for Google's scripts on every load.

  The scaffold's spec, the first to run on legacy, shows that the fixture admits legacy's pages. Console errors and CSP violations fail only `@new-only` tests. Legacy's pages throw console errors when Google's scripts are blocked. A control test that navigates to a foreign host must fail; it is part of the spec lint's fixtures. The fixture compares origins, scheme and port included, not host names, so another port of the allowed host counts as foreign (legacy's mail catcher on port 5000 is read through the driver, never by the page); a second control test points a page at a local listener on another port of the allowed host, which the fixture starts, and passes only if that listener receives no request.
- **Reading exact text.** Where a story fixes the text (the header's "Welcome: " and the name as typed), the driver returns the element's text content unchanged: not trimmed, white space not collapsed.
- **No mail.** A spec that says no mail is sent first checks that the mail catcher answers and records the time. It acts, waits a fixed 10 seconds, then reads, through the driver, every message received after that time whose recipient or body carries the spec's prefix. The catcher is shared, so a message is counted only by that prefix. The check is shown to bite at stage 9.3 by a scratch-branch change that sends a mail on creation.
- **Return addresses.** A spec proves that a return address is followed by using `/Error.aspx?reason=<x>` as the return address and reading the error type shown. That page exists on both applications. Specs never compare addresses (DR-06).
- **Checks in the browser, and clicks at any moment.** Each form runs legacy's browser-side checks without posting:
  - on sign-in: the required-field "*" for both fields (a password of spaces counts as empty);
  - on creation: the required-field "*" for all five fields (spaces only count as empty), and "Confirm Password" equal to "Password", as typed, when it is not blank after trimming.

  The form is then not submitted, and the typed password stays (S-01.01.01, S-01.02.01). The checks are a classic script placed right after each form (`public/form-checks.js`), as legacy's validator script is, holding one `submit` listener on `document` in the capture phase; the "*" markers are shown by an attribute React does not render. They are not React handlers, so they work from the moment the form is drawn, before hydration, and survive a hydration that rebuilds the page. The spike `spike/dr-02-early-checks` (section 12) showed this. Any hydration error fails a test (fixture).
- **What the server repeats** is exactly legacy's server-side checks, so a post that arrives without script gets legacy's no-script result:
  - On sign-in: user name and password required. If either is missing, "*" is shown and the password emptied.
  - On creation: e-mail, password, question and answer required (a value of spaces only counts as empty); and, when "Confirm Password" is not blank after trimming, it must equal "Password" exactly, as typed, by an ordinal comparison, or legacy's mismatch message is shown. Legacy's server does not require "Confirm Password" itself (`CreateUser.aspx.cs:30`; OBS-11), so a post without script and with an empty or blank confirmation creates the account, on both applications.
- **After a submit,** a driver waits for the resulting document's `load` before its next action.
- **Before the code.** Each spec is proven on legacy three times running before the code it tests is written, and the runs are recorded (stage 7). A spec whose feature is not built yet waits in `e2e/pending/`, outside the suites, and moves in with the pull request that builds its feature.
- A lint rule enforces what can be checked mechanically: no retries, one worker, no request interception in drivers, no test-route reads in drivers, and naming. What it cannot check is audited at stage 9.3: each driver function that reads a result, each spec whose point is that something does not happen, and each exception entry, is broken once on a scratch branch to show that the spec then fails. The failing run is recorded in the trace.

**What parity cannot cover.** Each item is held by a one-side test instead and listed in `docs/differences.md` where a user could notice it.

- **Time.** Expiry after 60–120 idle minutes (QR-01, QR-02) cannot be waited for. It is an integration test (`one-side-only`). The application's clock is injected; iron-session's and the limiter's own time is moved with Vitest's fake timers, in the same test.
- **Storage.** Hashes, the transaction and the stored values (QR-05 race, QR-07, QR-08, QR-10): integration tests. Legacy's database cannot be read from its pages.
- **Database down** (QR-10) and **health** (QR-11): legacy's database cannot be stopped from here.
- **Floor items.** Attempt limits, headers, test routes and mail TLS: new-only, because legacy has none (`approved-change`).
- **The campus sign-on.** Blocked by the host rule; the criteria are S-09.01.01's, not built.
- **Inactive accounts** (S-01.02.08). No legacy page can deactivate an account, so this is an integration test on the new side only (A27, D-16).
- **The staff permission database** (S-01.01.08 criterion 3): not in the slice, because the staff part is not built. **The database down while someone is signed in:** cannot be made to happen on legacy from here (D-20).
- **A tampered or expired page state** (S-01.07.02 criterion 1): the new application keeps none (D-19).
- **Closing the browser** (QR-01, QR-02) is simulated in the parity specs by dropping every cookie without an expiry, never by cookie name, because the two applications' cookies have different names.

## 10. Fit with the organization's standards

None are given. Where a convention was needed, the conventional choice for a TypeScript/React/Node application was taken and named in a decision record or in section 8: npm workspaces, Vitest, Playwright, ESLint with the TypeScript rules, and Prettier. Legacy's own conventions that a user can see (paths, texts, the frame) are kept because of the first priority, not as a standard.

## 11. Risks, each with what would show it early

Each risk has a signal that shows before harm, where one exists, and what result would reopen the decision.

| Risk | Early signal | Reopens |
|---|---|---|
| The argon2id hash blocks Node's thread pool under load, slowing every request. | The integration test `[A1] hashing under load leaves other requests answering`: 20 sign-ins in parallel on the CI runner while `/health` is polled. It fails if a `/health` answer takes over 1 s. | DR-01's cost settings |
| React Router changes its route conventions at a major version, or code takes an origin from `request.url`, which a forged `Host` reaches. | Deprecation warnings in the build output; a major-version update pull request that fails the build. The lint rule `no-request-host` or the `[A6]` forged-Host tests fail. | DR-02 |
| The TypeScript 7 native compiler is not yet usable by `typescript-eslint`, React Router's type generation or `kysely-ctl`. | The scaffold's `lint` and type-check jobs, which run every ESLint rule on its fixture. | the TypeScript version (section 8) |
| A legacy spec is flaky on the shared VM or the Windows runner (no retries allowed). | The three runs on legacy before the code is written (stage 7) disagree. A flaky result counts as unresolved and gets a ledger task. | the spec |
| The legacy environment action fails to install SQL Server Express. | The install step fails twice in one job: an infrastructure outcome, run again. | — |
| Someone who knows an applicant's e-mail keeps that account locked with failed sign-ins (for example near a deadline). | DR-07 makes the hard block per account **and** client. The per-account block alone is looser (50 in 15 minutes). The application logs one line when a per-account block starts, with the account id and never the e-mail. A count of such lines per account is the signal. | DR-07's numbers |
| Behind a proxy, every client has the proxy's address, so the per-client limits become one limit for everyone. | An integration test pins that `X-Forwarded-For` is ignored (`trust proxy` off). Before any deployment behind a proxy, `trust proxy` must be set to that proxy, and the limits re-tested. | DR-07 |
| Behind a proxy that rewrites `Host`, React Router's built-in origin check refuses genuine form posts. | The integration test `[A8] a form post through a Host-rewriting proxy is accepted with allowedActionOrigins set` (written when a deployment is planned; nothing is deployed in this run). | DR-02 |
| The application is run as more than one process, which splits the counters and clears them on restart. | The start script refuses to run as a `cluster` worker. The application logs its process id at start-up. The repository check `single-process` fails if `cluster`, `pm2` or a replica count appears outside its allowlist (`web/server/single-process.ts`, which implements the refusal; the A13 test under `web/test/integration/`; the check's own code and fixtures under `scripts/checks/`; and `docs/`). | DR-07 (a shared store) |
| The cookie is `Secure`, so over plain HTTP on any host but `localhost`, signing in silently does nothing. | The README says HTTPS or `localhost`. The parity suite runs on `localhost`. | DR-03 |
| Repeated `/health` polls make the relay lock the mail account after failed logins. | The mail check is cached and backs off after a failure (at most one attempt in flight, and at most one a minute while failing). A test counts the relay's logins under 50 parallel polls. | DR-10 |
| Kysely's pool does not recover after a database outage. | `[A15] [QR-11] health is unhealthy without database, and healthy again on the next call after it returns` fails (spike SPK-02). | DR-04 |
| The boundary of `core` erodes: a page imports a module inside `core`, `core` takes on Express or cookie types, its handle grows a member that exposes the database or limiter, or a second instance is built, so later parts cannot reuse the rules as they are or the limits split. | The path-resolving lint of A33 and its named fixture tests fail; the export-list and handle tests of A33 fail; the single-instance test of A9 fails. | DR-11 |
| A query slower than the whole 4 s deadline is refused, where legacy would wait up to 30 s, so a slow but working database turns sign-ins and creations into ordinary failures. | The pool's timing log line per refused operation; `[A25] a query that takes 2 s still signs in and still creates` shows the margin. | A25's numbers |
| A later part needs the rules from outside this process (a separately deployed part, or a client that is not this web front), which `core` cannot serve, and its in-memory counters would not be shared. | That part's design: DR-11's trigger opens a new decision record for an HTTP API over `core`, and DR-07 for a shared counter store. | DR-11, DR-07 |
| A request-validation rule written from documentation differs from legacy's in an edge case. | The parity specs for S-01.07.03, which include the neighbouring accepted inputs, fail on one side. | A17 |
| The VM's mail catcher is intermittent (OBS-07), which would make a "no mail" spec pass by accident. | The "no mail" spec first checks that the catcher answers (section 9). | — |

## 12. Spikes

| Spike | Question | Limit | Result and what it changed |
|---|---|---|---|
| `spike/dr-02-shape` | React Router 8 framework mode in Express: (1) a strict CSP with a per-request nonce and no violations; (2) a forged `Host`/`X-Forwarded-Host` in no redirect or link; (3) a limiter inside the action that also counts posts to `.data`; (4) a click on "Log In" straight after loading, 50 runs with no retries, on three shapes; (5) `reloadDocument` gives a full-page post, and the values come back after a refusal. | half a day | All five pass. (4) passed 50 of 50 on all three shapes in every variant, so the race did not decide between them. A forged `Host` does reach `request.url`, so A6 forbids taking an origin from it. The same action answers at five address spellings, so A9 put the limiter in the action (since DR-11, inside `core`'s functions, which the action calls). The password is not echoed (OBS-06). **DR-02 chose framework mode.** |
| `spike/dr-04-data` | Pool recovery after a database outage; over-length strings; case-insensitive unique key with trailing spaces; transactions; `kysely-ctl` with SQL Server; argon2 timing; smtp4dev with STARTTLS. | half a day | Kysely recovers after an outage with no restart. By default a query waits 30 s while the database is down, so A25 fixes the pool settings (`propagateCreateError`, a 5 s acquire timeout, a 3 s connect timeout; since tightened to fit inside the forms' bound, after the second attack, C2-06). Over-long values raise error 2628 and are never silently cut. Trailing spaces collide in the unique key but leading spaces do not, so A3 trims both ends in one function. Transactions roll back. `kysely-ctl` holds a lock; its migrations must be `.ts` with a long request timeout. argon2id takes about 22 ms per hash. smtp4dev can offer STARTTLS with our own certificate, so `MAIL_REQUIRE_TLS` stays `true` everywhere, with a 3 s connection timeout for the health check. **DR-01, DR-04 and DR-10 stand.** |
| `spike/dr-02-early-checks` (asked by the attack, X-03) | Can the browser-side checks run before hydration, so a click at any moment after the form is drawn gives the same result as legacy's ("*", nothing posted, password kept)? A classic script after the form, outside React; the module scripts held back for 10 s; 50 runs, also with the CPU slowed. | 3 hours | **Yes.** With the module scripts held back 10 s, an early click showed "*", posted nothing and kept the password in 50 of 50 runs (also 50/50 with the CPU slowed 6-fold), and hydration then kept that state with no error; after hydration 50/50; without script, the server's "*" with the password emptied (10/10); the creation form's checks 20/20. Removing the script makes the early-click test fail. A forced hydration mismatch makes React rebuild the page and drop a per-form listener, so **the checks use one `submit` listener on `document` (capture phase)**, and the fixture fails on any hydration error. A window remains while the page is still loading, before the script runs, as on legacy. Branch head `bbda7ae`; record SPK-03. |
| DR-08 menu behind the host block (asked by the DR-08 attack) | Do legacy's script-driven menu items ("Sign In", "Create Account", "Logout") work with every other host blocked? | — | Not run as a spike. The briefing's walkthroughs used these items on legacy with every other host blocked (records OBS-07 and the walkthrough screenshots), so they work. |
| `spike/dr-01-answer-compare` (asked by the DR-01 attack, X-47) | Does trimming and invariant upper-casing an answer before hashing accept exactly the answers that legacy's comparison would? Legacy compares in SQL Server under the column's collation. The spike compares the two over a set of answers with accents, ligatures, wide forms and the Turkish dotted I. | 2 hours, run before the creation work item merges, since no answer is stored before then | If they differ, the normaliser changes before the first answer is stored, and DR-01's appendix records the result. Every stored hash carries a version prefix (`v1:`), so a later change can tell old hashes from new. A change to the normaliser is logged in `docs/design-changes.md`; Q-36 stays open until the owner answers. |
| `spike/dr-11-api` (for DR-11's withdrawn alternative b, a separate API) | A separate API on Express 5 and zod, called only from the front's server side: contract and typed client, the client address and the limits, tickets, the API down. | half a day | It worked, at the cost of a TypeScript 5 generator, typed response helpers and a new failure mode while the API is down. The operator then chose shared rules (#424), so it changed nothing that is built; its report is DR-11's appendix C (record SPK-04). DR-11-a needs no spike of its own: it moves modules that do not exist yet behind one entry. The attack on it asked for a spike to show that an API added later is cheap. The API spike measured only the transport: the key, the client address and the limit keying, over one in-memory account with a fixed password check and no creation. The cost of an adapter over the real `core` is therefore not measured. No requirement now depends on it, so DR-11 names the trigger for a new record instead of running that spike. |

The branches are kept unmerged. Their reports are in the knowledge base (records `SPK-01` to `SPK-04` in `rr-c4-notes`) and in the appendices of the decision records they bear on.

## 13. What is deferred or not built

Not built in this slice; each feature stays open as backlog in the tracker:

- password reset (F-01.05) and change (F-01.06), with QR-14;
- the application itself (E-03);
- the public position pages (E-02);
- referee upload (E-04);
- the staff part (E-05 to E-07, E-09), including staff sign-in through CAS (S-09.01.*), except S-09.01.01 crit. 4 (the Kerberos link does nothing for someone signed in), which is on the applicant's sign-in page and is built;
- committee review (E-08);
- scheduled work and e-mail (E-10);
- S-01.04.06 (an applicant named like a staff login).

The owner's items, both outside the slice, are backlog with what building them would involve:

- **GH#7**, a link to the change-password page. It belongs with F-01.06: the menu item exists only when change-password is built, and that needs QR-14's limit.
- **GH#11**, upload sometimes fails if the PDF is bad. It arises in referee letter upload, E-04 / F-04.04. Building it involves a PDF check before storing, a message to the referee, and a parity spec with a broken PDF.

The other upstream items (3, 4, 8, 9, 10 and 12) are requested features, listed as backlog and not built.

Deferred from the slice's own design:

- a SQL Server store for the counters (DR-07, if more than one process is ever needed);
- an account version number to end other sign-ins (DR-03, when change or reset is built);
- the profile's other columns (section 5);
- an HTTP API over `core` (DR-11): built when a client outside this process needs one, with its own decision record covering the caller's identity and roles, the transport, and a shared counter store (DR-07).

## 14. Assumptions, each linked to its question item

| Assumption | Question | What changes under the other answer |
|---|---|---|
| Applicant identities never hold staff roles; any e-mail text is accepted, as in legacy. | Q-02 [#4](https://github.com/schraj/rr-c4-app/issues/4); operator [#2](https://github.com/schraj/rr-c4-app/issues/2) | Requiring an e-mail format adds a check to creation (a visible difference). |
| The security question and answer stay at creation. | Q-06 [#8](https://github.com/schraj/rr-c4-app/issues/8) | Two fields and a column go; the specs for S-01.01.01 change. |
| An inactive account still signs in, as in legacy. | Q-01 [#3](https://github.com/schraj/rr-c4-app/issues/3) | One condition at sign-in, and one test. |
| A hashed answer is compared after trimming and upper-casing (invariant). | Q-36 [#414](https://github.com/schraj/rr-c4-app/issues/414) | Only the normaliser changes, and only before the first answer is stored. |
| Analytics and the feedback widget are not carried over. | Q-03 [#5](https://github.com/schraj/rr-c4-app/issues/5) | Allow their hosts in the CSP and add the scripts. |
| Legacy's logos and header images may be reused. | [#415](https://github.com/schraj/rr-c4-app/issues/415) | Replace them with placeholders. |
| The sender address of system e-mails is not needed in the slice (no mail is sent). | Q-34 [#36](https://github.com/schraj/rr-c4-app/issues/36) | A `MAIL_FROM` setting is added when the first mail is built. |
| The application runs as one process. | [#417](https://github.com/schraj/rr-c4-app/issues/417) | DR-07 gets a SQL Server store. |
| Later parts reuse the rules in-process; no separate API is needed now. | [#424](https://github.com/schraj/rr-c4-app/issues/424), answered by the operator: "shared rules are fine." | — (answered) |
| "React in front" allows server-rendered React with hydration. | [#418](https://github.com/schraj/rr-c4-app/issues/418) | DR-02 becomes a single-page app with a JSON API, and the forms need script (a regression). |
| The addresses in the address bar are behaviour to keep. | [#419](https://github.com/schraj/rr-c4-app/issues/419) | New paths with redirects (DR-06-b), listed as approved differences. |
| The frame keeps its links to unbuilt features. | [#420](https://github.com/schraj/rr-c4-app/issues/420) | The links go, and each removal is listed as a difference. |

Three legacy bugs found during design are fixed under the defects rule rather than assumed: B-81 ([#416](https://github.com/schraj/rr-c4-app/issues/416), D-18), B-82 ([#421](https://github.com/schraj/rr-c4-app/issues/421), D-21) and B-83 ([#422](https://github.com/schraj/rr-c4-app/issues/422), D-23). The regressions D-15, D-20 and D-22 are put to the owner through this design review, each with its recommendation in `docs/differences.md`.

## 15. Numbered statements

Each statement names the test or check that fails if it is broken. Tests carry the statement number in their title. **[C]** marks a commitment.

| No. | Statement | Holds | Check that fails if broken |
|---|---|---|---|
| A1 **[C]** | Passwords and security answers are stored only as argon2id hashes made by the `argon2` library, each prefixed with its format version (`v1:`). They are never written to a log or an error. A password is never put in a response. The typed security answer is put back only into the creation form that refused that same post (S-01.01.04 crit. 2), in a response marked `Cache-Control: no-store`. A name that matches no account is verified against a fixed dummy hash with the same cost settings, so the two failures do the same work. | QR-08, B-18, DR-01 | unit `[A1] [QR-08] password and answer hashes are versioned argon2id and verify`; unit `[A1] an unknown name is verified against the dummy hash with the account hashes' cost settings` (a spy on `verify`); integration `[A1] [QR-08] no password or answer in clear in the database, the log or any response`; integration `[A1] a refused creation shows the typed answer with Cache-Control no-store and never a password`; integration `[A1] hashing under load leaves other requests answering` |
| A2 **[C]** | An account, its `create` event and its blank profile are written in one transaction. Any failure that rolls the transaction back leaves none of them. If the database commits and the acknowledgement is then lost, the account exists while the page says "not created", as on legacy (A25). On success all three exist: the account active, one `create` event with its time, and a profile whose fields are empty strings. Signing in and signing out write nothing. | QR-07, QR-10, B-05, DR-01 | integration `[A2] [QR-07] a created account has one create event, a blank profile and is active`; `[A2] [QR-10] a failure after the account insert leaves no rows`; `[A2] [QR-10] a failure after the event insert leaves no rows`; `[A2] [QR-07] signing in and out writes no event` |
| A3 **[C]** | One function, `normaliseEmail`, trims the e-mail (the same white-space set as .NET's `Trim`). Creation, sign-in and the attempt limiter all use it. The stored e-mail keeps its letter case. Lengths are checked in code before any query, counted in UTF-16 units: the e-mail is accepted up to 128 characters after trimming. Uniqueness ignores letter case and is enforced by the database's unique constraint; when two creations race, the loser gets "Your account was not created. Please try again." (legacy's message for a failed insert): only the lookup before the insert gives "already in use", and the database's refusal of the insert gives `not-created` (section 4, A25). | S-01.01.04–05, S-01.01.09–10, S-01.02.08, QR-05, QR-06, B-02, B-03 | unit `[A3] normaliseEmail trims the .NET white-space set`; integration `[A3] creation, sign-in and the limiter treat padded and case-varied spellings of one address as one`; integration `[A3] the migrated database refuses a second address differing only in case`; integration `[A3] [QR-05] two simultaneous creations of one address on separate connections create one account, and the other is told "not created"`; parity `[S-01.01.04] [QR-05] an address that differs only in letter case is refused as already in use`; parity `[S-01.01.09] …` and `[S-01.01.10] …` (pins and new behaviour, see `docs/differences.md`) |
| A4 **[C]** | The header shows the sign-in name exactly as typed: not trimmed, letter case kept, white space kept. HTML character entities in it are shown decoded, as legacy shows them (B-16 kept; observed on legacy, OBS-08). It is rendered as text, never as markup. A typed name of up to 2,000 bytes signs in, counted as the name is written inside the sealed cookie: UTF-8, with each character JSON must escape counted as its escape (a tab 2 bytes, a vertical tab 6). This one limit is counted in bytes, not UTF-16 units, because it bounds a cookie; the sealed cookie of any accepted name stays under 4,096 bytes. A longer typed name is refused: at sign-in with the ordinary failure message, at creation with "not created". On legacy, a name padded past about 950 characters is redirected as if signed in but is not, at sign-in and at creation (B-82, OBS-12, OBS-13; fixed: D-21). A name padded with white space that takes more than two bytes so written (for example U+3000, three bytes; a vertical tab, six) can be refused here below legacy's ceiling of about 950 characters, where legacy signs it in (D-22). | S-01.02.08, S-01.04.02, B-16, B-82 | parity `[S-01.02.08] …` (upper-case name, read without trimming); parity `[S-01.04.02] …` (an entity in the name); unit `[A4] header name decodes entities and renders no markup`; integration `[A4] the longest accepted names, padded with spaces, tabs, vertical tabs or U+3000, sign in at creation, at sign-in and on renewal, each with a Set-Cookie under 4096 bytes`; integration `[A4] a typed name over 2,000 bytes is refused with the ordinary message`; integration `[A4] names padded with vertical tabs, under 2,000 bytes raw, are accepted just inside the escaped limit and refused just outside it, at creation (nothing stored, "not created") and at sign-in (the ordinary message)`; parity `[S-01.02.08] …` and `[S-01.01.10] …` (B-82 pins and new behaviour at sign-in and at creation, see `docs/differences.md`) |
| A5 **[C]** | A return address is followed only if `safeReturnPath` accepts it. The value is resolved against `PUBLIC_BASE_URL` with the path of the page that received the post, as legacy resolves it (OBS-08, OBS-11, OBS-13): from the sign-in page `Default.aspx` gives `/Default.aspx`; from the creation page it gives `/Login/Default.aspx`, a page that exists on neither application, so the visitor, signed in, sees the not-found page, as on legacy. It is accepted only if the result has the origin of `PUBLIC_BASE_URL`, and the raw value contains no backslash or control character. This accepts relative paths, root-relative paths and absolute addresses to this site. The user is sent to the resolved path and query, otherwise to `/Default.aspx`. Every redirect the application sends is relative. The final `Location` is checked to start with exactly one `/`, followed by neither `/` nor `\`. | S-01.02.06, S-01.01.06, QR-16, DR-06 | unit `[A5] safeReturnPath follows same-site, relative and absolute same-origin addresses and refuses off-site, protocol-relative, scheme, backslash and control-character forms` (the cases of OBS-08, OBS-11 and OBS-13, from both pages); unit `[A5] no accepted value yields a Location starting with // or /\`; integration `[A5] sign-in and creation redirect only to single-rooted local paths`; parity `[S-01.02.06] …` (crit. 3) and the return-address specs using `/Error.aspx?reason=…` |
| A6 **[C]** | No application code takes a host or an origin from the request: not from the `Host` or `X-Forwarded-Host` header, `req.hostname`, or the origin of `request.url`. (React Router's Express adapter builds `request.url` from `Host`; that is the adapter's own code.) Express's `trust proxy` stays off. | QR-16 (floor) | lint rule `no-request-host` (fixture-tested); integration `[A6] [QR-16] with a forged Host or X-Forwarded-Host, sign-in, creation and sign-out still answer 302 to the expected relative address, and no page or data response contains the forged host`; integration `[A6] X-Forwarded-For does not change the client's limiter key` |
| A7 | Session handling lives in one module, `auth/session`, which exports `signIn`, `signOut` and `currentUser`. No other module imports `iron-session`, or names the sign-in cookie. | DR-03 | lint `no-restricted-imports` for `iron-session` and `no-restricted-syntax` for the cookie name, outside `auth/session` (each fixture-tested) |
| A8 **[C]** | The sign-in cookie is sealed with `SESSION_SECRET`, which has no default. It is `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` and host-only, also after renewal. A sign-in lasts 120 minutes from its last renewal. A request renews it only after more than 60 minutes. Signing out never renews it. A tampered or expired cookie counts as signed out. Changing the secret signs everyone out. Without "Remember me" the cookie has no expiry; with it, the cookie expires with the sign-in. Signing out clears only that browser's cookie. A request that was already in flight when the user signed out, or when a new account replaced the sign-in, can still renew the old cookie, as legacy's sliding ticket can (`Web.config:93`, `MasterPage.master.cs:138-144`); this is kept. It can happen only for a sign-in more than 60 minutes old, because the sign-out, sign-in and creation responses never renew, and static files never renew. A sign-in, creation or sign-out post whose `Origin` is another site, or `null` (as a sandboxed frame sends it), is refused with status 400 and changes nothing; a post with no `Origin` header is accepted (D-23). | QR-01–QR-04, S-01.02.02–03, S-01.03.01 | integration `[A8] [QR-01] …`, `[A8] [QR-02] …`, `[A8] [QR-04] sign-in cookie attributes, before and after renewal`; `[A8] a tampered or expired cookie counts as signed out`; `[A8] a new secret signs everyone out`; `[A8] the application refuses to start without SESSION_SECRET or with the example value`; `[A8] a form post from another origin or with Origin null is refused and changes nothing`; `[A8] a form post with no Origin header is accepted`; parity `[S-01.03.01] [QR-03] …` |
| A9 **[C]** | Sign-in and creation attempts go through the limiter inside `core`'s `attemptSignIn` and `createApplicantAccount` (DR-11), not through path-matched middleware. Each form's action calls one of them once, so every way of posting the form is counted (the page address and its `.data` address, in every spelling the router accepts, for both forms), and so is any later caller of `core`. There is one limiter: the one `core` instance built at start-up serves the actions and the test routes alike (A33).<br><br>The sign-in buckets are DR-07's:<br>- per account and client: 10 in 15 minutes;<br>- per account: 50 in 15 minutes;<br>- per client: 100 in 15 minutes.<br><br>Each refusal lasts 15 minutes. The order of checks is: request validation (A17); then, for a signed-in visitor's Kerberos post, the unchanged form, counting nothing; the required fields; the client bucket; the typed-name ceiling of A4 (a longer name fails as a wrong password does, having taken only the client point). A name longer than 255 after trimming (A26) is not looked up: it is treated as an unknown name. Only then is the name looked up; the account buckets are keyed by the account id when the name matches an account, and by the upper-cased normalised name otherwise. A point is taken from each bucket before the password is checked. If any bucket refuses, the points already taken for this attempt are given back, and the password is not checked. A successful sign-in gives back the points of that attempt. An attempt that fails because the database cannot be reached keeps its points.<br><br>Creation takes one point per attempt from a per-client bucket of 20 an hour, and never gives it back; it is taken after request validation, the required fields and the confirmation (a mismatch is never counted, as legacy's page compares before its provider is called), before the password rule (A26), and a refusal lasts until the hour's window ends. The client is the socket's peer address (`trust proxy` off), and `X-Forwarded-For` is ignored. `core` takes it only as a `ClientAddress`, which only `clientAddressOf(socket)` in `server/client-address.ts` makes; no other module reads `remoteAddress`, `req.ip` or a forwarding header. One function groups addresses: an IPv4-mapped IPv6 address (`::ffff:a.b.c.d`), as a dual-stack listener reports IPv4 clients, is unmapped to its IPv4 address; each IPv4 address is its own group; native IPv6 is grouped by /64.<br><br>A refusal re-renders the form with "Too many attempts. Please try again later." and status 429. The numbers are written once, as constants in `core/limits/policy.ts` (not configuration), and the tests run at those numbers. | QR-12, QR-13 (floor), DR-07 | integration `[A9] [QR-12] 50 parallel wrong sign-ins let at most the per-account-and-client limit reach the password check`; `[A9] [QR-12] each sign-in bucket blocks at its number, gives points back on success and expires`; `[A9] [QR-12] case variants of an unknown name share one bucket`; `[A9] [QR-12] clients in one IPv6 /64 share one bucket`; integration `[A9] [QR-12] IPv4 clients of an application listening on :: fall in separate buckets`; unit `[A9] mapped and native forms of one IPv4 address group together, and IPv6 groups by /64`; `[A9] [QR-13] creation limit per client expires`; `[A9] [QR-12] [QR-13] on the production build, posts to each form's page and .data addresses in every spelling the router accepts (letter case, trailing slash, ?index) share one budget: the last allowed attempt and the first refusal, with its status`; integration `[A9] [QR-12] [QR-13] both forms from two real peers (IPv4, IPv4-mapped, IPv6 in two /64s), with forged forwarding headers, keep separate buckets`; integration `[A9] a signed-in visitor's Kerberos post with the budget used up returns the form unchanged and counts nothing`; integration `[A9] [A33] on the production build, a block reached through the page is cleared by the test route's reset, and the next page attempt passes`; integration `[A9] a confirmation mismatch takes no creation point`; lint `no-restricted-syntax` for `remoteAddress`, `req.ip` and `x-forwarded-for` outside `server/client-address.ts` (fixture-tested); e2e (new) `[S-01.02.05] [QR-12] repeated failed sign-ins are refused for a while @new-only`; e2e (new) `[QR-13] repeated account creations from one client are refused for a while @new-only` |
| A10 **[C]** | Every response carries the security headers set by `helmet`, with the values of section 7: the CSP, `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`. This covers pages, redirects, errors, 404s, `.data` responses, `/health` and static files. The nonce is new on every response, and every script in a page carries that response's nonce. The CSP allows no inline script without the nonce, and no third-party host. | QR-18 (floor) | integration `[A10] [QR-18] every kind of response carries the security headers with their values`; integration `[A10] [QR-18] a production page's scripts carry the response's nonce, and two responses have different nonces`; e2e (new) `[A10] [QR-18] pages load with no CSP violation @new-only`; e2e (new) `[A10] [QR-18] a script without the nonce is blocked @new-only` (a negative control) |
| A11 **[C]** | An unexpected error shows the user only the error page (`S-01.07.01` texts, "Unknown Error"), with status 500. It is logged once, on the server, with time, method, path (without its query string), error class, and a message and stack from which values are removed. Database messages are replaced by their error number, because error 2628 echoes the value. No form value or e-mail address is logged, on standard output or standard error. A request-validation refusal and a not-found are not logged. No error e-mail is sent. Tests run against the production build, never a development server. | QR-09, B-06, S-01.07.02 | integration `[A11] [QR-09] an unexpected error is logged once with path and time, and the response shows no internals`; integration `[A11] [QR-09] values in a failing database message reach neither the log, standard error nor the response` (synthetic marker values); integration `[A11] a request-validation refusal and a 404 are not logged`; parity `[S-01.07.03] …` (B-06 pin and new behaviour) |
| A12 **[C]** | Test-only routes are mounted only when `TEST_ROUTES_ENABLED` is exactly `true`. Otherwise every method on `/__test/…` gets the not-found page with status 404, and nothing changes. The setting is assigned only in the CI workflow's test jobs and in the local test scripts. The test route creates accounts through `insertAccount` (`core/testing.ts`), the creation below the limiter, which no production module but `web/server/testing/routes.ts` may import (tests under `web/test/` are exempt, A33); no production function takes a flag that skips the limits. `testing/routes.ts` exports only `mountTestRoutes(app, core)`, which only `server/index.ts` imports and calls (and the tests), when the setting is on, with the one `core` handle; the setup handlers are private to it. | QR-15 (floor), DR-09 | integration `[A12] [QR-15] with the setting unset, false or malformed, posts to both test routes get 404 and change no account or counter`; integration `[A12] with the setting true, both test routes work`; lint `import-x/no-restricted-paths`: `core/testing.ts` from anywhere but `testing/routes.ts`, and `testing/routes.ts` from anywhere but `server/index.ts` (fixture-tested, including a dynamic `import()`); unit `[A12] testing/routes.ts exports only mountTestRoutes`; check `test-routes-setting` (CI step: finds every assignment of the setting and fails on one outside the allowed files; tested on a fixture that assigns it elsewhere) |
| A13 **[C]** | The application runs as one Node process: no cluster, no second instance sharing a database. So `core` is reused in-process only: its counters are in this process's memory (DR-11). | DR-07, DR-11 | integration `[A13] the application refuses to start as a cluster worker`; check `single-process` (`lint`: fails if `cluster`, `pm2`, or a replica count appears in the repository outside its allowlist: `web/server/single-process.ts` (the refusal, reading `cluster.isWorker` only), the A13 test `web/test/integration/single-process.test.ts`, the check's own code and fixtures under `scripts/checks/`, and `docs/`; fixture-tested with `cluster.fork` in a file at `web/server/index.ts`, which must fail). What no check can see, two copies started by hand, is audited at stage 9 by reading the start scripts, the workflows and the README. |
| A14 **[C]** | The mail connection is built only by `mail/transport` from configuration. TLS is required unless `MAIL_REQUIRE_TLS=false`, and even then STARTTLS is used whenever the relay offers it. Credentials are never sent without TLS: with credentials set, `MAIL_REQUIRE_TLS=false` is refused at start, and so is only one of the pair. The relay's certificate is verified, and authentication is forced when credentials are set. Connection and greeting timeouts are 3 s. Its tests build the connection through `mail/transport` from configuration values, never by hand, and observe TLS and AUTH at the receiving server. | QR-19 (floor), DR-10 | integration `[A14] [QR-19] the relay sees TLS, then AUTH`; `[A14] [QR-19] with TLS not required, a relay offering STARTTLS is still used over TLS`; `[A14] [QR-19] refuses a relay without STARTTLS while TLS is required`; `[A14] [QR-19] refuses an untrusted certificate`; `[A14] [QR-19] refuses a relay that hides AUTH when credentials are set`; unit `[A14] the start is refused with credentials and TLS off, or with half a credential pair` |
| A15 **[C]** | `/health` answers 200 only when the database answers `SELECT 1` and the mail connection verifies; otherwise 503, naming the failing dependency. The database is checked on every call. The mail check is cached for 15 s after a success. After a failure it is tried again at most once a minute, with one attempt in flight at a time, so polls never drive repeated logins to the relay. The whole answer is bounded at 5 s: the two checks run at once, each with a deadline of 4.5 s, and one that has not answered by then counts as failing. Each check owns its cleanup: `core.checkDatabase(deadline)` cancels its query and destroys that connection rather than returning it to the pool, and the mail check closes its socket. The application starts and answers `/health` while either is down, and recovers when they return. `/health` is outside the attempt limits. | QR-11 (floor), DR-10 | integration, each on one running process with the clock moved: `[A15] [QR-11] health is unhealthy without database, and healthy again on the next call after it returns`; `[A15] [QR-11] health is unhealthy without mail relay, and healthy again within a minute after it returns`; `[A15] [QR-11] health is healthy with both`; `[A15] a relay that greets and then stalls gives 503 by the 5 s bound`; `[A15] a database that stalls during SELECT 1 gives 503 by the 5 s bound, releases the connection, and the next poll after it returns is 200`; `[A15] 50 parallel polls with the relay down make one mail attempt` |
| A16 **[C]** | The reference-data script (`db:seed`) creates no account. | QR-17 (floor) | integration `[A16] [QR-17] on a freshly migrated empty database, the seed script creates no account, run once or twice`; at stage 9.3 a demo-account insert added to the seed is shown to fail it |
| A17 **[C]** | Legacy's request-validation refusal is kept, on the page routes only, after the sign-in guard, as legacy's order is. A query value or form field that contains `<` followed by an ASCII letter, `!`, `/` or `?`, or that contains `&#`, gives the error page with status 500 before the action runs. Nothing is stored, nothing is counted by the limiter, and nothing is logged. Static files, `/health` and unknown paths are not checked. | S-01.07.03, DR-05 | unit `[A17] request-validation rule matches ASP.NET's dangerous-string rule` (with neighbouring accepted inputs); integration `[A17] a refused query value or form field on sign-in and creation stores nothing, counts nothing and logs nothing`; integration `[A17] a signed-out request to an applicant page with markup in its query is sent to sign-in`; parity `[S-01.07.03] …` |
| A18 | The schema changes only through migrations under `web/server/core/db/migrations/`. An applied migration is never edited, renamed or deleted. The migrated schema matches the expected schema: columns, types, lengths, nullability, collation and keys. The hand-written table types list the same columns. Migrations run with their own connection settings: a long request timeout, which the application's pool does not have. | DR-04 | integration `[A18] the migrated schema matches schema.expected.json` (read from the database's catalogue); unit `[A18] the table types list the columns of schema.expected.json`; integration `[A18] migrations run from empty with the CLI's own configuration, and a second run changes nothing`; check `migrations-append-only` (CI step: on a pull request, no file under the migrations folder that exists on `main` has changed, moved or gone; fixture-tested) |
| A19 | The application's own code gets the current time only from the injected clock: `Date.now()` and `new Date()` appear only in the clock module, `web/server/clock.ts`, whose one instance `server/index.ts` passes to `core`, the session and health, and no query uses the database's clock. Libraries that keep their own time (iron-session's expiry, the limiter's windows) are moved in tests by Vitest's fake timers, together with the injected clock. | DR-04 | lint `no-restricted-syntax` for `Date.now` / `new Date()` outside the clock module, and for `GETDATE`, `SYSUTCDATETIME` and `CURRENT_TIMESTAMP` in SQL strings (fixture-tested) |
| A20 **[C]** | No secret that protects anything is committed. Configuration examples carry placeholders, which the application refuses at start. CI's test containers use throwaway values that protect nothing, written in the workflow, and the session secret is generated in each job. | floor (no unsafe default) | CI step `secret-scan` (gitleaks) on every pull request; unit `[A20] the example configuration's values are refused at start` |
| A21 **[C]** | The sign-in and creation forms work without client script, as a full-page POST. With script, each runs legacy's browser-side checks without posting, before and after hydration (section 9). The server repeats exactly legacy's server-side checks (section 9), so a post without script gets legacy's no-script result. Neither form carries the HTML `required` or `maxlength` attribute (`noValidate`). After a server-side refusal the form comes back with the e-mail, user name, question and answer as typed, the password fields emptied, and "Remember me" keeping its state. A password never appears in a response, in its HTML or in its hydration data. The postback links (Sign In, Create Account, Logout, and the home images) do nothing without script, as on legacy. | S-01.01.01, S-01.01.04, S-01.02.01, S-01.02.04, S-01.03.01, S-01.04.01, S-01.04.03 | parity `[S-01.01.01] …` and `[S-01.02.01] …` ("*", no request made, password kept: the fixture counts requests); parity `[S-01.02.04] …` (what is kept after a failure); parity `[A21] sign-in and account creation work with script turned off`; parity `[A21] without script, creation with an empty confirmation creates the account`; parity `[A21] without script, the postback links do nothing`; integration `[A21] a direct post with an empty field is refused by the server`; integration `[A21] no response carries a typed password` |
| A22 **[C]** | The only access levels are signed out and applicant. Signed out, every `/Applicant/…` path, in any letter case and whether or not the page exists, sends the visitor to sign in, with the path and query as the return address, as legacy's folder rule does (`Applicant/Web.config`). Signed in, an applicant page of the site map gives the "not available" page, and any other applicant path the not-found page. Links to unbuilt features come from one site map. Each leads to the "Not available in this version" page (status 404, with a title of its own). Unknown paths outside the applicant area give the not-found page (404). | DR-08, S-01.04.01, S-01.02.06, S-01.03.01 | integration `[A22] signed out, any applicant path in any case leads to sign-in with path and query kept`; integration `[A22] signed in, a site-map applicant page shows the not-available page and an unknown applicant path the not-found page`; integration `[A22] each unbuilt destination shows the not-available title and 404, and an unknown path shows the not-found title` (the destinations and titles are listed in the test itself, not read from the site map); parity `[S-01.04.01] …`, `[S-01.02.06] …` |
| A23 | Only the modules under `web/server/core/db/` use Kysely and the database connection, and, for tests only, `web/test/support/db.ts`, which opens its own connection to read rows and the schema. Nothing outside `core` imports `core/db/`, also not through a re-export, except two named pairs: the migration tool's configuration `web/kysely.config.ts` imports `core/db/config.ts`, and tests under `web/test/` may import `core`'s modules. No file outside `web/test/` imports from `web/test/` (A33). | DR-04 | lint `no-restricted-imports` for `kysely` and `tedious` outside `web/server/core/db/` and `web/test/support/`; lint `import-x/no-restricted-paths` for `core/db/` from outside `core`, with the two pairs allowed, and for `web/test/` from production code; fixtures: a route that imports a repository (refused), `web/kysely.config.ts` importing `core/db/config.ts` (passes), a production file importing `web/test/support/db.ts` (refused) |
| A24 | Parity specs talk only to drivers. Drivers navigate, fill and read. They never assert, retry, intercept requests or read a test route, and they never return a fixed value in place of a reading. `given…` setup actions return nothing to assert on, and their failures start with `setup:`. There are no retries on either target, and one worker. The host block stops a request to a foreign origin before it leaves, and fails a test on a response from, or a navigation to, a foreign origin (section 9). | parity contract, run brief | spec lint (`e2e/lint`, with a fixture per rule): `retries: 0` and `workers: 1` in the Playwright config, no `page.route` or `context.route` in drivers or specs (only the common fixture's host block uses `context.route`), no `/__test/` outside `given…` actions, and naming; the host-block control test; what the lint cannot see is audited at stage 9.3 by breaking each reader once (section 9) |
| A25 **[C]** | The data layer tells three database outcomes apart: not found (no row), duplicate (`RequestError` 2627 or 2601), and unavailable (`ConnectionError`, a request timeout, or the pool's `TimeoutError`). The pool fails fast: `propagateCreateError` on, acquire timeout 2 s, connect timeout 2 s, tedious `cancelTimeout` 1 s. Each sign-in or creation runs in `core` under one deadline of 4 s that covers acquisition and every query: each query's timeout is the time left before it, so a query that answers in time succeeds however slow, and no query or commit starts after it. At the deadline `core` answers at once, without waiting for the cancel or the rollback, and destroys that connection rather than returning it to the pool. The answer therefore comes by about 4 s, inside the 6 s its test allows, while the database is down or hangs. A query slower than the whole deadline is refused where legacy, with its 30 s default, would wait (section 11). The constants sit in one file, and a unit test checks that every timeout fits inside its bound. A database error message is never logged raw (A11). When the database cannot be reached, sign-in shows the ordinary failure message ("Your login attempt was not successful. Please try again."). At creation, any failure of the creation transaction shows "Your account was not created. Please try again.", whether the database is unreachable or an insert is refused (legacy's provider maps every failed insert to it). Nobody is signed in, and nothing is stored when the transaction rolls back. If the database commits and the acknowledgement is lost, the account exists while the page says "not created"; legacy behaves the same (its provider maps any exception to "not created"), so this is kept, and A2 says so. A visitor already signed in keeps the frame and the header while the database is down, since no page reads it (D-20). | QR-10, S-01.02.04, S-01.01.08 | integration `[A25] [QR-10] database refused, pool exhausted, or query hanging: sign-in and creation answer within 6 s with their ordinary messages and change nothing`; integration `[A25] a slow acquisition followed by a slow query still answers within 6 s`; integration `[A25] a query that takes 2 s still signs in and still creates`; integration `[A25] a stall after the first insert of the creation transaction answers "not created" within 6 s, stores nothing, and the pool serves the next request once the database answers`; unit `[A15] [A25] every timeout, the cancel timeout included, sits inside its bound (the forms' 6 s, the health answer's 5 s)`; integration `[A25] a refused insert that is not a duplicate shows "not created"`; integration `[A25] a signed-in visitor keeps the frame while the database is down` |
| A26 **[C]** | The field limits and their order are legacy's. At creation, the password rule is checked first, on the password after trimming (legacy trims it, `CAESDOMembershipProvider.cs:263`): 8 or more characters, at least one that is not a letter or digit, with letters and digits as .NET's `char.IsLetterOrDigit` classes them (any script; `:279-285`). Then the lengths: e-mail up to 128, question up to 255, answer up to 128, after trimming; then the typed e-mail, before trimming, up to 2,000 bytes counted as A4 counts them. Anything longer gets "Your account was not created. Please try again." Only then is the address checked for a duplicate ("already in use"). The password has no upper limit at creation (S-01.01.02). At sign-in, a name longer than 255 after trimming fails as a wrong password does. Unlike legacy, a password of any length that creation accepted can be used to sign in (B-81 fixed, D-18). All lengths are counted in UTF-16 units, as legacy counts them, except the typed-name ceiling of A4, which is counted in bytes as the name is written inside the sealed cookie, because it bounds the size of a cookie. A request body larger than legacy's limit (11,000 KB, `Web.config` `maxRequestLength`) gets the error page. | QR-06, S-01.01.02, S-01.01.09, S-01.02.04, B-81 | unit `[A26] [QR-06] field limits at creation and sign-in, on both sides of each boundary`; unit `[A26] the password rule: a non-Latin letter, an inner space, 7 and 8 characters`; integration `[A26] a 100,000-character password creates an account and signs in through both pages`; integration `[A26] a body over 11,000 KB gets the error page`; parity `[S-01.01.09] …`; parity `[A26] a short password with a duplicate address gets the password message`; parity `[S-01.02.04] …` (B-81 pin and new behaviour, see `docs/differences.md`) |
| A27 **[C]** | An account is stored with `is_active` set, and sign-in does not read it, so an inactive account still signs in, as on legacy (S-01.02.08), pending Q-01. | S-01.02.08 | integration `[A2] [QR-07] a created account … is active` (the flag on creation); integration `[A27] [S-01.02.08] an account made inactive in the database still signs in through the sign-in page` (new side only, D-16) |
| A28 **[C]** | The password is trimmed (the white-space set of A3) before it is hashed at creation and before it is verified at sign-in, as legacy's provider trims it (`CAESDOMembershipProvider.cs:263` at creation, `:445-452` at sign-in), so spaces around a password make no difference. "Confirm Password" is compared with the password as typed, before trimming (S-01.01.03). | S-01.01.02, S-01.01.03, S-01.01.10, S-01.02.08 | integration `[A28] spaces around the password are ignored at creation and at sign-in`; unit `[A28] the confirmation is compared before trimming`; parity `[S-01.01.10] …` (crit. 3, spaces around the password) |
| A29–A32 | Not used. These numbers belonged to the separate-API proposal, which was withdrawn (`docs/design-changes.md`, part 1), and to the alternatives in DR-11's appendix. They are not reused, so that each number names one rule. | — | — |
| A33 **[C]** | **The boundary of the shared rules.** The rules that decide account creation and sign-in live in `web/server/core/` and are applied there for every caller. They cover request validation and the required fields of the credentials, the lengths, the typed-name ceiling, the password rule, the trim, the duplicate check, verification, and the attempt limits. `core`'s two operations accept only input made by `checkFormInput`, so a later caller cannot skip those checks; the confirmation and the page's markers stay with the form.<br><br>There is one `core` instance, built by `server/index.ts` and shared by the actions (through the load context) and the test routes. `openCore` is in `core/open.ts`, which only `server/index.ts` imports in production. The handle is an object of functions; the database and limiter are not reachable through it. `core/index.ts` exports exactly `checkFormInput`, `isDangerousRequestValue`, `normaliseEmail` and types.<br><br>Imports:<br>- No module outside `web/server/core/` imports a module inside it except `core/index.ts`. There are four exceptions: `core/open.ts`, for `server/index.ts` only; `core/testing.ts`, for `testing/routes.ts` only (A12); `core/db/config.ts`, for `web/kysely.config.ts` only (A23); and tests under `web/test/`, which are exempt from every boundary rule here and in A12 and A23. No production file imports `web/test/`.<br>- No module inside `core/` imports a module outside it, or a web or logging package: `express*`, `@react-router/*`, `react-router*`, `react`, `react-dom*`, `iron-session`, `cookie*`, `helmet`, `pino*`, `winston*`, `node:http*`.<br>- No module in `web/app/` or `web/server/` uses a dynamic `import()`.<br><br>Results carry reason codes, never texts. `web/server/messages.ts` maps them by operation and code, and its type requires a text for every code each operation can return. | DR-11, QR-06, QR-12, QR-13 | lint `import-x/no-restricted-paths` with the TypeScript resolver (resolved paths, not spellings), fixture-tested with: a deep relative import from `core/db/migrations/` that leaves `core`; an alias import of `core/limits/`; `./core` and `./core/index.js` (both pass); `core/testing` from a route (refused); the `testing/routes.ts` override still refusing `iron-session` and `kysely`; lint `no-restricted-imports` for the package list inside `core/` (a fixture per pattern); lint `no-restricted-syntax` for `ImportExpression` in `web/app/` and `web/server/` (fixture); `core/open.ts` from a route (refused) and from `server/index.ts` (passes), in the same path rule. Every fixture runs as a named test in `web/test/lint/` (section 8). unit `[A33] core/index.ts exports exactly checkFormInput, isDangerousRequestValue, normaliseEmail and types`; unit `[A33] the core handle has no database or limiter member` (a type-level test and `Object.keys`); integration `[A33] [QR-12] attemptSignIn called directly refuses at each bucket's number`; integration `[A33] [QR-13] createApplicantAccount called directly refuses the 21st creation in an hour`; unit `[A33] [QR-06] core refuses blank and markup-like credentials with no form in front of it`; integration `[A33] [QR-06] an account created through core directly at A17's and A3's boundaries signs in through the sign-in page`; unit `[A33] every reason code each operation can return maps to legacy's text` (the texts quoted in the test); lint fixture `[A23] [A33] a production file importing web/test/ is refused` |

**Quality requirements to statements.**

| QR | Statements |
|---|---|
| QR-01, QR-02 | A8; parity `[S-01.02.03] [QR-01] …` and `[S-01.02.03] [QR-02] …` |
| QR-03 | A8 |
| QR-04 | A8 |
| QR-05 | A3 |
| QR-06 | A26, A33 |
| QR-07 | A2 |
| QR-08 | A1 |
| QR-09 | A11 |
| QR-10 | A2, A25 |
| QR-11 | A15 |
| QR-12 | A9, A33 |
| QR-13 | A9, A33 |
| QR-14 | not built |
| QR-15 | A12 |
| QR-16 | A6 |
| QR-17 | A16 |
| QR-18 | A10 |
| QR-19 | A14 |
| QR-20 | no statement. The parity specs find every field by its visible label text and check that the label is tied to its field (`for`/`id`), so a missing or detached label fails them. Parity `[S-01.02.02] [QR-20] sign in with the keyboard alone` and `[S-01.01.06] [QR-20] create an account with the keyboard alone` move with Tab and submit with Enter; error texts are read as visible text. At stage 9.3, removing a label and breaking Enter submission are each shown to fail them. |

## Change log

- Created with the design pull request.
- Revised in the same pull request after the consistency review and the two attacks; each change is listed against its finding in `docs/design-attack.md`.
- Approved by the operator on 2026-12-04 at `86f92c5`.
- After the approval, at his request: a separate API was proposed (`ec7ec8d`, `b5a6860`, `67f48de`) and withdrawn when he answered that shared rules are fine; the design now shares the rules in-process (DR-11-a), with the fixes from the second attack that applied to the approved text. Then a fifth consistency review (REV-11) and a third attack by both reviewers (`docs/design-attack.md`, round 3; 42 findings, all adopted). Every change is an entry in `docs/design-changes.md`; the revision awaits his review.

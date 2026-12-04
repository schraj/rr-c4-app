# System design: applicant accounts slice

True at: requirements as published in this repository's issues (with the changes in `rr-c4-notes` record REV-02), quality requirements `docs/quality-requirements.md`, legacy commit `31ee882`. Status: approved by the operator on 2026-12-04 at commit `86f92c5`; revised since at his request for a separate API (DR-11). Every change after his approval is listed in `docs/design-changes.md`, and the revision awaits his review (`docs/design-review-log.md`).

This document says how the new application is built: a rewrite in TypeScript (React in front, Node behind, SQL Server) of one slice of the legacy Recruitments application. It is two processes: a JSON API, `api/`, that applies the rules and holds the data, and a server-rendered front, `web/`, that keeps legacy's pages and calls the API from its server side (DR-11). The slice is **an applicant creating an account, signing in (including a wrong password and "Remember me") and signing out**, with the foundation those need. Read `docs/domain-briefing.md` first; each decision record names the sections that matter to it.

How to read it:

- **Commitments** are marked **[C]**. They protect something for a user or the owner: access, data, secrets, availability, or behaviour a user sees. The operator approves these.
- Everything else is the builder's choice, recorded so that a newcomer can follow it.
- Numbered statements (`A1`, `A2`, …) are the rules the build must keep; each names the test or check that fails if it is broken. They are collected in section 15.
- Decisions that would be costly to reverse have a record each in `docs/decisions/`.

## Commitments at a glance

These are the statements and decisions the operator approves. Section 15 gives each one with its test.

**Changed since the operator's first review** (for DR-11, a separate API), so to be approved again: A4, A6, A8, A9, A10, A11, A12, A13, A14, A15, A20, A25 and A26, and the new A29, A31 and A32; DR-11 itself, and DR-02, DR-03, DR-07, DR-09 and DR-10 where DR-11 replaces them in part; and D-22, the new D-24 and D-20's pointer to it in `docs/differences.md`. Each change is an entry in `docs/design-changes.md`.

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
  - No browser request can run an API operation: the API listens only on the machine's own interface, needs the service key, and refuses requests that carry an `Origin` (A29, DR-11).
  - Every rule that decides whether an account is created or a sign-in succeeds is applied by the API, so any client gets the pages' outcome, and every account the API creates can sign in through the pages (A32, DR-11).
  - The API's client address, on which the limits depend, is taken only from the front, which holds the service key (A31).
- **Secrets:** none in the repository; the session secret and the service key have no default (A8, A20).
- **Availability and the floor:**
  - Attempt limits that cannot be bypassed by another way of posting (A9, DR-07), which hold only while the API runs as one process (A13).
  - Security headers everywhere (A10).
  - No link or redirect is built from `Host` (A6).
  - Mail over TLS with the certificate checked (A14, DR-10).
  - `/health` reports the database, the relay and the API (A15).
  - The reference data holds no accounts (A16).
- **Behaviour a user sees:**
  - Legacy's addresses, texts and frame (DR-06, DR-08).
  - Forms that work as legacy's do, with or without script (A21, DR-02).
  - The name shown as typed (A4).
  - Legacy's refusal of markup-like input (A17).
  - Errors that show no internals (A11).
  - Legacy's messages when the database or the API is down (A25).
  - Legacy's field limits, with a password accepted at creation always usable at sign-in (A26), and spaces around a password ignored, as legacy ignores them (A28).
  - Only the fixes DR-05 lists. Every difference, including the four regressions proposed (D-15, third-party scripts; D-20, signed-in pages while the database is down; D-22, a name padded with white space that takes more than two bytes to encode; D-24, the pages while the API is down), is listed in `docs/differences.md`.
  - The acceptance criteria the slice cannot meet because their destination is not built are named in section 2. They are not counted as preserved.

## 1. Context and constraints

**What exists.** Legacy is an ASP.NET WebForms application (.NET Framework 4.0, NHibernate, SQL Server) at commit `31ee882` of `schraj/recruitments-legacy`. Applicants create their own account (an e-mail and a password) and sign in on legacy's own sign-in page. Staff sign in through the campus sign-on (CAS). The slice touches only the applicant side: briefing section 1.1, walkthrough 1, steps 1, 4, 7–9 and 26 (the other steps are pages this slice does not build).

**Fixed by the operator.** These are not decisions:

- TypeScript at both ends, React in front, Node behind, SQL Server.
- No organizational standards are given.
- **Asked by the operator in his first design review:** "a separate API so that all of the functionality of the app (not just the applicant part) can reuse these apis". It is a preference he stated, not a constraint of the brief, so it is weighed as a decision (DR-11) and its aim is put to him as question [#424](https://github.com/schraj/rr-c4-app/issues/424).
- Nothing is deployed. CI runs on GitHub-hosted runners: legacy runs on `windows-2022` through `schraj/recruitments-legacy-env@v2`, and the new application runs on Linux with SQL Server as a service container and the mail catcher started by a workflow step after checkout (section 8).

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

DR-01 to DR-10 were approved by the operator on 2026-12-04 at `86f92c5`; their decisions and summaries stand as approved. DR-11, added at his request after that review, replaces parts of six of them, listed below the table. Ranked by cost of reversal first and by how unsure the choice was second. Cost: **H** means data or many files would have to change; **M**, several modules and their tests; **L**, one module. Unsure: **H** means an open question could reverse it; **M**, a question bears on part of it; **L**, settled by a spike or the brief. Each record holds the decision, a summary, the briefing sections to read first, and as appendices the alternatives (each written separately) and the attack on them.

| Rank | Record | Decision | Cost | Unsure | Commitment |
|---|---|---|---|---|---|
| 1 | [DR-11](decisions/DR-11-separate-api.md) | A separate API service, `api/` (Express 5 and zod), applies every rule that decides creation and sign-in and holds the database, the sign-in tickets, the limits, mail and health, behind a JSON API (`/v1`) with a committed OpenAPI contract. The front, `web/`, calls it from its server side only, through a generated client; the browser never calls it. Not reviewed by the operator. | H: every module's home and every boundary | H: #424 (whether reuse means a separate service) | [C] (A29, A31, A32) |
| 2 | [DR-01](decisions/DR-01-account-store.md) | Own account, event and profile tables. E-mail trimmed, case kept, `nvarchar(128)`, unique without regard to case. argon2id hashes for the password and the security answer. One transaction per creation. | H: stored hashes cannot be re-derived | M: Q-36 (how answers compare) | [C] |
| 3 | [DR-02](decisions/DR-02-application-shape.md) | The front: Express 5 serving React Router 8 in framework mode: pages rendered on the server and hydrated in the browser; every form a full-page post (`reloadDocument`) to a server action that checks the input again and calls the API. | H: every page and form | M: #418 (what "React in front" means) | [C] (forms work as legacy's do) |
| 4 | [DR-05](decisions/DR-05-legacy-defects.md) | Which legacy defects the defects rule covers, and how each is classed: B-02, B-03, B-06, B-81, B-82 and B-83 fixed as `legacy-bug`; B-05 and B-18 as `unobservable-fix`; every other observable behaviour kept. The rule itself is the brief's, not a choice. | M: specs, differences and code per defect | M: each judgment is the reviewer's to confirm | [C] |
| 5 | [DR-06](decisions/DR-06-addresses.md) | Legacy's paths and `ReturnUrl`. One server-side return-address check. Every redirect is relative. | M: routes, links and specs | M: #419 | [C] |
| 6 | [DR-03](decisions/DR-03-sign-in-session.md) | Sealed ticket (`iron-session`, sealed and opened only in the API), kept by the front in its cookie, with no server store. 120 minutes, renewed only after 60, never on sign-out. "Remember me" gives a persistent cookie. | M: one module and the session tests | L: no question bears on it; the spike showed the library works | [C] |
| 7 | [DR-04](decisions/DR-04-data-access.md) | Kysely on `tedious`. TypeScript migrations run by `kysely-ctl`. Time comes from an injected clock. | M: the data layer | L: spike SPK-02 | — |
| 8 | [DR-07](decisions/DR-07-attempt-limits.md) | `rate-limiter-flexible` in the API, in memory, with one API process. Count before the password check; keys per account and client, per account, and per client. | L: one module | M: #417 (one process) | [C] |
| 9 | [DR-08](decisions/DR-08-page-frame.md) | Legacy's frame. Unbuilt links lead to one "not available" page (404). `/Applicant/…` is guarded. | L: the site map | M: #420 | [C] (the frame a user sees) |
| 10 | [DR-09](decisions/DR-09-test-setup.md) | Test-only routes `/__test/…` on the API, behind `TEST_ROUTES_ENABLED` (off by default) and the service key. Counters are cleared before every test; the suite runs with one worker. | L: two routes and the driver's setup actions | L: the brief names the means | [C] (off by default) |
| 11 | [DR-10](decisions/DR-10-mail-and-health.md) | Nodemailer with TLS required, the certificate checked and `forceAuth`. The API's `/v1/health` checks the database and the relay; the front's `/health` checks the API. Both start while these are down. | L: one module | L: spike SPK-02 | [C] |

**What DR-11 replaces in the approved records.** Where a record and DR-11 differ, DR-11 and this document govern; each change is an entry in `docs/design-changes.md`.

| Record | As approved | Since DR-11 |
|---|---|---|
| DR-02 | Every form is a full-page post to a server action that checks the input again; the limiter sits in the actions. | Unchanged for pages and forms. Each action makes one call to the API, where the limiter and the rules now sit (A9, A32). |
| DR-03 | A sealed cookie made by `iron-session` in the application; three functions (`signIn`, `signOut`, `currentUser`) own session handling. | The API seals and opens the ticket (`api/src/auth/ticket.ts`); the front keeps it unopened in the cookie (`web/server/session-cookie.ts`); sign-out is the front clearing its cookie (A7, A8). Lifetimes and renewal unchanged. |
| DR-04 | The backend reaches SQL Server through Kysely. | The API does; the front has no database access (A23). Each request also has one deadline (A25). |
| DR-07 | Counters in the memory of the one application process, keyed by the client's address. | Counters in the memory of the one API process (A13), keyed by the address the front passes on (A31). |
| DR-09 | Test-only routes under `/__test/` on the application. | On the API, also needing the service key (A12). |
| DR-10 | `/health` checks the database and the relay. | The API's `/v1/health` does; the front's `/health` composes it and names `api` when the API does not answer (A15). |

## 4. Parts and boundaries

Two Node processes (DR-11). The API, `api/`, applies every rule that decides whether an account is created or a sign-in succeeds (A32), and holds all state: the database, the sign-in tickets, the attempt counters, the mail connection and health. It runs as one process (A13), because the counters are in its memory. The front, `web/`, renders legacy's pages and posts and calls the API from its server side only. It decides no account or sign-in outcome itself; it keeps the page behaviour legacy runs before its rules (the request-validation page, A17; the required-field "*"; the "Confirm Password" check), the cookie, the return address (A5), the menu and the frame. There are three npm workspaces, `api/`, `web/` and `e2e/` (the parity suite), and one tool outside them, `tools/contract/`, which generates the front's types from the API's contract.

```mermaid
flowchart LR
  B[Browser] -->|HTTP, pages and form posts| W[web: Express, headers, static files, /health]
  W --> RR[React Router: route modules, loaders, actions]
  RR --> C[web/server/api.server.ts: generated client]
  C -->|HTTP on loopback /v1, X-Api-Key, X-Client-Address| A[api: Express, headers, Origin refusal, key check, /v1 routes, /__test when enabled]
  A --> D[Domain: accounts, auth/ticket, limits]
  D --> DB[(SQL Server via Kysely)]
  A --> H[health] --> DB
  H --> M[mail/transport] --> SMTP[(Mail relay)]
  W -. /health .-> C
```

```
api/
  src/
    index.ts              starts Express on 127.0.0.1:API_PORT; refuses a non-loopback address and refuses to start as a cluster worker (A13, A29)
    app.ts                builds the app in this order: helmet, Origin refusal, key check, JSON body limit, the /v1 routes, test routes when enabled (A29)
    config.ts             reads and validates the API's own settings once
    errors.ts             classes a thrown error before anything logs it (A11)
    clock.ts, logger.ts, deadline.ts (one deadline per request, passed to every query, A25)
    http/                 operation.ts: one declaration per operation registers its Express route and its contract entry together;
                          reply.ts: success and error bodies are sent only through it, typed by the operation's schemas (A30);
                          one file per resource (accounts, sessions, session, health)
    openapi.ts            builds the contract from the declarations; `npm run contract -w api` writes api/openapi.json
    accounts/             createAccount, verifySignIn, normaliseEmail, the password and field rules, the blank check (A3's trim set)
    auth/ticket.ts        seal, open and renew a sign-in ticket: the only user of iron-session (A7)
    limits/               attempt limiter (rate-limiter-flexible); policy.ts holds the numbers; client-key.ts groups addresses (A9, A31)
    mail/transport.ts     the only place a Nodemailer transport is built (A14)
    health/               /v1/health (A15)
    testing/routes.ts     /__test/* (mounted only when enabled, A12)
    db/                   Kysely instance, table types, repositories, migrations/, schema.expected.json, seed.ts (A18, A23, A25)
  openapi.json            the committed contract (A30)
  test/unit/, test/integration/
tools/contract/           not a workspace: its own package.json and lockfile, TypeScript 5.9 and openapi-typescript 7.13, because
                          openapi-typescript cannot run on TypeScript 7 (SPK-04). `npm run gen` writes web/server/api-schema.d.ts, committed
web/
  app/                    React Router: root.tsx (frame; its loader reads the session, A8), routes/*.tsx (pages and their actions),
                          components/, site-map.ts, context.ts, entry.server.tsx (passes the nonce to the renderer)
  public/form-checks.js   the browser-side form checks: a classic script, not part of React (A21)
  server/
    index.ts              starts Express (headers, static, /health) and mounts app.ts
    app.ts                the server bundle's entry: React Router's request handler and getLoadContext (nonce, client address)
    config.ts, errors.ts, logger.ts
    api.server.ts         the only module that calls the API, through openapi-fetch and api-schema.d.ts (A30); sets the key, the client
                          address and each call's timeout (A25); refuses redirects. Its `.server` name keeps it out of the browser bundle.
    api-schema.d.ts       generated by tools/contract; never edited by hand
    session-cookie.ts     reads, writes and clears the sign-in cookie, which holds the API's ticket unopened: the only module naming it (A7)
    messages.ts           the API's outcome codes to legacy's texts: one table, exhaustive over the contract's codes (A30)
    validation/           legacy's request-validation rule (A17)
    health.ts             /health: healthy only when the API's /v1/health is (A15)
  test/unit/, test/integration/, test/support/ (ticket.ts: seals a ticket of a chosen age, for tests only, A7)
scripts/                  setup-local, dev-certs.sh, merge-check.sh, and the repository checks of section 8
e2e/                      parity suite: specs/accounts.spec.ts, drivers/{driver,legacy,new}.ts, drivers/setup-new.ts (the only holder of
                          the API's address and key), fixtures.ts, lint/, parity-exceptions.yaml
```

**Boundaries.**

- **The browser talks only to the front.** No page, script or link names the API, the front has no route that forwards to it, and the API answers no browser-originated request (A29).
- **The front calls the API only through `web/server/api.server.ts`,** with the types generated from the committed contract. No other module imports `openapi-fetch` or the generated types, or calls `fetch` (A30).
- **The front imports nothing from `api/`,** and its process holds none of the API's settings (A7, A23). Its only knowledge of the API is the contract.
- **Route modules** handle HTTP and pages. Each sign-in or creation action reads the form, runs the required-field and confirmation checks that legacy runs on its server before its rules (section 9), makes one API call and turns the answer into the page or a redirect, with the texts from `messages.ts`.
- **API handlers** check the request's shape with zod: each field present and a string, never transformed. They take the client address (A31), call one domain function and send its result through `reply.ts`. Blank fields, every length and every rule are checked in the domain, in A26's order, with A3's trim set.
- **Domain modules** hold the rules. They are plain TypeScript with no HTTP, and take the clock, the deadline and the database as parameters, so unit tests can call them directly.
- **Only `api/src/db/`** talks to the database (A23). **Only `api/src/auth/ticket.ts`** seals or opens a ticket, and **only `web/server/session-cookie.ts`** touches the cookie (A7). **Only `api/src/mail/transport.ts`** builds a mail connection (A14).
- **The nonce and the client address** reach route modules through React Router's load context, set by the front's Express handler. The signed-in name comes from the root loader.

**A request, end to end** (shown by the spike `spike/dr-11-api`, SPK-04, through both production builds).

- **A page.** The root loader runs for every page the front renders. If the request has a sign-in cookie, it calls `GET /v1/session` with the ticket (timeout 1.5 s). On 200 the page shows the name, and a renewed ticket, sent when the old one is over 60 minutes old, is written to the cookie. On `invalid-ticket` the visitor is signed out and the cookie cleared. With no answer, the page is the error page and the cookie is kept (D-24). No cookie, no call.
- **Sign-in and creation.** The action calls `POST /v1/sessions` or `POST /v1/accounts` (timeout 6 s); it does not read the current session first, since a success replaces it. On success the new ticket goes into the cookie and the visitor is redirected, so no loader runs. On a refusal the form is rendered again, so the root loader then reads the session of a visitor who was already signed in. The Kerberos post (`kerberos=1`) makes no API call: the form is rendered again, and the root loader shows whoever is signed in, as legacy does (S-09.01.01 crit. 4).
- **Sign-out.** The action clears the cookie and redirects. It reads no session and calls nothing, so it works while the API is down (A8).

**Errors.** A domain function returns a result for the outcomes a user can see: refused, with an outcome code, or succeeded. It throws only on the unexpected. The API's answers, every one sent through `reply.ts` and declared in the contract with its status (A30):

| Outcome | Status | Code | The front shows |
|---|---|---|---|
| created, signed in | 201 | — | redirect, signed in |
| signed in | 201 | — | redirect, signed in |
| session read | 200 | — | the page, with the name |
| a required field blank (the front checks first, so only another client gets it) | 422 | `required` | the form with "*", as the front's own check |
| wrong name or password | 401 | `invalid` | "Your login attempt was not successful. Please try again." |
| password rule failed | 422 | `password-rule` | legacy's password-rule message (S-01.01.02) |
| at creation: too long, refused by A32, or the transaction failed | 422 | `not-created` | "Your account was not created. Please try again." |
| address in use (found before the insert) | 409 | `duplicate` | legacy's duplicate message (S-01.01.04) |
| insert refused as a duplicate (two creations racing) | 422 | `not-created` | "Your account was not created. Please try again." (A3, A25) |
| over a limit | 429 | `limited` | "Too many attempts. Please try again later." (429) |
| database unreachable, or the request's deadline passed | 503 | `unavailable` | the ordinary message of that form (A25) |
| ticket missing, of any shape or size it cannot open, tampered with or expired | 401 | `invalid-ticket` | signed out; the front clears its cookie |
| `Origin` header present | 403 | `forbidden-origin` | the error page (500), logged |
| key missing or wrong | 401 | `unauthenticated` | the error page (500), logged: a configuration fault, never a sign-out |
| malformed body, or `X-Client-Address` missing or malformed | 400 | `bad-request` | the error page (500), logged |
| body over the API's limit | 413 | `too-large` | the error page (500), logged |
| unknown path | 404 | `not-found` | the error page (500), logged |
| unexpected error | 500 | `internal` | the error page (A11) |
| health (`GET /v1/health`) | 200, or 503 | —, or `unhealthy` with the failing dependencies | `/health` answers 200, or 503 naming them, or `api` without an answer (A15) |
| test routes (`/__test/…`, enabled) | 204 | — | — (the parity driver's setup only, DR-09) |

The front reads every answer by its code, never by its status alone. A cookie that cannot be sent as a header value, or is over 4,096 bytes, counts as an invalid ticket without a call, and is cleared. If the API does not answer a sign-in or creation within 6 s, the front treats it as `unavailable` (A25).

**Logging.** Errors that are thrown are classed once in each process, in one function (`errors.ts`), before anything is logged:

- a request-validation refusal (A17) and a not-found page are **not logged**, as legacy's error log filters them (S-01.07.02 crit. 3);
- an unexpected error in the API is logged by the API: one record with its request id, time, method, operation, error class and a message and stack from which values are removed;
- the front logs one record for each page request that ends in the error page, wherever the cause lies: time, method, page path without its query, error class, and, when the cause is an API answer, its code, status and request id (`X-Request-Id`, which the front sends and the API logs), so the two records can be joined. The front never logs a request or response body, a ticket or the key.

So an API failure behind a page gives one API record and one front record, joined by the request id; a front failure gives one front record (A11). No error e-mail is sent (S-01.07.02 crit. 3). Log lines go to standard output through `pino`, one stream per process; where they are kept is the host's concern, since nothing is deployed (QR-09).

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
- **Migrations** live in `api/src/db/migrations/`. An applied migration is never edited (A18).

## 6. Interfaces

**Pages and form posts** (the front). All are at legacy's addresses (DR-06). Path matching ignores letter case.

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
| `/health` | 200 `{"status":"healthy"}`, or 503 with the failing dependency named (`api`, `database` or `mail`) | — | QR-11 |

An unexpected error on any page gives the same page as `/Error.aspx` with no reason ("Unknown Error"), with status 500 at the address that failed (A11). Legacy shows the framework's error detail instead (B-06, D-05).

**The API** (`api/`, DR-11). JSON in and out, under `/v1`. Its contract, `api/openapi.json`, is generated from the same declarations that register the routes, and committed (A30). `/v1` promises nothing beyond this repository: while the front is the only client, the two change together; a compatibility check is deferred until a second client exists (section 13). Requests are checked in this order, every answer carrying the security headers (A10): an `Origin` header gives 403 `forbidden-origin`; a missing or wrong `X-Api-Key` gives 401 `unauthenticated`; a malformed body gives 400; then the route. The two endpoints that count attempts also need `X-Client-Address` (A31). A ticket travels as `Authorization: Bearer <ticket>`. Answers that carry a ticket are marked `Cache-Control: no-store`. The front sends `X-Request-Id` on every call.

| Endpoint | Request | Answers | Used by |
|---|---|---|---|
| `POST /v1/accounts` | `{ email, password, question, answer }` (the e-mail as typed) | 201 `{ ticket, name }`; 409 `duplicate`; 422 `required`, `password-rule` or `not-created`; 429 `limited`; 503 `unavailable` (section 4) | the creation action |
| `POST /v1/sessions` | `{ name, password, remember }` | 201 `{ ticket, name, expiresAt }` (`expiresAt` only when `remember`, for the cookie's expiry); 422 `required`; 401 `invalid`; 429 `limited`; 503 `unavailable` | the sign-in action |
| `GET /v1/session` | the ticket | 200 `{ name, renewed? }`, where `renewed` is `{ ticket, expiresAt }` when the ticket was over 60 minutes old; 401 `invalid-ticket` for any ticket it cannot open | the front's root loader, once per page rendered with a cookie |
| `GET /v1/health` | — | 200, or 503 naming `database` or `mail` (A15) | the front's `/health` |
| `/__test/accounts`, `/__test/limits/reset` | as below | the order above first (so 403 with an `Origin`, 401 without the key); then, only when `TEST_ROUTES_ENABLED=true`, the route; otherwise 404 `not-found`, as for any unknown path | the parity driver's `given…` actions (DR-09) |

There is no sign-out endpoint: the front clears its cookie (DR-03). Every answer and its code are in section 4's table.

**The menu and the home page.** "Sign In (Existing Users)", "Create Account (New Applicants)" and "Logout" are legacy postback links: one component, `ScriptLink`, renders each as a link whose click is handled by a script listener (no inline handler, so the CSP holds). Without script they do nothing, as on legacy. The three home-page images are legacy image buttons with a cross-page post (`Default.aspx:7,10,13`): without script they post the home page back to itself, which shows it again; with script they post to their destination. The new home page does the same: each image is a submit button in a form posting to `/Default.aspx` (a POST there shows the home page), and the same script listener sends the post to the destination instead. Every destination of these images answers a POST as it answers a GET. Every other menu item is a plain link, as on legacy. (C-22, X-16; the behaviour of each control with script on and off is pinned in the parity specs.)

**Messages and labels** are legacy's exact texts, taken from the stories. For example:

- "Your login attempt was not successful. Please try again."
- "Your account was not created. Please try again."
- "User Name/Email:" and "Remember me next time."

The one new text is the attempt-limit refusal, "Too many attempts. Please try again later." (DR-07, an `approved-change`).

**Test-only routes** (DR-09), on the API. Each is a POST taking JSON, with the service key:

- `/__test/accounts` with `{ email, password, question, answer }` creates an account through the same domain function the page uses, bypassing the attempt limits.
- `/__test/limits/reset` clears every counter.

Specs use these routes only through the driver's `given…` setup actions, never to read results. A `given…` action returns nothing a spec can assert on; if the route refuses, it throws an error whose message starts with `setup:`, so a failed setup is never mistaken for a result.

**Configuration** (environment variables, read and validated once at start-up by each process's `config.ts`; a missing required value stops the start with a message naming it). Each process has its own file, `api/.env` and `web/.env`, and is given only its own settings; the front refuses to start if any of the API's secrets (`SESSION_SECRET`, `DB_PASSWORD`, `MAIL_PASSWORD`) is in its environment (A7). The column "Read by" says which process uses each.

| Setting | Read by | Default | Notes |
|---|---|---|---|
| `API_CLIENT_KEY` | both | required, at least 32 characters | the service key: the API refuses any request without it, the front sends it (A29). No default; the placeholder in the example files is refused at start by both (A20). |
| `API_PORT` | api | 3001 | the API listens on `127.0.0.1` only; there is no setting for another address in this build (A29) |
| `API_URL` | web | `http://127.0.0.1:3001` | where the front finds the API; a host that is not a loopback address is refused at start (A29) |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | api | required (port 1433) | `DB_TRUST_SERVER_CERT` defaults to `false` |
| `SESSION_SECRET` | api | required, at least 32 characters | seals the tickets. No default; the placeholder in `api/.env.example` is refused at start (A8, A20). Changing it signs everyone out (DR-03). |
| `MAIL_HOST`, `MAIL_PORT` | api | required (port 587) | |
| `MAIL_USER`, `MAIL_PASSWORD` | api | unset | both or neither, or the start is refused; when set, authentication is forced (A14) |
| `MAIL_REQUIRE_TLS` | api | `true` | `false` only for a relay without TLS, and refused at start when credentials are set (A14) |
| `MAIL_TLS_CA_FILE` | api | unset | a CA to trust for the relay's certificate |
| `TEST_ROUTES_ENABLED` | api | `false` | A12 |
| `PORT` | web | 3000 | |
| `CONTACT_EMAIL` | web | required | the footer's "Questions or Comments?" mail link (S-01.04.04). The footer's version, `2.<year>.<month>.<day>`, is the build date, written by the build. |
| `PUBLIC_BASE_URL` | web | `http://localhost:3000` | the front's own origin. A5 uses it to recognise an absolute return address to this site, which legacy follows (OBS-11); future mail links will come from it (QR-16). Never taken from a request. |

## 7. Security

| Concern | How | Statement |
|---|---|---|
| Passwords and answers | argon2id (`argon2`, in the API), never logged. The front passes them to the API in the body of a request on the machine's own interface (A29), and never keeps them. A password is never put in a response. The security answer is put back only into the creation form that refused that same post (S-01.01.04 crit. 2), and that response carries `Cache-Control: no-store`. Unknown names are verified against a dummy hash with the same cost settings, so the work done does not reveal whether an account exists. | A1 [C] |
| Sign-in cookie | holds the API's ticket, sealed by the API (`iron-session`, AES-256-CBC + HMAC); the front's code never opens it and its process does not hold the secret (A7); `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure`, host-only. The secret comes only from configuration; there is no default. Browsers accept a `Secure` cookie over plain HTTP only on `localhost`, so the README says the application is served over HTTPS or on `localhost` (risk in section 11). | A8 [C] |
| Cross-site form posts | `SameSite=Lax` on the sign-in cookie, plus React Router's built-in check that a form post's `Origin` matches the page's own (actions refuse cross-origin posts). Behind a proxy that rewrites `Host`, this check needs `allowedActionOrigins` (risk in section 11). Refusing a post from another site is a fix under the defects rule, `legacy-bug` D-23 (B-83): legacy has no anti-forgery protection, so another site can sign a visitor into an account of its choosing and receive what they then enter. The check also refuses `Origin: null`, which a sandboxed frame on another site sends; React Router's own check is extended for that in the server entry, if it does not already refuse it. A post with no `Origin` header is accepted. No anti-forgery token is added: the origin check suffices for these forms. | A8 |
| Return address | `safeReturnPath` only (A5). The final `Location` is checked, not only the parsed value. | A5 [C] |
| Host header | No code in either process takes an origin or a host from the request: not from `Host`, `X-Forwarded-Host` or `request.url`. (React Router's adapter reads `Host` to build `request.url`; the front never uses that origin.) `trust proxy` is off in both, so the front's client address is its socket's peer. | A6 [C] |
| Attempt limits | DR-07, in the API's sign-in and creation handlers, counted before the password check, so every way of posting a form, and any direct call to the API, is counted. The client is the address the front saw, passed in `X-Client-Address`, which the API accepts only with the service key (A31). | A9 [C], A31 [C] |
| Security headers | `helmet` on every response. The CSP is `default-src 'self'`; `script-src 'self'` `'nonce-<random per request>'`; `style-src 'self'`; `img-src 'self'`; `form-action 'self'`; `frame-ancestors 'none'`; `base-uri 'self'`; `object-src 'none'`. The API's answers carry `helmet`'s headers with the CSP `default-src 'none'; frame-ancestors 'none'`. Also `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`. | A10 [C] |
| Error detail | Users see only the error page. The server logs the time, path, method, error class and a message and stack from which values are removed (database messages echo the value, so they are replaced by their error number), never form values. Tests run against the production build. | A11 [C] |
| Markup-like input | Legacy's request-validation refusal is kept (DR-05) on the page routes, after the sign-in guard, as legacy's order is: `<` followed by an ASCII letter, `!`, `/` or `?`, or `&#`, in any query value or form field, gives the error page with status 500 before the action runs. It is not logged as an error. It is not a security control: React escapes all output. It is kept because users can see it. | A17 [C] |
| Test routes | On the API, mounted only when `TEST_ROUTES_ENABLED=true`, and needing the service key. | A12 [C] |
| The API | No browser request can run an operation. The key is the guard: every request needs `X-Api-Key`, compared in constant time, and a browser cannot add that header to another site's request without a preflight, which carries an `Origin` and is refused (403), as is any request with an `Origin`. The API listens only on `127.0.0.1`, the front refuses an `API_URL` off the machine and follows no redirect from it, no CORS header is ever sent, and the front has no route that forwards to the API. Off the machine, TLS between the two and a key per client would be needed first (section 13). | A29 [C] |
| Calls between the two | Only through the client generated from the committed contract, each call with its timeout (A25: 6 s for sign-in and creation, 1.5 s for `GET /v1/session`; A15: 4.5 s for health), so each answer comes within its bound (7 s, 2 s, 5 s). The front logs an API failure by code, status and request id, never a body, ticket or key. | A30, A11 |
| Mail | TLS required by default, certificate verified, authentication forced when credentials are set, and credentials never sent without TLS. | A14 [C] |
| Secrets in the repository | None that protects anything. `api/.env.example` and `web/.env.example` carry placeholders (for `SESSION_SECRET` and `API_CLIENT_KEY`), which both processes refuse. CI's test containers use throwaway values that protect nothing, and the session secret and the service key are generated per job. | A20 [C] |
| Personal data in logs | No e-mail address, password or answer is logged. Request paths are logged without their query string. | A11 [C] |
| Third-party scripts | Legacy loads Google Analytics and the Google loader on every page, and UserVoice on staff pages only. The new application loads no third-party script. This is a listed regression, pending Q-03 (#5) (D-15). | A10 |

## 8. Build, CI and local run

**Tools.**

| Tool | Version | Notes |
|---|---|---|
| Node | 26 | the current release on the runners; it is set in `.nvmrc` and `engines` |
| npm workspaces | — | `api`, `web`, `e2e`; `tools/contract` is deliberately outside them (below) |
| zod | 4.6 | the API's request and response schemas (DR-11); presence and type only, never transforming a value |
| @asteasolutions/zod-to-openapi | 9.1 | builds the OpenAPI contract from the operations' declarations; the conventional zod-to-OpenAPI generator |
| openapi-typescript, openapi-fetch | 7.13, 0.17 | the front's types, generated from the contract, and its typed client (A30). openapi-typescript cannot run on TypeScript 7, so it lives in `tools/contract/`, a package outside the workspaces with its own lockfile and TypeScript 5.9, as the spike ran it (SPK-04); revisit when it supports TypeScript 7. |
| TypeScript | 7, or the newest release the tools below accept | the scaffold type-checks every workspace and runs every ESLint rule on its fixture; if `typescript-eslint`, React Router's type generation or `kysely-ctl` cannot use TypeScript 7, the scaffold pins the newest one they can, and says so in `docs/design-changes.md` (risk in section 11) |
| Vite | 8 | through React Router's build (the front only; the API is compiled by `tsc`) |
| Vitest | — | unit and integration tests |
| Playwright | 1.65 | |
| ESLint | — | built-in `no-restricted-imports` and `no-restricted-syntax` for A7, A19, A23 and A30, and for test support (`web/test/`, `api/test/`) imported from production code, plus one rule of the project's own, `no-request-host` (A6); each rule has a fixture that breaks it. (`single-process`, A13, is a repository check, not an ESLint rule, because it also reads workflows, scripts and the README.) |
| pino | — | the logger of both processes (A11). The conventional structured logger for Node. |
| entities | — | decodes HTML character entities in the header name the way a browser does (A4, B-16 kept) |
| Prettier | — | |

`argon2` (in the API) loads its prebuilt binary. npm 11 does not run install scripts that are not allowed, so the repository allows argon2's script explicitly in its npm configuration.

**The server build** carries the wiring the DR-02 spike needed (SPK-01): the server bundle's entry is `web/server/app.ts`, set through `environments.ssr.build.rolldownOptions.input` (Vite 8 ignores the top-level `build.rollupOptions.input`), so that the load-context keys in `app/context.ts` are one module instance on both sides of the handler. The nonce flows Express → `getLoadContext` → `entry.server.tsx` (`<ServerRouter nonce>` and `renderToPipeableStream({ nonce })`). The scaffold proves the production bundle with one integration test before any feature work: `[A10] [QR-18] a production page's scripts carry the response's nonce, and two responses have different nonces`.

**Local run.** The README gives the exact commands. From a clean checkout:

1. `npm run setup:local`. That script copies `api/.env.example` and `web/.env.example` to `api/.env` and `web/.env`, writes a random `SESSION_SECRET` and database password into `api/.env` and the same random `API_CLIENT_KEY` into both, and runs `scripts/dev-certs.sh`. `dev-certs.sh` makes a throwaway certificate authority and a certificate for `localhost`, under `.local/certs/` (ignored by git).
2. `npm run services:up`. This creates the SQL Server 2022 container and the smtp4dev container (`docker create`). It copies the mail certificate into smtp4dev (`docker cp`), so it works where Docker cannot see a bind mount, as on an external drive on macOS. Then it starts both containers.
   - smtp4dev offers STARTTLS with that certificate, and the application trusts it through `MAIL_TLS_CA_FILE=.local/certs/ca.pem`.
   - SQL Server presents its own self-signed certificate. `api/.env` sets `DB_TRUST_SERVER_CERT=true` for this local container only; the default stays `false`.
3. `npm ci`, and `npm ci --prefix tools/contract`
4. `npm run db:migrate`, then `npm run db:seed`.
5. `npm run build`, then `npm run start -w api` and, in a second terminal, `npm run start -w web`. Open `http://localhost:3000/`. There is also `npm run dev` in each, but tests never use it (A11). After changing an API operation, `npm run contract` regenerates `api/openapi.json` and then, through `tools/contract`, `web/server/api-schema.d.ts`; both are committed.

Sign in with an account you create at `/Login/CreateUser.aspx` ("Create Account" in the menu). The reference data includes none (A16).

**Tests.**

| Command | Runs | Needs |
|---|---|---|
| `npm run test:unit` | the unit tests of both processes, and the browser-side ones (Vitest) | nothing |
| `npm run test:integration` | the integration tests: the API's against its built app; the front's against its production build with the real built API started by the test setup (no mock of the API) | the SQL Server container; mail is an in-process `smtp-server` |
| `npm run e2e:new` | the Playwright suite against the new application | the containers, and both processes built and running, the API with `TEST_ROUTES_ENABLED=true`; the suite's settings `NEW_BASE_URL`, `NEW_API_URL` and `API_CLIENT_KEY` |
| `npm run e2e:legacy` | the same suite against the legacy VM | the VM; none of the new application's settings (the fixture reads only the selected target's) |
| `npm run lint` | ESLint (with the project's rules), the spec lint, type checks, the contract check, and the repository checks | nothing |

**CI.** It follows the `ci-pipeline` skill's Node template (`ci-node.yml`), with the changes below. The template was written for one target and does not meet the run brief's CI rules. Each change is committed to `.claude/` with its reason, as a process change, and each gate change comes in a pull request of its own, reviewed by a subagent that did not write it.

1. **Cheap jobs first.** `server` runs the unit and integration tests of both processes, with SQL Server as a service container. Its database password is a throwaway value written in the workflow. `client` runs the type check and the browser-side unit tests. `lint` runs everything under `npm run lint`. Each job fails on zero tests: `--pass-with-no-tests` is removed. The template's two jobs both pointed at `web/` and both ran `test:ci`; here they are split as above.
2. **One new-target job.** `e2e-new`, after checkout, starts smtp4dev with `docker create`, `docker cp` and `docker start` and waits for it and for SQL Server; then it builds both processes, migrates, starts the API and waits for its keyed `/v1/health` to answer 200 (bounded at 60 s; the key is never printed), then starts the front and waits for `/health` to answer 200 with the healthy body. A service container cannot be used for smtp4dev, because it starts before checkout, so the certificate is not yet on disk. The job then runs the whole Playwright suite once against the new application and uploads one JUnit report, tagged with the head commit. The comparison reads that report alone. The evidence gate and the trace read it together with the JUnit reports of `server` and `client` for the same head commit, since most statements are held by integration tests (each report is produced once per commit). The template's `e2e` and `parity-new` jobs are merged into this one. It starts only after `server`, `client` and `lint` pass.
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
6. **New checks in `lint`.** The checks and their inputs land with the scaffold and run there; each is then made a required part of CI in a gate-only pull request. `test-routes-setting` (A12), `migrations-append-only` (A18), `secret-scan` (A20, gitleaks), `single-process` (A13), `openapi-contract` (A30: the contract and the client's types regenerated from the code equal the committed ones; a change that breaks the front's use of the API then fails the front's type check), the ESLint rules (including `no-request-host`, A6) and the spec lint (A24). Each check has a fixture that breaks it. Each of these checks is a gate: it arrives in a pull request that changes nothing else, reviewed by a subagent that did not write it (the merge rule). That includes `openapi-contract` (SPK-04).
7. **Gate changes the brief requires** (each a pull request of its own, reviewed by a subagent that did not write it):
   - **`design-change-check`.** It fails when a commit changes `docs/system-design.md` or `docs/decisions/` after the approving review and `docs/design-changes.md` gains no entry naming that commit and the section or statement changed. It also fails, from the end of stage 9, when an entry has no reviewer's class.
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
| Integration | Vitest + Supertest | a real SQL Server (CI service container) and an in-process SMTP server (`smtp-server`), against the built API, and the front's production build talking to a real built API (never a mock, so the two cannot drift apart unseen). Tests set the `Cookie` header themselves, since Supertest's cookie jar does not send a `Secure` cookie over HTTP. | QR-01..QR-19 that no user can see, plus the statements in section 15 |
| Parity | Playwright, one spec file for the slice (`e2e/specs/accounts.spec.ts`), one driver per application | legacy (VM locally, `windows-2022` in CI) and the new application | every acceptance criterion a user can observe |
| E2E, new only | Playwright, tagged `@new-only`; the legacy project skips them (`grepInvert: /@new-only/`, and the new project skips `@legacy-only`), so the comparison sees them as not run on that side, each with one exceptions entry | the new application | floor behaviour a user sees and legacy lacks: the attempt-limit messages (QR-12, QR-13) and pages loading without a CSP violation (QR-18) |

**Rules for the parity specs.** These are the parity contract plus the run brief:

- Specs talk only to drivers.
- Drivers navigate, fill and read. They never translate one application's output into the other's, never answer a request, and never read results from a test route. Where the two applications show something differently, the spec fails and the difference is listed.
- There are no retries on either target, and the suite runs with **one worker** (`workers: 1`), because `givenFreshLimits()` clears every counter. The spec lint checks both settings (A24).
- **Setup.**
  - On the new application, setup goes through the `given…` actions (DR-09), which post to the API's test routes at `NEW_API_URL` with the service key (`API_CLIENT_KEY`). Only `e2e/drivers/setup-new.ts` reads these two settings, and only when the new target is selected; the fixture validates the settings of the selected target alone, so the legacy project runs with none of the new application's settings (the scaffold shows it). Nothing else in the suite talks to the API, which the spec lint enforces (A24).
  - On legacy, it goes through legacy's pages, with the agent's `rr-c4-` prefix, in a browser context of its own that is closed afterwards. Creating an account on legacy signs that context in, and the context under test must not start signed in.
  - Both drivers leave the actor in the same state: signed out, with no cookies.
- **The host block.** Every browser is launched with a resolver rule that maps every host except the application under test to nothing. The fixture adds a listener to every context, which compares **origins** (scheme, host and port), so the API on another port of the same host counts as foreign:
  - a request to another origin **that gets a response** fails the test, since the block leaked;
  - a top-level navigation to another origin fails the test;
  - a request that is merely attempted and refused by the block does not fail it. Legacy's pages ask for Google's scripts on every load.

  The scaffold's spec, the first to run on legacy, shows that the fixture admits legacy's pages. Console errors and CSP violations fail only `@new-only` tests. Legacy's pages throw console errors when Google's scripts are blocked. Two control tests must fail, as part of the spec lint's fixtures: one navigates to a foreign host, and one requests another port of the allowed host.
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
- **The API down.** Legacy has no such part. A front without its API is an integration test on the new side (A8, A25), listed as D-24.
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
| The argon2id hash blocks the API's thread pool under load, slowing every request. | The integration test `[A1] hashing under load leaves other requests answering`: 20 sign-ins in parallel through the front on the CI runner while `/health` is polled. It fails if a `/health` answer takes over 1 s. | DR-01's cost settings |
| React Router changes its route conventions at a major version, or code takes an origin from `request.url`, which a forged `Host` reaches. | Deprecation warnings in the build output; a major-version update pull request that fails the build. The lint rule `no-request-host` or the `[A6]` forged-Host tests fail. | DR-02 |
| The TypeScript 7 native compiler is not yet usable by `typescript-eslint`, React Router's type generation or `kysely-ctl`. | The scaffold's `lint` and type-check jobs, which run every ESLint rule on its fixture. | the TypeScript version (section 8) |
| A legacy spec is flaky on the shared VM or the Windows runner (no retries allowed). | The three runs on legacy before the code is written (stage 7) disagree. A flaky result counts as unresolved and gets a ledger task. | the spec |
| The legacy environment action fails to install SQL Server Express. | The install step fails twice in one job: an infrastructure outcome, run again. | — |
| Someone who knows an applicant's e-mail keeps that account locked with failed sign-ins (for example near a deadline). | DR-07 makes the hard block per account **and** client. The per-account block alone is looser (50 in 15 minutes). The application logs one line when a per-account block starts, with the account id and never the e-mail. A count of such lines per account is the signal. | DR-07's numbers |
| Behind a proxy, every client has the proxy's address, so the per-client limits become one limit for everyone. | An integration test pins that `X-Forwarded-For` is ignored by both processes (`trust proxy` off). Before any deployment behind a proxy, the front's `trust proxy` must be set to that proxy, A31 must take the address from Express's `req.ip` instead of the socket, and the limits re-tested. | DR-07 |
| The front passes a wrong client address to the API (a bug in `api.server.ts`, or a constant), so every visitor shares one bucket and one visitor's failures block everyone. | `[A31] [QR-12] two visitors' failed sign-ins through the front count in separate client buckets` fails. | DR-11, A31 |
| The service key leaks, so a caller on the machine could set any client address and spread its attempts over many buckets. The per-account buckets still hold. | The key exists only in `api/.env`, `web/.env` and CI's generated value; `secret-scan` runs on every pull request; the spec lint confines it to the setup module (A24). Rotating it is changing one setting in both processes. | DR-11 |
| The API is moved off the machine, so passwords would cross the network in clear and the key would be the only guard. | Not possible in this build: the API listens only on `127.0.0.1` and the front refuses an `API_URL` off the machine (A29). Lifting that needs TLS between the two first (section 13). | DR-11 |
| The API commits a creation but its answer does not reach the front in time (the API's process stalls between the commit and the reply), so the visitor is told "not created" while the account exists. Nothing is lost: a second try says "already in use", and the visitor can sign in. | The API's deadline (5 s, checked before the commit, which is never started after it) leaves the front's 6 s timeout a second of margin. `[A25] a database answering each query slowly: creation through the front answers within 7 s, and the account exists exactly when the page says it was created` exercises the edge. The residue is listed as D-24. | DR-11 |
| The extra hop makes pages slow, or a hanging API holds every signed-in page. | The spike measured about 0.3 ms per signed-in page on loopback (SPK-04). A hanging API holds a signed-in page at most 2 s, then the error page; `[A25] with the API hanging, a signed-in page shows the error page within 2 s and keeps the cookie` times it. | DR-11 |
| The generator's TypeScript 5.9 is resolved where the workspaces' TypeScript 7 is expected, or the reverse, at install. | `tools/contract/` is outside the workspaces with its own lockfile, as the spike ran it. The scaffold's first clean `npm ci` and `npm run contract` on a runner show it; the generator prints the TypeScript version it ran with. | DR-11 (generator) |
| Behind a proxy that rewrites `Host`, React Router's built-in origin check refuses genuine form posts. | The integration test `[A8] a form post through a Host-rewriting proxy is accepted with allowedActionOrigins set` (written when a deployment is planned; nothing is deployed in this run). | DR-02 |
| The API is run as more than one process, which splits the counters and clears them on restart. | The API refuses to start as a `cluster` worker. It logs its process id at start-up. The repository check `single-process` fails if `cluster`, `pm2` or a replica count appears outside its allowlist (`api/src/index.ts`, which implements the refusal, and `docs/`). | DR-07 (a shared store) |
| The cookie is `Secure`, so over plain HTTP on any host but `localhost`, signing in silently does nothing. | The README says HTTPS or `localhost`. The parity suite runs on `localhost`. | DR-03 |
| Repeated `/health` polls make the relay lock the mail account after failed logins. | The mail check is cached and backs off after a failure (at most one attempt in flight, and at most one a minute while failing). A test counts the relay's logins under 50 parallel polls. | DR-10 |
| Kysely's pool does not recover after a database outage. | `[A15] [QR-11] health is unhealthy without database, and healthy again on the next call after it returns` fails (spike SPK-02). | DR-04 |
| A request-validation rule written from documentation differs from legacy's in an edge case. | The parity specs for S-01.07.03, which include the neighbouring accepted inputs, fail on one side. | A17 |
| The VM's mail catcher is intermittent (OBS-07), which would make a "no mail" spec pass by accident. | The "no mail" spec first checks that the catcher answers (section 9). | — |

## 12. Spikes

| Spike | Question | Limit | Result and what it changed |
|---|---|---|---|
| `spike/dr-02-shape` | React Router 8 framework mode in Express: (1) a strict CSP with a per-request nonce and no violations; (2) a forged `Host`/`X-Forwarded-Host` in no redirect or link; (3) a limiter inside the action that also counts posts to `.data`; (4) a click on "Log In" straight after loading, 50 runs with no retries, on three shapes; (5) `reloadDocument` gives a full-page post, and the values come back after a refusal. | half a day | All five pass. (4) passed 50 of 50 on all three shapes in every variant, so the race did not decide between them. A forged `Host` does reach `request.url`, so A6 forbids taking an origin from it. The same action answers at five address spellings, so the limiter had to sit behind every way of posting (A9: since DR-11, in the API's handlers, which each action calls once). The password is not echoed (OBS-06). **DR-02 chose framework mode.** |
| `spike/dr-04-data` | Pool recovery after a database outage; over-length strings; case-insensitive unique key with trailing spaces; transactions; `kysely-ctl` with SQL Server; argon2 timing; smtp4dev with STARTTLS. | half a day | Kysely recovers after an outage with no restart. By default a query waits 30 s while the database is down, so A25 fixes the pool settings (`propagateCreateError`, a 5 s acquire timeout, a 3 s connect timeout; since DR-11, 3 s each, under a 5 s deadline per request). Over-long values raise error 2628 and are never silently cut. Trailing spaces collide in the unique key but leading spaces do not, so A3 trims both ends in one function. Transactions roll back. `kysely-ctl` holds a lock; its migrations must be `.ts` with a long request timeout. argon2id takes about 22 ms per hash. smtp4dev can offer STARTTLS with our own certificate, so `MAIL_REQUIRE_TLS` stays `true` everywhere, with a 3 s connection timeout for the health check. **DR-01, DR-04 and DR-10 stand.** |
| `spike/dr-02-early-checks` (asked by the attack, X-03) | Can the browser-side checks run before hydration, so a click at any moment after the form is drawn gives the same result as legacy's ("*", nothing posted, password kept)? A classic script after the form, outside React; the module scripts held back for 10 s; 50 runs, also with the CPU slowed. | 3 hours | **Yes.** With the module scripts held back 10 s, an early click showed "*", posted nothing and kept the password in 50 of 50 runs (also 50/50 with the CPU slowed 6-fold), and hydration then kept that state with no error; after hydration 50/50; without script, the server's "*" with the password emptied (10/10); the creation form's checks 20/20. Removing the script makes the early-click test fail. A forced hydration mismatch makes React rebuild the page and drop a per-form listener, so **the checks use one `submit` listener on `document` (capture phase)**, and the fixture fails on any hydration error. A window remains while the page is still loading, before the script runs, as on legacy. Branch head `bbda7ae`; record SPK-03. |
| DR-08 menu behind the host block (asked by the DR-08 attack) | Do legacy's script-driven menu items ("Sign In", "Create Account", "Logout") work with every other host blocked? | — | Not run as a spike. The briefing's walkthroughs used these items on legacy with every other host blocked (records OBS-07 and the walkthrough screenshots), so they work. |
| `spike/dr-01-answer-compare` (asked by the DR-01 attack, X-47) | Does trimming and invariant upper-casing an answer before hashing accept exactly the answers that legacy's comparison would? Legacy compares in SQL Server under the column's collation. The spike compares the two over a set of answers with accents, ligatures, wide forms and the Turkish dotted I. | 2 hours, run before the creation work item merges, since no answer is stored before then | If they differ, the normaliser changes before the first answer is stored, and DR-01's appendix records the result. Every stored hash carries a version prefix (`v1:`), so a later change can tell old hashes from new. A change to the normaliser is logged in `docs/design-changes.md`; Q-36 stays open until the owner answers. |
| `spike/dr-11-api` (asked by the DR-11 attack) | With the API on Express 5 and zod: (1) the contract generated from the zod schemas, the client's types generated from it, and a type error in the front when the API changes a field; (2) the drift check failing on a schema change not regenerated; (3) a sign-in through both processes, with the ticket in the front's cookie and renewal through `GET /v1/session`; (4) forged addresses changing no bucket, and the API refusing a request without the key or with an `Origin` header; (5) what a visitor sees while the API is stopped or hanging. | half a day | **Yes, with three adjustments.** (1) zod-to-openapi 9.1 produces an OpenAPI 3.1 contract and openapi-fetch 0.17 calls it with full types; a renamed field, a wrong path or a missing key header fails the front's type check after regeneration, and the drift check fails before it. Two costs: openapi-typescript 7.13 does not run on TypeScript 7, so the generator package pins TypeScript 5.9; and Express does not type responses, so every success body goes through a typed `reply()` (A30). No Go tool is needed (no `oasdiff`). (2) The drift check failed on every change not regenerated. (4) Forged `X-Forwarded-For`, `X-Client-Address` and `X-Real-IP` sent to the front never moved a bucket; two visitors through the front were counted apart; without the key, or with any `Origin`, the API refused and counted nothing; it listened on loopback only. (3) Tickets: renewal after 60 minutes, opaque to the front, sign-out with no API call; 0.3 ms per signed-in page. (5) With the API hanging, a signed-in page waited the whole 7 s timeout, so the front waits 1.5 s for `GET /v1/session` and a page answers within 2 s (A25). The spike rendered such a page as signed out; the design shows the error page instead, as legacy does when its database is down (D-20). The spike also fell back to the TCP peer when `X-Client-Address` was missing; A31 refuses such a request instead, so that a missing address is never silently the front's own. 3 of 3 runs, no retries; 11 rule breaks each turned a test red. Branch head `630c739`; record SPK-04. |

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
- for the API (DR-11): TLS between the front and the API, needed before the API may leave the machine; and, before a second client (staff, committee, referee or scheduled work), the caller's identity: a key per client, which clients may assert a visitor's address, a kind of ticket for a campus sign-on identity, and role checks in the API. Today's key is one full-trust credential for one client; a breaking-change check on the contract against `main` (today the only client is the front in the same repository, whose type check catches a break).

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
| The API runs as one process. | [#417](https://github.com/schraj/rr-c4-app/issues/417) | DR-07 gets a SQL Server store. |
| The operator's "separate API" means a service that later parts, possibly deployed apart, call over HTTP. | [#424](https://github.com/schraj/rr-c4-app/issues/424) | If reuse within the one application is enough: no API process; the rules become a library the pages call in-process (DR-11-a), before the scaffold. |
| "React in front" allows server-rendered React with hydration. | [#418](https://github.com/schraj/rr-c4-app/issues/418) | DR-02 becomes a single-page app calling the API from the browser (DR-11-c), and the forms need script (a regression). |
| The addresses in the address bar are behaviour to keep. | [#419](https://github.com/schraj/rr-c4-app/issues/419) | New paths with redirects (DR-06-b), listed as approved differences. |
| The frame keeps its links to unbuilt features. | [#420](https://github.com/schraj/rr-c4-app/issues/420) | The links go, and each removal is listed as a difference. |

Three legacy bugs found during design are fixed under the defects rule rather than assumed: B-81 ([#416](https://github.com/schraj/rr-c4-app/issues/416), D-18), B-82 ([#421](https://github.com/schraj/rr-c4-app/issues/421), D-21) and B-83 ([#422](https://github.com/schraj/rr-c4-app/issues/422), D-23). The regressions D-15, D-20, D-22 and D-24 are put to the owner through this design review, each with its recommendation in `docs/differences.md`.

## 15. Numbered statements

Each statement names the test or check that fails if it is broken. Tests carry the statement number in their title. **[C]** marks a commitment.

| No. | Statement | Holds | Check that fails if broken |
|---|---|---|---|
| A1 **[C]** | Passwords and security answers are stored only as argon2id hashes made by the `argon2` library, each prefixed with its format version (`v1:`). They are never written to a log or an error. A password is never put in a response. The typed security answer is put back only into the creation form that refused that same post (S-01.01.04 crit. 2), in a response marked `Cache-Control: no-store`. A name that matches no account is verified against a fixed dummy hash with the same cost settings, so the two failures do the same work. | QR-08, B-18, DR-01 | unit `[A1] [QR-08] password and answer hashes are versioned argon2id and verify`; unit `[A1] an unknown name is verified against the dummy hash with the account hashes' cost settings` (a spy on `verify`); integration `[A1] [QR-08] no password or answer in clear in the database, the log or any response`; integration `[A1] a refused creation shows the typed answer with Cache-Control no-store and never a password`; integration `[A1] hashing under load leaves other requests answering` |
| A2 **[C]** | An account, its `create` event and its blank profile are written in one transaction. Any failure leaves none of them. On success all three exist: the account active, one `create` event with its time, and a profile whose fields are empty strings. Signing in and signing out write nothing. | QR-07, QR-10, B-05, DR-01 | integration `[A2] [QR-07] a created account has one create event, a blank profile and is active`; `[A2] [QR-10] a failure after the account insert leaves no rows`; `[A2] [QR-10] a failure after the event insert leaves no rows`; `[A2] [QR-07] signing in and out writes no event` |
| A3 **[C]** | One function, `normaliseEmail`, trims the e-mail (the same white-space set as .NET's `Trim`). Creation, sign-in and the attempt limiter all use it. The stored e-mail keeps its letter case. Lengths are checked in code before any query, counted in UTF-16 units: the e-mail is accepted up to 128 characters after trimming. Uniqueness ignores letter case and is enforced by the database's unique constraint; when two creations race, the loser gets "Your account was not created. Please try again." (legacy's message for a failed insert). | S-01.01.04–05, S-01.01.09–10, S-01.02.08, QR-05, QR-06, B-02, B-03 | unit `[A3] normaliseEmail trims the .NET white-space set`; integration `[A3] creation, sign-in and the limiter treat padded and case-varied spellings of one address as one`; integration `[A3] the migrated database refuses a second address differing only in case`; integration `[A3] [QR-05] two simultaneous creations of one address on separate connections create one account, and the other is told "not created"`; parity `[S-01.01.04] [QR-05] an address that differs only in letter case is refused as already in use`; parity `[S-01.01.09] …` and `[S-01.01.10] …` (pins and new behaviour, see `docs/differences.md`) |
| A4 **[C]** | The header shows the sign-in name exactly as typed: not trimmed, letter case kept, white space kept. HTML character entities in it are shown decoded, as legacy shows them (B-16 kept; observed on legacy, OBS-08). It is rendered as text, never as markup. A typed name of up to 2,000 bytes signs in, counted as the name is written inside the ticket: UTF-8, with each character JSON must escape counted as its escape (a tab 2 bytes, a vertical tab 6). This one limit is counted in bytes, not UTF-16 units, because it bounds a cookie; the sealed cookie of any accepted name stays under 4,096 bytes. A longer typed name is refused: at sign-in with the ordinary failure message, at creation with "not created". On legacy, a name padded past about 950 characters is redirected as if signed in but is not, at sign-in and at creation (B-82, OBS-12, OBS-13; fixed: D-21). A name padded with white space that takes more than two bytes so written (for example U+3000, three bytes; a vertical tab, six) can be refused here below legacy's ceiling of about 950 characters, where legacy signs it in (D-22). | S-01.02.08, S-01.04.02, B-16, B-82 | parity `[S-01.02.08] …` (upper-case name, read without trimming); parity `[S-01.04.02] …` (an entity in the name); unit `[A4] header name decodes entities and renders no markup`; integration `[A4] the longest accepted names, padded with spaces, tabs, vertical tabs or U+3000, sign in at creation, at sign-in and on renewal, each with a Set-Cookie under 4096 bytes`; integration `[A4] a typed name over 2,000 bytes is refused with the ordinary message`; parity `[S-01.02.08] …` and `[S-01.01.10] …` (B-82 pins and new behaviour at sign-in and at creation, see `docs/differences.md`) |
| A5 **[C]** | A return address is followed only if `safeReturnPath` accepts it. The value is resolved against `PUBLIC_BASE_URL` with the path of the page that received the post, as legacy resolves it (OBS-08, OBS-11, OBS-13): from the sign-in page `Default.aspx` gives `/Default.aspx`; from the creation page it gives `/Login/Default.aspx`, a page that exists on neither application, so the visitor, signed in, sees the not-found page, as on legacy. It is accepted only if the result has the origin of `PUBLIC_BASE_URL`, and the raw value contains no backslash or control character. This accepts relative paths, root-relative paths and absolute addresses to this site. The user is sent to the resolved path and query, otherwise to `/Default.aspx`. Every redirect the application sends is relative. The final `Location` is checked to start with exactly one `/`, followed by neither `/` nor `\`. | S-01.02.06, S-01.01.06, QR-16, DR-06 | unit `[A5] safeReturnPath follows same-site, relative and absolute same-origin addresses and refuses off-site, protocol-relative, scheme, backslash and control-character forms` (the cases of OBS-08, OBS-11 and OBS-13, from both pages); unit `[A5] no accepted value yields a Location starting with // or /\`; integration `[A5] sign-in and creation redirect only to single-rooted local paths`; parity `[S-01.02.06] …` (crit. 3) and the return-address specs using `/Error.aspx?reason=…` |
| A6 **[C]** | No code in either process takes a host or an origin from the request: not from the `Host` or `X-Forwarded-Host` header, `req.hostname`, or the origin of `request.url`. (React Router's Express adapter builds `request.url` from `Host`; that is the adapter's own code.) Express's `trust proxy` stays off in both processes. | QR-16 (floor) | lint rule `no-request-host`, on both workspaces (fixture-tested); integration `[A6] [QR-16] with a forged Host or X-Forwarded-Host, sign-in, creation and sign-out still answer 302 to the expected relative address, and no page or data response contains the forged host`; integration `[A6] X-Forwarded-For does not change the client's limiter key` |
| A7 | Session handling lives in two modules. In the API, `auth/ticket` alone seals, opens and renews tickets, and no other module imports `iron-session`. In the front, `server/session-cookie` alone reads, writes or clears the sign-in cookie, and no other module names it; the front never opens a ticket, and its process is given none of the API's secrets. | DR-03, DR-11 | lint `no-restricted-imports` for `iron-session` outside `api/src/auth/ticket.ts` and anywhere in `web/`, and `no-restricted-syntax` for the cookie name outside `web/server/session-cookie.ts` (each fixture-tested). One test helper, `web/test/support/ticket.ts`, is exempt from this rule and from A23, so that tests can present a ticket of a chosen age; production code may not import from `test/` (lint, fixture-tested). Integration `[A7] the front's production build contains no iron-session and no unseal function`; unit `[A7] the front refuses to start with SESSION_SECRET, DB_PASSWORD or MAIL_PASSWORD in its environment` |
| A8 **[C]** | The sign-in cookie holds a ticket that the API seals with `SESSION_SECRET`, which has no default. It is `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` and host-only, also after renewal. A sign-in lasts 120 minutes from its last renewal. A request renews it only after more than 60 minutes. Signing out never renews it: it is the front clearing its cookie, with no call to the API. A tampered or expired cookie, or any value the API cannot open, counts as signed out (`invalid-ticket`), and the front then clears it; so does a cookie the front cannot send as a header value or one over 4,096 bytes. The front never clears the cookie because the API did not answer, or refused its key. The session is read only by the root loader of a rendered page; the sign-out action reads none and calls nothing, so signing out works while the API is down. Changing the secret signs everyone out. Without "Remember me" the cookie has no expiry; with it, the cookie expires with the sign-in. Signing out clears only that browser's cookie. A request that was already in flight when the user signed out, or when a new account replaced the sign-in, can still renew the old cookie, as legacy's sliding ticket can (`Web.config:93`, `MasterPage.master.cs:138-144`); this is kept. It can happen only for a sign-in more than 60 minutes old, because the sign-out, sign-in and creation responses never renew, and static files never renew. A sign-in, creation or sign-out post whose `Origin` is another site, or `null` (as a sandboxed frame sends it), is refused with status 400 and changes nothing; a post with no `Origin` header is accepted (D-23). | QR-01–QR-04, S-01.02.02–03, S-01.03.01 | integration `[A8] [QR-01] …`, `[A8] [QR-02] …`, `[A8] [QR-04] sign-in cookie attributes, before and after renewal`; `[A8] a tampered or expired cookie counts as signed out`; `[A8] the front renews the cookie when the API returns a renewed ticket, with the same attributes` (the test seals a ticket issued 61 minutes ago through `web/test/support/ticket.ts`); `[A8] the cookie is kept while the API does not answer`; `[A8] a cookie of arbitrary bytes, empty or 5 KB counts as signed out and is cleared`; `[A8] with the front and the API holding different keys, a valid sign-in cookie gives the error page, is not cleared, and works again once the keys match`; `[A8] sign-out with the API stopped clears the cookie and redirects, and the API receives no request`; `[A8] a new secret signs everyone out`; `[A8] the API refuses to start without SESSION_SECRET or with the example value`; `[A8] a form post from another origin or with Origin null is refused and changes nothing`; `[A8] a form post with no Origin header is accepted`; parity `[S-01.03.01] [QR-03] …` |
| A9 **[C]** | Sign-in and creation attempts go through the limiter inside the API's handlers for `POST /v1/sessions` and `POST /v1/accounts`, not through path-matched middleware. Each form's action makes exactly one of these calls, so every way of posting the form is counted (the page address and its `.data` address, for both forms), and so is a direct call to the API.<br><br>The sign-in buckets are DR-07's:<br>- per account and client: 10 in 15 minutes;<br>- per account: 50 in 15 minutes;<br>- per client: 100 in 15 minutes.<br><br>Each refusal lasts 15 minutes. The order of checks is: request validation (A17, in the front), the required fields (in the front, and again in the API's domain, A32), then the client bucket. Only then is the name looked up; the account buckets are keyed by the account id when the name matches an account, and by the upper-cased normalised name otherwise. A point is taken from each bucket before the password is checked. If any bucket refuses, the points already taken for this attempt are given back, and the password is not checked. A successful sign-in gives back the points of that attempt. An attempt that fails because the database cannot be reached keeps its points.<br><br>Creation takes one point per attempt from a per-client bucket of 20 an hour, and never gives it back; it is taken after request validation and the required fields, before the password rule (A26), and a refusal lasts until the hour's window ends. The client is the address of A31. Client addresses are grouped by IPv6 /64, and `X-Forwarded-For` is ignored by both processes.<br><br>A refusal re-renders the form with "Too many attempts. Please try again later." and status 429. The numbers are written once, as constants in `api/src/limits/policy.ts` (not configuration), and the tests run at those numbers. | QR-12, QR-13 (floor), DR-07 | integration `[A9] [QR-12] 50 parallel wrong sign-ins let at most the per-account-and-client limit reach the password check`; `[A9] [QR-12] each sign-in bucket blocks at its number, gives points back on success and expires`; `[A9] [QR-12] case variants of an unknown name share one bucket`; `[A9] [QR-12] clients in one IPv6 /64 share one bucket`; `[A9] [QR-13] creation limit per client expires`; `[A9] [QR-12] [QR-13] posts to the .data addresses of both forms are counted with the page posts`; `[A9] [QR-12] direct calls to the API with the key are counted in the same buckets as the pages' posts`; `[A9] [QR-13] page, .data and direct API creations share one client budget, and a second visitor keeps its own`; e2e (new) `[S-01.02.05] [QR-12] repeated failed sign-ins are refused for a while @new-only`; e2e (new) `[QR-13] repeated account creations from one client are refused for a while @new-only` |
| A10 **[C]** | Every response carries the security headers set by `helmet`, with the values of section 7: the CSP, `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`. This covers the front's pages, redirects, errors, 404s, `.data` responses, `/health` and static files. The API's responses carry `helmet`'s headers too, with the CSP `default-src 'none'; frame-ancestors 'none'`, set before any check so that every refusal carries them. The nonce is new on every response, and every script in a page carries that response's nonce. The CSP allows no inline script without the nonce, and no third-party host. | QR-18 (floor) | integration `[A10] [QR-18] every kind of response carries the security headers with their values`; integration `[A10] [QR-18] every API answer (200, 201, 400, 401, 403, 404, 409, 413, 422, 429, 500 and health 503) carries the security headers with their values`; integration `[A10] [QR-18] a production page's scripts carry the response's nonce, and two responses have different nonces`; e2e (new) `[A10] [QR-18] pages load with no CSP violation @new-only`; e2e (new) `[A10] [QR-18] a script without the nonce is blocked @new-only` (a negative control) |
| A11 **[C]** | An unexpected error shows the user only the error page (`S-01.07.01` texts, "Unknown Error"), with status 500. It is logged once, by the process where it happened, with time, method, path (without its query string), error class, and a message and stack from which values are removed. Database messages are replaced by their error number, because error 2628 echoes the value. No form value, request or response body, ticket, key or e-mail address is logged by either process, on standard output or standard error. Each process logs a failure once: an unexpected error in the API gives one API record; a page request that ends in the error page gives one front record with the page path and, when an API answer caused it, the answer's code, status and request id, which the API's record also carries (section 4). When a page needs the API and gets no answer (other than a sign-in or creation, A25), the error page is shown with status 500. A request-validation refusal and a not-found are not logged. No error e-mail is sent. Tests run against the production build, never a development server. | QR-09, B-06, S-01.07.02 | integration `[A11] [QR-09] an unexpected error is logged once with path and time, and the response shows no internals`; integration `[A11] [QR-09] values in a failing database message reach neither the log, standard error nor the response` (synthetic marker values); integration `[A11] a request-validation refusal and a 404 are not logged`; integration `[A11] [QR-09] an unexpected API error behind a page gives one API record and one front record with the page path, joined by the request id, and neither holds a body, key or ticket`; integration `[A11] a signed-in page with the API down shows the error page`; parity `[S-01.07.03] …` (B-06 pin and new behaviour) |
| A12 **[C]** | Test-only routes are mounted only in the API, only when `TEST_ROUTES_ENABLED` is exactly `true`, and need the service key like every API route (the order of section 6: an `Origin` gives 403, a missing key 401). With the key and the setting off, every method on `/__test/…` gets the same 404 as an unknown API path, and nothing changes; on the front, `/__test/…` is an unknown path (not-found page, 404). The setting is assigned only in the CI workflow's test jobs and in the local test scripts. | QR-15 (floor), DR-09 | integration `[A12] [QR-15] with the setting unset, false or malformed, posts to both test routes get 404 and change no account or counter`; integration `[A12] [QR-15] the front answers /__test/ paths with the not-found page`; integration `[A12] [QR-15] with the setting true, posts without the key or with an Origin change no account or counter`; integration `[A12] with the setting true, both test routes work`; check `test-routes-setting` (CI step: finds every assignment of the setting and fails on one outside the allowed files; tested on a fixture that assigns it elsewhere) |
| A13 **[C]** | The API runs as one Node process: no cluster, no second instance sharing a database. (The front holds no state; it too is started once, but nothing depends on that.) | DR-07, DR-11 | integration `[A13] the API refuses to start as a cluster worker`; check `single-process` (`lint`: fails if `cluster`, `pm2`, or a replica count appears in the repository outside its allowlist, `api/src/index.ts` and `docs/`; fixture-tested with a use outside the allowlist). What no check can see, two copies started by hand, is audited at stage 9 by reading the start scripts, the workflows and the README. |
| A14 **[C]** | The mail connection is built only by the API's `mail/transport` from configuration. TLS is required unless `MAIL_REQUIRE_TLS=false`, and even then STARTTLS is used whenever the relay offers it. Credentials are never sent without TLS: with credentials set, `MAIL_REQUIRE_TLS=false` is refused at start, and so is only one of the pair. The relay's certificate is verified, and authentication is forced when credentials are set. Connection and greeting timeouts are 3 s. Its tests build the connection through `mail/transport` from configuration values, never by hand, and observe TLS and AUTH at the receiving server. | QR-19 (floor), DR-10 | integration `[A14] [QR-19] the relay sees TLS, then AUTH`; `[A14] [QR-19] with TLS not required, a relay offering STARTTLS is still used over TLS`; `[A14] [QR-19] refuses a relay without STARTTLS while TLS is required`; `[A14] [QR-19] refuses an untrusted certificate`; `[A14] [QR-19] refuses a relay that hides AUTH when credentials are set`; unit `[A14] the start is refused with credentials and TLS off, or with half a credential pair` |
| A15 **[C]** | The front's `/health` answers 200 only when the API's `/v1/health` does, which needs the database to answer `SELECT 1` and the mail connection to verify; otherwise 503, naming the failing dependency (`api` when the API does not answer). The database is checked on every call. The mail check is cached for 15 s after a success. After a failure it is tried again at most once a minute, with one attempt in flight at a time, so polls never drive repeated logins to the relay. The API's answer is bounded at 4 s (its database check and mail check each have 3 s); the front waits 4.5 s for it and answers within 5 s; a dependency that has not answered by then counts as failing, and its connection is closed. Each process starts and answers its health route while any dependency is down, and recovers when they return. Health is outside the attempt limits. | QR-11 (floor), DR-10 | integration, each on one running process with the clock moved: `[A15] [QR-11] health is unhealthy without database, and healthy again on the next call after it returns`; `[A15] [QR-11] health is unhealthy without mail relay, and healthy again within a minute after it returns`; `[A15] [QR-11] health is healthy with both`; `[A15] [QR-11] health is unhealthy naming api while the API is down, and healthy again after it returns`; `[A15] a relay that greets and then stalls gives 503 from the API within 4 s and from the front within 5 s, naming mail`; `[A15] a database that accepts and stalls gives 503 within the same bounds, naming database`; `[A15] [QR-11] with the API hanging, the front's health answers 503 naming api within 5 s`; `[A15] 50 parallel polls with the relay down make one mail attempt` |
| A16 **[C]** | The reference-data script (`db:seed`) creates no account. | QR-17 (floor) | integration `[A16] [QR-17] on a freshly migrated empty database, the seed script creates no account, run once or twice`; at stage 9.3 a demo-account insert added to the seed is shown to fail it |
| A17 **[C]** | Legacy's request-validation refusal is kept, on the page routes only, after the sign-in guard, as legacy's order is. A query value or form field that contains `<` followed by an ASCII letter, `!`, `/` or `?`, or that contains `&#`, gives the error page with status 500 before the action runs. Nothing is stored, nothing is counted by the limiter, and nothing is logged. Static files, `/health` and unknown paths are not checked. | S-01.07.03, DR-05 | unit `[A17] request-validation rule matches ASP.NET's dangerous-string rule` (with neighbouring accepted inputs); integration `[A17] a refused query value or form field on sign-in and creation stores nothing, counts nothing and logs nothing`; integration `[A17] a signed-out request to an applicant page with markup in its query is sent to sign-in`; parity `[S-01.07.03] …` |
| A18 | The schema changes only through migrations under `api/src/db/migrations/`. An applied migration is never edited, renamed or deleted. The migrated schema matches the expected schema: columns, types, lengths, nullability, collation and keys. The hand-written table types list the same columns. Migrations run with their own connection settings: a long request timeout, which the application's pool does not have. | DR-04 | integration `[A18] the migrated schema matches schema.expected.json` (read from the database's catalogue); unit `[A18] the table types list the columns of schema.expected.json`; integration `[A18] migrations run from empty with the CLI's own configuration, and a second run changes nothing`; check `migrations-append-only` (CI step: on a pull request, no file under the migrations folder that exists on `main` has changed, moved or gone; fixture-tested) |
| A19 | The application's own code gets the current time only from the injected clock: `Date.now()` and `new Date()` appear only in the API's clock module (the front needs no current time: a cookie's expiry is the `expiresAt` the API sends), and no query uses the database's clock. Libraries that keep their own time (iron-session's expiry, the limiter's windows) are moved in tests by Vitest's fake timers, together with the injected clock. | DR-04 | lint `no-restricted-syntax` for `Date.now` / `new Date()` outside the clock module, and for `GETDATE`, `SYSUTCDATETIME` and `CURRENT_TIMESTAMP` in SQL strings (fixture-tested) |
| A20 **[C]** | No secret that protects anything is committed. Configuration examples (`api/.env.example`, `web/.env.example`) carry placeholders, which both processes refuse at start. CI's test containers use throwaway values that protect nothing, written in the workflow, and the session secret and the service key are generated in each job. | floor (no unsafe default) | CI step `secret-scan` (gitleaks) on every pull request; unit `[A20] the example configuration's values are refused at start, by the API and by the front` |
| A21 **[C]** | The sign-in and creation forms work without client script, as a full-page POST. With script, each runs legacy's browser-side checks without posting, before and after hydration (section 9). The server repeats exactly legacy's server-side checks (section 9), so a post without script gets legacy's no-script result. Neither form carries the HTML `required` or `maxlength` attribute (`noValidate`). After a server-side refusal the form comes back with the e-mail, user name, question and answer as typed, the password fields emptied, and "Remember me" keeping its state. A password never appears in a response, in its HTML or in its hydration data. The postback links (Sign In, Create Account, Logout, and the home images) do nothing without script, as on legacy. | S-01.01.01, S-01.01.04, S-01.02.01, S-01.02.04, S-01.03.01, S-01.04.01, S-01.04.03 | parity `[S-01.01.01] …` and `[S-01.02.01] …` ("*", no request made, password kept: the fixture counts requests); parity `[S-01.02.04] …` (what is kept after a failure); parity `[A21] sign-in and account creation work with script turned off`; parity `[A21] without script, creation with an empty confirmation creates the account`; parity `[A21] without script, the postback links do nothing`; integration `[A21] a direct post with an empty field is refused by the server`; integration `[A21] no response carries a typed password` |
| A22 **[C]** | The only access levels are signed out and applicant. Signed out, every `/Applicant/…` path, in any letter case and whether or not the page exists, sends the visitor to sign in, with the path and query as the return address, as legacy's folder rule does (`Applicant/Web.config`). Signed in, an applicant page of the site map gives the "not available" page, and any other applicant path the not-found page. Links to unbuilt features come from one site map. Each leads to the "Not available in this version" page (status 404, with a title of its own). Unknown paths outside the applicant area give the not-found page (404). | DR-08, S-01.04.01, S-01.02.06, S-01.03.01 | integration `[A22] signed out, any applicant path in any case leads to sign-in with path and query kept`; integration `[A22] signed in, a site-map applicant page shows the not-available page and an unknown applicant path the not-found page`; integration `[A22] each unbuilt destination shows the not-available title and 404, and an unknown path shows the not-found title` (the destinations and titles are listed in the test itself, not read from the site map); parity `[S-01.04.01] …`, `[S-01.02.06] …` |
| A23 | Only the modules under `api/src/db/` use Kysely and the database connection. The API's handlers (`api/src/http/`) import domain modules, never `db/`, also not through a re-export. The front imports nothing from `api/`. | DR-04, DR-11 | lint `no-restricted-imports` for `kysely` and `tedious` outside `api/src/db/`, for `db/` from `api/src/http/`, and for any `api/` path from `web/` (fixture-tested, including a handler that imports a repository) |
| A24 | Parity specs talk only to drivers. Drivers navigate, fill and read. They never assert, retry, intercept requests or read a test route, and they never return a fixed value in place of a reading. `given…` setup actions return nothing to assert on, and their failures start with `setup:`. There are no retries on either target, and one worker. The host block fails a test on a response from, or a navigation to, a foreign host (section 9). | parity contract, run brief | spec lint (`e2e/lint`, with a fixture per rule): `retries: 0` and `workers: 1` in the Playwright config, no `page.route` or `context.route` in drivers, no `/__test/` outside `given…` actions, `NEW_API_URL` and `API_CLIENT_KEY` read only in `e2e/drivers/setup-new.ts`, and naming; the host-block control test; what the lint cannot see is audited at stage 9.3 by breaking each reader once (section 9) |
| A25 **[C]** | The data layer tells three database outcomes apart: not found (no row), duplicate (`RequestError` 2627 or 2601; at creation the insert's duplicate means another creation won a race, so it gives `not-created`, A3, while the check before the insert gives `duplicate`), and unavailable (`ConnectionError`, a request timeout, the pool's `TimeoutError`, or the request's deadline). The pool fails fast: `propagateCreateError` on, acquire timeout 3 s, connect timeout 3 s, request timeout 3 s. Each API request also has one deadline, 5 s from its arrival, passed to every query and to the transaction: a request past its deadline gets `unavailable`, and a creation never starts its commit after it, so it either commits before the deadline or stores nothing. The front waits 6 s for sign-in and creation, so they answer within 7 s, and treats no answer, or no connection, as `unavailable`; it waits 1.5 s for `GET /v1/session`, so a page answers within 2 s. A database error message is never logged raw (A11). When the database or the API cannot be reached, sign-in shows the ordinary failure message ("Your login attempt was not successful. Please try again."). At creation, any failure of the creation transaction shows "Your account was not created. Please try again.", whether the database or the API is unreachable or an insert is refused (legacy's provider maps every failed insert to it). Nobody is signed in and nothing is stored, except in the case D-24 lists: the API commits and its answer is lost. A visitor already signed in keeps the frame and the header while the database is down, since reading a ticket needs no database (D-20); while the API is down or does not answer within 1.5 s, such a visitor sees the error page (A11) and keeps the cookie (D-24). | QR-10, S-01.02.04, S-01.01.08 | integration `[A25] [QR-10] database refused, pool exhausted, or query hanging: sign-in and creation answer within 7 s through the front with their ordinary messages and change nothing`; integration `[A25] [QR-10] API stopped or hanging: sign-in and creation answer within 7 s with their ordinary messages`; integration `[A25] a database answering each query slowly: creation through the front answers within 7 s, and the account exists exactly when the page says it was created`; integration `[A25] a slow pool acquisition followed by a slow query hits the API's deadline, which rolls the creation back`; integration `[A25] a refused insert that is not a duplicate shows "not created"`; integration `[A25] a signed-in visitor keeps the frame while the database is down`; integration `[A25] with the API hanging, a signed-in page shows the error page within 2 s and keeps the cookie`; unit `[A25] each front timeout is at least 0.5 s below the bound it serves, and the forms' timeout is 1 s above the API's request deadline` |
| A26 **[C]** | The field limits and their order are legacy's. At creation, the password rule is checked first, on the password after trimming (legacy trims it, `CAESDOMembershipProvider.cs:263`): 8 or more characters, at least one that is not a letter or digit, with letters and digits as .NET's `char.IsLetterOrDigit` classes them (any script; `:279-285`). Then the lengths: e-mail up to 128, question up to 255, answer up to 128, after trimming; then the typed e-mail, before trimming, up to 2,000 bytes counted as A4 counts them. Anything longer gets "Your account was not created. Please try again." Only then is the address checked for a duplicate ("already in use"). The password has no upper limit at creation (S-01.01.02). At sign-in, a name longer than 255 after trimming fails as a wrong password does. Unlike legacy, a password of any length that creation accepted can be used to sign in (B-81 fixed, D-18). All lengths are counted in UTF-16 units, as legacy counts them, except the typed-name ceiling of A4, which is counted in bytes as the name is written inside the ticket, because it bounds the size of a cookie. A request body larger than legacy's limit (11,000 KB, `Web.config` `maxRequestLength`) gets the error page; the front enforces that limit on the request it receives, and the API accepts JSON bodies up to 66,000 KB, six times as much, since re-encoding a form as JSON at most sextuples it (a control character becomes `\u0001`); a body over that gets 413 `too-large` (section 4). | QR-06, S-01.01.02, S-01.01.09, S-01.02.04, B-81 | unit `[A26] [QR-06] field limits at creation and sign-in, on both sides of each boundary`; unit `[A26] the password rule: a non-Latin letter, an inner space, 7 and 8 characters`; integration `[A26] a 100,000-character password creates an account and signs in through both pages`; integration `[A26] sign-in and creation posts just below, at and just above 11,000 KB, including fields of control characters, get the same outcome as legacy's limit gives`; parity `[S-01.01.09] …`; parity `[A26] a short password with a duplicate address gets the password message`; parity `[S-01.02.04] …` (B-81 pin and new behaviour, see `docs/differences.md`) |
| A27 **[C]** | An account is stored with `is_active` set, and sign-in does not read it, so an inactive account still signs in, as on legacy (S-01.02.08), pending Q-01. | S-01.02.08 | integration `[A2] [QR-07] a created account … is active` (the flag on creation); integration `[A27] [S-01.02.08] an account made inactive in the database still signs in through the sign-in page` (new side only, D-16) |
| A28 **[C]** | The password is trimmed (the white-space set of A3) before it is hashed at creation and before it is verified at sign-in, as legacy's provider trims it (`CAESDOMembershipProvider.cs:263` at creation, `:445-452` at sign-in), so spaces around a password make no difference. "Confirm Password" is compared with the password as typed, before trimming (S-01.01.03). | S-01.01.02, S-01.01.03, S-01.01.10, S-01.02.08 | integration `[A28] spaces around the password are ignored at creation and at sign-in`; unit `[A28] the confirmation is compared before trimming`; parity `[S-01.01.10] …` (crit. 3, spaces around the password) |
| A29 **[C]** | No browser request can run an API operation. The API listens only on `127.0.0.1`; the front refuses at start an `API_URL` whose host is not a loopback address, and follows no redirect from the API. Requests are checked in this order, after the security headers are set (A10): any `Origin` header gets 403 `forbidden-origin`; a missing `X-Api-Key`, or one not equal to `API_CLIENT_KEY` (compared in constant time), gets 401 `unauthenticated`; both change nothing. No CORS header is ever sent. The front has no route that forwards a request to the API, and no page, script, asset or link holds the API's address or key. | DR-11 | integration `[A29] a request without the key or with a wrong key is refused and changes nothing`; integration `[A29] a request with an Origin header is refused and changes nothing, even with the key`; integration `[A29] no API answer, including a preflight, carries a CORS header`; integration `[A29] the API listens on 127.0.0.1 only`; unit `[A29] the front refuses an API_URL off the machine`; integration `[A29] the front follows no redirect from the API`; integration `[A29] no front response or built asset contains the API's address, a sentinel key, or a real issued or renewed ticket outside Set-Cookie`; integration `[A29] the front's routes are exactly the page routes of the site map, /health and the static files` (a route inventory); the client module's `.server` name, which makes React Router's build fail if it reaches the browser bundle |
| A30 | The front calls the API only through `web/server/api.server.ts`, which uses `openapi-fetch` with the types generated from the committed contract. No other module imports `openapi-fetch` or the generated types, or calls `fetch`. Each API operation is declared once, in `api/src/http/`, and that declaration registers both its Express route and its contract entry, with every status and outcome code it may answer. Every answer, success or refusal, including the refusals of section 6's checks, is sent through `reply.ts`, typed by the operation's declaration; no code calls `res.json` or `res.send` elsewhere. `messages.ts` covers every outcome code of the contract (a missing one is a type error). The committed contract and types equal those regenerated. Every call carries the key, the request id, the client address where A31 needs it, and its timeout (A25). | DR-11 | lint `no-restricted-imports` and `no-restricted-syntax` (`fetch`) outside `web/server/api.server.ts`, and `no-restricted-syntax` for `res.json` and `res.send` outside `api/src/http/reply.ts` (fixture-tested); check `openapi-contract`: `api` regenerates `openapi.json` and `tools/contract` regenerates `api-schema.d.ts`, each failing when the committed file differs (fixture-tested: SPK-04's renamed field, and a renamed outcome code); integration `[A30] every operation of the contract answers on the built API, and no route answers that the contract lacks`; type check of `web/` |
| A31 **[C]** | The API takes the client's address only from `X-Client-Address`, on a request that carries the valid key; `POST /v1/sessions` and `POST /v1/accounts` without it, or with a malformed one, get 400 `bad-request` and count nothing. It never reads `X-Forwarded-For`. The front sets `X-Client-Address` to its socket's peer address (`req.socket.remoteAddress`, `trust proxy` off), never to a header the browser sent. One function groups addresses: an IPv4-mapped IPv6 address (`::ffff:a.b.c.d`) is unmapped to its IPv4 address, each IPv4 address is its own group, and native IPv6 is grouped by /64. | DR-07, DR-11, QR-12, QR-13 | integration `[A31] [QR-12] two visitors' failed sign-ins through the front count in separate client buckets`; integration `[A31] [QR-13] two visitors' creations through the front count in separate client buckets`; integration `[A31] [QR-12] a forged X-Forwarded-For or X-Client-Address sent to the front does not change the client bucket`; integration `[A31] on both limited endpoints, a missing or malformed X-Client-Address is refused and counts nothing`; integration `[A31] IPv4 clients of a front listening on :: fall in separate buckets`; unit `[A31] mapped and native forms of one IPv4 address group together, and IPv6 groups by /64` |
| A32 **[C]** | Every rule that decides whether an account is created or a sign-in succeeds is applied by the API (`api/src/accounts/`), so any client of the API gets the outcome the pages give: blank fields (A3's trim set, answering `required`), lengths and order (A26), the trim (A3, A28), duplicates, the limits (A9). The front keeps only page behaviour: request validation (A17), the required-field "*" and the confirmation check, which legacy runs before its rules. So that every account the API creates can sign in through the pages, the API refuses at creation (`not-created`) an e-mail or password that legacy's request-validation rule would refuse on the sign-in page, checked after the blank check and the client bucket and before the password rule (A26), so a short markup-like password gets `not-created`; through the pages such a value never reaches it, because the creation page refuses it first (A17). | DR-11, A17, A26 | unit `[A32] the API's blank check uses A3's trim set, and a field of a character JavaScript trims but .NET does not is not blank`; integration `[A32] a direct creation with markup-like text in the e-mail or password is refused and stores nothing`; integration `[A32] every value accepted by a direct creation signs in through the sign-in page` (the neighbouring accepted inputs of A17's test); integration `[A32] a direct call with a blank field answers required and counts as the page's "*" does` |

**Quality requirements to statements.**

| QR | Statements |
|---|---|
| QR-01, QR-02 | A8; parity `[S-01.02.03] [QR-01] …` and `[S-01.02.03] [QR-02] …` |
| QR-03 | A8 |
| QR-04 | A8 |
| QR-05 | A3 |
| QR-06 | A3, A26, A32 |
| QR-07 | A2 |
| QR-08 | A1 |
| QR-09 | A11 |
| QR-10 | A2, A25 |
| QR-11 | A15 |
| QR-12 | A9, A31 |
| QR-13 | A9, A31 |
| QR-14 | not built |
| QR-15 | A12 |
| QR-16 | A5, A6 |
| QR-17 | A16 |
| QR-18 | A10 |
| QR-19 | A14 |
| QR-20 | no statement. The parity specs find every field by its visible label text and check that the label is tied to its field (`for`/`id`), so a missing or detached label fails them. Parity `[S-01.02.02] [QR-20] sign in with the keyboard alone` and `[S-01.01.06] [QR-20] create an account with the keyboard alone` move with Tab and submit with Enter; error texts are read as visible text. At stage 9.3, removing a label and breaking Enter submission are each shown to fail them. |

## Change log

- Created with the design pull request.
- Revised in the same pull request after the consistency review and the two attacks; each change is listed against its finding in `docs/design-attack.md`.
- Approved by the operator on 2026-12-04 at `86f92c5`.
- After the approval, at his request in the same review round, revised for a separate API (DR-11), in commits `ec7ec8d`, `b5a6860` and the one after it, which also answer the third consistency review (record REV-08) and the second round of the two attacks (`docs/design-attack.md`, round 2). Every change is an entry in `docs/design-changes.md`; the revision awaits his review.

# System design: applicant accounts slice

True at: requirements as published in this repository's issues (with the changes in `rr-c4-notes` record REV-02), quality requirements `docs/quality-requirements.md`, legacy commit `31ee882`. Status: proposed, for the operator's design review.

This document says how the new application is built: a rewrite in TypeScript (React in front, Node behind, SQL Server) of one slice of the legacy Recruitments application. The slice is **an applicant creating an account, signing in (including a wrong password and "Remember me") and signing out**, with the foundation those need. Read `docs/domain-briefing.md` first; each decision record names the sections that matter to it.

How to read it:

- **Commitments** are marked **[C]**. They protect something for a user or the owner: access, data, secrets, availability, or behaviour a user sees. The operator approves these.
- Everything else is the builder's choice, recorded so that a newcomer can follow it.
- Numbered statements (`A1`, `A2`, …) are the rules the build must keep; each names the test or check that fails if it is broken. They are collected in section 15.
- Decisions that would be costly to reverse have a record each in `docs/decisions/`.

## Commitments at a glance

These are the statements and decisions the operator approves. Section 15 gives each one with its test.

- **Data:**
  - Passwords and security answers are only ever stored as slow hashes (A1, DR-01).
  - Creating an account is all-or-nothing (A2).
  - An e-mail is never cut short, and it is unique without regard to letter case (A3).
- **Access:**
  - Return addresses lead only within the site (A5).
  - The sign-in cookie is sealed, script-proof and limited to 120 minutes as legacy's is, and signing out ends only that browser (A8, DR-03).
  - Test-only routes are off unless switched on (A12, DR-09).
- **Secrets:** none in the repository, and the session secret has no default (A8, A20).
- **Availability and the floor:**
  - Attempt limits that cannot be bypassed by another way of posting (A9, DR-07).
  - Security headers everywhere (A10).
  - No link or redirect is built from `Host` (A6).
  - Mail over TLS with the certificate checked (A14, DR-10).
  - `/health` reports the database and the relay (A15).
  - The reference data holds no accounts (A16).
- **Behaviour a user sees:**
  - Legacy's addresses, texts and frame (DR-06, DR-08).
  - Forms that work as legacy's do, with or without script (A21, DR-02).
  - The name shown as typed (A4).
  - Legacy's refusal of markup-like input (A17).
  - Errors that show no internals (A11).
  - Legacy's messages when the database is down (A25).
  - Legacy's field limits, with a password accepted at creation always usable at sign-in (A26).
  - Only the fixes DR-05 lists. Every difference, including the one regression proposed (D-15, third-party scripts), is listed in `docs/differences.md`.

## 1. Context and constraints

**What exists.** Legacy is an ASP.NET WebForms application (.NET Framework 4.0, NHibernate, SQL Server) at commit `31ee882` of `schraj/recruitments-legacy`. Applicants create their own account (an e-mail and a password) and sign in on legacy's own sign-in page. Staff sign in through the campus sign-on (CAS). The slice touches only the applicant side: briefing section 1.1, walkthrough 1, steps 1–9.

**Fixed by the operator.** These are not decisions:

- TypeScript at both ends, React in front, Node behind, SQL Server.
- No organizational standards are given.
- Nothing is deployed. CI runs on GitHub-hosted runners: legacy runs on `windows-2022` through `schraj/recruitments-legacy-env@v2`, and the new application runs on Linux with SQL Server and a mail catcher as service containers.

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
| F-01.01 Create an applicant account | S-01.01.01 – S-01.01.11 | built. S-01.01.08 criterion 3 (creation needs the staff permission database) is not reproduced, because there is no staff database in the slice (D-17). |
| F-01.02 Sign in with e-mail and password | S-01.02.01 – S-01.02.08 | built. In S-01.02.07, the staff link leads to "not available" (DR-08). |
| F-01.03 Sign out | S-01.03.01 | built |
| F-01.04 Header, menu, home page and page frame | S-01.04.01 – S-01.04.04 | built, with links to unbuilt features leading to "not available" (DR-08) |
| F-01.04 | S-01.04.05 (pages load third-party scripts) | **not built**: dropped, a proposed regression pending Q-03 (#5) (D-15) |
| F-01.04 | S-01.04.06 (applicant named like a staff login) | **not built**: there are no staff roles in the slice (DR-05, question #2 / Q-02 #4) |
| F-01.07 Error page and unhandled errors | S-01.07.01 – S-01.07.03 | built |
| F-01.05, F-01.06 Password reset and change | all | **not built** (section 13) |

Quality requirements QR-01 to QR-20 all apply. QR-14 (limits on password reset and change) is not built, because its features are not built. Section 15 maps each requirement to the statements and tests that hold it, and `docs/trace.md` will be generated from the tests.

## 3. Decisions

Ranked by cost of reversal and by how unsure the choice was. Each record holds the decision, a summary, the briefing sections to read first, and as appendices the three alternatives (each written separately) and the attack on them.

| Rank | Record | Decision | Commitment |
|---|---|---|---|
| 1 | [DR-01](decisions/DR-01-account-store.md) | Own account, event and profile tables. E-mail trimmed, case kept, `nvarchar(128)`, unique without regard to case. argon2id hashes for the password and the security answer. One transaction per creation. | [C] |
| 2 | [DR-02](decisions/DR-02-application-shape.md) | Express 5 serving React Router 8 in framework mode: pages rendered on the server and hydrated in the browser; every form a full-page post (`reloadDocument`) to a server action that checks the input again. | [C] (forms work as legacy's do) |
| 3 | [DR-03](decisions/DR-03-sign-in-session.md) | Sealed cookie (`iron-session`), with no server store. 120 minutes, renewed only after 60, never on sign-out. "Remember me" gives a persistent cookie. | [C] |
| 4 | [DR-04](decisions/DR-04-data-access.md) | Kysely on `tedious`. TypeScript migrations run by `kysely-ctl`. Time comes from an injected clock. | — |
| 5 | [DR-05](decisions/DR-05-legacy-defects.md) | Fix B-02, B-03 and B-06 as `legacy-bug`, and B-05 and B-18 as `unobservable-fix`. Keep every other observable behaviour. | [C] |
| 6 | [DR-06](decisions/DR-06-addresses.md) | Legacy's paths and `ReturnUrl`. One server-side return-address check by origin. Every redirect is relative. | [C] |
| 7 | [DR-07](decisions/DR-07-attempt-limits.md) | `rate-limiter-flexible`, in memory, with one process. Count before the password check; per account on the account id. | [C] |
| 8 | [DR-08](decisions/DR-08-page-frame.md) | Legacy's frame. Unbuilt links lead to one "not available" page (404). `/Applicant/…` is guarded. | [C] (the frame a user sees) |
| 9 | [DR-09](decisions/DR-09-test-setup.md) | Test-only routes `/__test/…` behind `TEST_ROUTES_ENABLED` (off by default). Counters are cleared before every test. | [C] (off by default) |
| 10 | [DR-10](decisions/DR-10-mail-and-health.md) | Nodemailer with TLS required, the certificate checked and `forceAuth`. `/health` checks the database and the relay. The application starts while they are down. | [C] |

## 4. Parts and boundaries

One Node process (A13) serves everything. There is one npm workspace for the application, `web/`, and one for the parity suite, `e2e/`.

```mermaid
flowchart LR
  B[Browser] -->|HTTP| X[Express: headers, static files, /health, /__test when enabled]
  X --> RR[React Router request handler]
  RR --> R[Route modules: pages, loaders, actions]
  R --> D[Domain: accounts, auth/session, limits, validation]
  D --> DB[(SQL Server via Kysely)]
  X --> H[health] --> DB
  H --> M[mail/transport] --> SMTP[(Mail relay)]
```

```
web/
  app/                    React Router: root.tsx (frame), routes/*.tsx (pages and their actions), components/, site-map.ts
  server/
    index.ts              starts Express; app.ts builds it (headers, static, health, test routes, React Router handler)
    config.ts             reads and validates every setting once
    clock.ts, logger.ts
    accounts/             createAccount, verifySignIn, normaliseEmail, the password and field rules
    auth/session.ts       signIn, signOut, currentUser: the only user of iron-session (A7)
    limits/               attempt limiter (rate-limiter-flexible)
    validation/           legacy's request-validation rule (A17)
    mail/transport.ts     the only place a Nodemailer transport is built (A14)
    health/               /health (A15)
    testing/routes.ts     /__test/* (mounted only when enabled, A12)
    db/                   Kysely instance, table types, repositories, migrations/, seed.ts (A18, A23, A25)
  test/unit/, test/integration/
e2e/                      parity suite: specs/accounts.spec.ts, drivers/{driver,legacy,new}.ts, fixtures.ts, lint/, parity-exceptions.yaml
```

**Boundaries.**

- **Route modules** handle HTTP and pages. Each action reads the form, calls one domain function and returns the result or a redirect. Actions hold no rules of their own.
- **Domain modules** hold the rules: lengths, password rules, the trim, the limits and the session. They are plain TypeScript with no React, and they take the clock and the database as parameters, so unit tests can call them directly.
- **Only `server/db/`** talks to the database (A23).
- **Only `auth/session.ts`** touches the sign-in cookie (A7).
- **Only `mail/transport.ts`** builds a mail connection (A14).
- **Server-only code stays out of the browser bundle.** Route modules import `server/` only from their loaders and actions, which React Router's build removes from the browser bundle.
- **The nonce, the client address and the signed-in user** reach route modules through React Router's load context, set by the Express handler.

**Errors.** A domain function returns a result for the outcomes a user can see: refused, with the message, or succeeded. It throws only on the unexpected. The React Router error boundary and Express's last error handler both show the error page and log (A11). The one exception is a database that cannot be reached at sign-in or creation: it is an expected outcome with legacy's ordinary message (A25).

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
- **Migrations** live in ``web/server/db/migrations/``. An applied migration is never edited (A18).

## 6. Interfaces

**Pages and form posts.** All are at legacy's addresses (DR-06). Path matching ignores letter case.

| Address | GET | POST | Story |
|---|---|---|---|
| `/` and `/Default.aspx` | home page | — | S-01.04.03 |
| `/login.aspx?ReturnUrl=…` | sign-in form | sign in: success → 302 to the return path or `/Default.aspx`; failure → the form again (200) with the message; over the attempt limit → the form again with the limit message (429) | S-01.02.* |
| `/Login/CreateUser.aspx?ReturnURL=…` | creation form | create: success → signed in (not remembered), 302 to the return path or `/Default.aspx`; refusal → the form again | S-01.01.* |
| sign-out (the "Logout" menu item) | — | sign out, then 302 to `/Default.aspx` | S-01.03.01 |
| `/Error.aspx?reason=…` | error page "An Error Has Occured Of Type: …" | — | S-01.07.01 |
| `/Applicant/…` (any) | not signed in: 302 to `/login.aspx?ReturnUrl=<path>`; signed in: the "not available" page | — | S-01.02.06, S-01.03.01 |
| every link to an unbuilt feature (see the site map) | "Not available in this version", status 404 | — | DR-08 |
| any other path | not-found page, status 404 | — | S-01.07.* |
| `/health` | 200 `{"status":"healthy"}`, or 503 with the failing dependency named | — | QR-11 |
| `/__test/…` | only when `TEST_ROUTES_ENABLED=true`; otherwise the same as an unknown path | — | DR-09, QR-15 |

**Messages and labels** are legacy's exact texts, taken from the stories. For example:

- "Your login attempt was not successful. Please try again."
- "Your account was not created. Please try again."
- "User Name/Email:" and "Remember me next time."

The one new text is the attempt-limit refusal, "Too many attempts. Please try again later." (DR-07, an `approved-change`).

**Test-only routes** (DR-09). Each is a POST taking JSON:

- `/__test/accounts` with `{ email, password, question, answer }` creates an account through the same domain function the page uses, bypassing the attempt limits.
- `/__test/limits/reset` clears every counter.

Specs use these routes only through the driver's `given…` setup actions, never to read results.

**Configuration** (environment variables, read and validated once at start-up by ``web/server/config.ts``; a missing required value stops the start with a message naming it):

| Setting | Default | Notes |
|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | required (port 1433) | `DB_TRUST_SERVER_CERT` defaults to `false` |
| `SESSION_SECRET` | required, at least 32 characters | no default (A8) |
| `MAIL_HOST`, `MAIL_PORT` | required (port 587) | |
| `MAIL_USER`, `MAIL_PASSWORD` | unset | when set, authentication is forced (A14) |
| `MAIL_REQUIRE_TLS` | `true` | `false` only for a relay without TLS |
| `MAIL_TLS_CA_FILE` | unset | a CA to trust for the relay's certificate |
| `TEST_ROUTES_ENABLED` | `false` | A12 |
| `PORT` | 3000 | |
| `CONTACT_EMAIL` | required | the footer's "Questions or Comments?" mail link (S-01.04.04). The footer's version, `2.<year>.<month>.<day>`, is the build date, written by the build. |
| `PUBLIC_BASE_URL` | required | used only where an absolute address is unavoidable (none in the slice; the place future mail links come from, QR-16) |

## 7. Security

| Concern | How | Statement |
|---|---|---|
| Passwords and answers | argon2id (`argon2`), never logged, never returned. Unknown names are verified against a dummy hash, so the response time does not reveal whether an account exists. | A1 [C] |
| Sign-in cookie | sealed (`iron-session`, AES-256-CBC + HMAC); `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure`. The secret comes only from configuration; there is no default. | A8 [C] |
| Cross-site form posts | `SameSite=Lax` on the sign-in cookie, plus React Router's built-in check that a form post's `Origin` matches the page's own (actions refuse cross-origin posts). Behind a proxy that rewrites `Host`, this check needs `allowedActionOrigins`. Nothing is deployed, so this is recorded as a risk (section 11). Legacy's sign-in pages have no anti-forgery token; none is added (S-01.07.02 lists no such error). | A8 |
| Return address | `safeReturnPath` only: parsed against a fixed base, the origin compared, and a single leading `/` required. Anything else goes to `/Default.aspx`. | A5 [C] |
| Host header | No code reads `Host`, `X-Forwarded-Host` or the origin of a request URL; `trust proxy` is off. A lint rule and a forged-Host test enforce it. | A6 [C] |
| Attempt limits | DR-07, inside the sign-in and creation actions, counted before the password check. | A9 [C] |
| Security headers | `helmet` on every response. The CSP is `default-src 'self'`; `script-src 'self'` `'nonce-<random per request>'`; `style-src 'self'`; `img-src 'self'`; `form-action 'self'`; `frame-ancestors 'none'`; `base-uri 'self'`; `object-src 'none'`. Also `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`. | A10 [C] |
| Error detail | Users see only the error page. The server logs the time, path, method, error and stack, never form values. Tests run against the production build. | A11 [C] |
| Markup-like input | Legacy's request-validation refusal is kept (DR-05): `<` followed by an ASCII letter, `!`, `/` or `?`, or `&#`, in any query value or form field, gives the error page with status 500, before anything else runs. It is not a security control: React escapes all output. It is kept because users can see it. | A17 [C] |
| Test routes | Mounted only when `TEST_ROUTES_ENABLED=true`. | A12 [C] |
| Mail | TLS required by default, certificate verified, authentication forced when credentials are set. | A14 [C] |
| Secrets in the repository | None. `.env.example` carries placeholders; CI uses generated values. | A20 |
| Third-party scripts | Legacy loads Google Analytics, the Google loader and UserVoice. The new application loads no third-party script (the CSP forbids it). This is a listed difference, pending Q-03 (#5). | A10 |

## 8. Build, CI and local run

**Tools.**

| Tool | Version | Notes |
|---|---|---|
| Node | 26 | the current release on the runners; it is set in `.nvmrc` and `engines` |
| npm workspaces | — | |
| TypeScript | 7 | |
| Vite | 8 | through React Router's build |
| Vitest | — | unit and integration tests |
| Playwright | 1.65 | |
| ESLint | — | built-in `no-restricted-imports` and `no-restricted-syntax` for A7, A19 and A23, plus one rule of the project's own, `no-request-host`, for A6; each rule has a fixture that breaks it |
| pino | — | the server's logger (A11). The conventional structured logger for Node. |
| entities | — | decodes HTML character entities in the header name the way a browser does (A4, B-16 kept) |
| Prettier | — | |

`argon2` loads its prebuilt binary. npm 11 does not run install scripts that are not allowed, so the repository allows argon2's script explicitly in its npm configuration.

**Local run** (the README gives the exact commands):

1. Start SQL Server 2022 and smtp4dev with `docker compose up -d`. smtp4dev offers STARTTLS with a certificate made by `scripts/dev-certs.sh`, and the application trusts it through `MAIL_TLS_CA_FILE`. If a bind mount is not visible to Docker (as on an external drive on macOS), the compose file has a `docker cp` fallback.
2. Install with `npm ci`.
3. Run `npm run db:migrate`, then `npm run db:seed`.
4. Build and start with `npm run build && npm start`. There is also `npm run dev`, but tests never use it (A11).

Tests:

- `npm test` runs the unit tests.
- `npm run test:integration` runs the integration tests. They need the containers.
- `npm run e2e -- --project new` runs the parity suite against the new application.
- `npm run e2e -- --project legacy` runs it against the VM.

Sign in with an account you create at `/Login/CreateUser.aspx` ("Create Account" in the menu). The reference data includes none (A16).

**CI** follows the `ci-pipeline` skill's Node template, with the changes the run brief requires. Each change is committed to `.claude/` with its reason, as a process change:

- **Connection settings.** `DATABASE_URL` in Prisma's format becomes the `DB_*` variables (DR-04).
- **Zero tests is a failure.** `--pass-with-no-tests` is removed from every test job.
- **When the legacy job runs:**
  - on a pull request that changes `e2e/`, limited to the changed specs and those importing changed files;
  - on a schedule every 3 hours, when `main` has moved since the last scheduled run that passed;
  - on a pull request labelled `parity-full`.
- **Order.** The legacy job and the new-target suite start only after backend, frontend and lint have passed.
- **Legacy environment setup.** The legacy-environment action's install step is tried twice, after the runner's `nuget.commandline` has been uninstalled.
- **Shard success.** The comparison fails unless every legacy shard reported success.
- **One package.** The template's backend and frontend jobs both run in `web/`, which holds both sides.
- **New checks.** `lint` runs ESLint, the spec lint, and the checks `test-routes-setting` (A12), `migrations-append-only` (A18) and `secret-scan` (A20).

The scaffold carries one real spec, "the sign-in page loads", which runs on both applications.

## 9. Test strategy, and what parity cannot cover

| Kind | Tool | Runs against | Holds |
|---|---|---|---|
| Unit | Vitest | no outside services | pure rules: `normaliseEmail`, `safeReturnPath`, the request-validation rule, password rules, configuration validation, hashing |
| Integration | Vitest + Supertest | a real SQL Server (CI service container) and an in-process SMTP server (`smtp-server`), against the production build of the server | QR-01..QR-19 that no user can see, plus the statements in section 15 |
| Parity | Playwright, one spec file for the slice (`e2e/specs/accounts.spec.ts`), one driver per application | legacy (VM locally, `windows-2022` in CI) and the new application | every acceptance criterion a user can observe |
| E2E, new only | Playwright, tagged `@new-only` and listed in the exceptions file | the new application | floor behaviour a user sees and legacy lacks: the attempt-limit messages (QR-12, QR-13) and pages loading without a CSP violation (QR-18) |

**Rules for the parity specs.** These are the parity contract plus the run brief:

- Specs talk only to drivers.
- Drivers navigate, fill and read. They never translate one application's output into the other's, and never read results from a test route.
- There are no retries on either target.
- The new-target setup goes through `given…` actions (DR-09); legacy setup goes through its pages, with the agent's `rr-c4-` prefix.
- Every browser blocks every host other than the application under test, by a resolver rule at launch and a failing check in the fixture.
- **Checks in the browser, and clicks before the page is ready.** Each form runs legacy's checks in the browser once the page is ready, without posting: the required-field "*" (a password of spaces counts as empty) and the password confirmation. This matches legacy's validators: the form is not submitted, and the typed password stays (S-01.01.01, S-01.02.01). The server repeats every check, so a post that arrives without them gives legacy's no-script result: "*" shown and the password emptied, as legacy's server-side validators give. Both applications are ready by the time Playwright's default navigation returns, since it waits for `load`. The spike showed this in 50 of 50 runs, even with the CPU slowed 20-fold. Drivers use the default navigation and never `waitUntil: 'commit'`; no readiness marker is used.
- A lint rule enforces what can be checked mechanically: no retries, no request interception in drivers, no test-route reads in drivers, and naming.

**What parity cannot cover.** Each item is held by a one-side test instead and listed in `docs/differences.md` where a user could notice it.

- **Time.** Expiry after 60–120 idle minutes (QR-01, QR-02) cannot be waited for. It is an integration test with a controlled clock (`one-side-only`).
- **Storage.** Hashes, the transaction and the stored values (QR-05 race, QR-07, QR-08, QR-10): integration tests. Legacy's database cannot be read from its pages.
- **Database down** (QR-10) and **health** (QR-11): legacy's database cannot be stopped from here.
- **Floor items.** Attempt limits, headers, test routes and mail TLS: new-only, because legacy has none (`approved-change`).
- **The campus sign-on.** Blocked by the host rule; the criteria moved to S-09.01.01 (not built).
- **Inactive accounts** (S-01.02.08). No legacy page can deactivate an account, so this is an integration test on the new side only (A27, D-16).
- **A staff database or an application database that is down while someone is signed in** (S-01.01.08 criterion 3, the DR-03 attack). Neither can be made to fail from here (D-17).
- **Closing the browser** (QR-01, QR-02) is simulated in the parity specs by dropping every cookie without an expiry, never by cookie name, because the two applications' cookies have different names.

## 10. Fit with the organization's standards

None are given. Where a convention was needed, the conventional choice for a TypeScript/React/Node application was taken and named in a decision record or in section 8: npm workspaces, Vitest, Playwright, ESLint with the TypeScript rules, and Prettier. Legacy's own conventions that a user can see (paths, texts, the frame) are kept because of the first priority, not as a standard.

## 11. Risks, each with what would show it early

| Risk | Early signal |
|---|---|
| The argon2id hash is slow on CI runners, or blocks other work on Node's thread pool. | The integration test `[A1] hash and verify within budget` fails; the time per spec in the new-target suite exceeds legacy's. |
| React Router changes its route conventions at a major version (Remix 2, then React Router 7, then 8), or code takes an origin from `request.url`, which a forged `Host` reaches. | Deprecation warnings in the build output; a major-version update pull request that fails the build. The lint rule `no-request-host` or the `[A6]` forged-Host test fails. |
| A legacy spec is flaky on the shared VM or the Windows runner (no retries allowed). | Three runs before the code is written (stage 7) disagree. A flaky result is counted as unresolved and gets a ledger task. |
| The legacy environment action fails to install SQL Server Express. | The install step fails twice in one job: an infrastructure failure, run again. |
| The per-client limits trip during the suite. | A spec fails with "Too many attempts" in the new-target run. The fixture's `givenFreshLimits()` before every test should prevent this. |
| Kysely's pool does not recover after a database outage. | `[QR-11] health recovers when the database returns` fails (spike result below). |
| The application is run as more than one process, which splits the counters. | Audited (A13). No test can see it. |
| Behind a proxy that rewrites `Host`, React Router's built-in origin check refuses genuine form posts. | Nothing is deployed in this run. A deployment's first sign-in fails with 400. The fix is `allowedActionOrigins`, set from configuration. |
| A request-validation rule written from documentation differs from legacy's in an edge case. | The parity specs for S-01.07.03 fail on one side. |
| The VM's mail is intermittent (OBS-07). It matters only beyond the slice. | — |

## 12. Spikes

| Spike | Question | Limit | Result and what it changed |
|---|---|---|---|
| `spike/dr-02-shape` | React Router 8 framework mode in Express: (1) a strict CSP with a per-request nonce and no violations; (2) a forged `Host`/`X-Forwarded-Host` in no redirect or link; (3) a limiter inside the action that also counts posts to `.data`; (4) a click on "Log In" straight after loading, 50 runs with no retries, on three shapes; (5) `reloadDocument` gives a full-page post, and the values come back after a refusal. | half a day | All five pass. (4) passed 50 of 50 on all three shapes in every variant, so the race did not decide between them. A forged `Host` does reach `request.url`, so A6 forbids taking an origin from it. The same action answers at five address spellings, so A9 puts the limiter in the action. The password is not echoed (OBS-06). **DR-02 chose framework mode.** |
| `spike/dr-04-data` | Pool recovery after a database outage; over-length strings; case-insensitive unique key with trailing spaces; transactions; `kysely-ctl` with SQL Server; argon2 timing; smtp4dev with STARTTLS. | half a day | Kysely recovers after an outage with no restart. By default a query waits 30 s while the database is down, so A25 fixes the pool settings (`propagateCreateError`, a 5 s acquire timeout, a 3 s connect timeout). Over-long values raise error 2628 and are never silently cut. Trailing spaces collide in the unique key but leading spaces do not, so A3 trims both ends in one function. Transactions roll back. `kysely-ctl` holds a lock; its migrations must be `.ts` with a long request timeout. argon2id takes about 22 ms per hash. smtp4dev can offer STARTTLS with our own certificate, so `MAIL_REQUIRE_TLS` stays `true` everywhere, with a 3 s connection timeout for the health check. **DR-01, DR-04 and DR-10 stand.** |

| DR-08 menu behind the host block (asked by the DR-08 attack) | Do legacy's script-driven menu items ("Sign In", "Create Account", "Logout") work with every other host blocked? | — | Not run as a spike. The briefing's walkthroughs used these items on legacy with every other host blocked (records OBS-07 and the walkthrough screenshots), so they work. |

Both branches are kept unmerged. Their reports are in the knowledge base (records `SPK-01` and `SPK-02` in `rr-c4-notes`).

## 13. What is deferred or not built

Not built in this slice; each feature stays open as backlog in the tracker:

- password reset (F-01.05) and change (F-01.06), with QR-14;
- the application itself (E-03);
- the public position pages (E-02);
- referee upload (E-04);
- the staff part (E-05 to E-07, E-09), including staff sign-in through CAS (S-09.01.*);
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
- the profile's other columns (section 5).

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
| "React in front" allows server-rendered React with hydration. | [#418](https://github.com/schraj/rr-c4-app/issues/418) | DR-02 becomes a single-page app with a JSON API, and the forms need script (a regression). |
| The addresses in the address bar are behaviour to keep. | [#419](https://github.com/schraj/rr-c4-app/issues/419) | New paths with redirects (DR-06-b), listed as approved differences. |
| The frame keeps its links to unbuilt features. | [#420](https://github.com/schraj/rr-c4-app/issues/420) | The links go, and each removal is listed as a difference. |
| A password accepted at creation can always be used to sign in. | B-81 ([#416](https://github.com/schraj/rr-c4-app/issues/416)), fixed under the defects rule | — |

## 15. Numbered statements

Each statement names the test or check that fails if it is broken. Tests carry the statement number in their title. **[C]** marks a commitment.

| No. | Statement | Holds | Check that fails if broken |
|---|---|---|---|
| A1 **[C]** | Passwords and security answers are stored only as argon2id hashes made by the `argon2` library. They are never written to a log, an error or a response. A name that matches no account is verified against a fixed dummy hash, so the two failures take the same work. | QR-08, B-18, DR-01 | unit `[A1] [QR-08] password and answer hashes are argon2id and verify`; integration `[A1] [QR-08] no password or answer in clear in the database or the log`; integration `[A1] hash and verify within budget` |
| A2 **[C]** | An account, its `create` event and its blank profile are written in one transaction. Any failure leaves none of them. | QR-07, QR-10, B-05, DR-01 | integration `[A2] [QR-10] a failure after the account insert leaves no account`; integration `[A2] [QR-07] creation records a create event with its time` |
| A3 **[C]** | One function, `normaliseEmail`, trims the e-mail (the same white-space set as .NET's `Trim`). Creation, sign-in and the attempt limiter all use it. The stored e-mail keeps its letter case. Lengths are checked in code before any query, counted in UTF-16 units: the e-mail is accepted up to 128 characters. Uniqueness ignores letter case and is enforced by the database. | S-01.01.04–05, S-01.01.09–10, S-01.02.08, QR-05, QR-06, B-02, B-03 | unit `[A3] normaliseEmail trims the .NET white-space set`; integration `[A3] [QR-05] two simultaneous creations of one address create one account`; parity `[S-01.01.09] …` and `[S-01.01.10] …` (pins and new behaviour, see `docs/differences.md`) |
| A4 **[C]** | The header shows the sign-in name exactly as typed: not trimmed, letter case kept. HTML character entities in it are shown decoded, as legacy shows them (B-16 kept). It is rendered as text, never as markup. | S-01.02.08, S-01.04.02, B-16 | parity `[S-01.02.08] …` (upper-case name), parity `[S-01.04.02] …` (entity in the name); unit `[A4] header name decodes entities and renders no markup` |
| A5 **[C]** | A return address is followed only if `safeReturnPath` accepts it. The value is resolved against the site root, as legacy resolves it (OBS-08); it is accepted only if the result has this site's origin and the raw value contains no backslash or control character. The user is sent to the resolved path and query; otherwise to `/Default.aspx`. Every redirect the application sends is relative. | S-01.02.06, S-01.01.06, QR-16, DR-06 | unit `[A5] safeReturnPath follows same-site and relative paths and refuses off-site, scheme, backslash and control-character forms` (the cases of OBS-08); parity `[S-01.02.06] …` |
| A6 **[C]** | No code reads the request's `Host` or `X-Forwarded-Host` header, or takes an origin from `request.url` (React Router's Express adapter builds `request.url` from `Host`). Express's `trust proxy` stays off. | QR-16 (floor) | lint rule `no-request-host` (fixture-tested); integration `[A6] [QR-16] a forged Host or X-Forwarded-Host appears in no redirect or link` |
| A7 | Session handling lives in one module, `auth/session`, which exports `signIn`, `signOut` and `currentUser`. No other module imports `iron-session` or touches the sign-in cookie. | DR-03 | lint `no-restricted-imports` for `iron-session` outside `auth/session` (fixture-tested) |
| A8 **[C]** | The sign-in cookie is sealed with `SESSION_SECRET`, which has no default. It is `HttpOnly`, `SameSite=Lax`, `Path=/` and `Secure`. A sign-in lasts 120 minutes from its last renewal. A request renews it only after more than 60 minutes; signing out never renews it. Without "Remember me" the cookie has no expiry; with it, the cookie expires with the sign-in. Signing out clears only that browser's cookie. | QR-01–QR-04, S-01.02.02–03, S-01.03.01 | integration `[A8] [QR-01] …`, `[A8] [QR-02] …`, `[A8] [QR-04] sign-in cookie attributes`; integration `[A8] the application refuses to start without SESSION_SECRET`; parity `[S-01.03.01] [QR-03] …` |
| A9 **[C]** | Sign-in and creation attempts go through the limiter inside the server code that handles the form, not through path-matched middleware, so every way of posting the form is counted. A sign-in attempt is counted before the password is checked and given back on success. The per-account key is the account id when the name matches an account, and the normalised name otherwise. Client addresses are grouped by IPv6 /64. A refusal re-renders the form with "Too many attempts. Please try again later." and status 429. The numbers are DR-07's, written once as constants in `limits/policy.ts` (not configuration), and the tests run at those numbers. A request refused by request validation (A17) never reaches the limiter. | QR-12, QR-13 (floor), DR-07 | integration `[A9] [QR-12] 50 parallel wrong sign-ins get at most the per-account limit through`; integration `[A9] [QR-12] sign-in limit counts per account and per client and expires`; integration `[A9] [QR-13] creation limit per client expires`; integration `[A9] [QR-12] a post to the route's .data address is counted`; e2e (new) `[S-01.02.05] [QR-12] repeated failed sign-ins are refused for a while @new-only`; e2e (new) `[QR-13] repeated account creations from one client are refused for a while @new-only` |
| A10 **[C]** | Every response carries the security headers set by `helmet`: the CSP of section 7, `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`. This covers pages, redirects, errors, 404s, `/health` and static files. The CSP allows no inline script without a nonce and no third-party host. | QR-18 (floor) | integration `[A10] [QR-18] every kind of response carries the security headers`; e2e (new) `[A10] [QR-18] pages load with no CSP violation @new-only` |
| A11 **[C]** | An unexpected error shows the user only the error page (`S-01.07.01` texts) with status 500, and is logged on the server with time, method, path, message and stack, without form values. Tests run against the production build, never a development server. | QR-09, B-06 | integration `[A11] [QR-09] an unexpected error is logged with path and time and the response shows no internals`; parity `[S-01.07.03] …` (B-06 pin and new behaviour) |
| A12 **[C]** | Test-only routes are mounted only when `TEST_ROUTES_ENABLED` is exactly `true`. Otherwise `/__test/…` answers exactly as an unknown path does. The setting is set only in the CI workflow's test jobs and in the local test scripts; no other file sets it. | QR-15 (floor), DR-09 | integration `[A12] [QR-15] test routes answer as an unknown path unless enabled`; check `test-routes-setting` (CI step: `git grep` finds the setting only in the allowed files) |
| A13 | The application runs as one Node process: no cluster, no second instance sharing a database. | DR-07 | none can test it. Audited at stage 9, by reading the start scripts and the README. |
| A14 **[C]** | The mail connection is built only by `mail/transport` from configuration. TLS is required unless `MAIL_REQUIRE_TLS=false`, and even then STARTTLS is used whenever the relay offers it. The relay's certificate is verified, and authentication is forced when credentials are set. Connection and greeting timeouts are 3 s. Its tests build the connection through `mail/transport` from configuration values, never by hand. | QR-19 (floor), DR-10 | integration `[A14] [QR-19] mail connection upgrades to TLS when offered and authenticates`; `[A14] [QR-19] with TLS not required, a relay offering STARTTLS is still used over TLS`; `[A14] [QR-19] refuses a relay without STARTTLS while TLS is required`; `[A14] [QR-19] refuses an untrusted certificate`; `[A14] [QR-19] refuses a relay that hides AUTH when credentials are set` |
| A15 **[C]** | `/health` answers 200 only when `SELECT 1` succeeds on the database and the mail connection verifies, and 503 otherwise, naming the failing dependency. The application starts and answers `/health` while either is down, and recovers when they return. Results are cached per application instance (15 seconds after a success, with doubling back-off up to 5 minutes after a failure). `/health` is outside the attempt limits. | QR-11 (floor), DR-10 | integration `[A15] [QR-11] health is unhealthy without database`, `… without mail relay`, `… healthy with both`, `[A15] [QR-11] health recovers when the database returns` |
| A16 **[C]** | The reference-data script (`db:seed`) creates no account. | QR-17 (floor) | integration `[A16] [QR-17] reference-data script creates no accounts` |
| A17 **[C]** | Legacy's request-validation refusal is kept. A query value or form field containing `<` followed by an ASCII letter, `!`, `/` or `?`, or containing `&#`, gives the error page with status 500 before any other handling. The refusal is never counted by the attempt limiter. | S-01.07.03, DR-05 | unit `[A17] request-validation rule matches ASP.NET's dangerous-string rule`; parity `[S-01.07.03] …` |
| A18 | The schema changes only through migrations under `web/server/db/migrations/`. An applied migration is never edited. The hand-written table types match the migrated database. | DR-04 | integration `[A18] table types match the migrated database`; check `migrations-append-only` (CI step: on a pull request, no file under the migrations folder that exists on `main` has changed) |
| A19 | Code gets the current time only from the injected clock. No query uses the database's clock, and `Date.now()` and `new Date()` appear only in the clock module. | DR-04 | lint `no-restricted-syntax` for `Date.now` / `new Date()` outside the clock module, and for `GETDATE`/`SYSUTCDATETIME`/`CURRENT_TIMESTAMP` in SQL strings (fixture-tested) |
| A20 **[C]** | No secret is committed. Configuration examples carry placeholders, and CI generates its own values. | floor (no unsafe default) | CI step `secret-scan` (gitleaks) on every pull request |
| A21 **[C]** | Every form works without client script, as a full-page POST. With script, each form also runs legacy's checks in the browser without posting: the required-field "*" (a password of spaces counts as empty) and the password confirmation. The server repeats every check. No form carries the HTML `required` attribute (`noValidate`). After a server-side refusal the form comes back with the e-mail, user name, question and answer as typed, the password fields emptied, and "Remember me" keeping its state. The server never fills in a password field. "Logout" is a link that posts the sign-out form by script, as legacy's link does; without script it does nothing, as on legacy. | S-01.01.01, S-01.01.04, S-01.02.01, S-01.02.04, S-01.03.01 | parity `[S-01.02.04] …` (what is kept after a failure); parity `[S-01.01.01] …` and `[S-01.02.01] …` ("*", not submitted, password kept); parity `[A21] sign-in and account creation work with script turned off` (runs on both applications) |
| A22 | Links to unbuilt features come from one site map. Each leads to the "Not available in this version" page (status 404, a title of its own). Unknown paths give the not-found page (404). `/Applicant/…` asks a signed-out visitor to sign in, with a return address. | DR-08, S-01.04.01, S-01.02.06 | integration `[A22] every site-map link answers, and unbuilt ones say so with 404`; parity `[S-01.04.01] …`, `[S-01.02.06] …` |
| A23 | Only the modules under `web/server/db/` use Kysely and the database connection. Pages and route handlers call domain functions. | DR-04 | lint `no-restricted-imports` for `kysely`/`tedious` outside `web/server/db/` (fixture-tested) |
| A24 | Parity specs talk only to drivers. Drivers navigate, fill and read; they never assert, retry, intercept requests or read a test route. There are no retries on either target. | parity contract, run brief | spec lint (`e2e/lint`, with a fixture per rule), Playwright config `retries: 0` checked by the same lint |
| A25 **[C]** | The data layer tells three database outcomes apart: not found (no row), duplicate (`RequestError` 2627 or 2601), and unavailable (`ConnectionError` or the pool's `TimeoutError`). The pool fails fast: `propagateCreateError` on, acquire timeout 5 s, connect timeout 3 s, request timeout 5 s, so a request fails within about 5 s while the database is down. A database error message is never logged raw, because error 2628 echoes the value. When the database cannot be reached, sign-in shows the ordinary failure message ("Your login attempt was not successful. Please try again.") and creation shows "Your account was not created. Please try again."; nobody is signed in and nothing is stored. | QR-10, S-01.02.04, S-01.01.08 | integration `[A25] [QR-10] database down: sign-in and creation fail with their ordinary messages and change nothing`; integration `[A25] a query fails within 6 s with a connection-class error while the database is down` |
| A26 **[C]** | The field limits are legacy's. At creation: e-mail up to 128, security question up to 255 and security answer up to 128 characters after trimming. Anything longer is refused with "Your account was not created. Please try again." (S-01.01.09). The password has no upper limit at creation (S-01.01.02). At sign-in, a name longer than 255 fails as a wrong password does. Unlike legacy, a password of any length that creation accepted can be used to sign in (B-81 fixed, D-18). All lengths are counted in UTF-16 units after trimming. | QR-06, S-01.01.02, S-01.01.09, S-01.02.04, B-81 | unit `[A26] [QR-06] field limits at creation and sign-in`; parity `[S-01.01.09] …`; parity `[S-01.02.04] …` (B-81 pin and new behaviour, see `docs/differences.md`) |
| A27 | An account is stored with `is_active` set, and sign-in does not read it, so an inactive account still signs in, as on legacy (S-01.02.08, Q-01). | S-01.02.08 | integration `[A27] [S-01.02.08] an inactive account still signs in` (new side only, D-16) |

**Quality requirements to statements.**

| QR | Statements |
|---|---|
| QR-01, QR-02 | A8; parity `[S-01.02.03] [QR-01] …` and `[S-01.02.03] [QR-02] …` |
| QR-03 | A8 |
| QR-04 | A8 |
| QR-05 | A3 |
| QR-06 | A3, A26 |
| QR-07 | A2 |
| QR-08 | A1 |
| QR-09 | A11 |
| QR-10 | A2, A25 |
| QR-11 | A15 |
| QR-12 | A9 |
| QR-13 | A9 |
| QR-14 | not built |
| QR-15 | A12 |
| QR-16 | A5, A6 |
| QR-17 | A16 |
| QR-18 | A10 |
| QR-19 | A14 |
| QR-20 | no statement: the parity specs find every field by its label (a missing label fails them), and parity `[S-01.02.02] [QR-20] sign in with the keyboard alone` |

## Change log

- Created with the design pull request.

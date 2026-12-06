# DR-11: Shared rules, no separate API

Status: approved by the operator (his approving review of 2026-12-04 on commit `f7b0398` (review 6198055470, pull request #423)). Created after his approving review of `86f92c5`, at his request in that review's round, and revised after his answer to question #424 (`docs/design-review-log.md`).

## Decision

No separate API is built. The rules that decide applicant account creation and sign-in, the attempt limits and the account store sit in one boundary, `web/server/core/`, built once and entered only through its index, and the application calls them in-process.

## Summary

- **Chosen** after the operator, who had asked for a separate API so that all of the application can reuse it, answered question #424: "shared rules are fine." This is alternative a. It has the amendments its attack asked for (a directory, not a package; no flag that skips the limits) and those of the design's section 4 (texts in `web/server/messages.ts` by operation, six reason codes, input checked by `core` itself).
- **What it gives:** the applicant account features (creation and sign-in now; password reset and change when built) share one set of rules, limits included, through one entry that a path-resolving lint rule holds (A33). Staff, committee and faculty sign in through the campus sign-on, so their parts will reuse the session and the page frame in the same process, not these rules. Their own operations are deferred.
- **What it costs:** little beyond the approved design: one directory, one entry file, reason codes instead of texts, one lint plugin and its fixtures. There is no new process, key or failure mode, and nothing a user sees changes.
- **Rejected:**
  - a separate API service called from the front's server side (DR-11-b, proposed first and withdrawn: two processes, a service key, a new failure while it is down);
  - an API called from the browser (DR-11-c: two ways to submit each form);
  - an API in the same process (DR-11-d: a public surface no client yet needs).
- **Amends** DR-02's summary: the limiter sits inside `core`'s functions, not in the actions. DR-07 and DR-09 stand.
- **Limits:** reuse is in-process and one instance only, because the counters are in memory (A13).
- **Revisit when** a client outside this process needs the rules, such as a separately deployed part or a client that is not this web front. A new record then puts an HTTP API over `core`, with caller identity, transport and a shared counter store.

## Read first in the briefing

Section 1.1 (roles, and how each signs in: applicants with an e-mail and password, staff through the campus sign-on); walkthrough 1, steps 4 and 8–9 (the forms whose rules sit in `core`).

---

## Appendix A: the alternatives

Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md` (for DR-11, added after the operator's first review, `records/DSN-02-dr11-subagent-inputs.md`); `parity-contract.md` is the parity skill's contract (archived at handover in the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/.claude/skills/parity-e2e/references/`).

### DR-11-a: As legacy, no separate API; the reuse point is a domain library

#### The alternative

No HTTP API is built now. As in legacy, where `RecruitmentWeb` pages call `Recruitment.BLL`/`Recruitment.Core` and the membership provider in-process, the rules live in a TypeScript library that the page loaders and actions call directly. The operator's reuse goal is met by that library: every later part (staff, committee, scheduled work) calls the same functions. An HTTP API is added only when a client that cannot import the library exists, through a new decision record.

#### What would be built

- **The design's one process, unchanged** (Express 5, React Router 8 framework mode, full-page posts; DR-02). There is no `/api` and no second service.
- **A tightened library boundary.** This is the one change from the current design, made so that the reuse point is real and not only claimed. The domain moves from `web/server/{accounts,limits,validation,db,clock}` into an npm workspace `core/` (`@rr-c4/core`). It has one public entry, `core/src/index.ts`, which exports use-case functions, for example `createApplicantAccount(input, ctx)` and `attemptSignIn(input, ctx)`. Each returns a discriminated result (`{ ok: true, account } | { ok: false, reason: 'invalid' | 'duplicate' | 'limited' | 'unavailable' }`).
  - **The core has no Express, React or cookie types.** The legacy message texts move to `web/app/` and are mapped from the reason codes. Today the domain returns "refused, with the message"; code is easier for a future client to reuse.
  - **The attempt limiter is called inside `attemptSignIn` and `createApplicantAccount`**, not in the action. A future caller of the library therefore cannot skip the floor limits.
  - **The cookie stays in the web layer.** `iron-session` stays in `web/server/auth/session.ts` (A7): the sign-in cookie belongs to the browser front, not to the rules.
- **Enforcement uses only rules the design already has.** ESLint `no-restricted-imports` gains two entries, each with a fixture: `web/` may import `@rr-c4/core` only through its entry, never `@rr-c4/core/src/*`; and `core/` may import neither `express`, `react`, `react-router` nor `iron-session`. No new tool is added.
- **The trigger for an API is written down** in DR-11. Any one of these opens a new record:
  - a client outside this process, such as a mobile app, a desktop bulk-upload tool like the one legacy's `RecruitmentUploadService.asmx` served (`areas/files.md:79`), or another team's service;
  - the staff part being built as a separate deployable.

#### How it meets the requirements

- **S-01.01.\*, S-01.02.\*, S-01.03.01, S-01.04.\*, S-01.07.\*:** nothing changes from the current design. The pages, forms with and without script (A21), the messages, `ReturnUrl` (A5) and the frame stay as they are. Mapping reasons to texts in `web/` keeps legacy's exact strings. There is one mapping table, and the parity specs read the texts.
- **QR-12, QR-13 (limits):** strengthened. The limiter sits inside the use-case function, so any future in-process caller is counted. A9's "every way of posting the form is counted" now holds by construction.
- **A13 (one process) still bounds reuse.** The counters are in memory, so the library can be reused **only in-process**. A second process importing `@rr-c4/core` would keep its own counters. This alternative does not meet a requirement that does not exist yet: shared limits across processes.
- **QR-01–QR-04 (session), QR-15 (test routes), QR-16 (no Host), QR-18 (headers), QR-11/QR-19 (health, mail):** unchanged. Only one surface has to carry the headers and the CSP, and only one has to be kept off `Host`. There is no extra JSON surface to secure or to exclude from CSP tests.
- **QR-07, QR-08, QR-10 (transaction, hashes, failure):** unchanged, held in `core/`.
- **QR-20 (accessibility):** unaffected.

#### Differences from legacy a user could observe

None. There is no new address, response or text. Legacy has no account API. Its three ASMX services are page helpers for staff dropdowns, plus an upload endpoint for an outside client whose authentication is weak (`cross-cutting/auth-model.md:104,121,128`; `areas/files.md:102`). None of them touches the slice.

#### Cost

- **Build:** small. Moving the modules to a workspace and changing the return shape to reason codes is about half a day in the scaffold, plus two lint entries with fixtures.
- **Run:** none beyond the current design (one process).
- **Test:** none beyond the current design.
  - The parity suite and CI jobs are unchanged.
  - Unit tests call `core` directly, which they already do with the clock and database injected.
  - There is no contract test, no API versioning and no second service in CI. That saves a container, a readiness wait and the cross-service failure modes on each Linux job.
- **To reverse later: low to medium.**
  - **Adding an API for other clients (DR-11-d or -b's API):** a thin router over `@rr-c4/core`, plus an authentication scheme for machine clients. That scheme is the real work and is needed whenever the API comes.
  - **Making the pages consume that API (DR-11-b):** each action calls one function. In the slice that is the sign-in, creation and sign-out actions and the `currentUser` loader, so they swap call targets one by one. The reason-code results already serialise as JSON.
  - **Moving the limiter or sessions out of process:** a DR-07 revisit, the same cost under every alternative.

#### What changes in the current design

| Item | Change |
|---|---|
| Section 4 | `web/server/{accounts,limits,validation,db,clock}` moves to `core/`; the diagram gains the `core` box. "Domain function returns … the message" becomes "returns a reason code; `web/app/messages.ts` maps it to legacy's text." |
| A9 | "inside the server code that handles the form" becomes "inside `attemptSignIn` and `createApplicantAccount` in `core`". Test titles are kept. |
| A23 | Paths are renamed to `core/src/db/`. Two lint entries are added (the entry-only import, and no web libraries in `core`). |
| A7, A12, A13, A18 | Paths only (migrations under `core/src/db/migrations/`). A13 gains one sentence: library reuse is in-process only. |
| A1–A6, A8, A10, A11, A14–A17, A19–A22, A24–A28 | No change. |
| DR-02 | No change to the decision. Its appendix and "Revisit if" note DR-11. |
| DR-03 | No change. The session stays in the web layer. |
| DR-07 | Summary unchanged. Its appendix notes that the limiter is invoked inside the use cases. |
| DR-09 | `/__test/accounts` calls `createApplicantAccount` with a context flag that skips the limiter. That flag can only be set from `testing/routes.ts`, and the lint fixture checks this. |
| DR-10 | No change. |

#### Risks and unknowns

- **It does not give the operator what he asked for. This is the biggest weakness.** If he wants an API now as an organizational standard, or for a front that is already planned, this defers work he expects. **Early sign:** his answer on the design PR.
- **The reuse is limited to Node in one process.** Another language, or a second deployable, cannot use the library. Splitting the staff part off would force an API at that point, together with a shared limiter store. `rate-limiter-flexible` lists no SQL Server store; whether its Prisma or Drizzle stores work on SQL Server is unknown.
- **The library's shape could leak the page's needs.** Reason codes chosen for legacy's messages may not fit a future client. This is mitigated by keeping texts out of `core`.
- **Spike:** none needed for the decision. If the operator wants evidence, run at most 2 hours on `spike/dr-11-a`: move `accounts` into `core/`, and add a throwaway Express JSON route calling `attemptSignIn`.
  - If the route takes under about 50 lines and the limit counts posts from both the page and the route, the claim "an API later is a thin adapter" holds.
  - If not, prefer DR-11-d now.

### DR-11-b: A separate API service, consumed server-side only

#### The alternative

A second Node process, `api/`, owns every rule, the database, the sign-in ticket, the attempt limits and the mail connection, behind a versioned JSON API (`/v1`) whose OpenAPI contract is generated from its route schemas and committed. The server-rendered React front, `web/` (React Router 8 framework mode on Express 5, as DR-02), keeps legacy's pages and full-page posts; its loaders and actions call the API over HTTP. The browser never reaches the API.

#### What would be built

- **`api/`**: Fastify 5.12 with `@fastify/type-provider-typebox` 6 (TypeBox 1.x) for request and response schemas, `@fastify/swagger` 9 to emit `api/openapi.json`, `@fastify/helmet` 13. The current design's `accounts/`, `limits/` (`rate-limiter-flexible` 11), `mail/`, `health/`, `db/`, `testing/` move here unchanged. New: `auth/ticket.ts`, the only user of iron-session 9's `sealData`/`unsealData`.
- **Endpoints**: `POST /v1/accounts` (201 with a ticket, or 409 `duplicate`, 422 `not-created`, 429 `limited`, 503 `unavailable`); `POST /v1/sessions` (201 `{ticket, name, expiresAt|null}`, 401 `invalid`, 429, 503); `GET /v1/session` (the current name, and a renewed ticket when over 60 minutes old; 401 otherwise); `GET /v1/health`; `/__test/accounts`, `/__test/limits/reset` behind `TEST_ROUTES_ENABLED`. Sign-out has no endpoint: tickets are stateless, as DR-03's are.
- **Service trust**: every call carries `X-Api-Key` (`API_CLIENT_KEY`, no default, the example value refused). The web sends the visitor's address in `X-Client-Address`; the API uses it only from a key allowed to assert it, otherwise its peer address. The API listens on `127.0.0.1` by default and refuses any request carrying an `Origin` header.
- **`packages/api-client/`**: types generated by `openapi-typescript` 7 and called through `openapi-fetch`; `web/server/api.ts` is its only user.
- **`web/`**: route modules, `form-checks.js`, A17, the origin check, `session-cookie.ts` (stores the opaque ticket; never unseals it), `/health`, and a code-to-legacy-message table. No database access.
- CI check `openapi-contract`: regenerated contract equals the committed one, and `oasdiff breaking` against `main` fails on a breaking change inside `/v1`.

#### How it meets the requirements

- **S-01.01.\*, S-01.02.\*, S-01.03.01, S-01.04.\*, S-01.07.\***: pages, texts, addresses and no-script behaviour stay in `web/` as DR-02/06/08 have them; only the action's domain call becomes an API call. Required-field checks and the "Confirm Password" comparison stay in the web (they are form behaviour); password rule, lengths, trim and duplicate stay in the API in A26's order.
- **QR-01–QR-04**: the API seals the ticket (name as typed, persistence, issue time); the web stores it in a cookie with A8's attributes. Renewal rule unchanged; one `GET /v1/session` per page request.
- **QR-05–QR-08, QR-10**: unchanged, in the API. QR-10 timing: the web's call timeout must exceed the API's 6 s, so A25's bound becomes 7 s. An unreachable API gives the same ordinary messages.
- **QR-09**: each process logs once; the web logs only the API's error code.
- **QR-11**: web `/health` is healthy only when `GET /v1/health` (database, relay) is, within 5 s overall; it names `api` when the API is down.
- **QR-12/13**: met in the API, keyed by the asserted client address. Weaker than now: a bug in forwarding collapses all clients into one bucket.
- **QR-15–QR-19**: both processes; test routes live on the API.
- **QR-20**: unaffected.

#### Differences from legacy a user could observe

None beyond the current design's list. One new failure mode has no legacy counterpart: with the API down, a signed-in visitor's pages render as signed out (D-20 keeps the frame only for a database outage, which the API still survives because tickets need no store). Recommend listing it beside D-20 as a proposed regression.

#### Cost

- **Build**: about 1.5–2 extra days and roughly +1,000 lines: a second package, schemas, the client, service keys, the contract check (a gate change).
- **Run**: two processes, two configurations, one more secret. A13 now binds only the API; the web may scale.
- **Test**: API tests through Fastify `inject`; web integration tests start the real API (no mocks). Parity suite unchanged; `e2e-new` starts two processes; `given…` actions take `NEW_API_URL`.
- **Reverse later**: moderate. Collapsing to in-process means replacing `web/server/api.ts` with direct calls; the modules are unchanged. Reversing a or d into b later costs about the same, so b buys reuse early rather than option value.

#### Risks and unknowns

- Reuse is speculative: no story has a second client, and staff pages would themselves be server-side callers. A browser client would still need a browser-facing surface (c).
- The service key and `X-Client-Address` are new attack surface on the floor limits.
- Two hops add latency per page; SPK-03's early-click result is untested here.
- **Spike** (half a day, `spike/dr-11-b`): Fastify+TypeBox → OpenAPI → `openapi-fetch` with end-to-end types and the drift check; a sign-in through both hops with a forged `X-Forwarded-For` and a forged `X-Client-Address` without the key. If types or drift detection fail, use Express + zod in the API (same framework as the web); if keying leaks, the API must reject the header outright and limits move back to the web.

#### What changes in the current design

- **DR-02**: actions call the API client, not domain modules; section 4's diagram gains the `api` process.
- **DR-03**: sealing moves to the API; the web holds an opaque cookie. **A7** splits: only `api/auth/ticket` imports iron-session; only `web/server/session-cookie` names the cookie.
- **DR-07/A9**: limiter in the API route handler; client key from the asserted address. **A13**: one API process.
- **DR-09/A12**: test routes on the API; the check covers both packages.
- **DR-10/A14/A15**: mail and health in the API; web health composes.
- **A6, A10, A11, A20**: apply to both processes; A20 adds `API_CLIENT_KEY`. **A23**: Kysely only in `api/src/db`; `web/` imports nothing from `api/`. **A25**: 7 s bound; API-unreachable maps to the ordinary messages.
- New: **A29** the browser cannot reach the API (loopback default, key required, `Origin` refused); **A30** the web calls only the generated client and the contract check passes; **A31** a client address is honoured only from a key allowed to assert it.

### DR-11-c: A browser-facing API

#### The alternative

A separate Node service, `api/`, owns every rule, the database, the session and the attempt limits, behind a versioned public JSON API, `/api/v1`, on the application's own origin. Once the React front has hydrated, the browser calls that API directly. A form posted without script, or before hydration, goes to a thin server action, which forwards the same request to the same endpoint. Every client is then an equal consumer of one contract.

#### What would be built

- **`contract/`**
  - zod 4.6 schemas, from which `@asteasolutions/zod-to-openapi` 9.x generates `openapi.json`.
  - One typed client (`openapi-typescript` 7, `openapi-fetch` 0.17), used both in the browser and on the web server.
  - Errors are RFC 9457 problems with a stable `code` (`login_failed`, `not_created`, `email_in_use`, `password_rule`, `too_many_attempts`, `request_validation`, `unavailable`). Legacy's texts live in `web/`, one per code.
- **`api/`** (Express 5.3, its own process, not published)
  - What moves here from `web/server/`: `accounts/`, `auth/session.ts` (iron-session 8), `limits/`, `validation/`, `mail/`, `health/`, `db/` and `testing/`.
  - Endpoints: `POST`, `DELETE` and `GET /api/v1/session` (the `GET` renews after 60 minutes); `POST /api/v1/accounts`; `/health`; `/__test/*` when enabled.
  - CSRF defence: writes require JSON, and an `Origin` that is present must equal `PUBLIC_BASE_URL`.
  - `trust proxy` is set to the web tier's address only, to read the client's address. `Host` is never read.
- **`web/`** (React Router 8.5 in Express 5.3)
  - `http-proxy-middleware` 4 passes `/api/v1/*` to `api/`, so there is one origin, `connect-src 'self'`, and no CORS.
  - Each form route exports:
    - a `clientAction`: it calls the API; on success it does `window.location.assign(safeReturnPath(…))`, a full load; on refusal it shows the message in place and empties the password fields;
    - an `action`: the same call made from the server, relaying `Set-Cookie`.
  - Loaders forward the cookie to `GET /session` to draw the header.
  - `safeReturnPath`, the `/Applicant/` guard and the "*" and confirm checks stay in `web/`. They are page concerns.

#### How it meets the requirements

- **S-01.01.01–11, S-01.02.01–08:** the rules and texts are unchanged and run once, in `api/`.
  - Without script, the `action` keeps A21's full-page behaviour.
  - With script, S-01.01.04 and S-01.02.04 (values kept, password emptied) are hand-written in the `clientAction`.
  - A `request_validation` answer (S-01.07.03, A17) makes the browser re-submit natively, so the server renders legacy's error page with status 500. Nothing was counted or stored, so this is safe.
- **S-01.02.03, S-01.03.01, QR-01–04:** the API's sealed cookie passes through the proxy unchanged. `web/` never holds `SESSION_SECRET`, which is stronger.
- **S-01.07.\*, QR-09:** the API answers `500 {code:"internal"}`, and `web/` renders the error page. Both processes log under A11.
- **QR-10 / A25:** an unreachable API (6 s timeout) also gives the ordinary messages.
- **QR-12/13:** counting sits in the API handlers, so the browser, the server action, `.data` posts and any outside client reach one counter. That is stronger than A9's wiring per action. **Not met unless held:** a server call that omits `X-Forwarded-For` puts all users in one per-client bucket (new A30).
- **QR-11:** `api/health` checks the database and the relay. `web/health` reports unhealthy if the API is unreachable or unhealthy.
- **QR-15:** the test routes are on the API only. The proxy refuses `/__test`.
- **QR-16, QR-18, QR-20:** unchanged.

#### Differences from legacy a user could observe

- **No history entry after a refused post with script.** On legacy, Back after a failed sign-in returns to the form, and a reload offers to resubmit. This is a **regression**; no story asserts it. Recommendation: accept it and list it.
- **The API down while `web/` is up:** a signed-in page shows the error page. Legacy has no such tier, so this is `one-side-only`.
- **The floor items:** `approved-change`, as everywhere.

#### Cost

- **Build:** about 1.5–2× option a. It adds two processes, a proxy, the contract, two paths per form, address forwarding, the API's CSRF check and a second health check.
- **Run:** two processes. `web/` scales freely, while `api/` stays single-process (DR-07). This fits `ci-node.yml`'s `BACKEND_DIR`/`FRONTEND_DIR` split.
- **Test:** contract tests check responses against `openapi.json`. The drivers are unchanged. The specs already run with script on and off (A21), so legacy's Windows minutes do not grow.
- **Reverse later:** low now, since no outside client exists. It grows once anyone consumes `/api/v1`.

#### Risks and unknowns

- **The two paths per form can drift.** This is held only by the parity specs with script on and off.
- **Forwarding the client's address is a floor risk.**
- **Spike (at most 1 day, `spike/dr-11-c`):**
  1. Does `Set-Cookie` keep identical attributes through the proxy and through the server relay?
  2. Are the per-client buckets right by both paths, including when `X-Forwarded-For` is spoofed?
  3. Do 50 refused sign-ins with script on pass with no retries?
  4. Does any spec observe the history difference?
  - What each result would change:
    - If 1 or 2 fails, choose b.
    - If 3 fails, set `reloadDocument` back on the forms, which is b in effect.
    - If 4 does, the regression must be fixed or approved.

#### What changes in the current design

- **The records:**
  - **DR-02:** a new record amends "every form a full-page post": hydrated forms call the API.
  - **DR-03:** the session is issued by `api/`, and the secret lives only there.
  - **DR-07:** the limiter moves to `api/` and is keyed by the forwarded client address.
  - **DR-09:** the test routes move to `api/`.
  - **DR-10:** mail moves to `api/`, and there are two health endpoints.
- **The statements:**
  - A6: `trust proxy` is limited to the web tier.
  - A7 and A23: the paths become `api/src/…`, and `web/` imports only `contract/`.
  - A9: counting moves to the API handlers.
  - A10: the headers on both processes.
  - A12: the test routes are API-only.
  - A13: one API process.
  - A15: two layers.
  - A17: the API's code plus the native re-submit.
  - A21: two paths.
  - A25: an unreachable API.
- **New statements:**
  - A29: the contract is versioned, and a breaking change needs `/v2` (checked by a test that diffs `openapi.json`).
  - A30: the web tier forwards the client's address (checked by an integration test on the bucket).
  - A31: API writes need JSON and the same origin (checked by a cross-origin post test).

### DR-11-d: An API inside the same process

#### The alternative

One process, with a versioned JSON API at `/api/v1` in the same Express app. Page loaders and actions call that API's own handlers through an in-process client, not a loopback HTTP call. The pages are the API's first consumer, and later parts reuse it without a second service.

#### What would be built

- **`web/server/api/v1/`:**
  - `schemas.ts`: Zod 4.6 schemas.
  - `handlers/`: `createAccount`, `signIn`, `signOut`, `currentSession`. Each is `(input, ctx) → Result` and calls the existing domain modules. The context carries the clock, the database, the client address and the user.
  - `http.ts`: an Express 5.3 router that parses, calls the handler and maps the result to a status and an RFC 9457 problem.
  - `client.ts`: the in-process client for route modules. It runs the same parse and the same handler.
  - `openapi.ts`: generates the committed `docs/api/openapi-v1.json` with `@asteasolutions/zod-to-openapi` 9.1, with a drift check in `lint`.
- **Endpoints:**
  - `POST /api/v1/accounts` creates an account and signs it in, as legacy does.
  - `POST` and `DELETE /api/v1/session` sign in and sign out.
  - `GET /api/v1/session` returns the user and the name as typed.
- **Sessions.** Handlers never touch the cookie. A result carries a session intent (`set` or `clear`), which each adapter applies through `auth/session`, so A7 is unchanged. The API is authenticated by the same sealed cookie. No tokens until a non-browser client exists.
- **Rejected inside this option:** actions calling `fetch('/api/v1/…')`. That loses the client address the limiter keys on, forwards cookies, and needs a base URL (A6).
- **Unchanged:** `/health` and `/__test/*` stay outside `/api/v1`.

#### How it meets the requirements

- **S-01.01.\*, S-01.02.\*, S-01.03.01, S-01.04.\*, S-01.07.\*:**
  - Pages keep the same addresses, full-page posts and texts.
  - Actions map the API's result codes to legacy's exact messages.
  - The root loader gets the header name from `currentSession`.
- **QR-01 to QR-08, QR-10:** unchanged, with one cookie and the same domain functions. On the API, "unavailable" (A25) is a 503.
- **QR-12 and QR-13 (floor):** the gain. The limiter sits in the handlers, so a page post, a `.data` post and an API post share the same buckets. A9 holds by structure, not per action.
- **QR-16 and QR-18:** these need new work on the API.
  - React Router's origin check does not cover Express routes. The API therefore requires `application/json` (cross-site, that forces a preflight, and there is no CORS) and runs A8's `Origin` check, which refuses `null`.
  - `helmet` already covers it (A10).
  - Problems carry no internals (A11) and no absolute URL (A6).
- **S-01.07.03:** the API applies A17's rule to its inputs and answers 400. Otherwise it could store an e-mail the pages can never sign in with.
- **QR-15, QR-17, QR-19, QR-20:** untouched.

#### Differences from legacy a user could observe

- **The pages:** none.
- **The `/api/v1/*` surface,** including JSON 404s there, does not exist on legacy. No allowed kind fits it, since `approved-change` covers only the owner's items and the floor. So it is listed in `docs/differences.md` as a regression, with the recommendation to accept it because the operator asked for it, until he approves it at the design gate.

#### Cost

- **Build:** about 500–700 lines, plus three new statements.
- **Run:** nothing extra. One process, no network hop, no secret between services. A13 and DR-07's in-memory counters stay valid.
- **Test:**
  - A table-driven Supertest suite runs each case through the HTTP adapter and through the in-process client, and compares the two.
  - API-specific integration tests cover limits, a forged Host, forged posts, headers and 404s, roughly doubling those tests.
  - Parity: no change, since no spec reaches the API. No added Windows minutes.
  - CI: one drift check.
- **To reverse:**
  - Before an outside client exists, cheap: delete the router and its tests, and keep the handler layer.
  - After one exists, `/v1` binds its shape.
  - Moving to a separate service (option b) later is moderate. The contract and handlers move as they are, but the session and the in-memory limiter move with them, and pages need a network client.

#### Risks and unknowns

- **Economy (the main weakness):** no story asks for an external API. This builds a versioned public surface with no consumer, which must still be secured and tested now. Its shape (cookie authentication, the applicant's operations) is guessed before the staff part, where reuse would matter, is designed.
- **Two paths:** the HTTP adapter's mapping is held only by API tests. The dual-path table holds it.
- **Spike, 3 hours.**
  - **Question:** can an action, through `client.ts`, apply the session intent to its `Response` and give the same results on the existing parity specs (new side), while `POST /api/v1/session` shares counts with the page post?
  - **If yes:** adopt as described.
  - **If the intent fights React Router's headers:** handlers take a session port, and A7 admits a second adapter file.

#### What changes in the current design

- **New DR-11.**
- **DR-02:** the decision stays. Its summary adds that actions call the `api/v1` handlers in-process.
- **DR-03:** the cookie also authenticates the API. Revisit on a non-browser client (tokens).
- **DR-07:** the limiter moves into the handlers.
- **DR-09:** test routes call the `createAccount` handler, with the limits bypassed.
- **DR-10:** unchanged.
- **Section 4:** adds `server/api/v1/`. Route modules import only `api/v1/client`.
- **Statements:**
  - A6, A9, A10, A11, A17, A22 and A25 each gain an API case and test.
  - A23 also forbids `app/` from importing the domain modules.
  - New **A29 [C]:** only the listed operations, under `/api/v1`, matching the committed OpenAPI file (drift check).
  - New **A30 [C]:** API writes need JSON and a same-site `Origin`, with no CORS (an integration test with a cross-site post).
  - New **A31:** pages reach rules only through the API client (a lint rule with a fixture).
  - A7 and A13 are unchanged.

## Appendix B: the attack

Written by a separate subagent that wrote none of the alternatives, testing each against the named requirements. Story criteria are cited as they stood before record REV-02 moved the criteria that need the campus sign-on to S-09.01.01; for example, S-01.02.07 criterion 2 (and S-01.04.01 crit. 3 and S-01.04.03 crit. 2, their CAS parts) are now criteria of S-09.01.01.

### Attack on DR-11 alternatives (a–d)

I wrote none of the alternatives. Checked against the design at `86f92c5` (A1–A28, DR-02/03/07/09), E-01, QR-01..20, the legacy KB (`auth-model.md`, `areas/files.md`) and npm (versions and peers on 2026-12-04; iron-session 9.1.1 unpacked). The operator's comment is weighed as a preference, not over the first priority or the floor.

**What the operator's goal needs.** He asks that "all of the functionality of the app (not just the applicant part)" can reuse these operations. On legacy, all of that (staff, committee, referee pages) is one web application calling `Recruitment.BLL` in-process (`auth-model.md` table); its only HTTP services are ASMX page helpers and a weakly authenticated upload service (`files.md`). Any shared rules layer meets the reuse he names; an HTTP API is needed only for a **separate deployable or a non-Node client**, which no story, QR or statement asks for.

#### Factual checks

| Claim | Verdict |
|---|---|
| b: Fastify 5.12, type-provider-typebox 6 (TypeBox 1.x), @fastify/swagger 9, @fastify/helmet 13, openapi-typescript 7 | True (5.12.8; 6.3.0 peers `typebox ^1.0.13`; 9.9.5; 13.2.1; 7.13.0). |
| b: `oasdiff breaking` as a CI check | Tool exists, but it is a Go binary. The npm name `oasdiff` is a security placeholder. A non-Node tool, and a **gate change** (own PR, independent review) b does not count. |
| c: "iron-session 8" | **Wrong/stale.** DR-03 fixes 9.1.x (Node ≥ 22.13, numbers not `Date`). |
| c: zod 4.6, zod-to-openapi 9.x, openapi-fetch 0.17, http-proxy-middleware 4, Express 5.3, React Router 8.5 | True (4.6.7; 9.1.0 peers `zod ^4`; 0.17.0; 4.2.2; 5.3.0; 8.5.3). |
| c: "the specs already run with script on and off (A21)" | **Overstated.** A21 names a handful of no-script specs. Most run with script only, so drift between c's two paths is held for a few cases. |
| d: "React Router's origin check does not cover Express routes" | True. The check (`throwIfPotentialCSRFAttack`, DR-02 spike line 329) runs only on route actions, so an Express-mounted `/api/v1` needs its own check. |
| a: `rate-limiter-flexible` has no SQL Server store | True (DR-07 read 11.6.2). "Prisma/Drizzle on SQL Server unknown" is honest: |

#### a. No separate API; a `core` library

- **S-01.01.\*, S-01.02.\*, S-01.03.01, S-01.04.\*, S-01.07.\*: hold.** Nothing a user sees changes; one reason-code → legacy-text table.
- **QR-12/13 (floor): hold, but a weakens DR-09.** Putting the limiter inside `createApplicantAccount` forces DR-09's test route to pass a "skip the limiter" flag into the production use case. Today the test route calls the service *below* the limiter, so production code has no bypass; a flag is one any in-process caller can set, and lint only partly guards it (QR-15 at risk). **Fix:** export an unlimited `insertAccount` that only `testing/routes.ts` may import (lint), rather than a flag. The same flaw is in d.
- **A9 order: holds.** Request validation and required fields stay in `web/`, and core takes the point before the password rule, so A26's order is kept. This must be stated, or a later caller of core skips the required-field check.
- **Economy: at risk.** An npm workspace package (`@rr-c4/core`) is more than the goal needs. A directory `web/server/core/` with the same two `no-restricted-imports` rules gives the same boundary. Hidden costs: Vite SSR must transpile a TS workspace package (`ssr.noExternal` or a build step); Vitest, tsconfig and CI cache paths change. "Half a day" ignores these.
- **A13: holds.** a correctly states that in-memory counters make reuse in-process only.
- **Operator preference: not met literally.** The written trigger for an API is good practice, but he asked for an API.
- **Reversal** ("an API later is a thin adapter"): plausible; the understated part, machine-client authentication, every option pays.

#### b. Separate API service, called server-side

- **Story behaviour: holds while both processes are up.**
- **D-20 / QR-10: at risk.** With the API down, a signed-in visitor sees pages as signed out. b proposes listing this as a regression. That is a new observable failure mode bought only for the preference.
- **QR-12/13 (floor): at risk.** Every attempt now reaches the limiter keyed by `X-Client-Address`. This replaces A6/A9's "`X-Forwarded-For` is ignored" with a trusted custom header: a forwarding bug puts every visitor in one bucket; a key leak lets a caller pick its bucket. b admits both.
- **A6 [C], A13 [C]: reworded** (A13 binds only the API; A6 gains a trusted header): commitments need re-approval.
- **QR-11: holds.** Health is composed.
- **QR-15: holds.** The test routes are on the API, and the specs need `NEW_API_URL`.
- **Economy and "same problem the same way": fails as written.** Fastify + TypeBox + `@fastify/helmet` in `api/` against Express + zod + `helmet` in `web/` means two HTTP frameworks, two schema libraries and two header setups. DR-02 rejected Fastify here; b's own fallback (Express + zod) should be the base.
- **Size:** ~+1,000 lines, a second process in `e2e-new`, a new secret, a gate change; no story uses the contract.
- **Testing rules: hold.**
- **Hidden cost:** an extra round trip per page (`GET /v1/session`); A25's bound becomes 7 s.
- **Strength:** the only option giving literally what he asked for; reversing to a is cheap.

#### c. API called from the browser

- **S-01.01.04 / S-01.02.04: at risk.** Values kept and password emptied after a refusal become hand-written client code, where today React Router's full post does this. That breaks the economy rule, and only a few no-script specs cover the second path.
- **Observable regression.** With script on there is no history entry or resubmit after a refused post. No allowed kind fits it. c recommends accepting it. That is a cost to the first priority paid for a preference.
- **QR-12/13: at risk.** Browser posts reach the API through the proxy, so `trust proxy` must be on for the web tier. This contradicts A6 [C] ("`trust proxy` stays off").
- **CSRF: needs new work.** React Router's built-in check no longer protects these writes, so c adds its own check. That is a second CSRF mechanism alongside A8's for no-script posts: the same problem solved two ways.
- **S-01.07.03 (A17): at risk.** "Re-submit natively" sends the markup twice; safe only if neither request is counted or logged.
- **QR-01–04: at risk.** A8's cookie attributes must match through proxy and server relay (spike 1, unproven).
- **Cost: highest** (two paths per form, proxy, forwarding, CSRF, contract).
- **Survives worst:** it gives up first-priority behaviour for a public browser API no requirement asks for.

#### d. API in the same process

- **Pages: hold.** There is no network hop. A13 [C] and DR-07 stay valid.
- **QR-12/13: hold, strengthened.** One bucket set covers every path. But d has the same test-route bypass flaw as a (limits "bypassed" in the handler).
- **QR-16 / QR-18 / A8: at risk until built.** `/api/v1` needs its own JSON-only and Origin check, because React Router's check does not cover it. (d's A30).
- **Observable regression.** `/api/v1/*`, including its JSON 404s, is a new surface listed as a regression. d is right that no allowed kind fits.
- **Economy: fails.** A versioned surface with no consumer, secured and tested, roughly doubling integration tests. It authenticates with the browser cookie, so a non-browser or separate-process client, the only case where HTTP beats a library, **cannot use it** without tokens. Its reuse today is the handler layer, which is a in another shape.
- **Hidden cost:** a drift check (a gate change if in a workflow); `v1` binds a shape guessed before the staff part is designed.

#### Verdict

- **a survives best.** It alone changes nothing observable, adds no regression, keeps A6/A13 as approved and adds no floor risk (once the test-route bypass is an import-restricted function, not a flag).
- **a needs two amendments.**
  - A plain directory boundary instead of a workspace package, unless a second deployable is planned.
  - No limiter-skip flag.
- **a fails the operator's literal request.** The record must answer him: every later part he names is in the same web application on legacy and can call `core` in-process; an HTTP API pays off only for a separate deployable or non-Node client (the written trigger).
- **Among the API options:**
  - **b** is the honest answer to "a separate API". Build it only with Express + zod (one framework), with the regression of a signed-out view while the API is down listed, and with A6/A13 re-approved.
  - **d** gives no reuse a lacks; **c** should be rejected.

**What would change this.** If the operator confirms that later parts will be **separately deployed services**, or that a non-browser client is planned, choose b (Express + zod). If the API itself must run as more than one process, DR-07 needs a shared limiter store.

**Spikes.**
1. a's 2-hour spike (a JSON route over `core` in under ~50 lines that shares the limiter's counts) is worth doing: it gives the operator evidence that an API later is cheap.
2. If b is chosen, run its half-day spike in the Express + zod variant, focused on forged `X-Client-Address`/`X-Forwarded-For` keying.

## Appendix C: spike report

The spike's report as written by its subagent (branch named inside; never merged). It is shared by the records it bears on: DR-11.

### Spike DR-11 (alternative b, Express 5 + zod): a separate API service called only by the server-rendered web

- **Branch:** `spike/dr-11-api` of `schraj/rr-c4-app`, from `spike/dr-02-shape`. Head `630c739d5f325a0280964e4c43a0c517f6a7f8b4`. Pushed, not merged, no pull request.
- **Code:** `spike/api-split/` in the branch. Local clone: `/Volumes/Jeremy SSD/arm-workspaces/rr-c4-scratch/spike-api/`.
- **Date:** 2026-12-04. Run entirely on this Mac. The legacy VM was not contacted.
- **Inputs read:** `design/alt/DR-11-b.md`, `design/attack/DR-11.md` (section b), and `system-design.md` (A6, A7, A8, A9, A25) in build-1, read only.
- **Effort:** about 2 hours.

#### Versions (resolved in the lockfiles)

| Package | Version | Where |
|---|---|---|
| Node / npm | 26.13.0 / 11.20.0 | all |
| express | 5.3.0 | api, web |
| zod | 4.6.7 | api |
| @asteasolutions/zod-to-openapi | 9.1.0 (peer `zod ^4`) | api |
| iron-session | 9.1.1 (`sealData` / `unsealData`) | api only |
| rate-limiter-flexible | 11.6.2 (`RateLimiterMemory`) | api |
| react-router, @react-router/* | 8.5.3 | web |
| vite | 8.4.1 | web |
| openapi-fetch | 0.17.0 | web |
| openapi-typescript | 7.13.0 (peer `typescript ^5.x`) | contract |
| typescript | 7.0.2 in api and web; **5.9.3 in contract** | see Q1 |
| vitest / supertest | 5.1.2 / 7.3.2 | api, twohop |

#### What was built

- **`api/`** (Express 5 + zod, about 280 lines):
  - `POST /v1/sessions`, `GET /v1/session`, `GET /v1/health`.
  - Behind `TEST_ROUTES_ENABLED`: `/__test/limits/reset`, `/__test/stats` (request and sign-in counters) and `/__test/clock` (a clock offset, so tests across two processes can pass the 60-minute mark).
  - Order of checks, in one middleware before every route:
    1. Any `Origin` header gets 403.
    2. A missing or wrong `X-Api-Key` gets 401. The comparison is constant-time, over sha256 digests.
    3. The visitor's address is `X-Client-Address`, falling back to the TCP peer. A malformed address gets 400. Addresses are grouped by IPv6 /64.
  - `trust proxy` is off, so `X-Forwarded-For` is never read.
  - Limits are A9's three sign-in buckets, using `RateLimiterMemory`:
    - per account and client: 10 in 15 minutes;
    - per account: 50 in 15 minutes;
    - per client: 100 in 15 minutes.

    Each refusal blocks for 15 minutes. Points are taken in A9's order. On a refusal, the points this attempt took are given back; a success gives its points back too.
  - Tickets (`src/ticket.ts`, the only module that imports iron-session) seal `{accountId, name as typed, remember, issuedAt}` with a 120-minute TTL. `GET /v1/session` renews a ticket only when it is more than 60 minutes old. The clock is injectable.
  - `openapi.json` is generated from the zod schemas by zod-to-openapi (`OpenApiGeneratorV31`) and committed.
  - Success bodies go through a typed `reply(res, status, Schema, body)` helper, because Express does not type responses.
  - `API_CLIENT_KEY` and `TICKET_SECRET` are required, at least 32 characters, and the example value is refused.
  - The API listens on `127.0.0.1` unless `API_HOST` is set.
  - The account store is in memory: one account, `lee.spike@example.com` / `Passw0rd!`, compared against a fixed string instead of a hash.
- **`contract/`** is a separate package holding openapi-typescript 7.13 and TypeScript 5.9.3. It generates `web/app/server/api-schema.d.ts` (`npm run gen`) and checks that the committed file matches a fresh generation (`npm run check`).
- **`web/`** is the DR-02 spike (React Router 8.5.3 framework mode on Express 5.3, with nonce CSP), changed as follows:
  - The local limiter is removed.
  - `app/server/api.ts` is the only caller of the API. It uses openapi-fetch, typed by the generated `paths`, with a 7 s `AbortSignal.timeout`.
  - `app/server/session-cookie.ts` handles the cookie. It stores the opaque ticket as `rr_session`: `HttpOnly; SameSite=Lax; Path=/; Secure`, with `Max-Age` only when remembered. It never unseals the ticket.
  - The home loader calls `GET /v1/session`:
    - it stores a renewed ticket when the API returns one;
    - it clears the cookie on 401;
    - it keeps the cookie when the API is unreachable.
  - The sign-in action calls `POST /v1/sessions` with the visitor's TCP peer address (`req.socket.remoteAddress`; `trust proxy` off).
  - The sign-out action only clears the cookie.
  - `/health` is composed from the API's health, bounded at 5 s.
  - `WEB_HOSTS` lets the tests listen on both `127.0.0.1` and `::1`, which gives two distinct visitor addresses on one machine.
- **`twohop/`** has Vitest tests against the **production builds** of both processes (`node api/dist/src/server.js`, `node web/server.js` after `react-router build`):
  - The tests spawn the processes and record each PID when it is spawned.
  - They stop each process only by that PID (`process.kill(pid)`).
  - Requests are sent from a chosen local address (`localAddress`).
- **`drift-demo.sh`** runs the contract drift scenarios. **`bite.sh`** breaks one rule at a time and checks that its test turns red. Both restore their changes with git.
- **`results/`** holds the JSON reports and logs of three runs of each suite, three drift runs and one bite run.

The spike has no `POST /v1/accounts`. Creation would follow the same pattern as sign-in; it was not needed to answer the four questions.

#### Commands

```sh
cd spike/api-split
(cd api && npm ci && npm run build && npm run contract:write)    # api build + openapi.json
(cd contract && npm ci && npm run gen)                           # typed client for web
(cd web && npm ci && npm run typecheck && npm run build)         # react-router typegen + tsc 7; production build
(cd twohop && npm ci)
(cd api && npx vitest run)        # 11 tests: service trust, tickets with fake Date, listen address (spawns the built API)
(cd twohop && npx vitest run)     # 18 tests: two production processes
(cd api && npm run contract:check) && (cd contract && npm run check)   # CI-style drift checks
./drift-demo.sh                   # drift scenarios, exit status = unexpected results
./bite.sh                         # 11 bite checks, exit status = checks that stayed green
```

All Vitest configurations set `retry: 0`. No test was retried.

#### Pass counts

| Suite | Runs | Expected | Unexpected | Flaky |
|---|---|---|---|---|
| `api` (Vitest + Supertest, plus one spawned production process) | 3 | 11/11 each run | 0 | 0 |
| `twohop` (two production processes) | 3 | 18/18 each run | 0 | 0 |
| `drift-demo.sh` (18 steps) | 3 | 18/18 each run | 0 | 0 |
| `bite.sh` (11 breaks) | 1 | 11/11 turned red | 0 | — |

The JSON reports are `results/api-run{1,2,3}.json` and `results/twohop-run{1,2,3}.json`. The logs are `results/twohop-run*.log`, `results/drift-run*.txt` and `results/bite-run1.txt`.

#### Q1. Contract and client

**Result:** yes, with one cost.

- The zod schemas produce `openapi.json` through zod-to-openapi 9.1.0 (OpenAPI 3.1) and `registry.registerPath`. The request header schema (`x-api-key` required, `x-client-address` optional) becomes typed `params.header`.
- openapi-typescript 7.13 generates `paths`, and openapi-fetch 0.17 calls the API with full types.

Drift checks, all as expected in 3 of 3 runs (`results/drift-run*.txt`):

| Scenario | Result |
|---|---|
| 1. Response field renamed in the API (`SessionResponse.name` → `displayName`) | Each layer fails until it is updated. The API's own `tsc` fails first, because `reply()` ties the handler to the schema. `contract:check` then fails ("openapi.json is not the contract the schemas generate"). Web `tsc` still **passes** on the stale client, which is why the check is needed. After `contract:write`, `contract/ check` fails ("api-schema.d.ts is stale"). After `gen`, web `tsc` fails: `TS2339: Property 'name' does not exist on type '{ displayName: string; …}'`. |
| 2. Request field renamed (`remember` → `persist`) | The API compiles. After regeneration, web `tsc` fails: `TS2322 … not assignable to type '{ name; password; persist }'`. |
| 3. Web calls `/v1/sessionz` | `TS2345 … not assignable to parameter of type 'PathsWithMethod<paths,"get">'`. |
| 4. Web omits the required `x-api-key` header | `TS2741 Property '"x-api-key"' is missing`. |
| 5. A handler returns `nam` instead of `name` | API `tsc` fails (`TS2561`). This holds only because of the `reply()` helper: **plain Express `res.json()` is untyped, so without the helper the handler can drift from the contract unnoticed**. Fastify's type provider gives this for free; with Express it costs one helper and a rule that every success body goes through it. |

The CI-style check is two commands: `api: npm run contract:check` (regenerated equals committed `openapi.json`) and `contract: npm run check` (regenerated equals committed `api-schema.d.ts`). Each exits 1 with a one-line message when its file was not regenerated. Both run in npm, with no Go binary.

**The cost: two TypeScript versions.** openapi-typescript 7.13 (latest; `next` is an old 7.0 release candidate) has a peer dependency on `typescript ^5.x` and builds its output with TypeScript's JS factory API.

- With TypeScript 7.0.2, `npm i` fails with ERESOLVE.
- With `--legacy-peer-deps` it crashes, because `require("typescript").factory` is `undefined` in TypeScript 7.

The generator therefore lives in its own package (`contract/`) with TypeScript 5.9.3. That package only generates the client. Web and API type-check with TypeScript 7.

`oasdiff breaking` is not needed while the only consumer sits in the same repository: web `tsc` against the regenerated client catches every breaking change shown above. It would only matter for an outside consumer.

**What it changes in the design:**

- Keep alternative b's contract with **Express + zod + zod-to-openapi + openapi-typescript + openapi-fetch**, as the attack recommended.
- Record a third TypeScript-related package (`contract/` pinned to TypeScript 5) in the stack table, with the reason. Revisit when openapi-typescript supports TypeScript 7.
- Add to A30: "every API success body is sent through `reply(schema, …)`". A lint rule (`no-restricted-syntax` on `res.json` outside `reply`) would enforce it.
- Drop `oasdiff`. The `openapi-contract` CI check becomes the two npm checks plus web `tsc`. It is still a gate change and needs its own pull request.

#### Q2. Client address and the limits

**Result:** all six parts hold, in 3 of 3 runs, and every check bites.

| Part | Test | Result | Bite check (`bite.sh`) |
|---|---|---|---|
| (a) | `twohop (a)`: 10 wrong sign-ins through the web from `::1`. A direct API call asserting `::1` then gets 429, and one asserting `127.0.0.1` (the web's own peer address to the API) gets 401. | pass | Web not sending `X-Client-Address` → red. |
| (b) | `twohop (b)`: 10 wrong sign-ins from `127.0.0.1`, each with a different forged `X-Forwarded-For`, `X-Client-Address` and `X-Real-IP`. The 11th is refused (429, "Too many attempts. Please try again later."). Direct calls asserting the forged addresses get 401, so those addresses were never charged. API unit test: `X-Forwarded-For` is ignored by the API itself. | pass | Web forwards the browser's `X-Client-Address` → red. Web reads `X-Forwarded-For` → red. API reads `X-Forwarded-For` first → red. |
| (c) | `twohop (c)` and the API unit tests: 15 calls without a key and 15 with a wrong key all get 401 `unauthenticated`. The sign-in counter does not move, and a keyed attempt afterwards still reaches the password check (401 `invalid`, not 429). | pass | Key check removed → red. Counting before the key check → red. |
| (d) | API unit test `listens on 127.0.0.1 only by default`. It spawns the built server with `API_HOST` empty: connecting to `127.0.0.1` succeeds; connecting to `::1` and to every non-loopback address of the Mac fails. | pass | Default changed to `0.0.0.0` → red. |
| (e) | `twohop (e)` and the API unit test: `Origin: http://127.0.0.1:3102`, another site's origin, and `null` all get 403 `forbidden-origin`, even with the right key, and are not counted. | pass | Origin check removed → red. |
| (f) | `twohop (f)`: 10 wrong sign-ins from `127.0.0.1` each show the ordinary failure message. The 11th gets 429 with the limit message, and so does the right password from that address. From `::1`, a wrong password gets the ordinary message and the right password signs in (302 and cookie). | pass | Covered by the (a) bite. |

Also shown:
- Addresses in one IPv6 /64 share a bucket.
- A malformed `X-Client-Address` gets 400.
- A refused attempt with the right password never reaches the password check.
- The API refuses to start without the key or secret, or with the example value.

**What it changes in the design:** the keying works as alternative b describes.

- A31 should name the rule the tests hold: the web derives the address only from the socket (`req.socket.remoteAddress`), never from a request header. The API takes `X-Client-Address` only after the key check, and never reads `X-Forwarded-For`.
- A29 holds with three checks (loopback default, key, `Origin` refused) and their tests.
- The risk the attack named remains: a forwarding bug collapses every visitor into one bucket. The (a) test, with two visitor addresses through the web, is the check that catches it, and it must stay in the integration suite.
- A6 [C] and A13 [C] still need re-approval: A6 gains the trusted header, and A13 binds only the API.

#### Q3. Tickets

**Result:** works as specified. The extra cost is about 0.3 ms per page locally.

- **API unit tests** use fake `Date` (`vi.useFakeTimers({toFake:['Date']})`). The injected clock and iron-session's own TTL check move together.
  - The name is stored as typed (`"  LEE.Spike@example.com"`).
  - At 59 minutes, `ticket: null` (no renewal). At 61 minutes, a renewed ticket is returned.
  - At 121 minutes, the original ticket gets 401, while the renewed one is valid and not renewed again.
  - A remembered ticket's `expiresAt` moves on renewal.
  - Each of the following gets 401: a tampered ticket, an empty ticket, and a ticket sealed under another secret.
- **Through both hops:**
  - The cookie is `HttpOnly; SameSite=Lax; Path=/; Secure`. It has no `Max-Age` without "remember me", and `Max-Age=7199/7200` with it.
  - The value is an iron seal (`Fe26.2*…`), opaque to the web.
  - The home page shows the name as typed.
  - With the API's test clock at +61 minutes, the web sets a renewed cookie with the same attributes. Under 60 minutes it sets no cookie.
  - A tampered cookie renders as signed out and is cleared.
  - The web package has no iron-session dependency, and its server build contains no `iron-session` or `unsealData`.
- **Sign-out:**
  - `POST /logout.aspx` answers 302 with `rr_session=; … Max-Age=0`.
  - The API's request counter shows **no** request between sign-out and the next stats call.
  - A copy of the ticket taken before sign-out still works until it lapses. This is the same stateless behaviour A8 keeps from legacy.
- **Latency:** `GET /` signed in (one `GET /v1/session` hop) against `GET /` anonymous (no hop), 200 alternating sequential requests each after 30 warm-up pairs, production builds, loopback:

| Run | Anonymous median | Signed-in median | Extra per page | Hop, from the web's `Server-Timing` (median / p95) |
|---|---|---|---|---|
| 1 | 0.45 ms | 0.78 ms | 0.34 ms | 0.31 / 0.44 ms |
| 2 | 0.44 ms | 0.74 ms | 0.30 ms | 0.30 / 0.42 ms |
| 3 | 0.44 ms | 0.76 ms | 0.33 ms | 0.30 / 0.39 ms |

  The measurement covers loopback with undici keep-alive and no database (the session check never touches one). On separate hosts, add one network round trip per signed-in page.

**What it changes in the design:**

- A7's split works as alternative b states it: only `api/src/ticket.ts` imports iron-session; only `web/app/server/session-cookie.ts` names the cookie.
- Add to A8 that the web clears the cookie only on the API's 401, never when the API is unreachable (tested and bite-checked).
- The per-page cost is negligible.
- QR-01/QR-02 timing tests belong in the API's unit tests with fake `Date`. A test-only clock offset is enough for the web's renewal wiring. It must sit behind `TEST_ROUTES_ENABLED`, which QR-15 covers.

#### Q4. API down

The web's API timeout is **7 s** (`API_TIMEOUT_MS`; it must exceed the API's own worst case of about 6 s, A25). The web's `/health` is bounded at **5 s**. Results are the same in 3 of 3 runs (`results/twohop-run*.log`):

| Page | API process stopped (connection refused) | API hanging (accepts the connection, never answers) |
|---|---|---|
| `GET /login.aspx` | 200, the normal page, about 7 ms (no API call) | not tested: this page makes no API call, so a hanging API cannot slow it |
| `POST /login.aspx` (correct password) | 200 with "Your login attempt was not successful. Please try again.", no cookie, about 3 ms | the same message after **7,005–7,008 ms** |
| `GET /` with a valid sign-in cookie | 200, **rendered as signed out** ("Login" link), cookie kept (no `Set-Cookie`), about 2 ms | the same, after **7,007–7,009 ms** |
| `GET /health` | 503 `{"failing":["api"]}`, about 1 ms | 503 after **5,003–5,005 ms** |

**What it changes in the design:**

1. **The new failure mode is real and visible.** While the API is down, a signed-in visitor sees every page as signed out, though the cookie survives and the frame returns when the API does. Alternative b's proposal to list this beside D-20 as a proposed regression stands. Legacy has no counterpart: its ticket is checked in-process.
2. **A hanging API costs 7 s on every signed-in page,** not only on sign-in. Without the hop, a hanging database only delays sign-in and creation (A25). Options:
   - accept it;
   - use a shorter timeout for `GET /v1/session` only (it never touches the database, so 1–2 s would do), keeping 7 s for sign-in and creation. This makes A25's bound two numbers;
   - stop calling the API on every page. This is not possible without the web unsealing the ticket, which A7's split forbids.

   The spike recommends the shorter timeout for the session call, as a statement with its own test.
3. A25 needs the extra case "API unreachable → the ordinary messages; signed-in pages render signed out with the cookie kept". QR-11's health composition works (503 naming `api`, within 5 s).

#### What failed during the spike

All of these were fixed before the recorded runs:

- **openapi-typescript with TypeScript 7:** ERESOLVE on install, and a crash with `--legacy-peer-deps` (no `ts.factory`). Solved with the separate `contract/` package on TypeScript 5.9.3 (Q1).
- **The listen test** first timed out. Connecting to link-local `fe80::` addresses without a scope id hangs. It now adds the `%interface` scope, uses a 2 s connect timeout, and only requires "not connected".
- **The `Server-Timing` header** first did not reach document responses. React Router 8 sends loader headers on document requests only through the route's `headers` export, although `Set-Cookie` is merged automatically. The home route now exports `headers`.
- **The process helper** treated a signal-killed child as still running (`exitCode` is null when `signalCode` is set), and `process.kill` on the already-exited PID threw ESRCH. It now checks `signalCode`. No other process was touched.
- **Drift scenario 2** first passed when it should have failed: the API's own `tsc` failed before regeneration, so the step never reached the web. The script now updates the API's use of the field as well. Scenario 1 needed the same fix once `reply()` made the handler typed.

#### Processes

- Every server was started by the tests, which logged its PID (`[procs] started api pid …`, `[procs] started web pid …`) and stopped it by that PID.
- The listen test stops its process the same way.
- No process was stopped by name or pattern.
- After the runs, nothing listens on ports 3102, 3202 or 3291 (checked with `lsof`).

#### Conclusion per question

1. **Contract: yes.** Express + zod gives a committed OpenAPI 3.1 contract, a typed client, and drift checks in npm alone. The costs are a TypeScript 5 package for the generator and a typed `reply()` helper (with a lint rule) to keep handlers on the contract. Drop `oasdiff`.
2. **Keying: holds.** Forged headers at the web cannot move the bucket; the API without its key, or with an `Origin` header, is refused and nothing is counted; the API listens on loopback only. Keep the two-visitor test as A31's guard.
3. **Tickets: hold.** The web stays opaque, sign-out makes no API call, renewal happens after 60 minutes, and the hop costs about 0.3 ms per page locally.
4. **API down: the weak point.** Signed-in pages render as signed out (a regression to list). With a hanging API, every signed-in page waits for the timeout. Set a short timeout on `GET /v1/session` and keep 7 s for sign-in and creation.

## Change log

- Created in commit `ec7ec8d`, after the operator's approving review of `86f92c5`, at his request in that review's round (`docs/design-review-log.md`).
- Commit `b5a6860`: status set to `not reviewed by the operator`; decision and summary revised after the round-2 attack (C2-02, C2-11, C2-12, X2-29, X2-30); the spike report added as appendix C.
- After the operator answered #424 ("shared rules are fine"): the decision changed from alternative b (a separate API) to alternative a (shared rules in one process), amended as the attack asked; the file was renamed from `DR-11-separate-api.md`. Logged in `docs/design-changes.md`.
- After the third attack on the design (`docs/design-attack.md`, round 3): the decision and summary say that the rules serve the applicant account features, that staff parts reuse the session and frame, and what the lint costs; "Read first" points at section 1.1 and walkthrough 1. Logged in `docs/design-changes.md`.
- After the operator's approving review of `33df10d`, which asked for the #415 change first: the status line says he has reviewed it and that it is not yet approved. Logged in `docs/design-changes.md`.
- After the operator's approval of `f7b0398`: the status line says he approved it. Logged in `docs/design-changes.md`.
- At handover (logged in `docs/design-changes.md`): appendix A's note on the parity contract names where the process files were archived, in the knowledge base.

# DR-09: Setting up data for specs on the new application

Status: approved by the operator (his review of 2026-12-04 on commit `86f92c5`, pull request #423).

## Decision

Specs set up data on the new application through test-only routes under `/__test/`, which exist only when `TEST_ROUTES_ENABLED` is `true`. The common test fixture clears the attempt counters before every test.

## Summary

- **Chosen:** two setup routes, `/__test/accounts` and `/__test/limits/reset`, used by the driver's `givenApplicantAccount` and `givenFreshLimits` actions.
- Setup does not depend on the account-creation page a spec may be testing. This is the parity contract's second-preferred means, and the one the run brief names.
- Clearing the counters before every test keeps the floor limits from tripping on the suite's own sign-ins. It is deterministic only with one worker, so the suite runs with `workers: 1`, checked by the spec lint. Legacy needs nothing for this.
- **Cost:** while switched on, the routes bypass two floor limits. A12 holds that they are off by default, with a test and a CI check that only the test jobs set the switch.
- **Rejected:** setup through the new application's pages (it depends on the story under test, and the limits trip partway through a run); writing to the database from the test runner (it repeats the creation logic and cannot clear in-memory counters).
- **Revisit if:** the operator rejects any route that can bypass a floor limit.

## Read first in the briefing

Glossary entries "Parity", "Spec, driver".

---

## Appendix A: the alternatives

Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md` (for DR-11, added after the operator's first review, `records/DSN-02-dr11-subagent-inputs.md`); `parity-contract.md` is the parity skill's contract (archived at handover in the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/.claude/skills/parity-e2e/references/`).

### DR-09-a: As legacy, no test-only routes; specs set up data through the new application's own pages

#### The alternative

The new application has no test-only routes at all. Every `given…` setup action in the parity driver does on the new application what it already has to do on legacy: open the pages and act as a user (for this slice, create an applicant account on the create-account page in a separate browser context, then close it).

#### What would be built

- **Nothing in the application.** No `/__test` router and no `ENABLE_TEST_ROUTES` setting. The production bundle has no seeding code.
- **Driver setup actions, one shape on both targets** (`e2e/drivers/driver.ts`): `givenApplicantAccount({ prefix }) → { email, password, question, answer }`. Each target's driver (`legacy.ts`, `new.ts`) implements it with Playwright (1.5x, current in 2026). It calls `browser.newContext()`, fills the create-account form by label, submits, and checks that the form was left without an error message. Then it closes the context, so the spec's own browser starts signed out and setup never uses the sign-out story (S-01.03.01). Any failure throws `setup: …`, so triage classes it as **broken**, not as a regression (parity contract, "Setup actions"). E-mails are `rr-c4-<agent>-<uniq>@example.com`, at most 50 characters, so setup avoids the truncation and padding defects (B-02, B-03; S-01.01.09/10).
  *Note added after the approval:* the shape above contradicts statement A24, under which `given…` actions return nothing to assert on. The driver's shape is `givenApplicantAccount({ email, password }) → void` (`e2e/drivers/driver.ts`): the spec chooses the e-mail under its own prefix and the password, so it already knows them, and the question and answer are not read back by any spec of this slice. Found by the stage-7 spec writer for sign-in.
- **Abuse limits are ordinary settings, not test switches.** DR-07's limits read `SIGNIN_LIMIT_*` and `CREATE_LIMIT_*` from configuration, and their defaults are the floor values. Playwright's `webServer` takes an array, so the e2e config starts **two** new-application instances on one test database: a *suite* instance with raised limits, so the whole suite's setup and wrong-password specs from one client address (127.0.0.1) are not refused; and a *limits* instance with the default settings. The `[QR-12]`/`[QR-13]` new-only specs run against the limits instance as a separate Playwright project.
- **QR-15 test** (integration): `[QR-15] no test route exists in any configuration`. It starts the app with every environment variable the repository mentions switched on and checks that `/__test/*`, `/test/*` and `/api/test/*` answer 404. A lint rule in `e2e/` forbids `request.post`/`fetch` in drivers. That rule is already required ("no test-route reads in drivers").

#### How it meets the requirements

- **S-01.01.\***: creation specs use the page itself; no setup is needed beyond a unique prefix. S-01.01.04 / QR-05 (duplicate, case-insensitive): `givenApplicantAccount`, then create again with different case, on both targets. S-01.01.07 / QR-07 / QR-08 (what is stored) and S-01.01.08 / QR-10 (database down) are integration tests. Neither application shows them on a page, so they never needed a route.
- **S-01.02.01–06, S-01.02.08**: each sign-in spec starts from `givenApplicantAccount`. That covers wrong password, unknown e-mail, case and spaces at sign-in, remember-me (QR-01, QR-02: close and reopen the context), return address (S-01.02.06, OBS-03) and repeated failures (S-01.02.05 legacy pin vs QR-12 new behaviour). **Not met by parity:** "an account marked inactive still signs in" (S-01.02.08). Neither application has a page that marks an applicant inactive (legacy: only `Authorized/CommitteeList.aspx.cs` touches an active flag, and not for accounts), so this criterion is held by an integration test and a `one-side-only` entry. DR-09-b would make the new side testable, but legacy would still lack a page.
- **S-01.03.01 / QR-03**: two contexts sign in to one account made by setup, and one signs out.
- **S-01.04.01–02**: header and menu after setup and sign-in. **S-01.04.06** (name matches a staff login) needs a staff permission record. That data belongs to the unbuilt staff part on both sides: integration test or not covered by parity, the same under any DR-09 choice except c.
- **S-01.07.\***: the error page and markup refusal need no data.
- **QR-15 (floor)** holds as strongly as it can: nothing exists that could be left switched on. **QR-16, QR-17**: there is no seeding path that could create accounts or build links. **QR-12/13 (floor)** are tested at their default values on the limits instance.

#### Differences from legacy a user could observe

None. Users cannot see how tests prepare data. The two-instance arrangement only changes test configuration.

#### Cost

- **Build:** the smallest of the three options. One driver method per target, and the legacy one has to exist anyway. There is no server module, no setting, and no review of a route's own safety.
- **Run:** none in production.
- **Test:** about 1–2 s per account on the new application for each spec that needs one (≈ 25 specs, so under a minute on Linux). There is no extra Windows time, because legacy setup is identical. The second app instance adds a few seconds of start-up. The weak point is coupling: **setup goes through the create-account story** (the parity skill, rule 6, warns against this). If creation regresses, every sign-in spec turns *broken* with a `setup:` error, not *regression*. The cause shows, but noise follows. This holds only while creation is unchanged on purpose. The slice's planned changes in creation (long or padded e-mail, the QR-13 limit) are kept out of setup's path by the rules above.
- **Reverse later:** low. Specs call only `driver.givenApplicantAccount()`, so moving to DR-09-b changes `drivers/new.ts` plus a server router and its QR-15 test, and no spec changes. The trigger to reverse is clear: the first later slice whose preconditions the new application cannot create through its own pages (for example a position in a given state while the staff part is not built).

#### Risks and unknowns

- **Cascading failures** if creation breaks (see above). The `setup:` prefix keeps triage honest but does not reduce the noise.
- **Limit settings misused.** A deployment could copy the suite's raised limits. Mitigation: defaults are the floor values, and the suite instance's values are set only in `playwright.config.ts`, never in `.env.example`.
- **Data the slice's pages cannot make** (inactive account, staff-login name) stays out of parity on the new side. This is no worse than on legacy, but it is a real gap.
- **Spike (optional, ≤ 1 hour):** start two `webServer` entries against one SQL Server container in CI, and run 30 setups plus the QR-12/13 specs. If both instances start reliably and the suite stays under 3 minutes, adopt this as written. If not, keep one instance and run the limits specs in a separate CI step with default settings. This changes the pipeline layout, not the decision.

### DR-09-b: Test-only routes, switched on by configuration

#### The alternative

The new application's backend has a small set of test-only HTTP routes under `/__test/`. They are registered only when the setting `TEST_ROUTES_ENABLED=true` is present at startup. Without it they do not exist and answer exactly as any unknown path does. The new driver's `given…` setup actions call these routes through Playwright's `request` context. The routes only create or clear state. They never return anything a spec would read.

#### What would be built

- **Module** `server/src/testing/testRoutes.ts`. It exports one router or plugin. `server/src/app.ts` loads it with a dynamic `import()` only when the setting is on, so with the setting off the code is never loaded. The setting is parsed in the existing configuration schema (`zod` 4) and defaults to `false`. If it is on, two more checks apply. A `TEST_ROUTES_TOKEN` of at least 32 characters must be set, or startup fails. Every request must send that token in the `X-Test-Token` header, compared in constant time; without it the route answers the ordinary 404. Startup logs one warning line saying the test routes are on.
- **Routes** (only what the slice needs):
  - `POST /__test/accounts` takes `{email, password, securityQuestion, securityAnswer, active?}` and returns `201 {id}`. It calls the same account service that account creation uses, so hashing, trimming, the creation event (QR-07) and the blank profile all match. It skips the HTTP page, the creation limit and the session.
  - `DELETE /__test/rate-limits?client=…&account=…` clears the attempt counters for one key. It uses the limiter library's own call: `rateLimiter.delete(key)` in `rate-limiter-flexible`, or `resetKey` in `express-rate-limit`, whichever the rate-limit decision picks. Every parity spec signs in from the same loopback client, so without this the per-client limit (QR-12, QR-13) would trip across unrelated specs.
- **Driver** `e2e/drivers/new.ts`: `givenAccount(…)` and `givenFreshLimits()` call these routes. Any non-2xx answer throws `setup: …`. On legacy, `givenAccount` goes through the create-account page with the agent's `rr-c4-` prefix, and `givenFreshLimits` does nothing because legacy has no limit.
- **CI**: the new-target job sets `TEST_ROUTES_ENABLED=true` and a token generated for each run (`openssl rand -hex 32`). The `.env.example` file and every other job leave the routes off.
- **Spec lint rule**: in `e2e/drivers/`, `/__test/` may appear only inside methods whose names start with `given`, and the response body may not be returned. A fixture that breaks the rule tests the lint.

#### How it meets the requirements

- **QR-15 (floor).** Off by default and absent when off. The integration test `[QR-15] test routes answer 404 unless enabled` runs three cases. With the setting unset, `/__test/accounts` must give the same status and body as a random unknown path. With the setting on but no token, it must also give 404. With the setting on and the token, it must give 201. A further startup test checks that the setting on without a token fails startup.
- **S-01.02.02–.05, S-01.02.08, S-01.03.01, QR-01–QR-03.** These sign-in and sign-out specs need an account that already exists. On the new application it comes from the route, so they do not depend on the create-account page that S-01.01 tests (parity-contract: setup must not rely on another story's UI).
- **S-01.01.04 / QR-05.** The duplicate-address spec creates the first account through `givenAccount` and the second through the page.
- **S-01.02.08, "An account marked inactive still signs in".** `active:false` makes the precondition possible on the new application. On legacy no applicant page can produce it, so that test is `one-side-only` (new only), or its legacy driver throws `setup:`.
- **QR-12, QR-13.** `[S-01.02.05] [QR-12]` and `[QR-13]` are new-only specs. They call `givenFreshLimits()` first, so they start from zero and are independent of run order.
- **QR-17.** Test accounts come from routes when a spec needs them, not from a seed. The reference-data script stays free of accounts.
- **QR-16.** The routes build no links and no redirects.
- **Gap.** The routes cannot put the database in a failed state (S-01.01.08, QR-10). Those stay integration tests, which is the plan already.

#### Differences from legacy a user could observe

None. With the routes off they do not exist, and legacy has nothing comparable. The floor item behind them (QR-15) cannot be seen by a user, so no entry in `docs/differences.md` is needed. If the operator wants every floor item listed, the entry would be `approved-change`.

#### Cost

- **Build.** About 120 lines of server code, two driver methods, one lint rule with its fixture, and four integration tests. Less than a day.
- **Run.** Zero in normal operation: the code is not loaded.
- **Test and CI.** One HTTP call per setup, a few milliseconds, against an application already running. No database credentials or SQL tooling in the Playwright job, and no second copy of hashing or normalization in test code. The legacy job is not affected.
- **Reverse later.** Low. The routes have exactly one kind of caller, the `given…` methods of `new.ts`, and specs never see them. Switching to direct database scripts (the parity skill's first preference) would mean rewriting two driver methods and deleting one module. Specs, exceptions and the lint stay as they are. The one cost is that a script would need its own way to hash passwords and record the creation event.

#### Risks and unknowns

- **Misconfiguration in a future deployment.** The routes would let anyone create accounts without the creation limit, which bypasses the floor (QR-13). The mandatory token and the startup warning reduce this. They do not remove it, because nothing is deployed in this run that could test it. A design statement should forbid the setting in any deployment manifest. The audit can check for this; a test cannot.
- **Shared code hides creation bugs.** Setup on the new application runs the same service as account creation, so a fault in that service also shapes the setup data. The S-01.01 specs still drive the real page and would catch the fault. Legacy setup goes through its page.
- **The limiter key may not match.** If the limiter keys clients by an address that Playwright's `request` context does not share with the browser (for example, a proxy header), resetting by client may miss. **Spike:** at most 1 hour. Sign in wrongly N times from the browser, call `DELETE /__test/rate-limits` from `request`, then sign in. If that succeeds, keep the design. If it fails, the route clears every counter (test-only, acceptable), or the limiter's key function is fixed to the socket address. The second choice also bears on QR-16-style header trust.
- **Library API names.** `rate-limiter-flexible`'s `delete(key)` and `express-rate-limit`'s `resetKey(key)` must be checked against the version the rate-limit decision chooses.

### DR-09-c: Setup through the database

#### The alternative

The new application has **no test-only routes at all**. The new-target driver's `given…` actions write their preconditions straight into the new application's SQL Server database from the Playwright process, by calling the backend's own data-access functions (not hand-written SQL), so a row set up for a spec is the same row the application would have written.

#### What would be built

- `e2e/setup/new-db.ts`: a small module, used only by `e2e/drivers/new.ts`, exporting write-only setup functions such as `givenAccount({ email, password, securityQuestion, securityAnswer, active? })`. It imports the backend's account repository and password-hash module from the workspace package (`backend/src/accounts/…`) and runs them in one transaction, so the account, its `Create` event and its blank profile are written exactly as account creation writes them (S-01.01.07).
- Connection: the same database driver the backend uses (`mssql` on `tedious`, or whatever DR-04 chooses), with the connection string from `E2E_NEW_DB_URL`. No default: if unset, the setup throws `setup: E2E_NEW_DB_URL not set`, which triage reads as **broken**, not as a regression (parity contract, "Setup actions").
- A guard in the module: it refuses to run unless the database name matches the test pattern (for example `rrc4_test`). That stops a wrong variable from pointing the runner at a real database.
- Legacy side unchanged: the legacy driver's `givenAccount` creates the account through `/Login/CreateUser.aspx` and then signs out, with an `rr-c4-<agent>-` prefixed e-mail, as the brief requires.
- Spec lint additions: `new-db.ts` may export only functions whose names start with `given`, and those functions return `void` or an id. No driver may import the backend except through this module. Each rule has a fixture that breaks it.
- CI: none extra. The new-target job already has SQL Server as a service container on `localhost:1433` (`ci-node.yml`), and the runner reaches it. Locally it uses the Docker SQL Server.

This is the first means the parity contract itself prefers ("a script against the target's data store … a test-only seeding endpoint … an API, and last an admin screen", `parity-e2e/references/parity-contract.md:33`).

#### How it meets the requirements

- **Preconditions the slice needs.** The main one is "an account exists" for S-01.01.04 (duplicate refused, also by letter case; QR-05), S-01.02.02–.05 and .08 (sign-in, remember me, failure, repeated failures, comparison rules), S-01.03.01 and QR-03 (sign-out, two browsers), and S-01.04.02 (signed-in header). `givenAccount` covers all of them.
- **States legacy's applicant pages cannot produce.** An inactive account (S-01.02.08, "an account marked inactive still signs in") and an account whose name equals a staff login (S-01.04.06) are one column away. Legacy still has to reach them through its own pages (staff pages, as the brief allows), so the alternative does not remove that work on the legacy side.
- **S-01.01.\* creation stories** are what the specs test, so they never use setup; they go through the page on both targets.
- **QR-12 / QR-13 (attempt limits, floor).** Setup does not go through the create or sign-in endpoints, so it does not spend the per-client creation budget. With every spec running from `localhost`, setup through pages (DR-09-a) would trip QR-13 within a run unless the limit were loosened for tests. Specs that test the limit still need the limiter's counters to start empty. If the counters live in the database, setup can clear them for the spec's own account. If they live in memory, it cannot, and specs must use fresh accounts (which they do anyway).
- **QR-15 (test-only routes off unless switched on, floor).** It is met in the strongest way: there are none. Its test becomes `[QR-15] the application exposes no test-only route`, which checks the route table and probes `/test/*` for 404. There is no switch that could be left on in production.
- **QR-08.** Setup hashes passwords with the application's own hash module, so no clear-text password is written, and the integration test that scans the database stays valid.
- **QR-17.** Test accounts come from setup at run time. The reference-data script stays free of them.
- **Driver rule** ("never read from a test API what a user would read"): the module writes and never reads, and the lint enforces that.

**Where it does not meet one:** a precondition that lives only in the application process cannot be written into the database. That covers a signed-in state if DR-03 picks a self-contained cookie ticket, and in-memory limiter counters. Those specs must sign in through the page, which is acceptable because sign-in is its own story.

#### Differences from legacy a user could observe

None. This decision is test infrastructure: the application a user reaches is identical whether setup exists or not, and no route is added.

#### Cost

- **Build:** small, roughly one module of under 100 lines plus two lint rules with fixtures. It reuses repository code that account creation needs anyway.
- **Run:** nothing in production. In tests, a database transaction per setup, much faster than driving the creation page.
- **Test / CI:** no extra service or job, and no Windows minutes, because legacy setup is unchanged. It is faster than page-based setup on the new target.
- **To reverse:** low. Every caller goes through the driver's `given…` interface, so moving to test routes (DR-09-b) means replacing the body of `new-db.ts` and adding the routes, with no spec changes.

#### Risks and unknowns

- **Coupling to the schema.** Setup moves with migrations. Reusing the backend's typed repository turns most breakage into compile errors, not silent wrong rows.
- **Bypassing the application's rules.** Setup can write rows the application would never write. Mitigation: only repository functions are exposed, and no raw SQL.
- **The runner must reach the database.** That holds for CI and local Docker. It would fail if the new application ever ran where the runner cannot see its database (no such target is planned). It fails loudly as `setup:`.
- **Cross-boundary import.** Importing backend TypeScript into the Playwright process (ESM/CJS, path aliases, the driver's own `tsconfig`) may need build tweaks.
- **Spike (about 2 hours):** from a Playwright test, import the backend repository, create an account in the Docker SQL Server, then sign in through the new application's page.
  - If it works, adopt as written.
  - If the import is awkward, fall back to a tiny `tsx` script that the driver runs as a child process. It is the same idea with a slower setup.
  - If the hash module or connection cannot be shared cleanly, DR-09-b (test routes) becomes the better choice.

## Appendix B: the attack

Written by a separate subagent that wrote none of the alternatives, testing each against the named requirements. Story criteria are cited as they stood before record REV-02 moved the criteria that need the campus sign-on to S-09.01.01; for example, S-01.02.07 criterion 2 (and S-01.04.01 crit. 3 and S-01.04.03 crit. 2, their CAS parts) are now criteria of S-09.01.01.

### Attack on DR-09: how parity specs set up data on the new application

Sources checked: context, decisions, E-01 stories, QR-01..20, the parity contract and config template, `ci-node.yml`, and the legacy provider and schema.

#### A problem all three share, and that only (a) faces

Under the floor, QR-12 limits failed sign-ins per client and QR-13 limits creations per client. Every new-target spec runs from one client (127.0.0.1). That is true whatever DR-09 decides, because several kinds of spec go through the pages on purpose:
- the S-01.01.* creation specs (roughly 15–20 creations);
- the S-01.02.04 failure specs (about 5 failed sign-ins);
- the **S-01.02.05 legacy-bug pin**. It runs on the new target too, where it is expected to fail, and it makes about 12 wrong sign-ins (OBS-02).

At floor values these trip the per-client limits partway through a run, and every later new-target spec is refused: a cascade of regressions that depends on run order (`workers: 1`, `playwright.config.ts:13`), with no retry to mask it.

- **(a)** deals with this directly: a suite instance with raised limits, and the default limits on a separate instance.
- **(b)** handles it only for the QR-12/13 specs, through `givenFreshLimits()`. The rest of the suite still trips the limits.
- **(c)** sees the problem only for setup ("setup … would trip QR-13"). It misses that its own creation specs and failure specs trip it too.

Neither (b) nor (c) is complete without fixing this.

#### DR-09-a: setup through the new application's pages

| Requirement | Verdict | Reason |
|---|---|---|
| Parity contract, setup rules (`parity-contract.md`, "Setup actions") | **fails** | Pages come last in the preference order, after an admin screen. The rule says setup "must not rely on what that story's specs assert", yet `givenApplicantAccount` relies on S-01.01.06: success leaves the form without an error. (a) admits this and accepts the cascade. |
| S-01.02.02–05, S-01.03.01, S-01.04.02, QR-01–03 | at risk | They hold while creation works. If creation regresses, about 25 specs go `broken`. Triage still classes them correctly, but the run says nothing about sign-in. |
| S-01.02.08 "inactive still signs in" | holds as an integration test | The claim checks out. No legacy page can deactivate an account: `UpdateUser` throws "not implemented" (`Recruitment.Providers/CAESDOMembershipProvider.cs:735-738`), and the only `UPDATE Accounts` statements change passwords (`CreateScheema.sql:1087`, `:1177`). So parity cannot cover this criterion under any of the three options. |
| QR-12, QR-13 (floor) | at risk | The two-instance plan works only if limiter state is **per process**. If DR-07 picks SQL Server counters (DR-07-b, or DR-07-c with its SQL store), both instances share one database and therefore one set of counters. The suite instance's creations would then count against the limits instance, so QR-13 is refused early and the outcome depends on order. A second gap: if `[QR-12]`'s own setup runs on the limits instance after `[QR-13]` has used up the creation budget, setup fails. Setup has to go through the suite instance, and (a) does not say so. |
| QR-15 (floor) | holds, trivially | No routes exist. However, QR-15's wording ("Test-only routes (used by specs to set up data…)") and its planned test title `[QR-15] test routes answer 404 unless enabled` both assume routes, so the QR document has to be rewritten. |
| Testing rules | at risk | **Hidden cost:** `parity.py compare` treats every Playwright project as a target compared with the baseline (`parity-contract.md`, "Outcomes"; "one Playwright project per target"). A third project, "new-limits", would show every suite spec as *missing*, which counts as a regression. The other choice is to move `[QR-12]`/`[QR-13]` out of the parity run. Either way `targets.json` and `parity.py` have to change, and changing them is a gate change under the merge rule. |

Factual claims:
- `webServer` accepting an array: correct. "1.5x, current in 2026": unsupported, immaterial. S-01.04.06 needing staff data: correct.

#### DR-09-b: test-only routes behind a setting

| Requirement | Verdict | Reason |
|---|---|---|
| Parity contract, setup rules | holds | Second preferred means; independent of the S-01.01 UI. |
| CLAUDE.md, "Setting up and reading are different" | holds | This is the only mechanism the run brief names for the new side ("through a test-only route"). |
| QR-15 (floor) | holds | Its three-case integration test matches the QR's wording. **At risk on DR-02:** under DR-02-b (a single-page app with a history fallback), an unknown `GET` returns `index.html` with 200. "Same status and body as a random unknown path" would then not be a 404, and the QR-15 title says 404. The test has to probe with `POST` or define what "unknown" means. |
| QR-12, QR-13 (floor) | **fails as written** | See the shared problem above. `givenFreshLimits()` protects only the limit specs. **Fix:** call `givenFreshLimits()` in the common fixture before **every** test (legacy does nothing; `workers: 1` makes this safe). That clears the cascade without a second instance and without touching `parity.py`. |
| QR-13 bypass | at risk | Account creation through the route ignores the creation limit, and the reset route cancels QR-12 entirely. If the setting is ever on in a deployment, two floor items are switched off. The token reduces this risk; only an audited statement (no deployment manifest sets it) addresses it. |
| S-01.02.08 `active:false` | **economy: fails** | No legacy page can produce an inactive account (see above). The parameter builds data for a test that can only run on one side, and an integration test holds the criterion anyway. Drop `active`. |
| Economy, token | at risk | No QR asks for the token; defensible only as a design statement backing QR-15. |

Factual claims:
- `express-rate-limit` does have `limiter.resetKey(key)`, and `rate-limiter-flexible` does have `delete(key)`. Both are correct.
- Under DR-07-b (own SQL counters) the reset route needs its own code, an unmentioned coupling.
- "The code is never loaded" holds at runtime only; a bundled backend still ships the module unless marked external.

#### DR-09-c: setup through the database

| Requirement | Verdict | Reason |
|---|---|---|
| Parity contract | holds | First preferred means; citation correct. |
| CLAUDE.md testing rule | at risk | The brief allows the new side to be set up "through a test-only route". A database script is not forbidden, but it is not the sanctioned means either, and QR-15's wording would need rewriting, as for (a). |
| QR-07, QR-08 | at risk | The claim that rows are written "exactly as account creation writes them" is true only if the trimming, event and profile logic sits in the repository called here. If it sits in a service, as (b) assumes, then (c) either imports the service (and its configuration and mailer dependencies) or repeats the orchestration. |
| QR-12, QR-13 (floor) | **fails as written** | It suffers the shared problem. It can clear counters only if they are stored in SQL. With in-memory counters (DR-07-c in memory) it has no remedy at all short of (a)'s second instance. |
| S-01.04.06 "one column away" | **wrong** | The new schema will have no staff permission store, because the staff part is not built. On legacy the precondition means an applicant account named after a staff login such as `staff01`. That account would break the VM's `rr-c4-` prefix rule and could not be deleted. It is not reachable under any option. |
| S-01.02.08 `active?` | economy: fails | Same as (b). |
| QR-15 | holds, trivially | Same as (a). |
| CI coupling | at risk, hidden | The fixtures import both drivers. `new.ts` imports `new-db.ts`, which imports backend code and `mssql`. The **Windows legacy job** would then have to install and transpile the backend workspace, unless the import is lazy. Playwright's TypeScript transform does not reach workspace packages linked under `node_modules`, so they need a build step. The `mssql` pool must also be closed in global teardown, or workers hang. |

#### Couplings with other decisions

- **DR-07 (store) is the main coupling.**
  - In-memory store: (a)'s two instances work, (b)'s reset works, and (c) cannot reset at all.
  - SQL store: (a)'s two instances share counters and fail; (b) needs custom reset code; (c) can reset.
- **DR-02:** the 404 behaviour of unknown paths (QR-15 test, for (b)), and how backend code is packaged (for (c)).
- **DR-01:** service/repository split of creation code (for (c)).

#### Verdict

**DR-09-b survives best**, with three amendments:
1. call `givenFreshLimits()` from the common fixture before every test;
2. drop `active`;
3. turn "no deployment sets `TEST_ROUTES_ENABLED`" into a numbered statement that is audited, and either keep the token as a design statement that serves it or drop the token.

Reasons: it is the only means the brief names; it keeps setup off the S-01.01 UI; it matches QR-15 as written; and with the fixture-level reset it solves the per-client limit problem without a second instance or a `parity.py` change (a gate change).

**What would change this:**
- If DR-07 picks a SQL counter store and the operator wants no test surface at all, choose **c**, with a lazy import and a fixture that clears the counters.
- If the operator rejects any route that can bypass a floor limit, choose **a**. It must then (i) use an in-memory limiter (per process), (ii) run limit-spec setup through the suite instance, and (iii) keep `[QR-12]`/`[QR-13]` out of the parity comparison.

**Spike (≤ 1 hour, before DR-07 is settled):**
- Run the planned new-target suite at the floor values DR-07 proposes, with no resets, and count the creations and failed sign-ins per client. This shows whether the shared problem is real at those numbers.
- Then repeat (b)'s own spike: fail several sign-ins in the browser, reset the counters from the `request` context, and sign in. This checks that the browser and the `request` context share one limiter key.

## Change log

- Created with the design pull request.
- Revised in the same pull request after the design attack (`docs/design-attack.md`).
- Approved by the operator in his review of 2026-12-04 on `86f92c5`.
- After the approval (commit `ec7ec8d`, logged in `docs/design-changes.md`): appendix A's note on the subagents' inputs names record DSN-02.
- After the approval: commit `ec7ec8d` edited this record's decision and summary for the separate API then proposed, which the rules forbid for an approved record; `b5a6860` restored them as approved and marked the parts the API would replace (`docs/design-changes.md`).
- After the operator chose shared rules (#424), DR-11 no longer amends this record; its status line says approved only.
- After the approval: a note in appendix A that `givenApplicantAccount` takes `{ email, password }` and returns nothing, as A24 requires (logged in `docs/design-changes.md`).
- At handover (logged in `docs/design-changes.md`): appendix A's note on the parity contract names where the process files were archived, in the knowledge base.

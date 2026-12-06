# DR-07: Limiting repeated attempts

Status: approved by the operator (his review of 2026-12-04 on commit `86f92c5`, pull request #423).

## Decision

Sign-in and account creation are limited by `rate-limiter-flexible`, with counters in the memory of the one application process. A sign-in attempt is counted per account and client, per account, and per client, before the password is checked, and given back on success.

## Summary

- **Chosen limits** (each held by a test at these numbers):
  - per account and client: 10 failed sign-ins in 15 minutes, then 15 minutes refused, even with the right password;
  - per account, from any client: 50 failed sign-ins in 15 minutes, then 15 minutes refused, so one person cannot lock out an applicant from everywhere;
  - per client address (IPv6 grouped by /64): 100 sign-in attempts in 15 minutes;
  - account creation: 20 per client address per hour.
- **Cost:** counters live in one process. A restart clears them, and a second process would not share them, so "runs as one process" is a commitment (A13).
- The limit is a difference users can see: an `approved-change` under the floor (B-04, S-01.02.05).
- **Rejected:** no limit, as legacy has, which breaks the floor. Also rejected: hand-written counters in SQL Server, about 150 lines of locking SQL where a maintained library exists.
- **Revisit if:** the application must run as more than one process, or keep blocks across restarts (add a small SQL Server store to the same library), or the per-account block log shows lock-outs (section 11).

## Read first in the briefing

Walkthrough 1, step 8 (signing in); glossary entries "Security floor", "Difference kinds".

---

## Appendix A: the alternatives

Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md` (for DR-11, added after the operator's first review, `records/DSN-02-dr11-subagent-inputs.md`); `parity-contract.md` is the parity skill's contract (archived at handover in the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/.claude/skills/parity-e2e/references/`).

### DR-07-a: As legacy, no attempt limit

#### The alternative

Build no limit on repeated sign-ins or account creations. The new application answers every failed sign-in with legacy's one failure message, however many come and however fast, and accepts any number of account creations from one client. The missing floor item is listed in `docs/differences.md` and QR-12 and QR-13 are reported as **not met**.

#### What would be built

- **Nothing for limiting.** No middleware, no counter table, no library. The sign-in handler checks the password and either signs in or shows "Your login attempt was not successful. Please try again." The create handler validates the fields and inserts the account.
- **No record of failed attempts.** This matches S-01.02.05 ("Failed attempts are not recorded anywhere"). The only account event stored is the creation event (QR-07).
- **One configuration seam, so a limit can be added later without touching the handlers:** both POST routes go through one named route group (for example `authRoutes` in `server/src/routes/auth.ts`). A later limiter is then one `app.use` on that group. This is a convention, not code, so it costs nothing now.
- **Tests:** the parity spec `[S-01.02.05] repeated failed sign-ins are not limited` (12 wrong passwords, then the right one signs in) runs and passes on both applications. It needs no exception entry.

#### How it meets the requirements

- **S-01.02.05** (failures not limited; the right password works at once; nothing recorded): met exactly, with a parity spec that passes on both sides. No other alternative meets this story as written. Each of them changes it into an `approved-change`.
- **S-01.02.01–04, S-01.02.06–07** (sign-in form, wrong password message, remember-me, return address): not affected. The failure message stays the same for an unknown user and a wrong password, so this alternative adds no way to discover accounts. A limiter's refusal message could add one if it differs between "locked account" and "unknown account".
- **S-01.01.\*** (create account): every creation behaves as in legacy. A parity run that creates many accounts from one runner address is never refused (see Cost).
- **S-01.03.\*, S-01.04.\*, S-01.07.\***: not affected.
- **QR-03** (several browsers at once): not affected.
- **QR-05** (one account per address under concurrency): not affected, because the unique key holds it.
- **QR-12 (floor): NOT MET.** No test `[S-01.02.05] [QR-12] repeated failed sign-ins are refused for a while` or `[QR-12] sign-in limit counts per account and per client and expires` exists. It is reported as not met.
- **QR-13 (floor): NOT MET.** The same applies to account creations per client.
- **QR-14**: not built in this slice in any case. The same choice made later would leave it unmet as well.
- **QR-10, QR-11, QR-15–QR-20**: not affected.

This alternative **breaks a fixed constraint.** The brief says the floor "applies to what is built, whatever legacy does". The defects rule allows only four kinds of difference, and "a floor item left out" is none of them. Under the brief, this is a **regression**, listed with a recommendation. It is not an allowed difference.

#### Differences from legacy a user could observe

- **None.** That is the whole case for this alternative. The difference it creates is from the operator's floor, not from legacy. In `docs/differences.md` it would appear as a regression against QR-12 and QR-13, with the recommendation to adopt a limit. No allowed kind fits it: it is not `approved-change` (nothing changes), `legacy-bug`, `unobservable-fix` or `one-side-only`.

#### Cost

- **To build:** zero.
- **To run:** zero. No table grows, no store, no cleanup job, no shared state across processes.
- **To test:** lowest of all the alternatives.
  - The parity spec for S-01.02.05 runs on both sides and needs no exception entries. A limit needs two: the legacy pin and the new behavior.
  - No new-only e2e or integration tests for QR-12/13.
  - **No interference between specs.** On CI every parity spec comes from one runner address, and the scaffold, the create-account specs and the sign-in specs all create accounts and fail sign-ins on purpose. With no limit, no spec can be refused because an earlier spec used up a per-client budget. Any limiter has to handle this, by setting the limits per test, using a test-only reset route, or isolating the client key, and each of those is a new way for specs to be order-dependent or flaky (the brief forbids retries).
- **To reverse later: low, the lowest of this decision's alternatives.** Adding a limit later means:
  - one middleware or library on the auth route group;
  - perhaps one new table (an additive migration, with no data to migrate, because counters are short-lived);
  - changing the S-01.02.05 parity spec into an `approved-change` pair;
  - adding the QR-12/13 tests.

  No stored data or URL depends on there being no limit. By contrast, reversing a chosen limiter (its store, its keys, numbers the users have learned) costs more.
- **Cost to the run's outcome: high.** Two floor requirements are reported as not met. The operator called the floor "decided" and said not to reopen it. Choosing this alternative is a deviation that the design gate is likely to reject. If it is rejected, the design round is lost and the limiter is designed late.

#### Risks and unknowns

- **Security exposure (certain, not speculative).** Online password guessing against applicant accounts has no limit: OBS-02 shows 12 tries in 5 seconds. Account creation can be scripted without limit (legacy's NoBot control is never checked, `RecruitmentWeb/Login/CreateUser.aspx.cs:25-56`). Applicant accounts lead to personal data in applications, so this is exposure of data in the sense of the defects rule. That argues that even legacy's behavior here is a fixable defect, separately from the floor.
- **The mitigation is outside the application, and nothing here can prove it.** A limit can be placed in front of the application at deployment, for example a reverse proxy or a web application firewall. But nothing is deployed in this run, so no test can show it, and QR-12/13 still cannot be shown to hold.
- **Governance risk.** The design reviewers and the operator may treat choosing this as reopening a constraint. The honest position is to put it forward only as the baseline that the other alternatives are measured against, and not to recommend it.
- **Spike:** none needed for this alternative itself, because nothing is unknown about building nothing. One small spike would help the decision as a whole:
  - **Question:** on CI, how many failed sign-ins and account creations does the planned slice suite make from one client address within a window?
  - **Effort limit:** about one hour, by counting in the spec list.
  - **What the result changes:** if the counts are well under any reasonable limit, the testing advantage of this alternative disappears and nothing favors it. If they are not, the chosen limiter must include a test-isolation design (for example limits set by configuration on CI), and that design should be written into the decision record.

### DR-07-b: Counters in SQL Server, hand-built

#### The alternative

Every sign-in and account-creation attempt is checked against an attempt log in the application's own SQL Server database: a sliding window counted per account and per client address for sign-in, and per client address for creation. While over a limit the attempt is refused with a message, before any password is checked. The limiter is about 150 lines of our own code behind one interface.

#### What would be built

- **Table** `auth.AttemptLog(Id bigint identity PK, Bucket varchar(20), KeyHash binary(32), AttemptedAt datetime2(3))`, index `(Bucket, KeyHash, AttemptedAt)`. Buckets: `signin-account`, `signin-client`, `create-client`. `KeyHash` is HMAC-SHA-256 under a server secret of the trimmed, lower-cased e-mail (the same case-insensitive matching legacy uses, S-01.02.08) or of the client address (IPv4 whole, IPv6 its /64). Neither addresses nor typed user names are stored in clear. A mistyped user name can hold a password, so this matters.
- **Module** `server/src/limits/attemptLimiter.ts`, using the `mssql` driver (12.x, current). It has two calls:
  - `reserve(keys, now)` runs one transaction. For each key it does `INSERT … SELECT … WHERE (SELECT COUNT(*) … WITH (UPDLOCK, HOLDLOCK) WHERE Bucket=@b AND KeyHash=@k AND AttemptedAt > @now-window) < @limit`. If any insert affects 0 rows, the transaction rolls back and the call returns `refused`, with the seconds until the oldest counted row ages out. The range lock makes parallel guesses count one by one; no lock is held during hashing.
  - `forgive(reservationIds)` deletes the account reservation after a successful sign-in, together with that account's earlier failures. The client row stays.
  - Each call also deletes up to 100 rows older than the longest window. The slice has no scheduled work, so this is how old rows go.
- **Clock and numbers** are injected through configuration. The defaults in the repository are the production numbers:

| Limit | Default | Reasoning |
|---|---|---|
| Failed sign-ins per account | 10 in 15 min | Small enough to make guessing useless (≤ 960 a day, well under NIST SP 800-63B's 100-consecutive ceiling). Large enough that a forgetful user rarely meets it, and that someone typing a victim's address locks it for at most 15 minutes. |
| Failed sign-ins per client | 30 in 15 min | Stops password spraying across accounts from one address. Leaves room for a shared household or lab address. |
| Account-creation submissions per client | 10 in 60 min | Counts every submission that reaches the server, whether it succeeds or not. That covers bulk sign-up and probing for "already in use". One person fixing password-rule errors stays far below it. |

- **Refusal.** Refused attempts are not counted, so an attacker cannot extend a lockout forever. The page stays as it is with the fields kept as after a failure (S-01.02.04), and the failure text is replaced by *"Too many unsuccessful attempts. Please wait 15 minutes and try again."* (creation: *"Too many accounts have been requested from your network. Please try again later."*). The API answers 429 with `Retry-After`.
- **Client address:** the socket address by default. `TRUST_PROXY` (off by default; the floor forbids unsafe defaults) names the proxy hops to trust for `X-Forwarded-For`.

#### How it meets the requirements

- **QR-12**: refused while over the limit, even with the right password. The check comes before verification. Counted per account and per client. Integration test with a controlled clock: `[QR-12] sign-in limit counts per account and per client and expires`. e2e (new): `[S-01.02.05] [QR-12] …`.
- **QR-13**: the creation bucket. `[QR-13] creation limit per client expires`, plus the e2e test.
- **QR-10**: the limiter lives in the same database as the accounts, so it adds no new way to fail. With the database down, the reserve fails and sign-in shows legacy's failure message (S-01.02.04: "the error is swallowed"). Creation shows "Your account was not created…" (S-01.01.08). Both fail closed. No one is signed in.
- **QR-11**: no second store to health-check.
- **QR-08**: keys are HMAC'd, and no password reaches the log.
- **S-01.02.04**: unknown e-mails and wrong passwords count alike, so the refusal does not reveal whether an account exists. The over-length user-name case counts as a failure.
- **S-01.02.05**: deliberately not met (the floor overrides it). Other slice stories (S-01.01.*, S-01.03.*, S-01.04.*, S-01.07.*, QR-03, QR-05): no change below the limits.
- **QR-14** (reset/change): not built. The same module and buckets (`reset-account`, `change-account`) would serve it, so the problem is solved the same way everywhere.

#### Differences from legacy a user could observe

1. The 11th wrong sign-in for one address within 15 minutes, or the 31st from one client, is refused with the new message, even when the password is right. Legacy never refuses (OBS-02). This is an **`approved-change`** (floor). The legacy pin of S-01.02.05 (12 failures, then success) and the new behaviour are two exception entries.
2. The 11th account-creation submission from one client in an hour is refused. This is an **`approved-change`** (floor).

#### Cost

- **Build:** the table and migration, the module (~150 lines), its use in two handlers, and the configuration. About 1 to 1.5 days with tests. Most of the effort goes into the concurrency test (parallel guesses must not pass the limit).
- **Run:** one indexed insert per attempt; no new service.
- **Test:** This is the real cost. The parity suite creates many accounts and makes many failed sign-ins **from one address** (the CI runner), so the production defaults would trip QR-13 within a single run. The plan:
  1. A test-only route `POST /test/limits/reset`, off by default (QR-15, DR-09-b). Setup calls it before each spec. It is setup, not reading, so it is allowed.
  2. The limit specs run in their own Playwright project with one worker, after the others, so that no reset races them.
  3. The integration tests use the production numbers with an injected clock.

  The e2e job does not change the numbers. CI time is about unchanged.
- **Reverse later:** low to medium. Callers see only `reserve` and `forgive`. To swap in a library, replace the module and drop one table, and nothing user-visible changes. Re-tuning the numbers is a configuration change.

#### Risks and unknowns

- **Economy rule.** The brief says not to hand-write what a maintained library does. The honest defence: `rate-limiter-flexible` 11.6.2 has no SQL Server store of its own. It ships Memory, Redis, Mongo, MySQL, Postgres, SQLite, Prisma, Drizzle and others (checked in the 11.6.2 package). Its algorithm is a fixed window, not sliding. Using it on SQL Server means Prisma (only if DR-04-c is chosen) or an in-memory store that forgets on restart and does not hold across processes. If DR-04 picks Prisma, this defence weakens a lot. **This is the alternative's biggest weakness.**
- **Proxy:** if deployed behind a proxy with `TRUST_PROXY` unset, every user shares one client key, and 30 failures site-wide would lock out everyone for 15 minutes. Not detectable at start-up; documented as a risk.
- **Lockout by others:** anyone can hold a known address locked for 15 minutes at a time (the per-account key). This is accepted as the price of QR-12.
- **Correctness of the locking SQL:** a spike can settle it. Question: does `UPDLOCK, HOLDLOCK` on the counted range keep 50 parallel reserves to exactly the limit on SQL Server 2022 under READ COMMITTED (and with RCSI on)? Effort: 2 hours on a `spike/dr07-lock` branch. If it holds, build as written. If not, take `sp_getapplock` per key inside the same transaction, which costs serialized reserves per key but no design change.

### DR-07-c: A maintained rate-limiting library (`rate-limiter-flexible`)

#### The alternative

Limit sign-in failures and account creations with `rate-limiter-flexible`, following its documented "login endpoint protection" pattern: keys per account (by e-mail), per account and client together, and per client. Counters are kept in the library's **in-memory store** in the one Node process. SQL Server is **not** proposed as the store because the library has no SQL Server store (see Risks).

#### What would be built

- **Dependency:** `rate-limiter-flexible` ^11. Version 11.6.2 is on master in December 2026. It is ISC-licensed, has no runtime dependencies and ships TypeScript types. It needs Node 20 or later.
- **One module, `server/src/security/attempt-limits.ts`,** is the only code that imports the library. It exports `checkSignIn(email, ip)`, `recordSignInFailure(email, ip)`, `recordSignInSuccess(email, ip)` and `consumeCreate(ip)`. Each returns either `ok` or `{ blocked, retryAfterSeconds }`, taken from `RateLimiterRes.msBeforeNext`. The future password reset and password change (QR-14) would use the same module, so the same problem is solved the same way everywhere.
- **Limiters.** All are `RateLimiterMemory`. Every number is read from configuration, with these safe defaults:

| Key | Counts | Limit | Block |
|---|---|---|---|
| `signin:acct+ip` = normalized e-mail + client | consecutive failures; the key is deleted on success | 10 in 1 h | 15 min |
| `signin:acct` = normalized e-mail | failures from any client | 50 in 1 h | 1 h |
| `signin:ip` = client | failures | 100 in 24 h | 1 h |
| `create:ip` = client | create-account submissions that reach the server | 20 in 1 h | 1 h |

- **How keys are built.** The e-mail is normalized as at sign-in: trimmed and lower-cased (S-01.02.08). The key is built whether or not the account exists. The client is Express's `req.ip`. `trust proxy` is off by default and is set only from configuration, so `X-Forwarded-For` is ignored unless a proxy is declared. That meets the floor's "no unsafe default".
- **Order of checks at sign-in.** `get()` on all three keys comes before the password check, as in the library's wiki. A blocked key means the attempt is refused **even with the right password**, and the password is not checked. A failure calls `consume()` on the three keys. A success calls `delete()` on `acct+ip`.
- **Order of checks at account creation.** Creation calls `consume()` on `create:ip` before validation.
- **What the user sees when refused.** The form shows one text message, the same for every key, for example "Too many unsuccessful attempts. Please try again in N minutes." The page also answers HTTP 429 with `Retry-After`.
- **Logging.** One structured log line when a key becomes blocked, with the key kind and the client. It never contains a password (QR-08).
- **Test hook.** A test-only route, `POST /__test/limits/reset`, calls `delete()`. It is mounted only when the DR-09 switch is on (QR-15).

#### How it meets the requirements

- **QR-12: met.** Failures are counted per account and per client. A blocked attempt is refused even with the right password, with a message, and the block expires.
  - e2e (new): `[S-01.02.05] [QR-12]` makes 10 failures and then the right password, and expects the refusal.
  - integration: `[QR-12]` checks each key separately and that it expires. The limiter is built with short durations through configuration, or under Vitest's fake timers; the memory store uses `Date.now`/`setTimeout`.
- **QR-13: met** per client, with the same pattern. Tests: e2e (new) `[QR-13]` and integration `[QR-13]`.
- **QR-14: not built.** The module is ready for it.
- **S-01.02.04: kept.** Unknown e-mail and wrong password still give the same message. The per-account key exists for unknown e-mails too, so being blocked reveals nothing about whether an account exists. The "database unreachable gives the same failure message" criterion is unaffected, because the store does not use the database.
- **S-01.02.05 changes.** Legacy has no limit; see Differences.
- **S-01.02.02, S-01.02.03 and S-01.02.08: unchanged** below the limits. A successful sign-in clears the consecutive-failure key, so a user who mistypes now and then is never blocked.
- **S-01.01.*, S-01.03.*, S-01.04.* and S-01.07.*:** sign-out and the page frame are not affected. Creation is affected only past 20 submissions an hour from one client.
- **QR-05 and QR-10:** independent of this decision. **QR-11:** the memory store has no external dependency, so it adds nothing to the health check.
- **QR-20:** the refusal is shown as text on the page.

#### Differences from legacy a user could observe

1. **After repeated failed sign-ins the user is refused for a while, even with the right password, and sees a new message.** Kind: `approved-change` (floor; QR-12, bug B-04). The legacy spec for S-01.02.05 ("any number of failures…, then the correct password signs in") is excepted for the new target, and the new-only spec pins the limit.
2. **More than 20 creation submissions an hour from one client are refused.** Kind: `approved-change` (floor; QR-13).
3. **The 429 status and `Retry-After` header** are visible only in developer tools. They are listed under item 1.

#### Cost

- **To build:** small. It is one module of about 80 lines, four call sites, a configuration schema and one message. No migration and no table.
- **To run:** nil. There is no new service, and memory use is bounded by keys that expire.
- **To test:** integration tests need no database. The parity suite runs every target from one client (127.0.0.1 in CI). Specs use unique accounts per spec, so the per-account keys do not collide. The per-client keys (100 failures and 20 creations) must stay above what one whole-suite run makes. The CI configuration may raise them, and the e2e limit specs call the reset route first. This means a test configuration differs from production, and the design must say so.
- **To reverse later:** low to medium.
  - Every call goes through one module, so moving to a shared store means swapping the limiter class: Redis, which is new infrastructure, or a custom SQL Server store (see Spike).
  - Changing the numbers is configuration only.
  - Changing the keys means changing the tests that name them.
  - Nothing is persisted, so there is no data to migrate.

#### Risks and unknowns

- **No SQL Server store exists.** The library documents Redis, Valkey, Memcached, MongoDB, MySQL, PostgreSQL, SQLite, DynamoDB, Etcd, Prisma and Drizzle; its Prisma and Drizzle pages are tested on PostgreSQL. So "in SQL Server" means hand-writing a store, which the economy rule discourages.
- **The memory store is per process and lost on restart.**
  - Running two processes, or a cluster, would multiply the limits.
  - A restart clears all blocks.
  - This is acceptable only under a design statement that the application runs as one process. Nothing is deployed, so that statement cannot be broken in this run; it is audited, not tested.
- **Client identity behind a proxy.** If a proxy is added without setting `trust proxy`, every user shares the proxy's address, and the per-client limits become a global limit. Locking out everyone on a shared network, such as a campus NAT, is also possible at 100 failures a day. IPv6 clients can rotate addresses within a /64 range; normalizing keys to the /64 prefix is left out unless the design asks for it.
- **Deliberate lockout of a victim.** The `acct` key (50 in an hour) lets an attacker block a known account for an hour. This trade-off is inherent to any per-account limit, which the floor requires.
- **Spike (optional):** "Can a SQL Server store be written as a small subclass of the library's `RateLimiterStoreAbstract` using an atomic `MERGE`, passing the library's own store test pattern?"
  - Effort limit: half a day, on `spike/rl-mssql`.
  - **Yes:** SQL Server becomes a documented upgrade path if the application is ever scaled out.
  - **No:** scaling out would require Redis, and the one-process statement becomes a commitment.
  - The spike does not change the choice for this slice.

## Appendix B: the attack

Written by a separate subagent that wrote none of the alternatives, testing each against the named requirements. Story criteria are cited as they stood before record REV-02 moved the criteria that need the campus sign-on to S-09.01.01; for example, S-01.02.07 criterion 2 (and S-01.04.01 crit. 3 and S-01.04.03 crit. 2, their CAS parts) are now criteria of S-09.01.01.

### Attack on DR-07: limiting repeated attempts

I wrote none of the alternatives. Checked against `requirements.json` (E-01), `docs/quality-requirements.md`, OBS-02, legacy `CAESDOMembershipProvider.cs:41-42` and `Web.config:107`, the parity contract, and the `rate-limiter-flexible` 11.6.2 npm package (unpacked and read).

#### Facts checked

| Claim | Verdict |
|---|---|
| Legacy has no limit; 12 failures and then the right password signs in (all three) | **True.** OBS-02; `_MaxInvalidPasswordAttempts`/`_PasswordAttemptWindow` are declared and never set; `Web.config:107` sets no attempt attributes. |
| `rate-limiter-flexible` is at 11.6.2, ISC, has no runtime dependencies, ships types, needs Node ≥ 20 (b, c) | **True.** The package's `engines` field is empty; Node ≥ 20 comes only from the README badge. |
| It has no SQL Server store (b, c) | **True.** `lib/` has Memory, Redis, Valkey, Memcache, Mongo, MySQL, Postgres, SQLite, Dynamo, Etcd, Prisma, Drizzle, Cluster. **But** `RateLimiterPrisma` uses only the generic Prisma model API (`deleteMany` + `upsert`), not dialect SQL, so it would run on Prisma's SQL Server connector if DR-04-c is chosen. c's statement that the Prisma page "is tested on PostgreSQL" is about testing, not capability. Prisma's `upsert` on SQL Server is not a native atomic upsert, so the first write for a new key can race into a unique-key error (inferred, not tested). |
| Store limiters use fixed windows (b) | **True.** |
| "≤ 960 a day, well under NIST SP 800-63B's 100-consecutive ceiling" (b) | **Wrong.** 800-63B caps *consecutive* failures on one account at 100 until a success. 960 failures a day with no success is 9.6 times that ceiling. The same applies to c (50 an hour per account). QR-12 does not require NIST, so drop the claim or meet it. |
| A later limiter is "one `app.use`" on the route group (a) | **Understated.** Per-account counting that counts failures only (S-01.02.04) needs the handler's outcome, not only middleware. |

**Requirements conflict (for the consistency review):** QR-10 says database down gives the error page; S-01.02.04 and S-01.01.08 say the ordinary failure messages. b cites S-01.02.04 as QR-10.

#### DR-07-a: as legacy, no limit

| Requirement | Result |
|---|---|
| S-01.02.05 (all criteria) | **holds**: the parity spec passes on both sides. |
| S-01.02.04, S-01.01.\*, S-01.03.\*, S-01.04.\*, QR-03, QR-05, QR-10, QR-11, economy, testing rules | **holds** (not affected; fewest exception entries). |
| QR-12, QR-13, the floor, the difference kinds | **fails.** No test can exist, the floor is a fixed constraint, and "floor left out" is none of the four kinds, so it is a regression (a says so itself). |

**Verdict.** a cannot be chosen. Its one real contribution is the test-interference warning (one CI client address against per-client budgets), which b and c must answer.

#### DR-07-b: hand-built counters in SQL Server

| Requirement | Result |
|---|---|
| QR-12 | **holds, with a flaw.** The reservation is made before verification under `UPDLOCK, HOLDLOCK`, so parallel guesses are counted. It is the only alternative that bounds a burst of parallel guesses. **But** `forgive` deletes only the account row and keeps the client row, so the "per client" bucket counts **every attempt, successes included**, not failed sign-ins as its own table says. 30 sign-ins from one address in 15 minutes then locks the address, for example a campus NAT at the start of an application deadline. Either delete the client reservation on success too, or rename the limit and justify it. |
| QR-13 | **holds.** Every submission is counted, including refusals for "already in use", which the table justifies. |
| QR-10 / S-01.02.04 / S-01.01.08 | **at risk.** It fails closed (good), but which message the user sees depends on the requirements conflict above. |
| QR-11 | holds: no new dependency. |
| QR-08 | **holds.** E-mails and addresses are HMAC'd. The HMAC needs a **new server secret** (a hidden cost: configuration, rotation, and a default that must not be unsafe). Rotating it silently resets every counter. |
| S-01.02.05 | approved-change, with two exception entries (correct). |
| S-01.02.08 (key normalisation) | **at risk** (also c). The key is the trimmed, lower-cased e-mail, but the account lookup matches by the database collation. Under a width-insensitive SQL Server collation such as `…CI_AS`, full-width variants of an address match the same account and still hash to different keys, so the per-account limit can be bypassed. This is my inference, not tested. The fix is to key on the account id when the address resolves to an account, and on the normalised text only when it does not. This depends on DR-01's collation. |
| Floor: no unsafe default | holds: `TRUST_PROXY` is off by default and production numbers are the default. |
| Economy | **at risk.** About 150 hand-written lines, including concurrency-sensitive SQL, where a maintained library exists. The defence ("no SQL Server store") is true, but it is an argument for a *store*, not for hand-writing the *algorithm*. A sliding window is not required by QR-12. |
| Testing rules | **at risk.** "Reset before each spec" plus "the e2e job does not change the numbers" is fragile under parallel workers. Counts from all workers build up between resets, so a spec can be refused because of what other specs are doing. That is order-dependent and flaky, and retries are forbidden. The design must also say whether DR-09's test-only setup routes go through the limiter. They must not. |

**Hidden couplings.**
- DR-09-a (no test routes) removes b's reset route and its "same numbers in CI" claim.
- DR-04-c (Prisma) makes the library's Prisma store usable, and b's economy defence largely goes, as b admits.

#### DR-07-c: `rate-limiter-flexible`, in-memory store

| Requirement | Result |
|---|---|
| QR-12 | **at risk: race.** The documented pattern is `get()` before the password check and `consume()` after a failure. That is check-then-act around an asynchronous, deliberately slow password hash (DR-01). N concurrent requests all pass `get()` before any `consume()` runs, so one burst gets about N guesses regardless of the limit. QR-12's integration test as named would not catch this. **Fix:** `consume()` first and `reward()`/`delete()` on success (the reservation idea from b), and add a parallel-attempt test. |
| QR-12, per client | **at risk.** There is no IPv6 /64 normalisation (c admits this), so per-client limits are trivially bypassed over IPv6. |
| QR-13 | **holds** per client. 20 creations an hour is **below what one parity run will likely make** from 127.0.0.1. c concedes that CI needs raised limits. |
| QR-08, QR-10, QR-11, S-01.02.04 | **hold.** No database dependency; one message whether or not the account exists. |
| S-01.02.05 | approved-change. c says the legacy spec is "excepted for the new target", but the new limit spec also needs `@new-only` and its own entry (parity contract: tagged and listed). That makes two entries, not one. |
| Floor: no unsafe default | holds. `trust proxy` is off; the raised CI numbers must come only from an override and never be the repository default. |
| Economy | **holds best.** It is the conventional, maintained library, with about 80 lines and no table. |
| Testing rules | at risk, as for b, but deterministic if CI sets explicit numbers and the limit specs reset first. "A test configuration differs from production" must become a design statement whose integration tests run at the **production** numbers with fake timers. |

**Hidden costs.**
- The "one process" assumption becomes an unenforceable commitment, audited and not tested. A restart clears all blocks.
- A 429 with the form page must fit DR-02's page shape (with post-redirect-get, render rather than redirect).

#### Conclusion

**c survives best, but only after two changes:**
1. Consume before verification and reward on success, which closes the parallel-burst race.
2. Key the per-account limit on the account id when the address resolves, which closes the collation bypass.

Add IPv6 /64 normalisation, drop the NIST claim, and pin the CI numbers in one design statement. c then meets QR-12 and QR-13 with the least hand-written code, outside the database's failure path, within the economy rule. b is stronger on concurrency but hand-writes the algorithm, counts successes in its client bucket, and adds a secret. a breaks a fixed constraint.

**What would change this:**
- If the design must run as more than one process, or must keep blocks across restarts, the memory store is wrong. Then use c's library with a small SQL Server store (subclass `RateLimiterStoreAbstract`). That beats b on economy, because only the storage is hand-written.
- If DR-04 picks Prisma, use `RateLimiterPrisma` on SQL Server after checking its upsert race.

**Spikes worth doing:**
1. **Parallel guesses** (2 hours). Fire 50 parallel wrong sign-ins at the chosen limiter with the real hash cost and count how many get through. The answer decides between get-then-consume and consume-then-reward.
2. **Count the parity suite's budget** (1 hour, a's spike). Count the creations, sign-ins and failures one whole-suite run makes from one address. The answer sets the CI numbers and shows whether the defaults can be kept.
3. **Optional** (half a day, c's spike). A `RateLimiterStoreAbstract` subclass on `mssql` (implementing `_upsert`, `_get`, `_delete` and `_getRateLimiterRes`, `lib/RateLimiterStoreAbstract.js:241-344`) with an atomic `MERGE … WITH (HOLDLOCK)`. Do it only if the one-process statement is rejected.

## Change log

- Created with the design pull request.
- Revised in the same pull request after the design attack (`docs/design-attack.md`).
- Approved by the operator in his review of 2026-12-04 on `86f92c5`.
- After the approval (commit `ec7ec8d`, logged in `docs/design-changes.md`): appendix A's note on the subagents' inputs names record DSN-02.
- After the approval: commit `ec7ec8d` edited this record's decision and summary for the separate API then proposed, which the rules forbid for an approved record; `b5a6860` restored them as approved and marked the parts the API would replace (`docs/design-changes.md`).
- After the operator chose shared rules (#424), DR-11 no longer amends this record; its status line says approved only.
- At handover (logged in `docs/design-changes.md`): appendix A's note on the parity contract names where the process files were archived, in the knowledge base.

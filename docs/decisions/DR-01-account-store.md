# DR-01: Account store

Status: approved by the operator (his review of 2026-12-04 on commit `86f92c5`, pull request #423).

## Decision

Applicant accounts are kept in the new application's own tables. The e-mail is trimmed, case kept, up to 128 characters and unique without regard to case; the password and the security answer are stored only as argon2id hashes, and an account, its creation event and its blank profile are written in one transaction.

## Summary

- **Chosen:** our own schema, shaped like legacy's three tables. The profile is created blank, and its required text columns hold empty strings, as legacy's do. The e-mail limit is legacy's own provider limit of 128, so nothing legacy refuses becomes accepted.
- **Hashes:** argon2id with the library's defaults, each stored with a version prefix (`v1:`). The spike measured about 22 ms per hash or verify, and 20 at once took about 300 ms.
- **Cost:** hashing the security answer fixes, for good, how a typed answer will be compared when password reset is built. Question Q-36 (#414) asks the owner now, and the spike `spike/dr-01-answer-compare` checks the comparison against legacy's before the first answer is stored.
- Lengths are checked in code, counted as JavaScript string length (UTF-16 units, as legacy counts them). The database refuses anything longer with error 2628 and never truncates (spike).
- **Rejected:** copying legacy's tables. The 50-character e-mail cuts addresses and locks the user out (B-02), answers are stored in clear (B-18), and SHA-1 is not a slow hash. That fails QR-06, QR-08 and the defects rule.
- **Rejected:** bcrypt. It works, but it is the second choice when argon2id is available, and it needs a hand-written pre-hash for its 72-byte limit.
- **Revisit if:** `argon2` stops installing on the runners (then `@node-rs/argon2`, then bcrypt), or moving legacy data comes into scope (then add a SHA-1 verifier that re-hashes at sign-in).

## Read first in the briefing

Section 1.2 (Account, Profile); walkthrough 1, steps 4–5 (create an account); glossary entries "Applicant account", "Profile", "Security question and answer".

---

## Appendix A: the alternatives

Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md` (for DR-11, added after the operator's first review, `records/DSN-02-dr11-subagent-inputs.md`); `parity-contract.md` is the parity skill's contract (archived at handover in the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/.claude/skills/parity-e2e/references/`).

### DR-01-a — Account store: as legacy

#### The alternative

Recreate legacy's `Accounts`, `AccountTracking`, `TrackingType` and `Profiles` tables column for column (`CreateScheema.sql:153-171, 231-237, 298-317, 951-961`), with e-mail `nvarchar(50)` under a case-insensitive collation and the `UniqueEmail` constraint, salted SHA-1 password hashes computed exactly as `CAESDOMembershipProvider.EncodePassword` does (`:913-942`), and the security answer stored in clear. The provider's rules (trim, e-mail ≤ 128, question ≤ 255, answer ≤ 128, password ≥ 8 with 1 non-alphanumeric) carry over unchanged.

#### What would be built

- **Schema** (one migration): `Accounts(AccountID int identity PK, Email nvarchar(50) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL UNIQUE, Password nvarchar(128), PasswordFormat int, PasswordSalt nvarchar(128), PasswordQuestion nvarchar(256), PasswordAnswer nvarchar(128), CreatedBy int NULL, isActive bit)`. Also `TrackingType(TrackingTypeID, TrackingType nchar(10))`, `AccountTracking(…, ActionDate datetime, Comments nvarchar(50))`, and the full `Profiles` table. The collation is stated explicitly instead of relying on the server default. `CreatedBy` stays, always NULL. The CATBERT lookup in `usp_InsertAccount` is dropped because there is no staff side.
- **Reference data:** the `TrackingType` rows (`Create`, `Reset`, …) and no accounts (QR-17).
- **Hashing** with `node:crypto` only (Node 24/26 LTS) and no extra dependency: a 16-byte random salt, base64-encoded; then `sha1(salt bytes ‖ UTF-16LE(password))`, base64-encoded; `PasswordFormat = 1`. Comparing a hash uses `crypto.timingSafeEqual`.
- **Access:** `mssql` 12.x (tedious 20.x). Creation writes the account, the `Create` tracking row and the blank profile with `FirstName`, `LastName`, `Address1`, `City` and `State` set to `''`.
- **Module:** `server/src/accounts/` (store, hash, rules), with unit tests on the rules and the hash, and integration tests on SQL Server.

#### How it meets the requirements

- **S-01.01.01–.05, .07:** met. These are the same five fields, the same trimming, a case-insensitive duplicate check through the collation and constraint, no format check, and the same three rows with the answer in clear, exactly as `.07` states.
- **S-01.01.09:** met. The limits are 128, 255 and 128. An e-mail of 51 to 128 characters is cut to 50 characters, as legacy does. One caveat: if this goes through a direct `INSERT`, SQL Server raises "String or binary data would be truncated" because tedious turns `ANSI_WARNINGS` on. Reproducing the cut therefore means either a stored procedure with an `nvarchar(50)` parameter (which truncates silently, as legacy's does) or an explicit `slice(0, 50)`. This ties DR-01-a to DR-04-a, or to deliberate code that copies the defect.
- **S-01.01.10:** the stored half can be reproduced. The full address signs in because legacy's `usp_getPasswordByUser @Email nvarchar(50)` truncates as well (`CreateScheema.sql:354-361`), which explains what OBS-01 observed. The "applicant pages bounce" half is outside the slice.
- **S-01.02.02/.04/.08:** met. Matching ignores letter case and trims input. `isActive` is read and ignored (Q-01 assumption).
- **S-01.01.08 / QR-10:** met only if the three inserts share one transaction. Copying legacy's lack of a transaction (B-05) does not meet it.
- **QR-05:** met. The unique constraint holds against concurrent creations.
- **QR-07:** met (`AccountTracking`).
- **QR-06: not met.** A 51–128-character e-mail leaves an account that cannot be used with the address the user typed. This is B-02, severity high.
- **QR-08: not met, twice.** SHA-1 is salted but not slow, and the security answer is stored in clear (B-18).
- QR-01–04 and QR-09–20 do not depend on this decision.

#### Differences from legacy a user could observe

None: this alternative is built to have none. The hash and the storage format are internals ("exact is not expected"). The cost is that it **keeps** B-02 (truncation that blocks the user) and B-18 (answers exposed to anyone who can read the database). Under the defects rule both are defects that must be fixed, because they block the user and expose data. Choosing DR-01-a therefore commits DR-05 to option a for these two items. They would then be listed as regressions against QR-06 and QR-08, each with a recommendation, rather than as an allowed kind.

#### Cost

- **Build:** lowest of the three alternatives: one migration and about 40 lines of hashing and rules, with nothing to invent because every rule is cited.
- **Run:** none beyond SQL Server. SHA-1 costs microseconds per sign-in, so it adds no load. The flip side is that it gives no resistance to offline guessing.
- **Test:** parity specs for S-01.01.09/10 pass on both applications with no exception entries. Unit tests need known-answer vectors from .NET (see the spike). Nothing changes in CI.
- **Reverse later:** nothing has been deployed and no legacy data is migrated in this run, so until go-live a reversal costs only a migration and changes to tests and specs. After go-live:
  - widening the e-mail column is one `ALTER` that drops and re-adds `UniqueEmail`. It is cheap, but accounts already truncated stay broken.
  - hashing the answers is one migration, because the clear values are available. It is cheap.
  - moving off SHA-1 is the expensive part. It needs rehash-on-sign-in and a SHA-1 verifier kept for dormant accounts. A forced reset is not possible because reset is not built.

#### Risks and unknowns

- **The strongest argument for this alternative is a future cutover from legacy data,** where existing applicants would keep their passwords. That benefit does not need SHA-1 for *new* hashes: a legacy verifier plus rehash-on-sign-in gives it too. Data migration is also out of scope for this run.
- **SQL Server collation:** the container's default (`SQL_Latin1_General_CP1_CI_AS`) is assumed. Pinning the collation per column removes the risk.
- **The UTF-16LE byte order and salt layout must match .NET exactly,** or legacy hashes will not verify.
  - **Spike** (≤ 1 hour, on a `windows-2022` runner): PowerShell computes `SHA1(salt‖Unicode(pw))` for 5 inputs, including non-ASCII; the Node code must match.
  - If it matches, the SHA-1 verifier is proven for any later migration.
  - If it does not, the "compatible with legacy data" argument fails and this alternative loses its main advantage.
- **Reviewers will reject it on QR-06 and QR-08.** It is offered as the baseline that the others must beat at a justified cost.

### DR-01-b: New account schema with a memory-hard hash

#### The alternative

The new application has its own tables: `Accounts`, `AccountEvents` and `ApplicantProfiles`. The e-mail is stored trimmed, with its letter case kept, in a column as long as the longest address the form accepts, so nothing is ever truncated. A unique constraint on the column ignores letter case, through a collation named in the schema. Passwords and security answers are both stored as argon2id hashes in PHC strings.

#### What would be built

- **Library:** `argon2` (node-argon2) 0.45.x.
  - It ships prebuilt binaries for linux-x64, darwin-arm64 and win32.
  - It provides `hash`, `verify` and `needsRehash`, and stores PHC strings that name their own parameters.
  - Its defaults are argon2id with 64 MiB, t=3, p=4, which is above OWASP's minimum of 19 MiB, t=2.
  - Node ≥ 24.7 also has `crypto.argon2()`, but it returns raw bytes with no encoding and no verify step. Using it would mean hand-writing what the library already does, so it is only a fallback.
- **Migration 0001:**
  - **`Accounts`:**
    - `Email nvarchar(128) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL UNIQUE`. The collation is named so the column ignores case and keeps accents, as on legacy's default server, whatever the database default is.
    - `PasswordHash` and `SecurityAnswerHash` as `varchar(200)`; `SecurityQuestion nvarchar(255)`; `IsActive bit DEFAULT 1`; `CreatedAt datetime2`.
    - No `CreatedBy` column: staff-created accounts are not built, and a later migration can add it.
  - **`AccountEvents`:** `AccountId` (foreign key), `EventType varchar(20) CHECK (EventType IN ('Create'))` and `OccurredAt datetime2`. The CHECK constraint needs no reference row, so the missing-row failure behind B-05 cannot happen.
  - **`ApplicantProfiles`:** keyed by `AccountId`, with legacy's `Profiles` columns (`CreateScheema.sql:298-317`). The NOT NULL columns default to `''`.
- **Code:** `server/src/accounts/` holds the store (create, find by e-mail) and `secrets.ts` (hash and verify for the password and for the answer).
  - **Creation** is one transaction: count the e-mail, then insert the account, the event and the profile. A unique-key violation from a race (error 2627) gives "Your account was not created. Please try again.", which is what legacy would show (inferred).
  - **Answer normalization** before hashing is trim, then `toUpperCase()`. This copies legacy's comparison: the provider trims the answer and SQL compares under a case-insensitive collation (`CAESDOMembershipProvider.cs:570-573`, `CreateScheema.sql:1078-1083`). Legacy itself planned to hash a lower-cased answer (`CAESDOMembershipProvider.cs:562-568`, commented out).
    *Note added after the approval:* "copies legacy's comparison" holds only for answers of printable ASCII. Legacy's collation also ignores width, kana, ligature and some accent differences and gives no weight to about 19,000 characters; see appendix D. The operator chose this normalization on question Q-36 (#414).
  - **Unknown e-mail at sign-in:** the code still verifies against a fixed dummy hash, so its timing does not reveal which part was wrong (S-01.02.04).
  - **Lengths:** they are checked before any query, and no SQL parameter is declared shorter than its validated maximum. Legacy's truncation came from exactly that kind of short parameter (`usp_InsertAccount @Email nvarchar(50)`, `CreateScheema.sql:1111`). If an overlong value ever got through anyway, SQL Server (`ANSI_WARNINGS ON`) would raise error 2628 and store nothing.

#### How it meets the requirements

- **S-01.01.01–.03:** not affected. The password is trimmed, then checked, then hashed.
- **S-01.01.04, QR-05:** met. Uniqueness that ignores case holds even under a simultaneous race (integration test `[QR-05]`).
- **S-01.01.05:** met. The case is kept and there is no format check.
- **S-01.01.07, QR-07:** account, "Create" event with its time, blank profile and active flag are all met. The answer is hashed, not stored in clear: B-18 is deliberately not kept.
- **S-01.01.08, QR-10:** creation is atomic, so no half-made account remains (B-05). Messages are unchanged.
- **S-01.01.09, QR-06:** limits over 128, 255 and 128 are refused with legacy's message. The criterion "51–128 characters are cut to 50" is deliberately **not** met.
- **S-01.01.10:** the truncation cause is gone. The padded-e-mail cause belongs to the lookup (DR-05), which this schema supports.
- **S-01.02.02, .04, .08:** met. The e-mail is matched ignoring case after trimming, inactive accounts still sign in, and the failure message is the same. A sign-in name of 129–255 characters is refused before the query, with the same failure.
- **QR-08:** met. Both secrets are salted and memory-hard, and an integration test scans every table for the clear password and answer.
- **S-01.03, S-01.04, S-01.07:** not affected. S-01.04.06 (an applicant named like a staff login) stays with Q-02.

#### Differences from legacy a user could observe

1. **E-mails of 51–128 characters** work: the account is stored whole, signed in and given a profile. On legacy they end on "Authentication Error" (B-02). Kind: `legacy-bug`. The legacy pin is the 60-character creation ending on `/Error.aspx?reason=auth`.
2. **The security answer is hashed** (B-18). Kind: `unobservable-fix`, citing `CreateScheema.sql:160,1080-1083`, which needs the reviewer's agreement. Only the reset comparison ever reads the answer, so nothing is lost.
3. **Creation is atomic** (B-05). Kind: `unobservable-fix`, citing `CreateUser.aspx.cs:33-86` and `usp_InsertAccount`.
4. **Argon2id replaces SHA-1.** This is an internal, where exact matching is not expected, so it is not a difference.

#### Cost

- **Build:** small. Three tables, one module, one dependency.
- **Run:** about 64 MiB and 50–150 ms per sign-in or creation. Twenty simultaneous attempts would need about 1.3 GB; DR-07's attempt limits bound this.
- **Test:**
  - Unit: hash and verify, wrong secrets, `needsRehash`.
  - Integration: uniqueness ignoring case, the creation race, no clear text, rollback.
  - Parity: one extra `legacy-bug` pair.
  - CI: installs a prebuilt native package; no compiler is needed.
- **Reverse later:**
  - **The algorithm** is cheap to change. PHC strings name it, so a second verifier can rehash each password at its next sign-in with no forced reset.
  - **Widening `Email`** is cheap: one `ALTER`.
  - **Changing the collation** is expensive: the unique constraint must be rebuilt and existing rows checked for collisions.
  - **Hashing the answer** cannot be undone. Since nothing reads clear answers, nothing needs it undone.

#### Risks and unknowns

- **Normalization fidelity.** SQL's case-insensitive comparison also ignores width and kana differences and uses its own case tables. A few non-Latin answers that legacy accepts might therefore fail at reset, which is not built yet.
  - **Spike:** compare SQL's `=` with the normalizer over a few thousand characters in the local SQL Server container. Effort: at most 2 hours.
  - **If they agree:** keep the normalizer.
  - **If not:** add NFKC normalization, or raise a `req:question`.
- **Native binary.** If the prebuilt binary fails on a runner, fall back to `@node-rs/argon2` 2.2.x or to `crypto.argon2` with a thin PHC wrapper. A 30-minute CI install-and-timing check settles this.
- **Memory under load.** If it bites, lower the parameters to 19 MiB, t=2. `needsRehash` then migrates existing hashes at each account's next sign-in.

### DR-01-c: New account schema with bcrypt and legacy's provider limit

#### The alternative

Use our own three tables, shaped like legacy's: account, account event, blank profile. The e-mail column is `nvarchar(128)`, which is the limit legacy's provider already checks (`CAESDOMembershipProvider.cs:333-341`). Uniqueness ignores letter case through an explicit case-insensitive collation, the mechanism legacy relies on. Passwords and security answers are stored only as bcrypt hashes.

#### What would be built

- **Library:** `bcrypt` 6.0.0 (npm, native, prebuilt binaries through `node-gyp-build`, Node ≥ 18). It runs on libuv's thread pool, so hashing does not block the event loop. `bcryptjs` 3.0.3, the pure-JS version, is the fallback if the native install fails. Cost is 12, set as a constant in `server/src/accounts/password.ts`.
- **The 72-byte limit:** bcrypt ignores input after 72 bytes. Legacy accepts passwords of up to 128 characters, which can be up to 512 bytes in UTF-8. The input to bcrypt is therefore `base64(HMAC-SHA256(key = "rr-accounts-v1", password))`, always 44 bytes. The fixed, non-secret key keeps the input apart from plain SHA-256 values leaked from other sites ("shucking"), and it adds no secret to manage. The pre-hash is about 3 lines using `node:crypto`. Everything else is the library.
- **Tables** (migration owned by DR-04):
  - `accounts`:
    - `id int identity PK`
    - `email nvarchar(128) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL`, with `UNIQUE INDEX UX_accounts_email`
    - `password_hash varchar(60)`
    - `security_question nvarchar(255)`
    - `security_answer_hash varchar(60)`
    - `is_active bit DEFAULT 1`
    - `created_at datetime2(3)` in UTC
  - `account_events`: `id`, `account_id FK`, `type varchar(16) CHECK (type IN ('create'))`, `occurred_at datetime2(3)`.
  - `applicant_profiles`: `id`, `account_id FK UNIQUE`, and nullable name, address, city and state columns at legacy's lengths (`CreateScheema.sql:298-312`).
- **Security answer:** trimmed as legacy does (`CAESDOMembershipProvider.cs:353-361`), then lower-cased, then hashed the same way. Lower-casing matters because legacy's reset compares answers with SQL `<>` under the database collation (`usp_ResetPassword`, `CreateScheema.sql:1067-1080`). That comparison ignores letter case if the collation is the default one (inferred). Lower-casing keeps that behaviour for the reset feature when it is built.
- **Creation:** one transaction writes the account, the `create` event and the blank profile. Before storing, the module checks the trimmed lengths:
  - e-mail ≤ 128
  - question ≤ 255
  - answer ≤ 128

  A unique-index violation (2601/2627) caused by a race is reported as "Your account was not created. Please try again.", which is what legacy shows when its insert fails.
- **Where it lives:** `server/src/accounts/` (`store.ts`, `password.ts`, `limits.ts`) with unit tests beside it, and integration tests in `server/test/integration/accounts.*`.

#### How it meets the requirements

- **S-01.01.04 / QR-05:** The unique index uses the same collation class as legacy's `UniqueEmail` constraint (`CreateScheema.sql:167-170`), so "already in use" applies to the same pairs of addresses (letter case ignored, accents kept). A race is closed by the index, not by a count followed by an insert. Integration test: two simultaneous inserts give one row.
- **S-01.01.05:** The e-mail is stored trimmed, with the case typed, and no format check is made.
- **S-01.01.09 / QR-06:**
  - An e-mail over 128 characters, a question over 255 or an answer over 128 is refused with legacy's message. These parity specs pass on both applications.
  - An e-mail of 51 to 128 characters is stored whole, so it is not truncated.
- **S-01.01.10 / B-02, B-03:** An account always signs in with what the user typed (the e-mail is trimmed once, consistently).
- **S-01.01.07 / QR-07:** One `create` event is recorded with its time, along with the blank profile. Signing in records nothing.
- **QR-08:** Both values are stored only as salted, slow hashes. Unit tests:
  - the hash verifies;
  - two 100-character passwords that share their first 80 characters do not verify against each other (this shows the 72-byte limit is handled).

  An integration test scans the database and the log for the clear-text values.
- **QR-10 / S-01.01.08:** The transaction means nothing is half-created. The story's second criterion (an account left without a profile) is no longer reproduced. That is DR-05's call.
- **S-01.02.08:** Lookup is `WHERE email = @email` on an `NVarChar(128)` parameter of the trimmed input, under the column's collation, which is the same comparison as legacy. An input over 128 characters cannot match and gets the normal failure message. `is_active` is stored and not checked (Q-01).
- **S-01.02.02, S-01.02.04:** The hash check is in constant time (`bcrypt.compare`). A dummy hash is compared for unknown users, so response timing does not reveal whether an account exists. Legacy shows the same message for both cases.
- **What this decision does not cover:** sessions (DR-03), attempt limits (DR-07, QR-12/13) and logging (QR-09).

#### Differences from legacy a user could observe

1. **E-mails of 51 to 128 characters are stored whole:** `legacy-bug` (B-02). The legacy pin is the truncation and "Authentication Error" recorded in OBS-01. The new spec shows that creation completes and signing in with the full address works.
2. **A padded e-mail now gives a usable account:** `legacy-bug` (B-03/B-05). This one is shared with DR-05.
3. **The account, event and profile are written in one transaction:** `unobservable-fix` (B-05), established from `CreateUser.aspx.cs:33-86` and `usp_InsertAccount`.
4. **Hashed security answers (B-18):** not observable in the slice. Under the "exact is not expected for storage" rule, no difference is listed. If a reviewer wants it listed, it is an `unobservable-fix`.
5. **Password hash algorithm:** not observable.

#### Cost

- **Build:** small. That is one dependency, about 150 lines of store code, one migration, and about 8 unit and integration tests.
- **Run:** cost 12 takes about 200–300 ms per hash. Creation hashes twice and sign-in once. That is acceptable at legacy's load and it slows guessing.
- **Test:**
  - Parity specs create accounts at the real cost, adding about 0.5 s per creation. Unit tests may use cost 4 through a constructor argument; production code has no configuration switch for it.
  - The native module needs prebuilt binaries for Linux x64 (CI) and macOS arm64 (local). Both are shipped.
  - No effect on the Windows legacy job.
- **To reverse later:**
  - **Hash:** cheap. The `$2b$12$…` string identifies its own algorithm, so a later algorithm (for example argon2id) can rehash each password at its next successful sign-in with no schema change. The pre-hash must be carried along.
  - **E-mail length:** widening is a cheap `ALTER COLUMN`; narrowing it would need a data review.
  - **Answers:** hashing cannot be undone. Returning to readable answers would require users to enter them again. No legacy page displays answers (`grep` finds `PasswordAnswer` only in the providers).
  - **Collation:** changing it means rebuilding the index and checking existing data for duplicates.

#### Risks and unknowns

- **bcrypt is the second choice:** OWASP's current Password Storage Cheat Sheet puts argon2id first and bcrypt for when argon2id is not available. The pre-hash is a small piece of hand-written code that reviewers must check and that a newcomer could break. The unit test above guards it.
- **Case folding of answers:** JavaScript's `toLowerCase()` does not always match SQL Server's case-insensitive comparison (for example the Turkish dotless i and some special letters), and the legacy database's collation is inferred, not observed. This only matters once password reset is built. It goes in a question item.
- **Native module:** a failed prebuilt install on a future Node version would break the build. The fallback (`bcryptjs`, same hash format) is a one-line swap.
- **The 128-character limit itself:** it matches the provider, not the column. An address over 128 characters is refused as in legacy, which is not a difference.
- **Spike (1 hour, on a `spike/` branch):** measure `bcrypt` cost 12 on a GitHub `ubuntu-latest` runner while the parity suite runs in parallel.
  - Under about 300 ms: keep 12.
  - Over about 500 ms, or test timeouts: use cost 11 and record why.
  - If the prebuilt binary is missing: switch to `bcryptjs`.

## Appendix B: the attack

Written by a separate subagent that wrote none of the alternatives, testing each against the named requirements. Story criteria are cited as they stood before record REV-02 moved the criteria that need the campus sign-on to S-09.01.01; for example, S-01.02.07 criterion 2 (and S-01.04.01 crit. 3 and S-01.04.03 crit. 2, their CAS parts) are now criteria of S-09.01.01.

### Attack on DR-01: the account store

Attacker: a subagent that wrote none of DR-01-a/b/c. Legacy claims were checked in `build-1` at `31ee882`. Versions were checked with `npm view` on 2026-12-03: argon2 0.45.2, bcrypt 6.0.0, bcryptjs 3.0.3, mssql 12.8.4, tedious 20.4.3. Node v26.13.0 has `crypto.argon2`.

#### Legacy facts verified

- **Hash.** Salted SHA-1: `hashAlgorithmType="SHA1"` (`Web.config:107`), a 16-byte salt (`CAESDOMembershipProvider.cs:28`), and `Unicode(salt‖password)` (`:913-942`). DR-01-a describes it exactly.
- **Lengths.** Creation trims the e-mail, question and answer and caps them at 128, 255 and 128 (`:332-361`). **Sign-in accepts a name of up to 255** (`:438-443`). `usp_getPasswordByUser @Email nvarchar(50)` then cuts it to 50 (`CreateScheema.sql:354-361`).
- **Creation race.** `usp_InsertAccount` counts and then inserts (`:1108-1152`). When two creations race, the second hits `UniqueEmail`, the `SqlException` becomes `ProviderError` (`CAESDOMembershipProvider.cs:375-381`), and the user sees "Your account was not created". QR-05 calls this "inferred"; the code **establishes** it.
- **Answer check.** `usp_ResetPassword` compares answers with `IF @Answer <> @PasswordAnswer` (`:1066-1083`), using the server-default collation. No collation is declared, so the default is inferred.
- **Profile columns.** `Profiles.FirstName`, `LastName`, `Address1`, `City` and `State` are NOT NULL (`:298-312`).

#### DR-01-a: as legacy

| Requirement | Verdict | Reason |
|---|---|---|
| S-01.01.01–.05, S-01.02.02/.04/.08, QR-05 | holds | Same rules and collation. |
| S-01.01.09 AC2 (cut to 50) | holds only through deliberate defect code | Its own note is right: a direct INSERT raises 2628 because tedious sets `ANSI_WARNINGS ON`. It needs an `nvarchar(50)` procedure parameter (coupling to DR-04-a) or `slice(0,50)`. S-01.01.10 also needs the sign-in lookup cut to 50, a second copied defect that DR-01-a does not list. |
| QR-06 | **fails** | B-02. |
| QR-08 | **fails twice** | SHA-1 is not slow, and the answer is stored in clear. |
| QR-10 | at risk | Only with a transaction, which is not what legacy does. |
| Defects rule | **fails** | B-02 blocks the user and B-18 exposes data, so both must be fixed. Keeping them is a regression, not an allowed difference kind. |

**Unsupported claim.** "A future cutover from legacy data" is out of scope. A legacy verifier with rehash-on-sign-in would give the same benefit under b or c. The .NET known-answer spike is not needed. **Not viable**; it is only the baseline.

#### DR-01-b: own schema, argon2id for the password and the answer

| Requirement | Verdict | Reason |
|---|---|---|
| S-01.01.04 / QR-05 | holds | Named CI_AS collation and a unique constraint. Error 2627 is mapped to legacy's message, which matches the legacy code above. |
| S-01.01.05 | holds | Case is kept and there is no format check. |
| S-01.01.07 | at risk (wording) | The criterion says "answer in clear text". DR-01-b lists the change as `unobservable-fix` citing `CreateScheema.sql:160,1080-1083`. That is the compliant route, but it needs the reviewer's agreement before merge, and the story must be amended. |
| S-01.01.09/.10, QR-06 | holds | The 51–128 case becomes a `legacy-bug`, with the `/Error.aspx?reason=auth` pin from OBS-01, which can be run on the VM. |
| S-01.02.08 | holds | Trim, then case-insensitive match, and inactive accounts still sign in. Names of 129–255 characters are refused before the query. No new account can be matched by prefix, so this is equivalent for every account the new application can hold. |
| S-01.02.04 | holds | A dummy hash is checked for unknown users. |
| QR-07, QR-10 | holds | One transaction. A CHECK constraint replaces the `Create` reference row, which removes the cause of B-05. |
| QR-08 | holds | |
| Economy | holds | One maintained library covers hash, verify, PHC and `needsRehash`. Rejecting raw `crypto.argon2` because it would mean hand-writing what the library does is correct. |

**Wrong or overstated claims:**
- **"Twenty simultaneous attempts need about 1.3 GB" is overstated.** node-argon2 hashes on libuv's thread pool (4 threads by default), so memory is capped at about 4 × 64 MiB. The real risk is **queueing latency** for every other thread-pool user (`fs`, `dns.lookup`). Measure that, not RAM.
- **"A length limit chosen so nothing is truncated" is simply the provider's 128**, the same as c. DR-01-b and DR-01-c therefore share the schema decision and differ only in the hash, the answer normalisation and the naming.
- **Hashing an answer after `toUpperCase()` loses SQL's collation equivalences** (width, kana, ß, dotless i). It names this and proposes a spike, which is good. Because hashing answers is irreversible, raise a `req:question` now, even though reset is not built.
- **The difference entries overlap DR-05-b** (B-02, B-05, B-18). Each difference must be listed once: DR-01 owns the schema and DR-05 owns the entries.

#### DR-01-c: own schema, bcrypt with an HMAC pre-hash

| Requirement | Verdict | Reason |
|---|---|---|
| S-01.01.04/.05/.09/.10, QR-05/06/07/10 | holds | Same as b. The unique index raises 2601, not 2627; both numbers must be mapped. |
| S-01.01.07 | **at risk** | It claims the hashed answer needs no entry because "exact is not expected for storage". But B-18 is a defect fix (exposes data), and the story's own criterion says the answer is stored in clear. Under the brief, that is an `unobservable-fix` needing the reviewer's agreement; it cannot be waived. |
| S-01.02.08 | **at risk** | It relies on "an `NVarChar(128)` parameter, so input over 128 cannot match" and states no length check in code. I did not verify whether tedious errors or silently truncates an over-length value. If it truncates, a 129–255-character name whose first 128 characters match an account signs in: B-02 again, moved from 50 to 128 characters. It needs an explicit check, as b specifies. |
| QR-08 | holds | Holds only if the pre-hash is correct. bcrypt is OWASP's choice only when argon2id is unavailable, and here argon2id is available. |
| Economy | **at risk** | HMAC-SHA256-then-base64 is hand-written crypto composition that argon2 does not need, since it has no 72-byte limit. No reason is given for choosing the non-conventional option. (Nit: 128 UTF-16 units are at most 384 UTF-8 bytes, not 512.) |
| Later features | at risk | The profile columns are nullable, whereas legacy uses NOT NULL with `''`. Profile-completeness checks (RC-C3) would then see two kinds of empty. |

Cost 12 takes about 250 ms per hash, and creation hashes twice, which adds up across the parity suite. The answer normalisation has the same fidelity problem as b.

#### Common to all three

- **Trimming.** .NET 4 `Trim()` uses `Char.IsWhiteSpace` (`SecUtil.cs:78`). JS `trim()` also strips U+FEFF. Pin the set with a unit test, or record that it does not matter.
- **Length counting.** Lengths must be counted in UTF-16 units (JS `.length`), which matches .NET `Length` and `nvarchar(n)`. No alternative says so.
- **DR-04.** Prisma (DR-04-c) cannot express a column collation, so it needs a hand-edited migration. Kysely or plain-SQL migrations (DR-04-b) can express it directly.
- **DR-07.** Hashing cost is the denial-of-service surface. Limits keyed per account do not bound load spread across many accounts, so choose the hashing parameters and the attempt limits together.

#### Conclusion

**DR-01-b survives best.** It meets every bearing story and QR-05/06/07/08/10. It uses OWASP's first-choice algorithm through one maintained library, with no hand-written crypto, and it keeps legacy's profile shape. It is the only alternative that classes B-18 correctly and checks lengths in code rather than relying on the driver.

It needs three corrections:
1. Give thread-pool latency, not RAM, as the load risk.
2. Leave the difference entries to DR-05.
3. Open a `req:question` on answer normalisation before the first answer is hashed.

DR-01-c is the fallback only if argon2 cannot be used. Even then, `@node-rs/argon2` comes before bcrypt. DR-01-a fails QR-06, QR-08 and the defects rule.

**What would change this:** argon2id latency or thread-pool starvation on a GitHub runner that persists even at 19 MiB and t=2 would favour bcrypt. A requirement to migrate legacy data would add a SHA-1 verifier to b; it would not revive a.

**Spikes** (each ≤ 2 h, on `spike/…`):
1. **Driver lengths.** Pass an over-length value for a declared `NVarChar(128)` through mssql/tedious and see whether it errors or truncates. This settles c's claim and the length-check rule.
2. **Answer normalisation.** Compare CI_AS `=` with the JS normaliser to choose between `toUpperCase` and NFKC.
3. **Runner timing.** Time argon2id at default parameters on `ubuntu-latest` while the parity suite runs, and confirm the prebuilt binary installs.

## Appendix C: spike report

The spike's report as written by its subagent (branch named inside; never merged). It is shared by the records it bears on: DR-04, DR-01, DR-10.

### Spike DR-04 / DR-01 / DR-10: data access, hashing, mail transport

Branch `spike/dr-04-data` in `schraj/rr-c4-app`, commit `5016974` (pushed, no PR, never merged). Everything is under `spike-data/`: the scripts and the raw output files cited below. Run on 2026-12-04 (UTC), about 1.5 hours of effort, inside the half-day limit. The legacy VM was not contacted. Containers `rr-c4-spike-mssql` and `rr-c4-spike-mail` were created by this spike and removed at the end. No other container was touched.

#### Versions

| Component | Version |
|---|---|
| kysely | 0.29.9 (`MssqlDialect`) |
| tedious | 20.4.3 |
| tarn | 3.1.2 |
| kysely-ctl | 0.22.0 |
| argon2 | 0.45.2 |
| nodemailer | 10.6.3 |
| Node / npm | 26.13.0 / 11.20.0, darwin arm64 (10 cores) |
| SQL Server | 2022 RTM-CU28 16.0.4325.4 Developer on Linux. The image is amd64, emulated on arm64. |
| smtp4dev | 3.16.1 (`rnwood/smtp4dev:v3`, image created 2026-11-06) |

The connection factory is in `spike-data/db.mjs`. It connects to 127.0.0.1:14633 with `encrypt: true`, `trustServerCertificate: true`, `connectTimeout: 3000` and `requestTimeout: 5000`. Tarn starts at `min: 0, max: 10`.

#### Q1. Pool recovery (QR-11)

Script: `q1-pool-recovery.mjs`. The container is stopped before the Node process starts. The script then works through four phases:
- **A:** queries while the database is down.
- **B:** `docker start`, then queries until one succeeds.
- **C:** `docker stop` while the pool holds live connections, then `docker start`.
- **D:** `docker pause` to simulate a hang (no TCP reset), then `docker unpause`.

Each query is a `select ... where email = ?` that returns no row. A duplicate insert is also run so its error can be compared.

- **The process starts while SQL Server is down.** Creating `Kysely` makes no connection, and the process did not crash in any phase. Kysely's driver `console.error`s every tedious connection `error` event, with the stack, to stderr (6 per run). It does not crash, but it is noise the app's logger does not control.
- **Library defaults: the failure is bounded only by tarn's 30 s acquire timeout** (`q1-out-defaults.txt`). Every query during an outage took **30,000 ms**. Tarn's `propagateCreateError` defaults to `false` (`!!opt.propagateCreateError`, `tarn/dist/Pool.js:78`), so it retries the create until `acquireTimeoutMillis` (default 30000) runs out. The query then fails with `TimeoutError` (tarn), carrying the tedious message `Failed to connect ... Could not connect (sequence)`. This is too slow for sign-in and for a health check.
- **With `tarn.options = { propagateCreateError: true, acquireTimeoutMillis: 5000 }` the failure is fast and bounded** (`q1-out-bounded.txt`):
  - Refused connection (container stopped): `ConnectionError`, `code: 'ESOCKET'`, in 0 to 10 ms.
  - While SQL Server is still starting up: `ConnectionError ESOCKET "Connection lost - socket hang up"`, 1 to 5 ms each, for about 6 s.
  - Hang (paused): the first query failed in 5000 ms with tarn `TimeoutError` "operation timed out for an unknown reason". That was Kysely's `select 1` validation of a pooled connection hanging until the acquire timeout. Later queries failed in **3000 ms** with `ConnectionError`, `code: 'ETIMEOUT'` (`connectTimeout`).
  - A query whose request hangs mid-flight on a live connection was not tested separately. `requestTimeout` (5 s) is the bound there.
- **The errors can be told apart.**
  - No row: `executeTakeFirst()` returns `undefined` and raises no error.
  - Unique violation: `RequestError`, `code: 'EREQUEST'`, `number: 2627`.
  - Database unreachable: `ConnectionError` (`ESOCKET` or `ETIMEOUT`), or tarn `TimeoutError`. These have no `number`.
- **It recovers without restarting Node.** In both configurations, after `docker start` (once the server accepted logins, about 6 s) and after `docker unpause`, the next query succeeded and concurrent queries followed. Kysely validates pooled connections with `select 1` on acquire (`mssql-driver.js:27`, `:226`) and discards dead ones. **No pool reset is needed.**

**Result:** DR-04 (Kysely/tedious) stands. The design must set `tarn.options.propagateCreateError = true` and a short `acquireTimeoutMillis` (about 5 s), together with `connectTimeout` of about 3 s and `requestTimeout`. Make this a numbered statement with a test: a query with the database down fails within N s with a connection-class error.

#### Q2. Over-length strings (QR-06)

Script and output: `q234-strings-unique-tx.mjs`, `q234-out.txt`.
- **Inserting 129 characters into `nvarchar(128)` raises error 2628**, and nothing is truncated silently. The message is "String or binary data would be truncated in table 'spike.dbo.accounts', column 'email'. Truncated value: ..." and no row is written. The same happens for 51 characters into `nvarchar(50)`.
- Note the error text **echoes the truncated value**, so the e-mail address or name ends up in the error message. Do not log raw DB error messages for this error, or treat them as personal data.
- 128 characters inserts fine. 64 emoji (128 UTF-16 code units) also insert fine: the limit is in UTF-16 code units, not in user-visible characters.
- **A 200-character value in `WHERE email = @p` gives no error and no truncation.** It returned 0 rows, including when its first 128 characters equal a stored e-mail.

**Result:** no silent truncation. An explicit length check still belongs in code for the user-facing message (QR-06), and it must count UTF-16 code units, which is JS `.length`.

#### Q3. Case-insensitive unique key

The column is `nvarchar(128) COLLATE SQL_Latin1_General_CP1_CI_AS`, with `CONSTRAINT uq_accounts_email UNIQUE`. `a@x.com` was stored first.

| Inserted | Result |
|---|---|
| `A@x.com` | **collides**, error 2627 |
| `a@x.com ` (trailing space) | **collides**, error 2627 (SQL Server pads with spaces when comparing) |
| `A@X.COM  ` | collides, error 2627 |
| ` a@x.com` (leading space) | **does not collide**: inserted |
| `á@x.com` | does not collide (accent-sensitive): inserted |

Lookups: `WHERE email = 'A@X.COM'` and `= 'a@x.com   '` both return the stored `a@x.com`.

The error is **2627** for a UNIQUE constraint. 2601 would be raised for a unique index instead, so the code should accept both numbers.

**Result:** trailing spaces collide but leading spaces do not. Trimming (both ends) must happen before insert and before lookup, in one function: a statement. Otherwise `" a@x.com"` becomes a second account.

#### Q4. Transactions

`db.transaction().execute(...)` was run twice, each time with a valid first insert:
- When the second insert was a duplicate (2627), no row from the first insert remained.
- When the second insert violated a foreign key (547), no row remained either.

**Result: it works as required.**

#### Q5. Migrations with kysely-ctl

Config: `kysely.config.mjs`. Migrations: `migrations/*.ts`. The first migration creates the collated table and unique constraint with raw `sql`. The second is a deliberately slow migration (`WAITFOR`).

- **It works with tedious and SQL Server.** `migrate:list` and `migrate:latest` succeed and create `kysely_migration` and `kysely_migration_lock`.
- **kysely-ctl ignores `.mjs`/`.js` migration files by default** ("Ignoring ... not a TS file"). Migrations must be `.ts`, or `allowJS` must be set.
- **There is a lock.** `MssqlAdapter.acquireMigrationLock` runs `sp_getapplock ... @LockMode='Exclusive', @LockOwner='Session'` (`kysely/dist/dialect/mssql/mssql-adapter.js:16-30`). SQL Server releases the lock if the session dies. MSSQL is treated as supporting transactional DDL, so the whole batch runs in one transaction.
  - Two concurrent `migrate:latest` runs (`q5-run-a.txt`, `q5-run-b.txt`) started at the same moment. One ran both migrations. The other blocked until the first finished (both ended about 5.5 s later) and then reported "no new migrations".
  - With an 8 s migration, the run that got the lock had `requestTimeout: 3000` (`q5b-run-requestTimeout3000.txt`, `q5b-run-requestTimeout0.txt`, `q5b-state.txt`). Its migration timed out and failed (exit 1), and **its whole batch was rolled back** (the first migration too). The lock was released, and the other run (no request timeout) then applied both migrations.
  - The `sp_getapplock` wait is itself one request, so a waiter with a short `requestTimeout` would fail rather than wait.

**Result:** a lock exists, but the migration CLI should run with a generous or zero `requestTimeout`, separate from the app's short timeout. "Migrations run from one place only" remains good practice but is not required for safety.

#### Q6. argon2 timing

Script and output: `q6-argon2.mjs`, `q6-out.txt`, `q6-tp8.txt`.

- **Installation works on this Mac.** It uses prebuilt binaries (`prebuilds/darwin-arm64/argon2.armv8.glibc.node`) with no compile.
- The package also ships prebuilds for `linux-x64` (`argon2.glibc.node` and `argon2.musl.node`), `linux-arm64`, `linux-arm`, `win32-x64` and `freebsd-*`.
- Caveat: npm 11.20 did **not run argon2's install script** ("install-scripts not yet covered by allowScripts"). The binary still loads at runtime through `node-gyp-build` because a prebuild exists. CI should either approve the script (`npm install-scripts approve argon2`) or rely on the prebuild deliberately.
- Library defaults are argon2id with `m=65536, t=3, p=4` (64 MiB).
- **One hash took about 22 ms** (first call 23 to 30 ms). **One verify took about 22 ms**, and a wrong-password verify about the same.
- **20 concurrent verifies took about 300 ms in total** with the default libuv pool of 4 threads, and 299 ms with `UV_THREADPOOL_SIZE=8`. Memory use while running is up to 64 MiB per hash in flight.

**Result:** far below the 300 ms threshold. Keep the library defaults and do not lower the memory cost.

#### Q7. Mail transport (Nodemailer `requireTLS` against smtp4dev)

Scripts: `q7-make-cert.sh`, `q7-start-mail.sh`, `q7-mail.mjs`, `q7-plaintext-send.mjs`, `q7-default-smtp4dev.mjs`. Outputs: `q7-out-*.txt`.

**Yes: smtp4dev can offer STARTTLS with our own self-signed certificate,** configured through these environment variables:

```
ServerOptions__TlsMode=StartTls
ServerOptions__TlsCertificate=/certs/smtp.crt          # PEM cert, CN=localhost, SAN DNS:localhost, IP:127.0.0.1
ServerOptions__TlsCertificatePrivateKey=/certs/smtp.key
ServerOptions__SecureConnectionRequired=true            # optional: refuse MAIL FROM before STARTTLS
ServerOptions__AuthenticationRequired=true              # optional: require AUTH
ServerOptions__SmtpAllowAnyCredentials=false
ServerOptions__SmtpEnabledAuthTypesWhenNotSecureConnection=   # AUTH only after STARTTLS
ServerOptions__Users__0__Username=... / ServerOptions__Users__0__Password=...
ServerOptions__Urls=http://*:80
```

With `TlsMode=StartTls` and `TlsCertificate` left empty, smtp4dev uses its own auto-generated self-signed certificate. That was not tested separately. It would need `rejectUnauthorized:false`, or the certificate extracted from the container, to be trusted.

**Bind mounts from this external drive are not visible to Docker Desktop.** The mounted `/certs` was empty and smtp4dev logged `[FTL] SMTP server failed to start ... BIO routines::no such file`. The working method is `docker create`, then `docker cp certs/. <ctr>:/certs`, then `docker start`. In CI on Linux runners, a bind mount or a service-container volume should work.

Results against the configured container (`q7-out-up.txt`, `q7-out-plain.txt`):

| Transport options | Outcome |
|---|---|
| `requireTLS:true, tls:{ca: cert}, auth` | `verify()` **OK** in 194 ms. `sendMail` returned "250 Mail accepted", and the smtp4dev API shows `secureConnection: true`. |
| `requireTLS:true, tls:{rejectUnauthorized:false}, auth` | `verify()` **OK** |
| `requireTLS:true`, no `ca` | Fails in 8 ms: `ESOCKET` "self-signed certificate" (the safe default holds). |
| `requireTLS:true, ca`, wrong password | Fails: `EAUTH 535 Authentication failure` |
| `requireTLS:true, ca`, no auth, send | Fails: `EENVELOPE 530 Authentication is required` |
| `ignoreTLS:true, auth` | `verify()` **OK** in 4 ms, but `sendMail` fails `451 Secure connection required` |

The last row matters: `verify()` alone does not prove the connection is encrypted or authenticated when TLS is not required. That is a reason to keep `requireTLS: true` in the health check's transporter.

**smtp4dev with its defaults (`TlsMode None`)** (`q7-out-default.txt`):
- With `requireTLS:true`, `verify()` fails in 60 ms with `ETLS` "Error upgrading connection with STARTTLS: 500 Command unrecognised".
- With `requireTLS:false`, it passes.

So with an unconfigured smtp4dev, CI would need the override.

**Does `verify()` fail fast when the relay is down?** (`q7-out-down.txt`)
- Container stopped: it fails in **0 to 20 ms** with `ESOCKET` (command `CONN`, empty message).
- Container paused (hang): with defaults it fails after **30,021 ms** with `ETIMEDOUT` "Greeting never received". With `connectionTimeout: 3000, greetingTimeout: 3000` it fails in **3,001 ms**.

**Result:** STARTTLS is possible in smtp4dev, so CI and local compose can keep `MAIL_REQUIRE_TLS` at its safe default (true). Each needs to:
- give smtp4dev a certificate through the variables above;
- trust it in the app with a CA path setting (`tls.ca`), rather than turning certificate checks off;
- set explicit `connectionTimeout` and `greetingTimeout` (about 3 s) on the transporter used by the health check.

#### Conclusion: what each result changes

1. **DR-04 stands; no switch to Prisma and no pool reset.** Add a statement fixing the pool options: `propagateCreateError: true`, `acquireTimeoutMillis` about 5 s, `connectTimeout` about 3 s, plus `requestTimeout`. With the defaults, an outage makes every request wait 30 s. A test should assert that a query fails within the bound while the database is down. Map errors as follows: `RequestError` numbers 2627 or 2601 mean duplicate; `ConnectionError` or tarn `TimeoutError` mean unavailable; `undefined` means not found. Kysely's own `console.error` of connection errors goes to stderr and is outside the app's logger.
2. **No silent truncation** (error 2628). Keep the explicit length check for the user message, counting UTF-16 units. Do not log the 2628 message raw, because it contains the value.
3. **Trailing spaces collide but leading ones do not**, and case is insensitive but accents are not. Make it a statement that one normalising function trims (both ends) before both insert and lookup. Treat 2627 and 2601 as "duplicate".
4. **Transactions roll back correctly.**
5. **kysely-ctl works on SQL Server and holds an `sp_getapplock` session lock**, so concurrent runs serialize. Migrations must be `.ts` (or `allowJS`). The migration connection needs a long or zero `requestTimeout`. A failed run rolls back its whole batch.
6. **argon2id defaults take about 22 ms per hash or verify**, and 20 concurrent verifies about 300 ms. Keep the defaults. Prebuilds exist for linux-x64 (glibc and musl). Decide in CI how to handle npm 11's `allowScripts` for argon2.
7. **STARTTLS works in smtp4dev**, so keep `MAIL_REQUIRE_TLS=true` as the default everywhere. Configure smtp4dev with a generated certificate and the app with a CA file, and set `connectionTimeout`/`greetingTimeout` (about 3 s) so the health check fails in 3 s on a hang, not 30 s. Locally on this drive, copy the certificate in with `docker cp` rather than a bind mount.

Not tested: smtp4dev's auto-generated certificate; a query that hangs mid-request on an established connection (bounded in principle by `requestTimeout`); Prisma (not needed given result 1).

## Appendix D: spike on the answer comparison (Q-36)

Branch `spike/dr-01-answer-compare`, commit `c9c475e` in `schraj/rr-c4-app` (pushed, no pull request, never merged), run on 2026-12-05 (UTC) in about 1 hour 45 minutes, within its 2-hour limit. The full report is the knowledge base's record `records/SPK-07-dr01-answer-comparison.md`; the legacy VM was not used.

- **Method.** A local SQL Server 2022 with the collation `SQL_Latin1_General_CP1_CI_AS` ran legacy's `<>` check from `usp_ResetPassword` verbatim after .NET's trim; Node 26 ran each normaliser. 164,664 pairs: 92 chosen by hand, sweeps over every character of the Basic Multilingual Plane, and 20,000 random pairs held out.
- **Result for trim, then `toUpperCase()`.** It differs from legacy on 41,888 pairs, and on none of the 2,490 pairs made only of printable ASCII. Legacy accepts and the new application refuses: ligatures (æ/ae), full- and half-width forms, hiragana/katakana, decomposed accents, superscripts, and answers that differ only in characters the collation ignores (emoji, joiners, many scripts). The new application accepts and legacy refuses: dotless ı against i or I, µ against Μ, ſ against S, and some others.
- **Other normalisers.** `toLocaleUpperCase('en-US')` gives the same result; the Turkish locale, `toLowerCase`, NFC, NFKC and ICU's collator all differ from legacy on more than 40,000 pairs. Only a per-character map generated from SQL Server reproduces legacy (1 difference), and it keeps legacy's weakness of ignoring about 19,000 characters.
- **Decision.** The operator chose trim, then upper-casing, on Q-36 (#414) before the spike reported. The spike shows that choice agrees with legacy on every printable-ASCII answer. The differing pairs become user-visible only when password reset is built; they are recorded on Q-36 (#414) for the work that builds it, not as a difference of this slice. The summary above is unchanged.
- **Legacy defect noticed on the side.** If a stored answer is NULL, `NULL <> x` is not true, so legacy's reset accepts any answer. The pages never store NULL, so it needs data written outside the pages.

## Change log

- Created with the design pull request.
- Revised in the same pull request after the design attack (`docs/design-attack.md`).
- Approved by the operator in his review of 2026-12-04 on `86f92c5`.
- After the approval (commit `ec7ec8d`, logged in `docs/design-changes.md`): appendix A's note on the subagents' inputs names record DSN-02.
- After the approval: a note on alternative c's answer normalization in appendix A, and appendix D added, from the spike `spike/dr-01-answer-compare` (logged in `docs/design-changes.md`).
- At handover (logged in `docs/design-changes.md`): appendix A's note on the parity contract names where the process files were archived, in the knowledge base.

# DR-04: Data access and migrations

Status: approved by the operator (his review of 2026-12-04 on commit `86f92c5`, pull request #423).

## Decision

The backend reaches SQL Server through Kysely on the `tedious` driver, changes the schema only through TypeScript migrations run by `kysely-ctl`, and takes the current time from an injected clock rather than from the database.

## Summary

- **Chosen:** Kysely 0.29 with tedious. The SQL is visible in the code, SQL Server's own behaviour is not hidden (no emulated upsert, no lost collation), and tests can control time.
- **Spike:** the pool recovers after an outage without a restart. It fails fast only with `propagateCreateError` and short timeouts, which statement A25 fixes. `kysely-ctl` migrations hold a lock and roll back as a batch.
- **Cost:** table types are written by hand and checked against the migrated database by a test. Kysely is not yet 1.0. The CI template's `DATABASE_URL` (Prisma's format) becomes `DB_*` settings, a recorded process change.
- **Rejected:** stored procedures, as legacy does. Unconventional in Node; the rules would live in two languages with no compiler check between them.
- **Rejected:** Prisma 7. Conventional, but Prisma 8 has dropped SQL Server, and the case-insensitive collation could live only in a hand-edited migration.
- **Revisit if:** Prisma ships SQL Server support for version 8, or Kysely's SQL Server dialect is abandoned.

## Read first in the briefing

Section 1.2 (the main things); nothing in the walkthroughs depends on this decision.

---

## Appendix A: the alternatives

Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md` (for DR-11, added after the operator's first review, `records/DSN-02-dr11-subagent-inputs.md`); `parity-contract.md` is the parity skill's contract (archived at handover in the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/.claude/skills/parity-e2e/references/`).

### DR-04-a — As legacy: stored procedures behind a thin driver

#### The alternative

Every read and write the application makes is a T-SQL stored procedure, called from Node through the `mssql` driver (on `tedious`), as legacy's membership provider does (`CAESDOMembershipProvider.cs:364,477,866` call `usp_InsertAccount`, `usp_getUserInfoByEmail`, `usp_getPasswordByUser`). Tables, reference data and procedures are kept as plain SQL scripts and applied by a maintained SQL migration runner (Flyway).

#### What would be built

- **Driver:** `mssql` 12.8 (pulls in `tedious` 19/20 and `tarn` for the pool). There is one `ConnectionPool`, created at start-up from configuration. `server/src/db/pool.ts`.
- **Procedure calls:** `server/src/db/procs.ts` has one typed function per procedure, for example `createAccount(input): Promise<'Created' | 'DuplicateEmail'>`. Each declares its parameter types explicitly (`sql.NVarChar(n)`, `sql.Int`) and maps the recordset to a TypeScript row type. Routes never write SQL. This file is the only place the driver is used.
- **Schema:** `db/migrations/V1__accounts.sql` creates `Accounts`, `AccountEvents` (legacy's `AccountTracking`), `EventTypes` with its `Create` row, and `Profiles` (only the columns the slice fills). `Accounts.Email` carries an explicit `COLLATE SQL_Latin1_General_CP1_CI_AS` and a unique constraint, so case-insensitive uniqueness does not depend on the server's default collation. Column widths follow DR-01.
- **Procedures** go in repeatable scripts, `db/procs/R__usp_CreateAccount.sql`, and so on, written as `CREATE OR ALTER PROCEDURE`:
  - `usp_CreateAccount`: inside one transaction it checks for a duplicate under `UPDLOCK, HOLDLOCK`, inserts the account, the `Create` event and the blank profile, and returns a status. A unique-key violation (2627/2601) also maps to `DuplicateEmail`.
  - `usp_GetAccountForSignIn`: returns the hash, salt or parameters, and the active flag for an e-mail.
  - If DR-03-b or DR-07-b is chosen, their session and counter procedures follow the same pattern.
- **Migrations:** Flyway Community 13.x (Apache-2.0), run from the official `flyway/flyway` Docker image by the `db:migrate` npm script that the CI template already calls (`ci-node.yml:48`). Versioned `V__` scripts hold schema and reference data, and repeatable `R__` scripts hold procedures. Flyway keeps its history in `flyway_schema_history`. `db:seed` is a no-op, because reference data lives in a versioned migration.
- **Tests:** Vitest integration tests (`server/test/integration/db/*.test.ts`) call each procedure function against the SQL Server service container.

#### How it meets the requirements

- **S-01.01.04 / QR-05:** the lock hint plus the unique constraint means two simultaneous creations produce one account. The integration test `[QR-05] two simultaneous creations…` fires both calls at once.
- **S-01.01.07 / QR-07:** the account, its `Create` event with `SYSUTCDATETIME()`, and the blank profile are written by one procedure in one transaction. Signing in calls only the read procedure, so "sign-in records nothing" holds by construction.
- **S-01.01.08 / QR-10:** a failure anywhere in the procedure rolls everything back, so no half-created account is left and no one is signed in. This removes legacy's account-without-profile state (B-05). Whether that counts as a fix is DR-05's call; the data layer makes it free.
- **S-01.01.09 / S-01.01.10 / QR-06:** legacy's truncation comes from a procedure parameter declared `@Email nvarchar(50)` (`CreateScheema.sql:1111`). SQL Server silently truncates an over-long value passed to a narrower parameter. This alternative copies the style but **not the trap**:
  - the procedure parameters are declared wider than the column (`nvarchar(4000)`), and the procedure refuses an over-long value with a status;
  - the server checks the length before the call;
  - an integration test passes a value one character over each limit.
- **S-01.02.02 / S-01.02.08:** matching ignores letter case through the column collation. Trimming is done in TypeScript before the call, in one place.
- **QR-08:** only the hash reaches the database. The driver logs nothing unless `DEBUG=mssql*` is set, and the integration test checks the stored row and the log.
- **QR-11:** the health check runs `SELECT 1` on the pool with a short request timeout.
- **QR-17:** the reference data is one `INSERT` into `EventTypes`. The test `[QR-17]` migrates an empty database and asserts `COUNT(*) FROM Accounts = 0`.
- **QR-15:** the test-only setup routes call the same `procs.ts` functions. They get no back door into SQL.
- **Not answered by this decision:** QR-01–04, QR-09, QR-12–13 (except their storage), QR-16, QR-18–20.
- **S-01.01.08 third criterion:** legacy needs `CATBERT` on the same server to fill `CreatedBy`. This is not reproduced: `CreatedBy` is always empty for self-created accounts, and the slice builds no staff creation.

#### Differences from legacy a user could observe

The data-access choice causes none by itself. It makes these possible, but DR-01 and DR-05 decide them:
- refusing an over-long e-mail instead of truncating it (`legacy-bug`, B-02);
- no account left without a profile (`legacy-bug` where legacy can show it, as with a padded e-mail; otherwise `unobservable-fix`, B-05).

Dropping the `CATBERT` dependency is an internal change and cannot be observed from legacy's pages.

#### Cost

- **Build:** about 3–5 procedures and roughly 150 lines of TypeScript wrappers for the slice. There are no types generated from the schema, so every procedure's parameter and result types are written by hand twice (in T-SQL and in TypeScript).
- **Run:** lowest of the options. There is no ORM engine and no query planner layer, and plans are cached per procedure. Flyway runs only at deploy and test time, as a container, with no JVM on the host.
- **Test:** every procedure needs an integration test against a real SQL Server. Unit tests cannot exercise the logic that lives in T-SQL. Neither parity nor CI changes: Flyway runs in the Linux jobs with `--network host` against the service container, which adds about 20 seconds for the image pull.
- **Reverse:** low now and growing with each feature. The schema scripts survive any later choice, because Kysely or raw SQL can adopt a Flyway-managed schema, and Prisma can by introspection plus a baseline. Leaving stored procedures means rewriting each procedure's body into TypeScript and moving its tests: cheap for the slice's handful of procedures, expensive once the application, positions and committee review are built the same way.

#### Risks and unknowns

- **Unconventional in Node.** The economy rule asks for the conventional choice unless the design says why. The only reason here is resemblance to legacy, and no user can observe it. A newcomer finds the rules in two languages: trimming in TypeScript, uniqueness and atomicity in T-SQL. **This is the main weakness.**
- **Signature drift** between the T-SQL and the hand-written TypeScript types is caught only by integration tests, not by the compiler.
- **Silent parameter truncation**, legacy's own defect (B-02), comes back whenever someone declares a narrow parameter. A lint over `db/procs/` could reject `nvarchar(n)` parameters narrower than 4000, or it is audited.
- **Spike** (limit: 2 hours), with three questions:
  1. Does Flyway's Docker image run cleanly against the CI service container and against local Docker on Apple silicon (the `mssql/server` image runs under emulation there)?
  2. Does `mssql` with an explicit `sql.NVarChar(50)` input truncate, or raise an error, on 51 characters?
  3. Does `UPDLOCK, HOLDLOCK` give one account under 20 parallel calls?

  What the results would change:
  - If Flyway does not run in one of the two places, it is replaced by `umzug` 3.8 with a SQL-file loader. That is still a maintained library, not a hand-written runner.
  - If the driver truncates silently, the length check before the call becomes a numbered statement with its own test.
  - If the lock does not hold, the unique constraint alone settles the race, and the procedure maps error 2627 to the refusal.

### DR-04-b: Typed query builder (Kysely) on tedious, with Kysely migrations

#### The alternative

All database access goes through **Kysely**, a typed SQL query builder, using its built-in SQL Server dialect over **tedious** (with **tarn** pooling). The schema is built by ordered Kysely migration files, which hold SQL Server DDL. No ORM and no stored procedures. Correction to the option's name: Kysely's `MssqlDialect` takes `tedious` and `tarn` directly. It does not use the `mssql` package.

#### What would be built

- **Libraries** (npm, December 2026): `kysely` 0.29.9 (needs Node ≥ 22), `tedious` 20.4.3, `tarn` 3.1.2, `kysely-ctl` 0.22 (the official CLI, used for `migrate:make` and `migrate:latest`), and `@tediousjs/connection-string` to read one ADO.NET-style connection string. No code generator: `kysely-codegen` 0.20 still declares `tedious <20`, and with a handful of tables, hand-written types are cheaper.
- **`backend/src/db/`**:
  - `schema.ts`: one TypeScript interface per table. This is the `Database` type that every query is checked against.
  - `client.ts`: builds `new Kysely<Database>({ dialect: new MssqlDialect({ tedious, tarn: { options: { min: 0, max: 10 } } }) })` from configuration, sets `connectTimeout` and `requestTimeout`, and turns on `validateConnections`. Its `log` hook records the query text and duration on error but never the parameters, which serves QR-08.
  - `migrations/0001_accounts.ts`, …: each file is `up`/`down`. Kysely's schema builder is used where it is enough. `sql\`…\`` is used for SQL Server specifics such as named constraints, the `CI_AS` collation stated explicitly on the e-mail column, and `datetime2`. The account schema itself is DR-01's to decide: accounts, account events and profiles, possibly session and attempt-counter tables from DR-03 and DR-07.
  - `repositories/accounts.ts` (and `sessions.ts` and `attempts.ts` if DR-03 and DR-07 store anything): the only modules that import `db`. Routes call these repositories, never Kysely.
- **Scripts:** `db:migrate` runs `kysely migrate:latest` and `db:seed` runs the reference-data script. Both fit the CI template's `db:migrate && db:seed` step unchanged. Kysely's migrator takes an `sp_getapplock` session lock on SQL Server, so two app starts cannot apply a migration twice. SQL Server allows DDL inside a transaction, and Kysely's adapter reports this (`supportsTransactionalDdl = true`), so each migration runs in a transaction.
- **Rule for the design:** times are written from an injected Node clock, never from `GETDATE()`, so tests can control them.

#### How it meets the requirements

- **S-01.01.01–.07, .11 (create):** `createAccount` runs the account row, the creation event and the blank profile in one `db.transaction().execute(...)` (S-01.01.07, QR-07). Duplicates (S-01.01.04, QR-05) are checked with a lookup for the message. A race is caught from the unique constraint: tedious `RequestError` numbers 2627 and 2601 are mapped to "already in use". Case-insensitivity comes from the column collation (CI uses `SQL_Latin1_General_CP1_CI_AS`). Kysely sends strings as `NVarChar`, so comparisons against an `nvarchar` column use the index without conversion.
- **S-01.01.08, QR-10:** if the database is unreachable, the operation throws and the transaction rolls back. No account is half-created and no session is started. One effect is that legacy's "account without profile" outcome cannot occur. Whether that is a fix is DR-05's call.
- **S-01.01.09/.10, QR-06:** column lengths live in one migration and are mirrored by constants in `schema.ts`. A unit test checks the constants and an integration test checks the stored lengths. Kysely truncates nothing. SQL Server raises error 2628 instead of truncating silently (with `ANSI_WARNINGS` on, the default), so legacy's silent cut (B-02) cannot recur through this layer.
- **S-01.02.* (sign in), S-01.02.08:** a single typed `selectFrom('accounts').where('email','=',trimmed)` query. Comparison rules stay in code where tests can see them.
- **S-01.03.01, QR-01–03:** if DR-03 chooses server-side sessions, they are a repository on the same client. Sliding expiry uses the injected clock, so `[QR-01]`/`[QR-02]` integration tests run without waiting.
- **QR-05 integration:** two `createAccount` calls run with `Promise.all` on separate pooled connections, and exactly one succeeds.
- **QR-08:** the log hook omits parameters. The integration test searches the database and the captured log for the password and the answer.
- **QR-11:** `/health` runs `sql\`select 1\`` with a short timeout. The integration test points the client at a closed port.
- **QR-12/13:** attempt counters (DR-07-b) are one more repository, built the same way (Economy).
- **QR-17:** the seed script inserts only reference rows. The test counts accounts after the seed and expects 0.
- **S-01.04.*, S-01.07.*, QR-09, QR-15, QR-16, QR-18–20:** this decision does not bear on them.

#### Differences from legacy a user could observe

None caused by this choice. Data access is internal ("exact is not expected" for storage). The observable effect of transactional creation (no account without a profile) is decided and classified under DR-05 (likely `legacy-bug` or `unobservable-fix`), not here.

#### Cost

- **Build:** low. There are about six migrations and fifteen queries. No generated client, no binary engine, no build step beyond `tsc`.
- **Run:** one pool per process. No extra service.
- **Test:** compiled SQL can be unit-tested without a database (`.compile()`). Integration tests use the SQL Server service container the CI template already starts. Locally they use Docker. The parity suite is unaffected. CI changes in one place: the template's `DATABASE_URL` is in Prisma's `sqlserver://` form, so it becomes an ADO.NET string (or separate variables). That is a small template edit and must be recorded as a process change.
- **Reverse later:** low to medium. The database is plain SQL Server DDL, so it is portable. Prisma could adopt it with `db pull` plus a baseline. The code is confined to `src/db/repositories/`, so moving to Prisma or stored procedures means rewriting those few modules and replaying the migration history in the new tool's format.

#### Risks and unknowns

- **Kysely is pre-1.0.** Minor versions may break. The lockfile pins it. Releases are frequent (latest 2026-11-12).
- **Type drift:** hand-written types can disagree with the migrated schema. An integration test compares `db.introspection.getTables()` with `schema.ts`.
- **Kysely sends `Date` as `DateTime`** (about 3 ms precision), not `datetime2`. That is harmless for expiries but worth a statement.
- **Pool recovery after an outage:** does tarn with `validateConnections` reconnect after SQL Server comes back? This matters for QR-10 and QR-11.
- **Spike (at most 2 hours, branch `spike/kysely-mssql`):** against `mssql/server:2022-latest`, (1) run migrations twice concurrently, (2) race two inserts and read the error number, (3) stop and restart the container mid-run and check `/health` and the next sign-in. Possible outcomes:
  - If tedious 20 misbehaves, pin 19.x.
  - If the pool does not recover, add `resetConnectionsOnRelease` or a pool rebuild in the health path.
  - If the migration lock fails, run migrations only from `db:migrate` and never at app start.

### DR-04-c — Data access and migrations: Prisma ORM + Prisma Migrate (SQL Server connector)

#### The alternative

All database access goes through one generated, typed Prisma Client. The schema is declared in `schema.prisma`, and Prisma Migrate turns it into committed T-SQL migration files that `prisma migrate deploy` applies in CI, locally and at start-up. This is the conventional "ORM with its own migrations" choice in the TypeScript ecosystem.

#### What would be built

- **Versions (checked with `npm view` on 2026-12-03):** `prisma` and `@prisma/client` **7.10.1**, plus `@prisma/adapter-mssql` 7.10.1, which wraps `mssql` ^12. Prisma 7 is the Rust-free client and needs a driver adapter.
  - **Both packages must be pinned to `^7`.** The npm `latest` tag of the `prisma` CLI is now `8.0.0-rc.39`. Prisma 8 does not support SQL Server: its docs list it as "Coming soon" and tell SQL Server users to stay on 7 (prisma.io/docs/orm/release-status, supported-databases).
- **`backend/prisma/schema.prisma`:** `provider = "sqlserver"` and generator `prisma-client` with output `backend/src/generated/prisma`. The generated client is not committed; `prisma generate` runs in `build`, because v7 no longer generates on install.
  - Models: `Account`, `AccountEvent` (legacy `AccountTracking`), `TrackingType` (reference data) and `Profile`.
  - If DR-03 b and DR-07 b are chosen, also `Session` and `AttemptCounter`, so the same problem is solved the same way.
  - Columns use explicit native types (`@db.NVarChar(n)`, `@db.DateTime2`). The lengths are DR-01's.
- **`backend/prisma.config.ts`:** reads `DATABASE_URL` (the URL form the CI template already uses: `sqlserver://…;trustServerCertificate=true`) and the seed command.
- **`backend/prisma/migrations/<ts>_init/migration.sql`:** generated, then edited once (`--create-only`) to add `COLLATE SQL_Latin1_General_CP1_CI_AS` on the e-mail column. Prisma's schema cannot express a column collation, so this pins case-insensitive uniqueness in the migration and does not depend on the server default. The migrations are plain T-SQL files, kept in git.
- **`backend/prisma/seed.ts`** (`db:seed`): upserts the `TrackingType` rows (`Create`, `Reset`, `Modify`) and nothing else.
- **`backend/src/db/client.ts`:** a single `PrismaClient` with the `PrismaMssql` adapter and a short connection timeout (the v7 default is 15 s).
- **`backend/src/accounts/repository.ts`:** the only module that queries accounts. Route handlers never import the client directly.
- **CI:** `db:migrate` = `prisma migrate deploy`. The backend job also runs a drift check, `prisma migrate diff --from-migrations prisma/migrations --to-schema prisma/schema.prisma --exit-code` (it uses the service container as `sa` for the shadow database). It fails when someone edits the schema without a migration.
  - `.agent/risk.yaml`'s `db/migrations/**` rule must name `backend/prisma/migrations/**` instead.

#### How it meets the requirements

- **S-01.01.04, QR-05 (one account per address, also under a race):** the unique index on the case-insensitive column refuses the second insert. Prisma raises `P2002`, which the repository maps to "The e-mail address that you entered is already in use…". The integration test `[QR-05] two simultaneous creations…` runs against a real SQL Server.
- **S-01.01.06, S-01.01.07, QR-07, QR-10, S-01.01.08 (what creation stores; no half-created account):** one interactive `$transaction` inserts the account, its `Create` event and the blank profile. If the database fails, nothing is written and the error page is shown. Legacy spreads the same work over two transactions (data-model, "Account creation spans two transactions").
- **S-01.01.09, S-01.01.10, QR-06 (field limits; nothing truncated):** limits are checked before the insert. If a value still exceeds a column, SQL Server raises an error (Prisma `P2000`) instead of truncating silently as legacy's procedure parameter does. Either way no unusable account can result.
- **S-01.02.02, S-01.02.04, S-01.02.08 (sign-in lookup):** `findUnique({ where: { email } })` on the trimmed address. Case-insensitivity comes from the column collation, because Prisma's `mode: 'insensitive'` is PostgreSQL/MongoDB only. This must be tested, not assumed.
- **QR-08 (no password or answer in clear):** Prisma query logging stays off (`log: ['warn','error']`), so parameters are never logged. Hashing itself belongs to DR-01.
- **QR-11 (unhealthy without the database):** the health check runs ``$queryRaw`SELECT 1` `` with a timeout.
- **QR-17 (the reference-data script creates no accounts):** `seed.ts` touches only `TrackingType`. Its integration test counts `Account` rows after the seed.
- **QR-01–03, QR-12, QR-13 (sessions and attempt limits):** these use the same client if they are stored in SQL Server.
- **Not met by this decision alone:** S-01.01.01–03, S-01.02.01/03/05–07, S-01.03.01, S-01.04.\*, S-01.07.\*, QR-04, QR-09, QR-15/16/18–20. They do not depend on the data layer.

#### Differences from legacy a user could observe

None caused by the data layer:
- Dates are stored as UTC in `datetime2` instead of server-local `GETDATE()`. That is storage, which no user can observe.
- The single transaction and the refusal instead of truncation are the **fixes** decided in DR-05: `legacy-bug` for the long or padded e-mail (B-02, B-03/B-05). This decision only makes them easy to implement.

#### Cost

- **To build:** lowest of the alternatives for the slice. There is about 40 lines of schema, one migration, and roughly ten repository calls, with types generated (no hand-written row types).
- **To run:**
  - One Node process, no native engine in v7.
  - Dependencies: `mssql`/`tedious` through the adapter, plus `prisma` as a dev dependency.
- **To test:**
  - Integration tests need the SQL Server container, which the CI template already has, and a `migrate deploy` before each run (seconds).
  - Tests clean their data with `deleteMany` in dependency order.
  - The parity suite and the Windows legacy job are unaffected.
  - The `build` step adds `prisma generate` in the backend and e2e jobs (a few seconds each).
- **To reverse later:**
  - The migration SQL is plain T-SQL and survives a change of tool. Another tool would need a baseline replacing `_prisma_migrations`.
  - The queries must be rewritten. That is about ten calls in one repository module today, growing with every feature built.
  - Modest now, moderate after the next features.

#### Risks and unknowns

1. **Version line (the biggest weakness).**
   - Prisma's current major has no SQL Server support. The project would sit on Prisma 7, which gets fixes "for 18 months from the day release 8.0 is published".
   - If Prisma 8 does not add SQL Server within that window, the data layer must move to another tool.
   - A careless `npm install prisma` pulls the 8 RC CLI, which cannot read `schema.prisma`. The pin and a lockfile guard against this.
   - **What would show it early:** the Prisma 8 supported-databases page, checked each release.
2. **SQL Server is a second-class connector.**
   - There is no `mode: 'insensitive'`, and TypedSQL does not support SQL Server.
   - Native database upserts are, as far as I know, not used on SQL Server (Prisma emulates them with read-then-write). Concurrent counter upserts (DR-07 b) can therefore raise `P2002` and need a retry-once, or a raw `MERGE`/`UPDATE … OUTPUT`. **Not confirmed** against the docs.
3. **`@prisma/adapter-mssql` maturity:** I found no statement that it is GA, as distinct from Rust-free adapters in general (GA in 6.16).
4. **Spike (limit: half a day, branch `spike/prisma-mssql`).** Use Prisma 7.10.1 with SQL Server 2022 in Docker:
   - (a) the edited init migration with a case-insensitive collated unique e-mail, plus the drift check passing;
   - (b) 20 parallel creations of one address leave one account, and the others get `P2002`;
   - (c) a transaction with a forced failure after the account insert leaves no rows;
   - (d) the health query returns unhealthy within 3 s with the container stopped;
   - (e) 20 parallel counter increments give an exact count.

   If (a)–(d) pass, adopt this alternative. If (e) fails, keep it and write counters with a raw `UPDATE`. If (a)–(c) fail, take the query-builder alternative.

## Appendix B: the attack

Written by a separate subagent that wrote none of the alternatives, testing each against the named requirements. Story criteria are cited as they stood before record REV-02 moved the criteria that need the campus sign-on to S-09.01.01; for example, S-01.02.07 criterion 2 (and S-01.04.01 crit. 3 and S-01.04.03 crit. 2, their CAS parts) are now criteria of S-09.01.01.

### Attack on DR-04 (data access and migrations)

Alternatives: a = stored procedures + `mssql` + Flyway; b = Kysely + tedious + kysely-ctl migrations; c = Prisma 7 ORM + Prisma Migrate + `@prisma/adapter-mssql`.

#### Facts checked

- `npm view` (2026-12-03) confirms every version claim in a, b and c (kysely 0.29.9 `node >=22`; kysely-codegen peer `tedious <20`; mssql 12.8.4; `@prisma/adapter-mssql` 7.10.1; `prisma` CLI `latest` = `8.0.0-rc.39`).
- The Prisma docs say: "Microsoft SQL Server and CockroachDB have no Prisma ORM 8 library yet … use Prisma ORM 7", and Prisma 7 gets fixes "for 18 months from the day release 8.0 is published". **c's main risk is real.** It is softened by one fact c missed: `@prisma/adapter-mssql` has published `8.1.0-dev.1…12` builds, so SQL Server support for 8.x is being worked on. That is a hint, not a promise.
- Legacy: `usp_InsertAccount` declares `@Email nvarchar(50)` (`CreateScheema.sql:1111`) and looks up `CATBERT.dbo.Login` (`:1124`). The provider calls are at `CAESDOMembershipProvider.cs:364,477,866`. **a's citations are correct.** SQL Server does truncate an over-long value silently when it is passed to a narrower procedure parameter.
- The CI template (`ci-node.yml:31`) carries `DATABASE_URL` in Prisma's `sqlserver://…;trustServerCertificate=true` form, and line 48 runs `db:migrate && db:seed`. That supports c (no edit) and confirms b's note that the template needs an edit.
- **c's "not confirmed" claim about upserts is true.** Prisma's native database upsert covers PostgreSQL, CockroachDB and SQLite, not SQL Server. On SQL Server, upsert is emulated, so a concurrent first insert can raise `P2002`.
- **New coupling with DR-07-c.** `rate-limiter-flexible` 11.6.2 has **no SQL Server store** (`lib/`: Memory, Redis, Mongo, MySQL, Postgres, SQLite, Prisma, Drizzle, …). The only SQL Server route is `RateLimiterPrisma`, which uses `model.upsert` with `increment` (`lib/RateLimiterPrisma.js:41-67`). Under b or a, DR-07-c's "stored … in SQL Server" means a hand-written store, which the economy rule forbids, or memory only. Under c it exists, but it inherits the emulated-upsert race on a key's first hit.

#### Requirement conflicts any alternative must resolve (flag to the consistency review)

- **S-01.02.04** says an unreachable database gives the ordinary failure message (the error is swallowed). **QR-10** says the error page.
- **S-01.01.08** criterion 1 says "Your account was not created. Please try again." **QR-10** says the error page.

The data layer must tell a database error from "not found" and "duplicate" so the route can choose; all three map only the duplicate.

- For all three, SQL Server's `=` ignores trailing spaces: the trim (S-01.01.05, S-01.02.08) must live in one function, or uniqueness and lookup can disagree.

#### a: stored procedures + `mssql` + Flyway

| Requirement | Verdict | Reason |
|---|---|---|
| S-01.01.04 / QR-05 | holds | the unique constraint alone settles it; the lock hint is extra code. |
| S-01.01.07 / QR-07 | holds | one transaction in T-SQL. It needs `SET XACT_ABORT ON`, or some errors leave the transaction open or partly done. **Not stated.** |
| S-01.01.08 / QR-10 | at risk | atomicity depends on the `XACT_ABORT` point above. The error-classification gap applies. |
| S-01.01.09/.10 / QR-06 | at risk | it fixes the trap in T-SQL (`nvarchar(4000)` parameters) but **re-introduces it in TypeScript**. The design says the wrappers declare `sql.NVarChar(n)` explicitly, and its own spike asks whether `NVarChar(50)` truncates. Two places can now cut silently, and the proposed lint covers only `db/procs/`. |
| S-01.02.02/.08 | holds | column collation plus trim in TypeScript. |
| QR-01/02 (if DR-03-b) | at risk | `SYSUTCDATETIME()` inside procedures means sliding-expiry tests cannot control the clock. The tests need a time parameter on every procedure, or real waits. b's injected-clock rule is missing here. |
| QR-08 | holds | `mssql` logs only under `DEBUG`. |
| QR-11 | at risk | an `mssql` `ConnectionPool` whose first `connect()` fails stays failed; starting and recovering with the database down is not addressed. |
| QR-12/13 (DR-07) | at risk | DR-07-b means hand-written counter procedures. DR-07-c has no SQL Server store. |
| QR-15/17 | holds | |
| Economy | **fails** | unconventional in Node, justified only by resemblance no user sees; a second toolchain (JVM tool in Docker); every signature written twice with no compiler check; rules split across two languages, costly for the newcomer test. |

Hidden costs: Flyway (version 13.x not verified) in Docker beside an emulated `mssql/server` on Apple silicon; `start-app.sh` and the README need Docker just to migrate; leaving procedures costs more with each feature.

#### b: Kysely + tedious + kysely-ctl

| Requirement | Verdict | Reason |
|---|---|---|
| S-01.01.04 / QR-05 | holds | 2627/2601 mapped from tedious `RequestError.number`. Testable. |
| S-01.01.07 / QR-07, S-01.01.08 / QR-10 | holds | `db.transaction().execute`. Error classification is still unspecified (above). |
| S-01.01.09/.10 / QR-06 | holds | tedious sizes NVarChar from the value, so an over-long insert raises 2628, not a silent cut; b's integration test holds it. |
| S-01.02.* | holds | |
| QR-01/02 | holds | the injected-clock rule is the best of the three. |
| QR-08 | holds | only if the `log` hook drops parameters: a statement with a test, not a default. |
| QR-11 | at risk | tarn creates connections lazily, so start-up with the database down works. Recovery after an outage is unproven: b's spike item (3) is the right one. |
| QR-12/13 | at risk | DR-07-b is one more repository, fine. With DR-07-c there is no store (above). |
| QR-17 | holds | |
| Economy | at risk | five packages (`@tediousjs/connection-string` can go); hand-written types guarded only by the introspection test; Kysely is **pre-1.0**. |
| Process | cost | the CI template's `DATABASE_URL` must change. That is a recorded process change, and every later template upgrade conflicts with it. |

Not verified here, low-stakes: the `sp_getapplock` migration lock and `supportsTransactionalDdl`. The dialect sketch omits the required `connectionFactory`; no consequence.

#### c: Prisma 7 + Prisma Migrate

| Requirement | Verdict | Reason |
|---|---|---|
| S-01.01.04 / QR-05 | holds | the unique index raises `P2002`. Whether `adapter-mssql` maps 2627/2601 to `P2002` must be shown (spike b). |
| S-01.01.07 / QR-07, S-01.01.08 / QR-10 | holds | interactive `$transaction`. Error classification is still unspecified. |
| S-01.01.09/.10 / QR-06 | holds | the pre-check plus `P2000` on overflow. |
| S-01.02.02/.08 | holds | collation hand-added to the migration, because `schema.prisma` cannot express it and `mode:'insensitive'` is unavailable. Drift check: Prisma does not model collation, so a later regenerated migration can **silently drop it**. The `[S-01.01.03] [QR-05]` case test is the only guard, and it must stay a statement. |
| QR-01/02 | holds | if the clock is injected. c does not say so, and it should adopt b's rule. |
| QR-08 | holds | `log: ['warn','error']`. |
| QR-11 | at risk | Prisma connects lazily, so start-up with the database down works. Recovery through the adapter is unproven (spike d covers only "unhealthy within 3 s", not recovery). |
| QR-12/13 | at risk | DR-07-c via `RateLimiterPrisma` gives a SQL Server store with no hand-written code, which is a real plus for economy. Its emulated upsert can raise `P2002` on concurrent first hits, so a race could miss a count. That is a floor test risk (spike e). |
| QR-17 | holds | |
| Economy | holds | conventional, generated types, CI template unchanged; costs `prisma generate`, a shadow database, a `risk.yaml` path edit. |
| Longevity | **at risk** | it stays on a major whose successor lacks SQL Server. The newcomer test and every later feature are tied to v7. The `npm install prisma` trap pulls `8.0.0-rc` today. |

Unconfirmed: whether `@prisma/adapter-mssql` is GA. The docs pages read do not say either way.

#### Couplings

- DR-03-b and DR-07-b: whatever is chosen here stores sessions and counters too. a is worst, because DB-side time cannot be controlled in tests.
- DR-07-c: only c gives a maintained SQL Server store.
- DR-09-c (setup through the database) would use this layer's client from the test runner.
- DR-10: the health check is the same `SELECT 1` in all three.

#### Conclusion

**b survives best.** It has no failing row, the only explicit clock rule, transparent SQL Server behaviour (no emulated upsert, no hidden collation loss), and no version cliff. Its costs are hand-written types, a pre-1.0 library and one template edit, all bounded at slice size.

**c is a close second.** It is the most conventional, fits the template unchanged, and is the only option where DR-07-c is library-backed in SQL Server. But it commits the codebase to a major version whose successor does not support SQL Server, and it guards case-insensitive uniqueness only through a hand-edited migration.

**a fails economy** and should be rejected.

**What would change this:** Prisma 8 shipping SQL Server support; DR-07-c with a SQL Server store (not memory); or Kysely failing pool recovery (spike item 3). Each favours c.

**Spikes:**
- b's 2-hour spike, plus one item: classify an unreachable database separately from "not found" (S-01.02.04 against QR-10).
- If DR-07-c is chosen, c's spike item (e) against `RateLimiterPrisma`, with 20 concurrent first hits.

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

## Change log

- Created with the design pull request.
- Approved by the operator in his review of 2026-12-04 on `86f92c5`.
- After the approval (commit `ec7ec8d`, logged in `docs/design-changes.md`): appendix A's note on the subagents' inputs names record DSN-02.
- After the approval: commit `ec7ec8d` edited this record's decision and summary for the separate API then proposed, which the rules forbid for an approved record; `b5a6860` restored them as approved and marked the parts the API would replace (`docs/design-changes.md`).
- After the operator chose shared rules (#424), DR-11 no longer amends this record; its status line says approved only.
- At handover (logged in `docs/design-changes.md`): appendix A's note on the parity contract names where the process files were archived, in the knowledge base.

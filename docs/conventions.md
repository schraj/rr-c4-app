# Conventions

True at: commit `dd561b5`.

These are the patterns a newcomer follows when changing this application. Each line gives:
- the pattern;
- a file to copy from;
- the check that enforces it, or "not enforced";
- the decision record, if one exists.

Most lines come from a numbered statement of `docs/system-design.md`, section 15 (`A…`). `docs/trace.md` lists the tests that hold each statement. "lint" means `npm run lint`: ESLint (`eslint.config.js`), the spec lint (`e2e/lint/`) and the repository checks (`scripts/checks/`), each tested on a fixture that breaks it (`web/test/lint/`).

## Where code lives

| Pattern | Copy from | Enforced by | Record |
|---|---|---|---|
| The rules for account creation and sign-in (validation, lengths, normalising, hashing, limits, the database) live in `web/server/core/`. Pages and the server call core through its index only (A33). | `web/server/core/accounts/sign-in.ts` | lint `import-x/no-restricted-paths` (zones in `eslint.config.js`) | DR-11 |
| Core answers success or a refusal **reason code**, never a text. `web/server/messages.ts` turns each code into legacy's text. A new code fails to type-check until it has a text. | `web/server/core/results.ts`, `web/server/messages.ts` | `npm run typecheck` | DR-11 |
| Only `web/server/core/db/` uses Kysely or `tedious` and opens the database (A23). | `web/server/core/db/accounts.ts` | lint `no-restricted-imports` (production code only; in tests, only `web/test/support/db.ts` opens a connection, which is audited and not enforced) | DR-04 |
| Session handling lives in `web/server/auth/session.ts` (`signIn`, `signOut`, `currentUser`). Nothing else imports `iron-session` or names the cookie (A7). | `web/server/auth/session.ts` | lint `no-restricted-imports`, `no-restricted-syntax` | DR-03 |
| Mail connections are built only by `web/server/mail/transport.ts`, from configuration, with TLS (A14). | `web/server/mail/transport.ts` | lint `no-restricted-imports` (`nodemailer`) | DR-10 |
| Settings are read once, at start-up, in `web/server/config.ts`. A missing value, or an example value, stops the start with a message naming the setting. | `web/server/config.ts` | not enforced (tests `[A8] the application refuses to start without SESSION_SECRET…` show the pattern) | — |

## How a route gets its data

| Pattern | Copy from | Enforced by | Record |
|---|---|---|---|
| A page is a React Router route module under `web/app/routes/`, listed in `web/app/routes.ts` at legacy's path without `.aspx`. Paths come from `web/app/site-map.ts` (A36). | `web/app/routes/login.tsx` | integration `[A36] …`, `[A22] …` | DR-02, DR-13 |
| A loader or action reads per-request values (core, the session, the client's address, the public base URL) from the load context, `context.get(<x>Context)`, defined in `web/app/context.ts`. It never builds them itself. | `web/app/routes/login.tsx` (`action`) | not enforced | DR-02 |
| No code takes a host or an origin from the request: not from `Host`, `X-Forwarded-Host`, `req.hostname` or `new URL(request.url).origin`. Use `publicBaseUrlContext` (A6). | `web/server/return-path.ts` | lint `project/no-request-host` | — |
| A return address is followed only through `safeReturnPath` (A5). | `web/app/routes/login.tsx` | unit `[A5] …` | — |
| Forms work without script, as a full-page POST. Browser-side checks repeat legacy's, and the server repeats them all (A21). Shared fields are in `web/app/components/form-fields.tsx`. | `web/app/routes/create-user.tsx` | parity `[S-01.01.01] [A21] sign-in and account creation work with script turned off` | DR-02 |
| Sign-in and creation call core's `attemptSignIn` or `createApplicantAccount` once per post. The attempt limits live inside them, not in middleware (A9). | `web/app/routes/login.tsx` | integration `[A9] …` | DR-07 |
| Every page sits in the frame of `web/app/root.tsx` and uses Simple.css 2.3.7, unmodified. There is no image of any kind (A34, A35). | `web/app/root.tsx` | lint `simpledotcss-unmodified`, `no-public-images`; e2e `[S-01.04.04] [A34] …` | DR-08, DR-12 |

## How errors travel

| Pattern | Copy from | Enforced by | Record |
|---|---|---|---|
| An expected failure is a value, not an exception: core returns `{ ok: false, reason }`. The data layer turns database errors into three outcomes: not found, duplicate and unavailable (A25). | `web/server/core/db/errors.ts` | integration `[A25] …` | DR-04 |
| An unexpected error is thrown and logged exactly once, by `logError` in `web/server/errors.ts`, called from React Router's `handleError`. The user sees only the error page (A11). | `web/app/entry.server.tsx` | integration `[A11] [QR-09] …`; lint `no-console` in production code | — |
| Logs are one JSON line per record (pino, `web/server/logger.ts`). No password, answer or e-mail address is logged (A1, A11). | `web/server/logger.ts` | integration `[A11] [QR-09] values in a failing database message reach neither the log…` | — |
| Every response carries helmet's security headers; this is set in one place, `web/server/app.ts` (A10). | `web/server/app.ts` | integration `[A10] [QR-18] …` | — |

## Time, data and mail

| Pattern | Copy from | Enforced by | Record |
|---|---|---|---|
| The current time comes only from the injected clock, `web/server/clock.ts`. Never use `Date.now()`, `new Date()` or SQL `GETDATE()` (A19). | `web/server/health/index.ts` (takes the clock as a dependency) | lint `no-restricted-syntax` | DR-04 |
| The schema changes only through a new migration file under `web/server/core/db/migrations/`, named `<yyyymmddhhmmss>_<what>.ts`. An applied migration is never edited. Update `web/server/core/db/schema.expected.json` and `web/server/core/db/tables.ts` with it, and extend the lists the tests pin on purpose: the applied migrations in `web/test/integration/migrations.test.ts` and the `accounts` columns and `Core` members in `web/test/unit/core-boundary.test.ts`. Extending a pinned list is not weakening a test (A18). | `web/server/core/db/migrations/20261205000001_accounts.ts` | lint `migrations-append-only`; integration `[A18] the migrated schema matches schema.expected.json`; `npm run typecheck` | DR-04 |
| The seed (`db:seed`) holds reference data only, never an account (A16). | `web/server/core/db/seed.ts` | integration `[A16] [QR-17] …` | — |
| Passwords and security answers are hashed with argon2id through `web/server/core/accounts/secrets.ts` (A1). | `web/server/core/accounts/secrets.ts` | unit `[A1] …` | DR-01 |
| E-mail addresses go through `normaliseEmail` before any comparison or lookup (A3). | `web/server/core/accounts/normalise.ts` | integration `[A3] …` | — |
| The application is one process. Never add `cluster`, pm2 or replicas (A13). | — | lint `single-process` | DR-07 |
| No secret is committed. Examples carry placeholders, which the application refuses (A20). | `.env.example` | CI `secret-scan` (gitleaks) | — |

## Naming

| Pattern | Copy from | Enforced by | Record |
|---|---|---|---|
| Files are kebab-case `.ts` or `.tsx`. Imports name the file with its `.ts` extension. | `web/server/return-path.ts` | ESLint and `tsc` (`allowImportingTsExtensions`) | — |
| A test's title starts with the bracketed ids of what it holds: a story `[S-…]`, a statement `[A…]` or a quality requirement `[QR-…]`. `docs/trace.md` is generated from these titles (`npm run trace`). | `web/test/integration/sign-in.test.ts` | spec lint (ids must exist; titles unique) for parity specs; not enforced for Vitest titles, but a statement with no tagged test shows as a gap in the trace | — |
| Formatting is Prettier's: run `npm run format` on the files you change. | — | not enforced (`npm run lint` does not run Prettier, and some files on `main` are not formatted) | — |
| A user-visible text is legacy's text, kept word for word. A new text is a listed difference in `docs/differences.md`. | `web/server/messages.ts` | parity specs | DR-05 |

## Tests

| Pattern | Copy from | Enforced by | Record |
|---|---|---|---|
| Unit tests in `web/test/unit/` need nothing running. Browser-side tests are in `web/test/client/`. Integration tests in `web/test/integration/` run against the **production build** and SQL Server, so run `npm run build` first. | `web/test/integration/create-account.test.ts` | Vitest projects in `web/vitest.config.ts` | DR-09 |
| Each lint rule and repository check has a fixture that breaks it, in `web/test/lint/`. | `web/test/lint/eslint-rules.test.ts` | the lint tests themselves | — |
| The parity suite is one file, `e2e/specs/accounts.spec.ts`, run against both applications. One `describe` per story titled `[S-…] <title>`. Specs talk only to drivers (`e2e/drivers/`). Drivers navigate, fill and read; they never assert, retry, intercept or read a test route (A24). | `e2e/specs/accounts.spec.ts`, `e2e/drivers/new.ts` | spec lint (`e2e/lint/README.md` lists its rules) | DR-09 |
| Setup on the new application goes through a `given…` driver action calling a test-only route (`web/server/testing/routes.ts`). Those routes are mounted only when `TEST_ROUTES_ENABLED=true` (A12). The check `test-routes-setting` refuses any assignment of that setting (`NAME=…`, `NAME: …`) outside `ci/start-app.sh`, `web/test/`, `docs/` and `scripts/checks/`, in any file, notes and Markdown included. On legacy, setup goes through its pages. Results are read only as a user would read them. | `e2e/drivers/new.ts` | spec lint; lint `import-x/no-restricted-paths`, `test-routes-setting`; integration `[A12] …` | DR-09 |
| No retries, one worker. A flaky test is a task to fix, never a retry. | `e2e/playwright.config.ts` | spec lint | — |
| A test may be removed only with a line in `docs/test-removals.md`. | `docs/test-removals.md` | CI `tests-ran` | — |
| A test excused from the comparison has one entry per full title in `e2e/parity-exceptions.yaml`, with a matching entry in `docs/differences.md`. Each entry is approved by a reviewer who is not its author, in a comment reading `approved: <full title>`. | `e2e/parity-exceptions.yaml` | CI `compare` | — |
| A change to `docs/system-design.md` or `docs/decisions/` gets an entry in `docs/design-changes.md` naming its commit. | `docs/design-changes.md` | lint `design-change-log` | — |

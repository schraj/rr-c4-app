# AGENTS.md

**What this is.** A rewrite of one slice of the legacy Recruitments application (ASP.NET WebForms): an applicant
creating an account, signing in (with "Remember me") and signing out. It is in TypeScript, with React Router 8 in
framework mode on Express 5, and SQL Server through Kysely. Its job is to behave as legacy does; every allowed
difference is listed in `docs/differences.md`. Everything else in legacy is not built (README, "State").

## Commands

```sh
npm ci && cp .env.example .env && npm run setup:local && npm run services:up
npm run db:migrate && npm run db:seed && npm run build && npm start   # http://localhost:3000/login
npm run test:unit            # no services needed
npm run test:integration     # run `npm run build` first: these tests use the production build
npm run lint                 # ESLint, typecheck, repository checks, lint fixture tests
npm run trace                # regenerates docs/trace.md from test titles
```

Parity suite: build, then `(set -a; . ./.env; set +a; ci/start-app.sh)`, then `npm run e2e:new`, then
`kill "$(cat app.pid)"`. It needs a fresh database each run (README, "Test it"). `npm run e2e:legacy` needs
`LEGACY_BASE_URL` and `LEGACY_MAIL_URL`; CI starts a legacy instance of its own.

## The conventions that matter most

`docs/conventions.md` has them all, each with a file to copy and the check that enforces it.

1. Account rules live in `web/server/core/`. Pages call core through its index. Core returns reason codes, and
   `web/server/messages.ts` holds the texts.
2. Only `web/server/core/db/` touches Kysely or the database.
3. Schema changes are a **new** migration in `web/server/core/db/migrations/`, plus `web/server/core/db/schema.expected.json` and
   `web/server/core/db/tables.ts`. Never edit an applied migration.
4. Routes are at legacy's path without `.aspx` (`web/app/site-map.ts`, `web/app/routes.ts`). They get core, the
   session and the client address from `context.get(…)` (`web/app/context.ts`).
5. Never take a host from the request. Use `PUBLIC_BASE_URL` (`publicBaseUrlContext`). Return addresses go through
   `safeReturnPath`.
6. Session handling only in `web/server/auth/session.ts`. Mail only through `web/server/mail/transport.ts`.
7. Time only from the injected clock (`web/server/clock.ts`); no `Date.now()`.
8. Unexpected errors are thrown and logged once by `handleError`, which shows the error page. Expected failures
   are values. No `console`. Never log a password, answer or e-mail address.
9. Forms work without JavaScript, as full-page POSTs; the server repeats every check.
10. Every user-visible text is legacy's, word for word. A new text or behaviour is a difference to list.
11. Test titles start with the ids they hold: `[S-…]`, `[A…]` (`docs/system-design.md` §15), `[QR-…]`.
12. Parity specs (`e2e/specs/accounts.spec.ts`) talk only to drivers (`e2e/drivers/`). Drivers never assert,
    retry or intercept, and set up data only through `given…` actions. There are no retries anywhere.

## Before a pull request

- `npm run lint`, `npm run test:unit` and, after `npm run build`, `npm run test:integration` pass locally. Run
  `npm run e2e:new` too if you touched a page, a route or `e2e/`.
- CI is green on the head commit: `server`, `client`, `lint`, `e2e-new`, `compare` and `tests-ran`, plus
  `e2e-legacy` when `e2e/` changed. Check it with `scripts/merge-check.sh <PR>`.
- If you added or renamed a tagged test, `npm run trace` and commit `docs/trace.md`.
- A change to `docs/system-design.md` or `docs/decisions/` has its entry in `docs/design-changes.md`.
- A removed test has a line in `docs/test-removals.md`.
- A new exception in `e2e/parity-exceptions.yaml` has its difference in `docs/differences.md` and an approval
  by someone other than its author.

## Do not change without asking

- An applied migration (`web/server/core/db/migrations/`). Add a new one instead.
- The pipeline's gates: `.github/`, `ci/`, `scripts/merge-check.sh`, `scripts/checks/`, `scripts/trace.ts`,
  `e2e/lint/`, `.gitleaks.toml`. A pull request that changes a gate changes nothing else.
- A test's assertions, to make it pass. If legacy does it, the test is right. If the requirement is wrong,
  fix the requirement and say so.
- A statement marked **[C]** (a commitment) in `docs/system-design.md`, or an approved decision record's decision
  and summary. Changing a decision means a new record.
- `e2e/parity-exceptions.yaml` approvals and `docs/differences.md` kinds.

## Where to read, by task

| Task | Read |
|---|---|
| Something looks like a bug | `docs/differences.md` (allowed differences and the **kept legacy bugs**), then `docs/owner-decisions.md`, before fixing it |
| Add something legacy does not have | Ask the owner first. It needs a story in `requirements/` (published as an issue) and an entry in `docs/differences.md`; until the owner approves it, its kind is a regression with your recommendation (never mark it approved yourself). Give it a story or statement id before tagging its tests. Its design change needs a `docs/design-changes.md` entry with a reviewer's class (lint requires the class), so ask a reviewer before the pull request. Test it with integration tests, and with a `@new-only` parity spec whose exception someone else approves |
| Understand the domain and legacy | `docs/domain-briefing.md` (roles, walkthroughs, glossary) |
| What a page must do | `docs/requirements.html` (stories `S-…`), `docs/quality-requirements.md` (`QR-…`) |
| Why it is built this way | `docs/system-design.md`, `docs/decisions/` |
| Which test holds a rule | `docs/trace.md` |
| Follow a pattern | `docs/conventions.md` |
| Add or change a page | `web/app/routes/login.tsx`, `web/app/routes.ts`, `web/app/site-map.ts` |
| Change account rules | `web/server/core/accounts/`, `web/test/unit/core-rules.test.ts` |
| Change the schema | `web/server/core/db/migrations/`, `web/test/integration/migrations.test.ts` |
| Parity suite and its exceptions | `e2e/lint/README.md`, `e2e/parity-exceptions.yaml`, `docs/parity-final.md` |
| CI and its cost | `.github/workflows/ci.yml`, `docs/system-design.md` §8, `docs/ci-cost.md` |
| What was decided by the owner, and what is open | `docs/owner-decisions.md` |

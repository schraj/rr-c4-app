# rr-c4-app

A rewrite, in TypeScript (React in front, Node behind, SQL Server), of one slice of the legacy Recruitments
application: an applicant creating an account, signing in and signing out. The design is
`docs/system-design.md`; the requirements are `requirements/requirements.json` (read them in
`docs/requirements.html`) and `docs/quality-requirements.md`.

**State:** the foundation is in place (the server, the page frame's stylesheets, the database schema, the
checks and the parity suite). An applicant can sign in (with "Remember me next time."), see the header menu and
the home page, and sign out. Account creation comes with the work item that builds it; the pages the menu and the
home page point to, other than sign-in, are not built and answer "not found".

## Layout

| Folder | What |
|---|---|
| `web/` | the application: React Router 8 in framework mode on Express 5 (`app/` pages, `server/` the server, `server/core/` the shared rules and the database) |
| `web/test/` | Vitest tests: `unit/` (server), `client/` (browser side), `integration/` (against the production build and SQL Server), `lint/` (each lint rule and repository check on a fixture that breaks it) |
| `e2e/` | the parity suite (Playwright): one spec file, run against legacy and the new application |
| `e2e-controls/` | control tests showing that the suite's guards catch what they must |
| `scripts/` | local set-up scripts, and `checks/`, the repository checks run by `npm run lint` |

## Run it locally

You need Node 26 (`.nvmrc`), Docker and OpenSSL. From a clean checkout:

```sh
cp .env.example .env
npm run setup:local      # random passwords and session secret into .env; a throwaway certificate under .local/
npm run services:up      # SQL Server 2022 and the smtp4dev mail catcher, in containers
npm ci
npm run db:migrate
npm run db:seed
npm run build
npm start                # http://localhost:3000/login
```

Until account creation is built, make an account to sign in with through the test-only route the parity suite
uses, with the application started with its test routes on (as under "Test it"):

```sh
curl -s -X POST http://localhost:3000/__test/accounts -H 'Content-Type: application/json' \
  -d '{"email":"me@example.com","password":"Passw0rd!","question":"Favourite colour?","answer":"Blue"}'
```

Then sign in at `http://localhost:3000/login` with that e-mail and password.

The ports are in `.env` (SQL Server on 14433, mail on 2525, the mail catcher's page on 5080). The sign-in
cookie is `Secure`, so the application is served over HTTPS or on `localhost`.

## Test it

| Command | Runs | Needs |
|---|---|---|
| `npm run test:unit` | unit tests, server and browser side | nothing |
| `npm run test:integration` | integration tests against the production build | `npm run build` and the SQL Server container |
| `npm run lint` | ESLint, type checks, the repository checks, and the lint fixture tests | nothing |
| `npm run e2e:new` | the parity suite against the new application | the application running on `http://localhost:3000` with its test routes switched on (below) |
| `npm run e2e:legacy` | the parity suite against the legacy application | the legacy test machine (`LEGACY_BASE_URL` to use another) |
| `npm run e2e:controls` | the control tests | the application running |

Integration tests read the same settings as the application, from `.env`.

The parity suite sets up its data through test-only routes under `/__test/`, which exist only when the
application is started for the tests; `npm start` leaves them off. After `npm run build`, start it as CI does:

```sh
(set -a; . ./.env; set +a; ci/start-app.sh)   # writes the process id to app.pid, the log to reports/app.log
npm run e2e:new
kill "$(cat app.pid)" && rm app.pid
```

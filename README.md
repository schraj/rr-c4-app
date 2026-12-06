# rr-c4-app

A rewrite, in TypeScript (React in front, Node behind, SQL Server), of one slice of the legacy Recruitments
application: an applicant creating an account, signing in and signing out. The design is
`docs/system-design.md`; the requirements are `requirements/requirements.json` (read them in
`docs/requirements.html`) and `docs/quality-requirements.md`.

**State:** the foundation is in place (the server, the page frame's stylesheets, the database schema, the
checks and the parity suite). An applicant can create an account, sign in (with "Remember me next time."), see
the header menu, the breadcrumb, the footer and the home page, and sign out. The pages the menu and the home page
point to, other than sign-in and account creation, are not built: each answers "Not available in this version"
(status 404), inside the frame. Any other unknown address answers "not found".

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
npm ci                   # first: services:up's wait for SQL Server uses the installed tedious package
cp .env.example .env
npm run setup:local      # random passwords and session secret into .env; a throwaway certificate under .local/
npm run services:up      # SQL Server 2022 and the smtp4dev mail catcher, in containers
npm run db:migrate
npm run db:seed
npm run build
npm start                # http://localhost:3000/login; Ctrl-C stops it
```

`services:up` creates the containers `rr-c4-local-mssql` and `rr-c4-local-mail` once and starts them again on
later runs; `docker stop rr-c4-local-mssql rr-c4-local-mail` stops them. The names are fixed, so a second checkout
on the same machine reuses them, with the first checkout's database password: copy that `.env` and its `.local/`
folder (the mail relay's certificate) rather than running `setup:local` again. `ci/start-app.sh` reads the
certificate from this checkout's `.local/certs/ca.pem`, whatever `.env` says, so it fails without that copy. Set a
`DB_NAME` of your own in the copied `.env`; `services:up` creates the database. Set `MAIL_TLS_CA_FILE` there to the
absolute path of your copy of the certificate (a relative path is refused; the copied value still names the first
checkout's file).

Create an account at `http://localhost:3000/Login/CreateUser` (the menu's "Create Account (New Applicants)"),
which signs you in. To sign out, point at "Welcome: <your e-mail>" in the header and choose "Logout". Like
legacy's, the header's links need JavaScript; with script off they do nothing (A21). Sign in
again at `http://localhost:3000/login` with that e-mail and password.

`http://localhost:3000/health` answers 200 `{"status":"healthy"}` when the database and the mail relay both
answer, and 503 naming the one that does not. `setup:local` writes `MAIL_TLS_CA_FILE` as an absolute path: the
application reads it from `web/`, and refuses to start when it cannot read the file.

The ports are in `.env` (SQL Server on 14433, mail on 2525, the mail catcher's page on 5080). The sign-in
cookie is `Secure`, so the application is served over HTTPS or on `localhost`.

## Test it

| Command | Runs | Needs |
|---|---|---|
| `npm run test:unit` | unit tests, server and browser side | nothing |
| `npm run test:integration` | integration tests against the production build | `npm run build` and the SQL Server container |
| `npm run lint` | ESLint, type checks, the repository checks, and the lint fixture tests | `uv` and Python (the comparison's tests run `ci/compare.py`) |
| `npm run e2e:new` | the parity suite against the new application | the application running on `http://localhost:3000` with its test routes switched on (below) |
| `npm run e2e:legacy` | the parity suite against the legacy application | `LEGACY_BASE_URL` and `LEGACY_MAIL_URL`, the legacy application and its mail catcher (no default) |
| `npm run e2e:controls` | the control tests | the application running, as for `e2e:new`, and `.env` loaded (one control sends mail through the relay) |

Integration tests read the same settings as the application, from `.env`. They start their own server on a free
port, so they can run while `npm start` holds port 3000. Most of them create a scratch database of their own
(`rr_c4_<test>_<random>`) on the same server and drop it at the end, so `DB_USER` needs the right to create and
drop databases (the local container's `sa` has it).

Formatting is Prettier's (`npm run format`); `npm run lint` does not check it, and some files on `main` are not
formatted. Format the files you change.

The end-to-end suites need Playwright's Chromium once: `npx playwright install chromium` (after `npm ci`).

The parity suite sets up its data through test-only routes under `/__test/`, which exist only when the
application is started for the tests; `npm start` leaves them off. After `npm run build`, start it as CI does:

```sh
(set -a; . ./.env; set +a; ci/start-app.sh)   # writes the process id to app.pid, the log to reports/app.log;
                                              # a first "curl: (7)" line is its wait, not a failure
(set -a; . ./.env; set +a; npm run e2e:new)   # MAIL_CATCHER_URL: the "no mail is sent" spec reads the catcher
(set -a; . ./.env; set +a; npm run e2e:controls)
kill "$(cat app.pid)" && rm app.pid
```

The parity suite expects a fresh database. One spec creates the fixed account `fac01` (a staff login name used as an applicant's e-mail, S-01.04.06) and leaves it behind, so a second run on the same database fails there. Before another run, set `DB_NAME` in `.env` to a new name and run `npm run services:up`, `npm run db:migrate` and `npm run db:seed` (`services:up` creates a database that is missing), then start the application again. CI uses a new database for each job.

# DR-02: Application shape

Status: approved by the operator (his review of 2026-12-04 on commit `86f92c5`, pull request #423). Amended in part by DR-11, which the operator approved at `f7b0398`: where the two differ, DR-11 and `docs/system-design.md` govern. DR-11 amends this record's summary where it places the attempt limiter; the change is listed in `docs/system-design.md`, section 3.

## Decision

The application is Express 5 serving React Router 8 in framework mode. Pages are rendered on the server and hydrated in the browser, and every form is a full-page post (`reloadDocument`) to a server action that checks the input again.

## Summary

- **Chosen:** React Router framework mode, the routing and rendering library React's documentation recommends. Forms work with and without JavaScript, as legacy's do.
- After a refusal, the page comes back with the typed user name, as on legacy. The password is never sent back.
- **Spike (`spike/dr-02-shape`):** a strict content security policy with a per-request nonce gives no violations; a forged `Host` never reaches a redirect; a limiter in the action also counts posts to `.data` addresses; a click before the page has loaded gives the same result as one after (50 of 50, no retries).
- **Cost:** pages follow React Router's conventions, which have changed with each major version (Remix 2, then 7, then 8).
- Three rules must be kept, held by A6, A9 and A10: the limiter sits in the actions; no origin comes from `request.url`; the nonce reaches every inline script.
- **Rejected:** server rendering wired by hand with `renderToString`. It behaves the same for users, but hand-writes what a maintained library provides.
- **Rejected:** a single-page app with a JSON API. Nothing works without script (a regression legacy does not have), unknown paths answer 200, and focus and page titles must be managed by hand.
- **Spike 2:** the browser-side form checks are a classic script outside React, so a click before hydration gives legacy's result: "*", nothing posted, password kept (SPK-03).
- **Revisit if:** React Router drops server rendering in Express, or the operator reads "React in front" as a client-rendered app.

## Read first in the briefing

Walkthrough 1, steps 4–5 and 8 (the two forms); glossary entry "Error page".

---

## Appendix A: the alternatives

Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md` (for DR-11, added after the operator's first review, `records/DSN-02-dr11-subagent-inputs.md`); `parity-contract.md` is the parity skill's contract (archived at handover in the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/.claude/skills/parity-e2e/references/`).

### DR-02-a: As legacy, server-rendered pages with plain HTML forms

#### The alternative

Express renders every page on the server with React (`renderToString`). Each form is a plain `<form method="post">` back to its own URL. A failed submit re-renders the page with its messages, as a WebForms postback does. A successful one redirects (POST-redirect-GET). The pages work with no client JavaScript at all. A small hydrated bundle repeats the required-field and confirm-password checks in the browser, because legacy runs those checks client-side (see Differences).

#### What would be built

- **Server:** Node 22 LTS, Express 5.3, React/react-dom 19.3. Pages are `.tsx` components under `server/pages/` (`SignIn`, `CreateAccount`, `Home`, `Error`) inside one `Frame` component (header, menu, breadcrumb, footer: S-01.04.*). Each route module under `server/routes/` does three things in order: `express.urlencoded` parsing, validation with zod 4.6, then either `res.status(200).send(render(<Page …/>))` or `res.redirect(303, relativePath)`.
- **Client:** one Vite 8 bundle (`client/entry.tsx`, `hydrateRoot`) that hydrates only the two forms and reuses the same components and the same zod schemas as the server. Props travel in `<script type="application/json">`, which never executes, so the CSP needs no `unsafe-inline` and no nonce. Menus are pure CSS. There is no client router and no JSON API for pages.
- **Cross-cutting:** helmet 8.3 for QR-18. express-rate-limit 8.7 for QR-12 and QR-13, keyed per client and, for sign-in, also per e-mail; the memory store is enough because nothing is deployed, and the store interface lets it move later. csrf-csrf 4.1 tokens are rendered into each form as a hidden field (legacy's `__VIEWSTATE` plays a similar part). express-session 1.19 with `rolling: true`. This shape does not depend on the session store, which is its own decision.
- **Tests:** vitest 5 for components and rules, supertest 7.3 for routes, Playwright 1.65 for parity.

#### How it meets the requirements

- **S-01.01.01–04, S-01.02.01, S-01.02.04:** messages are shown as text inside the rendered page. After a failure the server re-renders the form keeping e-mail, question, answer and "Remember me", and leaving the password fields empty. That is what legacy's postback does, so S-01.01.04 and S-01.02.04 come for free.
- **S-01.01.06, S-01.02.02, S-01.02.06, S-01.03.01:** sign-in, creation and logout end in a 303 redirect to a relative path: the return address if it is same-site, otherwise `/`. Logout is a POST form whose button is styled as the menu link, which matches legacy's postback logout (OBS-01).
- **S-01.02.03, QR-01–04:** a cookie with no `maxAge` lasts for the browser session; "Remember me" sets `maxAge` to 120 minutes; `rolling` renews it on each request. Signing out destroys only that browser's session (QR-03). The cookie is `httpOnly`, `path=/`, `sameSite=lax`.
- **S-01.07.01–03, QR-09:** an Express error handler renders `Error` with no internals and logs the path and time. A middleware rejects "<" followed by a letter in posted fields, as legacy's request validation does.
- **QR-15, QR-16:** test routes are mounted only when a flag is set. Every redirect is relative, and `req.host` is never read; a lint rule bans it.
- **QR-18:** with no inline script, a strict `script-src 'self'` holds on every page.
- **QR-20:** labels are real `<label for>` elements, and Enter submits a native form.
- **Not met by this decision:** QR-05–08, 10, 11, 17 and 19 belong to data access and operations; this shape neither helps nor hinders them.

#### Differences from legacy a user could observe

- **Without the hydrated bundle, there would be a regression.** Legacy checks empty fields and the password confirmation in the browser, without posting (OBS-01:35-36), so the passwords already typed stay in place. A server-only check would re-render the page with the password fields empty. That is no allowed kind, and it is why the bundle is part of this alternative. With the bundle, the same checks run before submit and nothing is observable.
- **With JavaScript disabled,** both the server and legacy (the framework still validates server-side) show the "*" after a round trip. This is the same behaviour.
- **Error-page detail (B-06):** no stack trace is shown. This is a `legacy-bug` fix (it exposes data).
- **Floor items** (rate-limit message, headers) are `approved-change`, the same under any shape.
- **URLs and page-state markup** (`/login.aspx`, `__VIEWSTATE`) are not user-observable behaviour; the drivers own the paths.

#### Cost

- **Build:** this is the lowest of the shapes. There is no API layer, no client state, no client routing, and no fetch error handling. One request maps to one page, which mirrors legacy line for line and makes it easy for a newcomer to trace. Hydration adds a Vite config and one entry file, roughly half a day.
- **Run:** a single Node process serves everything. There is no separate static host and no CORS.
- **Test:** this shape is the easiest to test.
  - Most behaviour is reachable with supertest: headers, cookies, redirects, rate limits and the Host header can all be checked without a browser.
  - Parity drivers see the same thing on both targets: a form posts, then the page reloads or redirects. That removes the "wait for client render" timing that SPA drivers need, and with no retries allowed, that is the main source of flakiness avoided.
  - CI needs no separate frontend job beyond the Vite build and the component tests.
- **Reverse later:** this is moderate and incremental. The components are ordinary React, so moving to a client-rendered SPA reuses them. It means adding a JSON API in place of the form handlers, a client router and client-side session awareness. The tests at risk are the supertest route tests; the parity specs stay unchanged because they read pages. Each later feature (the application wizard, uploads) can still choose its own islands. Large interactive staff pages would push toward more hydration, but that does not force a rewrite.

#### Risks and unknowns

1. **Does SSR satisfy "React in front"?** React renders all the markup, and in this alternative it also runs in the browser for the forms. The operator could still read the constraint as requiring a client-rendered SPA; that is a question to put to him, not something a spike can settle.
2. **Hydration mismatches** (for example the version date in the footer, or locale) would cause client re-renders. To mitigate, render dates only on the server and keep them out of hydrated islands.
3. **Client-side timing of the "*".** It is not yet known whether legacy shows the "*" on blur (ASP.NET validators also fire on change) and whether a spec observes that. **Spike:** build the sign-in and create-account forms in this shape and run the existing parity specs for S-01.01.01/03 and S-01.02.01/04 against both targets. The limit is one day. If they pass, the shape stands. If a spec observes on-blur behaviour, add `onBlur` validation in the hydrated form, about an hour, with no change of shape. If hydration causes unstable parity runs, fall back to a tiny non-React validation script, which means reopening the economy point on hand-written code.
4. **The memory-store rate limit** resets on restart and does not span processes. That is acceptable while nothing is deployed, and it is recorded as a risk for deployment.

### DR-02-b: Single-page React application and a JSON API, one Node process, one origin

#### The alternative

The browser loads one static React application (built by Vite) that draws every page and validates forms; it talks to a small JSON API under `/api/` with `fetch` and a cookie. One **Express 5** process serves both the built files and the API from the same origin, so there is no CORS, no second server and one set of security headers.

#### What would be built

- npm workspaces: `web/` (React 19.3, Vite 8.4, `@vitejs/plugin-react` 6, React Router 8 in data/declarative mode, Vitest 5), `api/` (Express 5.3, `helmet` 8.3, `zod` 4.6, `supertest` 7.3 for tests), `shared/` (the field rules in one TypeScript module, imported by both ends: trimming, the 8-character/one-symbol rule using `\p{L}\p{N}`, length limits, the messages' exact text).
- API: `POST /api/session` (sign in), `DELETE /api/session` (sign out), `GET /api/session` (who am I, for the header), `POST /api/accounts` (create and sign in), `GET /health`. Failures come back as `{ field?, message }` with the legacy wording; the client shows it.
- Express serves `web/dist` with `express.static` and returns `index.html` for every other GET (the history fallback), so legacy paths `/login.aspx`, `/Login/CreateUser.aspx`, `/Default.aspx`, `/Error.aspx` can be React Router routes (matching is case-insensitive by default in both, as IIS is). The one server-side redirect is the applicant-area gate: a GET under `/Applicant/` without a sign-in gets a relative 302 to `/login.aspx?ReturnUrl=…` (S-01.02.06), built from the path only.
- **Why Express over Fastify:** it is the conventional choice (Economy), `helmet`, `express-rate-limit` and `express-session` are the libraries the other decisions are likely to name, and `supertest` is the usual integration harness. Fastify 5 is as capable (schema validation, `inject`), but its speed buys nothing at this load and its plugin equivalents are less familiar to a newcomer. Revisit only if the API grows large enough for Fastify's schema-first typing to pay off.
- Local run: `vite` dev server proxying `/api` to Express; CI and production: Express alone serving the build. This matches the `ci-node.yml` template's separate `backend` and `frontend` jobs (`FRONTEND_DIR`, `FRONTEND_DIST`) with no change.

#### How it meets the requirements

- **S-01.01.01, S-01.02.01**: the "*" markers and hints are client validation from `shared/`; the API repeats the same checks, so a scripted request is held to them too. Same rule, one module, both ends.
- **S-01.01.02/03/05/09**: rules in `shared/`, enforced by the API (the source of truth). Lengths per DR-01.
- **S-01.01.04, S-01.02.04**: after a refusal the component keeps e-mail, question, answer and "Remember me", and must *explicitly* empty the password fields. This is natural in a SPA, but has to be written and tested, since nothing resets it for free.
- **S-01.01.06/11, S-01.02.02/06**: the API sets the cookie (DR-03) and returns the target; the client navigates. The same-site check for `ReturnUrl` (read case-insensitively, `ReturnUrl`/`ReturnURL`) is computed on the server and only relative paths are returned (QR-16).
- **S-01.03.01**: "Logout" calls `DELETE /api/session`, then navigates home and re-reads `GET /api/session`.
- **S-01.04.01/02**: the header reads `GET /api/session`. The frame waits for that answer before drawing the header, so "View Login Options" never flashes for a signed-in user and drivers see a stable header.
- **S-01.07.01–03**: an `/Error.aspx?reason=` route draws the error page; unexpected API errors are logged server-side and answered with no details (QR-09), and the client goes to the error page. Markup-like input (S-01.07.03) is refused by an API check with the error page; the framework's wording is not expected to match.
- **QR-01–04**: unaffected by shape; the cookie is set by the API, HttpOnly, `Path=/`, `SameSite=Lax`, same origin.
- **QR-10**: API errors produce the error page; no half state, since the API owns the transaction.
- **QR-12/13**: limits sit on two API routes, one place each.
- **QR-16**: there is no server-rendered link. The client uses relative paths and the one redirect is relative.
- **QR-18**: this is the strongest point. The built bundle has no inline script, so the CSP is strict (`default-src 'self'; script-src 'self'; frame-ancestors 'none'`) with no nonces. Helmet sets it on every response, including `index.html` and the API.
- **QR-20**: real `<form onSubmit>` with `<label htmlFor>` gives Enter-to-submit and labels. **Weak spot:** on a route change, focus and the page title must be managed by hand so screen readers notice the new page. Legacy got that free from full page loads.

#### Differences from legacy a user could observe

- **Nothing works without JavaScript.** Legacy's sign-in and create forms post without script, although its "Logout" and staff link need script (`__doPostBack`). No allowed kind covers this, so it is a **regression**. It is not observable in the parity suite (browsers run with script). Recommendation: accept it and record it; a `<noscript>` notice says script is required.
- Page changes after sign-in or sign-out are client navigations, not full loads, and the browser's "resubmit form?" prompt on refresh never appears. Neither is asserted by any story. If recorded, this is a **regression** of minor weight.
- Security headers and limits: `approved-change` (floor), the same under any shape.

#### Cost

- **Build:** low to medium. There are two small apps and a shared module, plus hand work on focus, title and the session-loading state. The validation is defined once but runs twice.
- **Run:** one process, static files and a small API.
- **Test:** the API is tested with `supertest` against real SQL Server without a browser (fast QR tests). The parity drivers are unchanged by shape. Specs must wait for the header's session read, which is one known wait in the driver, not a retry.
- **Reverse later:** medium. The API, `shared/` rules, data access and tests survive any change of shape. The React components can move into a server-rendered or full-stack framework (DR-02-a/c) almost as they are. What is lost is the client routing and fetch code, a few hundred lines in this slice. Reversal gets dearer with every page added later.

#### Risks and unknowns

- **Header timing in parity specs:** a driver reading "Welcome:" too early would read the visitor's text. The fix is the "frame hidden until session known" rule, plus one spec on it.
- **Future pages** (the application form, file upload, staff tables) carry more client state. A SPA handles them well, but each needs its own focus and loading handling.
- **Spike (optional, ≤ 2 hours):** a Vite+Express skeleton with `/login.aspx` and Helmet's strict CSP, run under one Playwright spec on the new target. Question: does Vite's production build need any inline script or style that breaks `script-src 'self'`, and does a mixed-case `/Login.aspx` reach the route? If yes to either, the CSP needs a hash, or a case-folding redirect is added; neither changes the choice.

### DR-02-c: A full-stack React framework (React Router framework mode, hosted in Express)

#### The alternative

Build the pages as React Router framework-mode route modules (the successor of Remix): each page has a server `loader` (data for GET) and `action` (handles the form POST), is rendered on the server and hydrated, and its `<Form>` works as a plain HTML form when JavaScript is off. The framework runs as one request handler inside an Express server that also carries security headers, rate limiting, health and test-only routes. React Router is chosen over Next.js (reasons below).

#### What would be built

- Versions current on npm at 2026-12-03: `react-router`, `@react-router/dev`, `@react-router/express`, `@react-router/node` 8.5.3 (v8 released 2026-06-17; requires Node >= 22.22, React >= 19.2.7); `react`/`react-dom` 19.3.1; `vite` 8.4.1; `express` 5.3.0; `helmet` 8.3.0. Framework-mode details for v8 (nonce props, middleware API) to be confirmed in the spike below; I verified the package versions and peer ranges only.
- Layout (two workspaces so the `ci-node.yml` template's `BACKEND_DIR`/`FRONTEND_DIR` split survives):
  - `core/` — no React: account rules (password rule, trimming, limits), data access (DR-04), session store (DR-03), rate limiter (DR-07), mail/health (DR-10). Unit and integration tests with the database.
  - `web/app/routes.ts` — routes: sign-in, create account, home, sign out (POST action only), error page; legacy paths or new ones per DR-06 are just strings here.
  - `web/app/routes/*.tsx` — `loader`/`action`/component per page, thin: parse `request.formData()`, call `core`, return `data({errors, values}, 400)` or `redirect(returnTo)`.
  - `web/app/root.tsx` — the frame (header, menu, footer, DR-08) and an `ErrorBoundary` that renders a generic error page and never internals.
  - `web/server.ts` — Express: per-request CSP nonce + `helmet`; `/health`; test-only router mounted only when `ENABLE_TEST_ROUTES=true`; rate-limit middleware on the sign-in/create POSTs; then `createRequestHandler({ build, getLoadContext })` passing the nonce and session into the loaders.

**Why not Next.js 16:** its App Router adds a caching layer, its CSP nonce needs middleware that forces dynamic rendering anyway, self-hosting inside Express is a second-class path, and Server Actions post to opaque action ids rather than the page's own address. React Router actions are plain `Request -> Response` functions posting to the page URL, close to WebForms postbacks and easy to test.

#### How it meets the requirements

- **S-01.01.01–.05, S-01.02.04 (fields kept after failure):** action returns the submitted e-mail, question and answer (never passwords) with the message; component renders them as `defaultValue`. Works with or without JS. Client-side "*" required markers (legacy validators) are a small `onSubmit` check plus `required`-equivalent server checks, same as any alternative.
- **S-01.01.06, S-01.01.11, S-01.02.02, S-01.02.06:** action commits the session cookie and returns `redirect()` to a same-site relative return address, else `/`; off-site addresses refused in one `core` function.
- **S-01.02.03, QR-01..04:** session cookie written with or without `maxAge` per remember-me; sliding renewal done in Express (or framework middleware) on each request; HttpOnly/SameSite=Lax/path `/` set once. Mechanism itself is DR-03.
- **S-01.03.01, QR-03:** sign-out is an action that destroys only this browser's session and redirects home.
- **S-01.04.*:** frame lives in `root.tsx`; header reads the session from the root loader.
- **S-01.07.01–.02, QR-09, QR-10:** error route renders legacy's text per `reason`; `ErrorBoundary` plus Express error handler log path and time and show no stack (`legacy-bug`/DR-05). Note: framework mode in development shows stack traces; production build does not — tests must run the production build.
- **S-01.07.03:** a check in the action (or Express middleware on form POSTs) refuses `<`+letter; the page text need not match.
- **QR-11, QR-15, QR-17, QR-19:** Express routes outside the framework; off-by-default test router answers 404.
- **QR-12, QR-13:** Express middleware before the handler, or a call in the action (DR-07).
- **QR-16:** `redirect()` with relative paths. **Weak point:** `@react-router/express` builds `request.url` from the `Host` header, so any code that builds an absolute URL from `request.url` would break QR-16; a numbered statement plus a lint rule ("no `new URL(request.url).origin` / `.host`") and the forged-Host test hold it.
- **QR-18:** CSP with a per-request nonce passed to `<Scripts>`, `<ScrollRestoration>` and the server renderer; hydration needs inline script, so `'unsafe-inline'` is avoided only if every inline script gets the nonce — the integration test checks each page.
- **QR-20:** plain `<label htmlFor>`; Enter submits a real form.

#### Differences from legacy a user could observe

- After hydration, submissions are fetch-based navigations: the browser history and page reload behave slightly differently (no "resubmit form?" prompt after a failed post, since the failure is rendered in place). Not an allowed kind, so a **regression** unless removed: `reloadDocument` on the forms makes them full-page posts like legacy. I recommend it.
- Security headers, rate limiting, generic error page: `approved-change` / `legacy-bug` as decided elsewhere, not caused by this choice.

#### Cost

- **Build:** low-moderate; scaffolding gives SSR, routing, Vite and typed route modules.
- **Run:** one Node process; a client bundle (order of 100 KB, estimate) a three-form slice does not need.
- **Test:** loaders/actions unit-testable by passing a `Request`; integration via `supertest` against the built Express app; parity unaffected if forms post full pages. CI must run the production build (`react-router build`) before E2E; one extra build step.
- **Reverse:** medium-high. Route modules use framework conventions (loader/action/`useActionData`/`Form`); moving to (a) or (b) means rewriting every page's glue, though `core/` and Express middleware carry over untouched. The project has changed name and major version repeatedly (Remix v2 → React Router v7 in 2024 → v8 in 2026), so upgrade churn is a running cost.

#### Risks and unknowns

- Framework churn and v8 specifics (middleware, nonce, Express adapter) not yet checked against v8 docs.
- CSP nonce coverage of every inline script the framework emits.
- Host-header use inside the adapter (QR-16).
- **Spike** (`spike/dr-02-rr-framework`, limit half a day): scaffold v8 in Express, one form with an action, remember-me cookie, helmet CSP with nonce and no `unsafe-inline`, a forged `Host` request, and `reloadDocument` posts. Results: all pass → choose with confidence; CSP needs `unsafe-inline` or the adapter leaks Host into redirects → prefer (a), which has neither problem.

## Appendix B: the attack

Written by a separate subagent that wrote none of the alternatives, testing each against the named requirements. Story criteria are cited as they stood before record REV-02 moved the criteria that need the campus sign-on to S-09.01.01; for example, S-01.02.07 criterion 2 (and S-01.04.01 crit. 3 and S-01.04.03 crit. 2, their CAS parts) are now criteria of S-09.01.01.

### Attack on DR-02: application shape and server framework

Read: context.md, decisions.md, DR-02-a/b/c, requirements.json E-01 (F-01.01–.04, F-01.07), quality-requirements.md (QR-01..20), legacy `RecruitmentWeb/login.aspx`, `MasterPage.master:177-217`, `Login/CreateUser.aspx:30-77`, `ci-node.yml`.

**Facts I checked:**
- Versions: on npm today, all hold: express 5.3.0, helmet 8.3.0, react 19.3.1, react-router and @react-router/express 8.5.3 (8.0.0 published 2026-06-17, engines `node >=22.22.0`), vite 8.4.1, express-session 1.19.0, csrf-csrf 4.1.0, express-rate-limit 8.7.5, zod 4.6.7, vitest 5.1.2, supertest 7.3.2, @playwright/test 1.65.2.
- Legacy: every required field and the password compare are client-side ASP.NET validators (`CreateUser.aspx:30-77`, the `asp:Login` control). "Logout" is an `asp:LinkButton` (`MasterPage.master:177,200,217`), so it renders as a link that needs script (`__doPostBack`).

#### DR-02-a: server-rendered React (`renderToString`), plain forms, hand-wired hydration

| Requirement | Result | Reason |
|---|---|---|
| S-01.01.01, S-01.02.01 ("*" and the form is not submitted) | **at risk** | The client check exists only after hydration. A click before `hydrateRoot` finishes posts natively; the server answers with "*" and emptied passwords, a different observable result. Under no-retries this is an unmentioned timing failure (risk 3 covers on-blur only). Needs a stated fix: driver waits for a hydration marker, or submit inert until hydrated. |
| S-01.01.04, S-01.02.04, S-01.03.01, S-01.02.06, QR-09, QR-12/13, QR-20, S-01.07.03 | holds | Server re-render keeps fields (best fit of the three); relative 303 redirects; error handler; `<`+letter middleware. |
| S-01.03.01 / S-01.04.02 ("Logout" in the menu) | at risk | A `<button>` styled as a link has role `button`. Legacy has role `link` (LinkButton). A spec that finds it with `getByRole('link',{name:'Logout'})` fails on new, and the driver may not paper over it. Either keep an `<a>` (posting through script, as legacy does) or list a difference. |
| QR-01..04 | **at risk (claim overreaches)** | The text names `express-session` with `rolling` and asserts QR-01. (1) It pre-empts DR-03 and conflicts with DR-03-a (cookie ticket, no store); (2) a cookie without `maxAge` gets no server-side 120-minute idle end unless the store sets a TTL (MemoryStore keeps it forever). Remove the library names from DR-02. |
| QR-16 | holds | Relative redirects, `req.host` never read; cleanest of the three. |
| QR-18 | holds | A `<script type="application/json">` block is not executed, so `script-src 'self'` without nonce is correct. Caveat for both SSR shapes: `style={…}` props become `style=""` attributes, blocked by a strict `style-src` (helmet's default allows `'unsafe-inline'` styles). |
| Economy: conventional choice | **at risk** | Hand-wired `renderToString` + islands is not conventional; React's docs steer to a framework. It hand-writes the render helper, island bootstrap, prop serialization and form re-render, which (c) gets from a maintained library. |
| Economy: build only what is asked | **fails as written** | `csrf-csrf` answers no story, QR or floor item (`__VIEWSTATE` is not user-bound without `ViewStateUserKey`). It adds an observable failure (expired token → error) legacy's sign-in page lacks (S-01.07.02 excludes it); `SameSite=Lax` (QR-04) already covers cross-site POST. Drop it or justify it and list the difference. |
| "React in front" constraint | at risk | Conceded; only the operator can settle it: a `question` item, not a risk line. |

**Hidden cost:** every later interactive feature (the application wizard, upload, staff tables) adds hand-built islands. None of it is a library a newcomer knows.

#### DR-02-b: Vite SPA plus Express JSON API, one origin

Holds without comment: QR-16, case-insensitive routes (both default to it), economy (conventional pairing; Express over Fastify reasoned).

| Requirement | Result | Reason |
|---|---|---|
| First priority / allowed kinds | **fails** | Conceded: with script off nothing works, while legacy's sign-in and create forms post without script. A **regression** by construction (no allowed kind); the suite cannot see it, but the differences list must carry it. |
| S-01.01.01, S-01.02.01 | holds | One code path: nothing renders before script, so no pre-hydration race. b's real advantage. |
| S-01.01.04, S-01.02.04 | holds, but hand-written | The password fields must be emptied by explicit code plus a test. |
| S-01.04.01/02 (header) | at risk | Extra request and loading state per load; holds only if "frame hidden until known" is a statement with a spec. |
| S-01.07.01–03, QR-09 | at risk | History fallback serves `index.html` with **200 for every unknown path**; legacy gives a 404 page. Needs a not-found route and statement; uncounted cost. |
| S-01.02.06 | holds | The `/Applicant/*` gate is a server route; once applicant pages exist as SPA routes, the gate lives in two places (economy: one way). |
| QR-18 | holds | Correct: production `index.html` has no inline script (refresh preamble is dev-only). |
| QR-20 | **at risk** | Focus and title free on legacy's full loads; hand-managed here, no test named. |

#### DR-02-c: React Router 8 framework mode inside Express

| Requirement | Result | Reason |
|---|---|---|
| S-01.01.01, S-01.02.01 | **at risk** | This is the same pre-hydration race as (a). With `reloadDocument`, `<Form>` passes the user's `onSubmit` through (checked in `react-router` 8.5.3 `dist/development/lib/dom/lib.js:503`), so the client check works, but only after hydration. |
| S-01.01.04, S-01.02.04 | holds | The action returns the values, which are rendered as `defaultValue`. |
| QR-12/13 (coupling with DR-07) | **at risk, not mentioned** | Every route also answers at `<path>.data` (single fetch; `react-router` 8.5.3 `server-runtime/server.js:82,113`); a POST to `/login.aspx.data` runs the same action. Path-matched Express middleware on `/login.aspx` (an option the alternative offers) would not limit it: floor bypass. Limit inside the action/`core`; statement plus a test POSTing to `.data`. |
| QR-16 | at risk, as the alternative says, and confirmed | `@react-router/express` 8.5.3 (`dist/index.js:35-41`) builds `request.url` from `Host`, and from `X-Forwarded-Host` when `trust proxy` is on. Lint rule plus forged-Host test is the right guard; `trust proxy` must stay off. The built-in action origin check (`lib/actions.js:13-27`) gives CSRF protection free, so no `csrf-csrf`. |
| QR-18 | at risk | Hydration emits inline scripts; a per-request nonce must reach each. Spike must prove it. |
| QR-09 | holds, with a condition | Dev mode shows stacks: tests on the production build, as a statement. |
| Differences | holds only with `reloadDocument` | Without it, fetch submissions change history/reload (regression). With it, what remains is SSR, routing, loaders/actions, hydration: (a)'s plumbing, maintained by a library. |
| Economy | holds | Maintained library for (a)'s job; React docs recommend it. |
| Reversal / churn | cost | Remix v2 became RR7 (2024), then RR8 (2026). Every page's glue is framework-specific. |

#### Verdict

**(c) survives best, narrowly ahead of (a).**
- **Against (a):** both have the same user-visible behaviour: full-page posts, values kept after a refusal, nothing broken with script off. But (a) hand-writes what (c) gets from a maintained library, adds a CSRF library nothing asks for, and leaves "React in front" open.
- **Against (b):** (b) is the most conventional choice and has no hydration race, but it builds a regression by construction (no-script forms). It also hand-manages focus and title, which legacy got for free.

**Conditions on choosing (c):**
- `reloadDocument` on every form.
- The rate limit sits in the action or `core`, not in path middleware, with a test on `.data`.
- No use of `request.url`'s origin, with a lint rule and the forged-Host test.
- A nonce on every inline script.
- Tests run on the production build.
- A driver-visible hydration marker that the new driver waits for, or an equivalent fix for the pre-hydration race, which also applies to (a).

**What would change it:**
- If the spike shows the CSP cannot be strict without `unsafe-inline`, or that the adapter leaks Host into redirects, (a) wins. It has neither problem and is small for a three-form slice.
- If the operator reads "React in front" as "a client-rendered SPA", (b) wins, and the no-script regression goes to the differences list with a recommendation.

**Spike (one, ≤ half a day, `spike/dr-02-shape`):** build React Router 8 framework mode in Express with one form, covering:
1. A strict CSP with a nonce, and no CSP violations in the Playwright console.
2. A forged `Host` and `X-Forwarded-Host`, with no absolute `Location` header.
3. A POST to `/login.aspx.data` that hits the limiter.
4. A Playwright click immediately after `goto` (no wait), run 50 times with no retries, with an empty field. The "*" must appear and the password must stay every time. Run 4 also on an (a) skeleton, since it decides the race for both SSR shapes.

## Appendix C: spike report

The spike's report as written by its subagent (branch named inside; never merged). It is shared by the records it bears on: DR-02.

### Spike DR-02 report: application shape (React Router framework mode inside Express)

Branch `spike/dr-02-shape` of `schraj/rr-c4-app`, commits `46f1a3e` and `6ed6922` (not merged, no pull request). All code is under `spike/`. Run on 2026-12-04 (UTC), local machine only. The legacy machine was not contacted. Every browser was launched with `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1`, and the test fixture fails a test on any request to a host other than the app under test. No test retries anywhere (`retries: 0` in the config and `--retries=0` on the command line). Time used: about 1.5 hours of the half-day limit.

#### Versions (latest on npm on the day, checked with `npm view <pkg> version`)

| Package | Version |
|---|---|
| react-router, @react-router/express, @react-router/node, @react-router/dev | 8.5.3 |
| express | 5.3.0 |
| react, react-dom | 19.3.1 |
| vite | 8.4.1 |
| @vitejs/plugin-react | 6.3.1 |
| @playwright/test (Chromium build 1255) | 1.65.2 |
| esbuild | 0.28.2 |
| typescript (installed, not used for a type check) | 7.0.2 |
| Node / npm | 26.13.0 / 11.20.0 |

#### What was built (spike/)

- `spike/rr`: React Router 8 framework mode in a custom Express server. `server.js` (outer Express) sets the headers: a CSP with a per-request nonce, `X-Frame-Options: DENY` and `nosniff`. It serves `build/client` and mounts `server/app.ts`. `server/app.ts` is bundled by Vite as the SSR entry (`environments.ssr.build.rolldownOptions.input`) and holds `createRequestHandler` from `@react-router/express`. `getLoadContext` puts the nonce and client IP into a `RouterContextProvider` (`app/context.ts`). `app/entry.server.tsx` passes the nonce to `<ServerRouter nonce>` and to `renderToPipeableStream({ nonce })`. The route `app/routes/login.tsx` is mounted twice: `/login.aspx` with an enhanced `<Form>`, and `/login-doc.aspx` with `<Form reloadDocument>`. Its action calls the limiter `app/limiter.ts` (5 attempts a minute per IP) before anything else. It echoes the typed user name and password, and it redirects to `/` on success. Client-side validation in `onSubmit` shows `*` when the user name is empty.
- `spike/ssr`: Express plus `react-dom/server` `renderToString` plus a hydrated esbuild bundle (`/client.js`, external). The initial props go in a `data-props` attribute, so the page has no inline script. The form, `*` marker, echo and limiter match the `rr` app.
- `spike/spa`: a Vite client-rendered page with controlled inputs. The `*` appears client-side and nothing is posted when the user name is empty.
- `spike/tests`: Playwright. `fixtures.ts` collects console errors, page errors, `securitypolicyviolation` events and foreign requests, and fails on any. The specs are `q4-race.spec.ts` and `q1-q5.spec.ts`. `summarize.py` aggregates the JSON reports.

Run: `npm ci` in each folder; `npx react-router build` (rr), `npm run build` (ssr), `npx vite build` (spa); start `node server.js` (rr, port 3101), `node dist/server.js` (ssr, 3102) and `node server.js` (spa, 3103) with `NODE_ENV=production`; then, in `spike/tests`, run `npx playwright test ...`. Every server was started with its PID recorded and stopped by that PID only.

#### Q1. Strict CSP with per-request nonces, no violations: PASS

Header: `script-src 'self' 'nonce-<random per request>'`, without `'unsafe-inline'` or `'unsafe-eval'`; also `default-src 'self'; style-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'`.

- Nonce propagation: in 8.5.3, `ServerRouter`'s `nonce` prop goes into the framework context. `<Scripts>`, `<Links>` and `<ScrollRestoration>` fall back to it (`react-router/dist/development/lib/dom/ssr/components.js` lines 133–142, 197–207, 480–487). No nonce has to be passed in `root.tsx`.
- Raw HTML count. Every inline `<script>` carries the nonce from the response header, and there are no `style=` attributes or `<style>` tags:
  ```
  GET /               scripts 5 inline 5 inline with header nonce 5 style attrs 0 <style> 0
  GET /login.aspx     scripts 5 inline 5 inline with header nonce 5 ...
  GET /login-doc.aspx scripts 5 inline 5 inline with header nonce 5 ...
  GET /nope (404)     scripts 5 inline 5 inline with header nonce 5 ...
  POST /login.aspx    scripts 5 inline 5 inline with header nonce 5 ...
  POST /login-doc.aspx scripts 5 inline 5 inline with header nonce 5 ...
  ```
  The inline scripts are the scroll restoration, `window.__reactRouterContext`, the module script with the manifest, and the streamed hydration-data `enqueue`/`close` scripts. There are no `<link rel=modulepreload>` problems: they carry the nonce too.
- Browser: `Q1` in `q1-q5.spec.ts` (project `rr-enhanced`) loads `/`, waits for hydration, and makes a client-side navigation to `/login.aspx` (lazy route discovery via `/__manifest`). It then submits a failing sign-in as a fetch (`http://127.0.0.1:3101/login.aspx.data navigation=false type=fetch`) and a successful sign-in, which lands on Home through the client router. The result was **passed with zero console errors and zero CSP violation events**. In addition, the 1,600 Q4 runs below (four targets × eight variants × 50, all with the same fixture) produced no CSP violations or console errors.
- Bite check: with `SPIKE_BREAK_NONCE=1` the page gets a nonce the header does not carry. The same test then **failed**, with 5 × "Executing inline script violates the following Content Security Policy directive 'script-src 'self' 'nonce-…''" and 5 × "CSP violation: script-src-elem inline". The detector works.
- Note: Express's 400 status on a refused sign-in made Chromium log "Failed to load resource: 400" as a console error. The spike returns 200 for refusals and 429 for the limit, as legacy WebForms returns 200 for a refused sign-in. This is not a CSP matter.

#### Q2. No absolute Location, no use of forged Host / X-Forwarded-Host: PASS, with one caveat

The commands below were run with `-H "Host: evil.example" -H "X-Forwarded-Host: evil2.example" -H "X-Forwarded-Proto: https"`:

```
### Q2a GET page                      HTTP/1.1 200 OK     evil occurrences in body: 0
### Q2b document POST success         HTTP/1.1 302 Found  location: /
### Q2c .data POST success            HTTP/1.1 202 Accepted (no Location header)
    body: [{"_1":2,"_3":4,...},"redirect","/","status",302,"revalidate",false,"reload","replace"]
### Q2d document POST failure body    evil occurrences: 0
### Q2e redirect, no Origin header    HTTP/1.1 302 Found  location: /
GET /nope, /nope.data, /login.aspx.data, /login.aspx/   no Location, "evil" in body: 0
```
`redirect("/")` stays relative in both the document response and the single-fetch (`.data`) response. Nothing the framework emits contains the forged host.

Caveats, all from reading `@react-router/express/dist/index.js` (`createRemixRequest`):
1. The adapter builds `request.url` from `req.hostname`, so **a forged `Host` does reach `request.url`**. `X-Forwarded-Host` is used only when Express `trust proxy` is on; the spike leaves it off. The framework never puts that host into a redirect or link, but app code that does `new URL(x, request.url)` or reads `request.url`'s origin would. The project rule has to be "never derive an origin from `request.url`; links come from configuration". A lint or grep check for `request.url` and `.origin` can enforce it.
2. React Router's built-in action CSRF check (`throwIfPotentialCSRFAttack`, `react-router/dist/development/lib/actions.js` lines 12–29) compares the `Origin` header with `request.url`'s host. With a forged `Host: evil.example` and a genuine `Origin: http://127.0.0.1:3101` the POST is refused with **400** (Q2f). This is harmless for an attacker's forged request. But behind a reverse proxy that rewrites `Host`, genuine POSTs would fail unless the proxy keeps `Host` or `allowedActionOrigins` is configured. Nothing is deployed in this run, so this is a note for the design, not a blocker.
3. A path such as `//evil3.example/login.aspx` gives a 404 whose hydration data echoes the path, JSON-escaped inside a nonce'd script ("No route matches URL \"//evil3.example/login.aspx\""). It does not use the Host header and produces no Location.

#### Q3. Limiter inside the action counts POSTs to `.data`: PASS

The limiter is called first in the route `action`, keyed on `req.ip` passed through the load context:

```
### Q3a: 6 POSTs to /login.aspx.data
 ... "attempt",1 ... HTTP 200   ... "attempt",5 ... HTTP 200
 ... "error","Too many attempts.","attempt",6 ...  -> HTTP 429
### Q3b: mixed (one shared counter)
 doc x3 -> 200 (attempts 1-3); .data -> attempt 4 (200); .data -> attempt 5 (200)
 doc -> HTTP 429 Too many attempts
 .data with the correct password -> "Too many attempts.","attempt",7 -> HTTP 429
### Q3c: other spellings all reach the same action and the same counter
 /login.aspx/ -> 1   /LOGIN.ASPX -> 2   /login.aspx?index -> 3
 /login.aspx.data?_routes=login-enhanced -> 4   /login-doc.aspx.data -> 5
```
Q3c also shows why the limiter belongs in the action. The same action is reachable at at least five URL spellings. Express's default routing is case-insensitive and non-strict, so middleware on `app.post("/login.aspx")` would catch the trailing-slash and upper-case spellings, but by inspection it would not catch `/login.aspx.data`. That last point is inferred, not run.

#### Q4. Click "Log In" right after `page.goto`, password filled, user name empty, 50 runs: PASS on all three shapes

Test: `page.goto(path)`; `fill('#Password','s3cret-typed')`; click the "Log In" button; expect `#UserNameRequired` to read `*` and `#Password` to keep `s3cret-typed`. The fixture also requires zero console errors, CSP violations or foreign requests. A capture-phase click listener (added by `addInitScript`) records whether hydration had finished at the moment of the click. The test also records whether a document POST or a `.data` POST happened. Command: `npx playwright test q4-race.spec.ts --repeat-each=50 --workers=1 --retries=0 --reporter=json`, with the variants below. Targets: `rr-enhanced` (`/login.aspx`), `rr-reloadDocument` (`/login-doc.aspx`), `plain-ssr`, `spa`.

| Variant | rr-enhanced | rr-reloadDocument | plain-ssr | spa | Path taken |
|---|---|---|---|---|---|
| default `goto` (waits for `load`), no throttle (run twice) | 50/50 ×2 | 50/50 ×2 | 50/50 ×2 | 50/50 ×2 | all hydrated at click; no POST |
| CPU throttle ×6 (CDP) | 50/50 | 50/50 | 50/50 | 50/50 | hydrated; no POST |
| CPU throttle ×20 | 50/50 | 50/50 | 50/50 | 42/50 at first, 50/50 on rerun* | hydrated; no POST |
| stress: `waitUntil: "commit"` | 50/50 | 50/50 | 50/50 | 50/50 | hydrated; no POST |
| stress: `commit` + throttle ×20 | 50/50 | 50/50 | 50/50 | 50/50 | hydrated; no POST |
| stress: every `.js` held 1.5 s, default `goto` | 50/50 | 50/50 | 50/50 | 50/50 | hydrated (load waits for module scripts) |
| stress: every `.js` held 1.5 s + `commit` | 50/50 | 50/50 | 50/50 | 50/50 | **not hydrated at click → native document POST** (spa: hydrated, as there is no form until JS runs) |

\* The 8 SPA failures in the first ×20 run were `net::ERR_CONNECTION_REFUSED`. The harness's 10-minute background limit had stopped the SPA server mid-run; this was not a test result. All servers were restarted with a longer limit, and the SPA ×20 run was repeated: 50/50, `{'expected': 50, 'unexpected': 0, 'flaky': 0}`.

Findings:
- With the pattern the brief asks about (default `page.goto`, then act), hydration finished before the click in **every** run on both server-rendered shapes, even with the CPU slowed 20-fold. Playwright's `goto` waits for `load`, and `load` waits for module scripts. React Router's and the plain bundle's hydration completed before the next action.
- When the click is forced before hydration (JS held back and `goto` returning at commit), both server-rendered shapes take the no-JavaScript path in all 50 runs. The browser makes a native document POST, the server action refuses, and the re-rendered page shows `*` with the typed password echoed. **No `.data` POST, no double submission, and the outcome is the same**. So the pre-hydration race is not a correctness problem for framework mode, provided (a) the server repeats the required-field check and re-renders the typed values, and (b) the form has no HTML `required` attribute (`noValidate` is set; otherwise Chromium shows its own bubble instead of `*`).
- There was no flaky result in any variant (`'flaky': 0` in every JSON report).

#### Q5. `reloadDocument` gives a full-page POST and the values are re-rendered after a refusal: PASS

`Q5` in `q1-q5.spec.ts`, run after hydration on `rr-reloadDocument` and `plain-ssr`:
```
rr-reloadDocument  passed  ['http://127.0.0.1:3101/login-doc.aspx navigation=true type=document']
plain-ssr          passed  ['http://127.0.0.1:3102/login.aspx navigation=true type=document']
(for comparison, rr-enhanced Q1: 'http://127.0.0.1:3101/login.aspx.data navigation=false type=fetch')
```
After the refusal, `#FailureText` reads "Your login attempt was not successful. Please try again.", `#UserName` = `someone@example.com` and `#Password` = `wrong-pass`.
The values are re-rendered only because the action returns them and the inputs use `defaultValue={actionData.values…}`. The framework does not do it by itself. Echoing a password into HTML is a choice to record. ASP.NET WebForms' password `TextBox` does not re-render its value, so whether legacy keeps the password after a server-side refusal has to be checked on legacy before copying this. Pre-hydration client validation in legacy, by contrast, keeps the field untouched.

#### Not done / limits

- No `tsc` type check was run (no tsconfig in the spike); the Vite/React Router builds succeeded.
- `trust proxy` behaviour behind a real proxy and `allowedActionOrigins` were read from the source, not exercised.
- Only Chromium was used.
- The spike's limiter is in-memory and keyed by IP only. It answers where the limiter can sit, not how it should key.

#### Conclusion

(1), (2), (3) and (4) all pass for React Router framework mode (8.5.3 in Express 5.3.0), and (5) passes. By the brief's rule this means **choose React Router framework mode**. The plain server-rendered skeleton and the SPA also passed (4) at 50/50 in every variant, so the pre-hydration race does not separate the shapes.

Conditions the design should carry:
- The nonce flows Express → `getLoadContext` → `entry.server` (`ServerRouter nonce` + `renderToPipeableStream nonce`), and the server bundle entry must be a custom `server/app.ts`. With Vite 8 and React Router 8 this is set through `environments.ssr.build.rolldownOptions.input`; the top-level `build.rollupOptions.input` was ignored. That way the context keys are one module instance.
- Links and redirects stay relative or come from configuration. Never derive an origin from `request.url`, because a forged `Host` reaches it. Keep `trust proxy` off unless a proxy is configured, and if a proxy rewrites `Host`, set `allowedActionOrigins` or keep the host. React Router's own CSRF check depends on it.
- Rate limiting lives in the action/server code, not in path-matched middleware, because the same action answers at `.data`, trailing-slash, case-variant and `?index` URLs.
- Every form repeats its validation on the server and re-renders the typed values (no HTML `required`; `noValidate`). The pre-hydration path is then the same as the no-JavaScript path and gives the same result.
- Whether the password field is re-filled after a server-side refusal must follow legacy, which has to be checked there. Do not take the spike's echo as given.

## Appendix D: spike report

The spike's report as written by its subagent (branch named inside; never merged). It is shared by the records it bears on: DR-02.

### Spike DR-02 follow-up: form checks that do not depend on hydration

Branch `spike/dr-02-early-checks` of `schraj/rr-c4-app`, head `bbda7ae`. It branches from `spike/dr-02-shape` at `6ed6922` and is not merged, with no pull request. Every change is under `spike/`. Run on 2026-12-04 (UTC), on the local machine only. No remote application was contacted. Browsers were launched with `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1`, and the fixture fails a test on any foreign request. Every run used `retries: 0` (config and CLI) and `workers: 1`. Time used: about 1 hour of the 3-hour limit.

#### Question

The reviewer's finding was this. A click before hydration makes a native document POST. The real server never sends a password back, so that click empties the password, while a click after hydration shows "*" and keeps it. The question: can the browser-side checks be made independent of React hydration, so that a click at any moment after the form is visible gives the client-check result?

#### Versions

These are the same as in `spike-dr02.md`: react-router, @react-router/* 8.5.3; express 5.3.0; react and react-dom 19.3.1; vite 8.4.1; @playwright/test 1.65.2 (Chromium build 1255); Node 26.13.0. Only Chromium was used.

#### What was built (`spike/rr`, `spike/tests`)

- **`public/form-checks.js`** (the proposed mechanism). This is a classic external script: no `type=module`, `defer` or `async`. It is placed right after the `</form>` in the server-rendered markup as `<script src="/form-checks.js" nonce=…>`. It finds the form through `document.currentScript.previousElementSibling` and attaches a `submit` listener to it. Two checks are driven by the markup:
  - `data-required="<marker id>"`: the field is required, and a value of only whitespace counts as empty (`value.trim() === ""`).
  - `data-match="<other id>" data-match-marker="<marker id>"`: when this field is not empty, it must equal the other field ("Confirm Password" against "Password").

  When a check fails, the script calls `preventDefault()` and sets `data-shown` on the marker `<span class="req">*</span>`. When the check passes, it removes `data-shown`.
- **`public/form-checks.css`** (external, since `style-src 'self'`): `.req{visibility:hidden}` and `.req[data-shown]{visibility:visible}`. The markers are always present in the markup and hidden until shown, as ASP.NET validators render them. Tests check visibility, not text.
- **`public/form-checks-delegated.js`**: a variant added after a bite check (below). It has one `submit` listener on `document` in the capture phase and is guarded against double registration. It handles any form that contains `data-required` or `data-match` fields. The checks are identical.
- **`app/routes/login-early.tsx`** (`/login-early.aspx`): `<Form method="post" reloadDocument noValidate>` with no React `onSubmit`. The action calls the limiter first and then repeats the checks on the server (whitespace counts as empty). On a refusal it re-renders with the marker's `data-shown` set through React props and the user name echoed. **The password field is always rendered empty and the password is never sent back.** The loader returns the nonce so that the `<script>` can carry it (`suppressHydrationWarning`). It also has two bite switches, `SPIKE_NO_FORM_CHECKS` and `SPIKE_BREAK_HYDRATION`, and `SPIKE_CHECKS_SCRIPT=delegated` picks the variant script.
- **`app/routes/create-early.tsx`** (`/create-early.aspx`): E-mail, Password, Confirm Password, a required marker on each, and a compare message. It uses the same script.
- **`app/entry.client.tsx`** (new; the spike previously used the default entry): `hydrateRoot` with a `HydrationFlag` component whose effect sets `window.__hydrated = true`. It also passes `onRecoverableError`, `onUncaughtError` and `onCaughtError`, which `console.error`, so the fixture catches hydration errors.
- The existing strict CSP in `server.js` is unchanged: a per-request nonce, `script-src 'self' 'nonce-…'`, no `'unsafe-inline'`, and `style-src 'self'`.
- **`tests/early.config.ts`, `tests/early.spec.ts`**: tests a–f. The fixture `fixtures.ts` is unchanged and fails on console errors, page errors, CSP `securitypolicyviolation` events and foreign requests. Holding module scripts is done with `page.route(/\/assets\/.*\.js$/)`: the request is held, not aborted, until the test calls `release()` or 10 s pass. `/form-checks.js` is not matched. A capture-phase click listener from `addInitScript` records `window.__hydrated` at each click. POSTs are recorded from `page.on("request")`, both document navigations and `.data`.

#### Commands

```
cd spike/rr && npm ci && npx react-router build
# server: started as a background shell that wrote its own PID ($$) to spike/server.pid, then
#   NODE_ENV=production PORT=3111 exec node server.js         (variants add SPIKE_* env)
# stopped each time with: kill $(cat spike/server.pid)   — PIDs 5392, 7390, 7470, 7621, 7696, 9661, 11401
cd spike/tests && npm ci
PLAYWRIGHT_JSON_OUTPUT_NAME=runs/<name>.json npx playwright test -c early.config.ts \
  --repeat-each=<n> --retries=0 --workers=1 -g "<test>" --reporter=json
# throttled: CPU_THROTTLE=6 (CDP Emulation.setCPUThrottlingRate)
python3 summarize.py runs/<name>.json
```
The JSON reports are committed under `spike/tests/runs/`.

#### Results (JSON reporter `stats`: expected / unexpected / flaky)

The final build was used for both script variants.

| Test | Runs | Per-form `form-checks.js` | Delegated variant | Path recorded in every run |
|---|---|---|---|---|
| a. early click (modules held, `commit`), user name empty | 50 | 50 / 0 / 0 | 50 / 0 / 0 | hydrated at click = false; no POST; `*` shown; password kept; still so after hydration; no console errors |
| a. same, CPU ×6 | 50 | 50 / 0 / 0 | 50 / 0 / 0 | same |
| b. click after hydration | 50 | 50 / 0 / 0 | 50 / 0 / 0 | hydrated at click = true; no POST; `*` shown; password kept |
| c. early `*`, then fill user name and click again before hydration | 20 | 20 / 0 / 0 | 20 / 0 / 0 | clicks [false, false]; exactly one document POST, no `.data`; server answer: failure text, user name kept, password empty |
| d. JavaScript off, user name empty | 10 | 10 / 0 / 0 | 10 / 0 / 0 | one document POST; answer shows `*` (user name only) and an empty password |
| e. control: existing React `onSubmit` route `/login-doc.aspx`, early click | 10 | 10 / 0 / 0 | 10 / 0 / 0 | hydrated at click = false; **native document POST** (the old behaviour) |
| f. creation form, early click, password "   " and confirm "other" | 20 | 20 / 0 / 0 | 20 / 0 / 0 | the Password `*` (spaces count as empty) and the compare message shown; no POST; still shown after hydration |

The same per-form counts were also obtained in an earlier full pass on the build before the bite switches were added: a 50, a×6 50, b 50, c 20, d 10, e 10, f 20, all with 0 unexpected and 0 flaky. That pass's JSON was overwritten by the final pass.

#### Bite checks (one run each, server restarted with a switch)

- `SPIKE_NO_FORM_CHECKS=1` (script tag omitted): **a and b both fail**, `#Password` expected "s3cret-typed", received "". A native POST happened and the server emptied the password. The tests therefore detect a missing script, and nothing else in the page prevents the post.
- `SPIKE_BREAK_NONCE=1`: a fails. It times out waiting for hydration, with 5 CSP inline-script violations reported by the fixture. Note that the early `*` assertions passed before the timeout. `form-checks.js` is external and same-origin, so `script-src 'self'` allows it whether or not its nonce is right. The nonce on it is harmless but not what authorises it.
- `SPIKE_BREAK_HYDRATION=1` (a text node differs between server and client, so React error #418 occurs and React falls back to client rendering the root):
  - **Per-form script:** a fails (after hydration the `*` is hidden again; React replaced the form's DOM) and b fails (password received ""). The listener was attached to the old `<form>` element, React's re-render discarded that element, and the click posted natively. In both, the fixture also reported `console: recoverable: Error: Minified React error #418`.
  - **Delegated script:** a still loses the early `*` when React replaces the DOM. b behaves correctly (`*` shown, no POST). Each test failed only on the #418 console error the fixture records.

#### What did not work / limits

- After a hydration failure, React's client re-render replaces the form's DOM. That **discards a listener attached to the form**, and with either variant it clears marker state and typed values set before hydration. The delegated variant keeps the checks working for later clicks. Either way the fixture's console check fails the test, so a hydration error cannot pass unnoticed.
- `nohup` failed under the harness ("can't detach from console") and the first server died immediately. Servers were then run as harness background tasks that recorded their own PID.
- There remains a window while the HTML is still parsing: the button can be painted before the parser-blocking `form-checks.js` has run. That is the same kind of window legacy WebForms has. It was not hit in any run, since locally the script loads in milliseconds, and no test forces it. The delegated variant can close it completely if it is loaded in `<head>` instead of after the form, but that was not built or tested.
- Only Chromium was used. In test d no init scripts run (JavaScript is off), so its CSP check relies on there being no script at all.
- `/create-early.aspx`'s action is a stub. Test f exercises only the browser-side checks.

#### Conclusion

**Yes.** In all 210 runs per variant (a 50, a ×6 50, b 50, c 20, d 10, e 10, f 20; 0 unexpected, 0 flaky), a classic external `/form-checks.js` placed right after the server-rendered `<form>` gave the client-check result whether the click came before hydration or after it. The form is `<Form reloadDocument noValidate>` with no React `onSubmit`, and the markers are shown through a `data-shown` attribute plus CSS. Before and after hydration alike, the click showed "*", posted nothing and kept the password, and hydration then kept that state without errors. The control (e) confirms that the React `onSubmit` route still posts natively in the same conditions.

This holds under these conditions:
1. The script is classic and parser-blocking and is served from `'self'`, so the strict CSP stays unchanged.
2. React never renders the attribute the script sets on the GET page, and the inputs are uncontrolled (`defaultValue`, never a value for the password).
3. The server repeats every check and never re-fills the password. The no-JavaScript and still-parsing paths then give the server result: "*" shown and the password empty, as in d.
4. Hydration must not fail. On a mismatch React replaces the DOM: marks and typed values set before hydration are lost, and a per-form listener dies with its form. I recommend the **document-delegated variant**, which kept working after the bite with forced mismatch, together with a test fixture that fails on any recoverable or hydration error, as this one does.

## Change log

- Created with the design pull request.
- Revised in the same pull request after the design attack (`docs/design-attack.md`).
- Approved by the operator in his review of 2026-12-04 on `86f92c5`.
- After the approval (commit `ec7ec8d`, logged in `docs/design-changes.md`): appendix A's note on the subagents' inputs names record DSN-02.
- After the approval: commit `ec7ec8d` edited this record's decision and summary for the separate API then proposed, which the rules forbid for an approved record; `b5a6860` restored them as approved and marked the parts the API would replace (`docs/design-changes.md`).
- After the operator chose shared rules (#424): the status line says DR-11 amends this record, as listed in section 3 of `docs/system-design.md`.
- After the operator's approving review of `33df10d`: the status line says he has reviewed DR-11 and that it is not yet approved.
- After the operator's approval of `f7b0398`: the status line says DR-11 is approved.
- At handover (logged in `docs/design-changes.md`): appendix A's note on the parity contract names where the process files were archived, in the knowledge base.

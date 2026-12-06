# DR-10: Mail connection and health check

Status: approved by the operator (his review of 2026-12-04 on commit `86f92c5`, pull request #423).

## Decision

The mail connection uses Nodemailer over SMTP with TLS required by default, the relay's certificate checked, and authentication forced when credentials are set. `/health` reports healthy only when the database and the mail connection both answer, and the application starts while either is down.

## Summary

- **Chosen:** the conventional SMTP library. Its safe defaults meet the floor; the slice itself sends no mail.
- The health check asks the database on every call. It caches the mail result for 15 s, and after a failure tries the relay at most once a minute, one attempt at a time, so polling cannot drive repeated logins to it. Every answer comes within 5 s. `/health` is outside the attempt limits and names the dependency that failed.
- **Spike:** smtp4dev offers STARTTLS with our own certificate, so local runs and CI keep `MAIL_REQUIRE_TLS=true`, trusting that certificate through `MAIL_TLS_CA_FILE`. Connection and greeting timeouts of 3 s bound a hung relay.
- **Cost:** five mail settings (host, port, user, password, CA file) and one override, `MAIL_REQUIRE_TLS=false`, for a relay without TLS, refused when credentials are set.
- **Rejected:** legacy's plain SMTP with no health check, which fails two floor items; and an HTTP mail-service API, which brings in a vendor the owner has not chosen when the conventional choice for an SMTP relay is SMTP.
- **Revisit if:** the owner names a mail provider, or says there is no relay.

## Read first in the briefing

Glossary entries "Mail catcher", "Security floor".

---

## Appendix A: the alternatives

Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md` (for DR-11, added after the operator's first review, `records/DSN-02-dr11-subagent-inputs.md`); `parity-contract.md` is the parity skill's contract (archived at handover in the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/.claude/skills/parity-e2e/references/`).

### DR-10-a: As legacy — SMTP settings without TLS enforcement; no health check

#### The alternative

Do what legacy does: the new application holds only a relay host name (and port) in configuration, opens a plain SMTP connection with no TLS requirement and no credentials when it eventually sends mail, and exposes no health endpoint. Because the slice sends no mail, in practice this means the slice builds no mail code at all and no `/health` route.

#### What would be built

- **Configuration only.** `SMTP_HOST` and `SMTP_PORT` (default `25`) in the backend's config module (e.g. `server/src/config.ts`, validated with whatever schema library DR-for-config chooses), mirroring legacy's `<system.net><mailSettings><smtp><network host="smtp.ucdavis.edu"/>` (`RecruitmentWeb/Web.config:33-39`): a host, nothing else — no `enableSsl`, no `userName`/`password`, no `defaultCredentials`. No `SmtpClient` in legacy sets `EnableSsl` or `Credentials` (`Recruitment.Core/Abstractions/MessageGateway.cs:21-34`; grep of `RecruitmentWeb/`, `Recruitment.Core/`, `Recruitment.BLL/` finds neither).
- **No mail module in the slice.** Legacy sends no mail on account creation, sign-in or sign-out (OBS-01; `Login/CreateUser.aspx.cs` has no mail call). The only legacy mail paths that could touch the slice are not active: ELMAH's `ErrorMailModule` is commented out (`Web.config:138`), and `RecruitmentErrorReporting.ReportError` (`Old_App_Code/RecruitmentErrorReporting.cs:27-46`) is not called from the slice's pages. So there is nothing to send and, under "Economy", nothing to build. When a later slice (password reset, references) needs mail, it would add Nodemailer (`nodemailer` 7.x, the conventional Node SMTP client) with `{ host, port, secure: false, ignoreTLS: false }` — i.e. Nodemailer's default opportunistic STARTTLS, unauthenticated, which is the nearest Node equivalent of .NET's `SmtpClient` with `EnableSsl=false`. (Strictly, .NET with `EnableSsl=false` never upgrades; Nodemailer's default upgrades if offered. "As legacy" taken literally would set `ignoreTLS: true`.)
- **No health endpoint.** Legacy has none (QR-11 "legacy has no health endpoint"). The process is "up" if it answers HTTP; CI's readiness wait polls the sign-in page instead of `/health`.
- **No tests** for mail transport or health, since nothing exists to test.

#### How it meets the requirements

- **Stories S-01.01.\*, S-01.02.\*, S-01.03.\*, S-01.04.\*, S-01.07.\*:** unaffected and fully met. None sends mail or depends on a health route; the applicant's experience is identical to legacy's in every one of them. This is the alternative's one real strength: zero observable difference and zero code.
- **QR-10** (database down → sign-in and creation fail cleanly): unaffected; it is met by the error-handling design, not by a health check.
- **QR-09** (errors logged server-side): unaffected; legacy logs to the database, not by mail (`ErrorMailModule` disabled).
- **QR-11 (floor) — NOT MET.** No endpoint reports unhealthy without the database or the relay. Its three integration tests (`[QR-11] health is unhealthy without database`, `… without mail relay`, `… healthy with both`) would not exist, and QR-11 would be reported as **not met** at the end of the run.
- **QR-19 (floor) — NOT MET.** No connection requires STARTTLS when advertised, none authenticates, certificate verification is not configured. Its test `[QR-19] mail connection upgrades to TLS when offered and authenticates` would not exist. Arguing "the slice sends no mail, so QR-19 is vacuous" does not survive QR-19's own wording: "the rule binds the mail connection the foundation sets up (the health check uses it)".
- **QR-16** (no links from `Host`): not touched here — no mail means no links in mail; legacy's Host-built mail links (`TemplateProcessing.cs:167-183`) are outside the slice.

Plainly: this alternative **fails two floor items**, which the brief says are decided and apply "whatever legacy does". It is admissible only as the baseline the other alternatives are measured against.

#### Differences from legacy a user could observe

None. An applicant sees exactly what legacy shows; no mail is sent in either application during the slice. Nothing would be listed in `docs/differences.md` for this decision. (The floor items QR-11 and QR-19 are not user-observable in the slice anyway, so choosing the floor would not add observable differences either — the alternative buys no fidelity the others lose.)

#### Cost

- **Build:** nil — one or two config keys, or none.
- **Run:** nil. No relay needed to start; the app starts even with no mail catcher.
- **Test:** CI could drop the smtp4dev service container from the new-target job (it is in the fixed constraints, so it stays anyway). No parity specs are affected; the parity suite is unchanged in any alternative of DR-10, because neither health nor relay TLS is visible from the pages.
- **To reverse later:** low in code — adding Nodemailer with `requireTLS`, `auth` and `tls.rejectUnauthorized`, plus a `/health` route that runs `SELECT 1` and `transporter.verify()`, is roughly a day with tests. But the **process cost is high and immediate**: two floor quality requirements reported not met at the end of the run, a design statement that contradicts the operator's decided constraints, and a likely "Request changes" at the design gate, after which the design would have to be re-approved with the other alternative anyway. Reversal also becomes riskier once mail-sending features (password reset, reference requests) are built on an unencrypted, unauthenticated transport: every caller would need re-testing.

#### Risks and unknowns

- **Certain rejection risk:** it contradicts the floor. This is not an unknown.
- **Security:** if a later slice sends password-reset mail through this transport, temporary passwords cross the network in clear (legacy does exactly this: oddities "Mail to `smtp.ucdavis.edu` without TLS or credentials", `Web.config:33-39`). Operationally, without a health endpoint, a lost database or relay is noticed only when a user hits the error page.
- **Unknown:** whether the target relay (in production, the organization's relay; in tests, smtp4dev) advertises STARTTLS and requires authentication. This matters for the other alternatives, not this one.
- **Spike:** none needed to choose this alternative. A one-hour spike would settle the question that matters for its rivals: *does smtp4dev in the CI service container advertise STARTTLS and accept AUTH, so that QR-19's test can run against it?* If yes, the floor alternative is testable in CI as is; if no, its test needs a second, TLS-enabled relay container (or smtp4dev's TLS mode configured), which adds CI setup but does not change this alternative.

### DR-10-b: Nodemailer with enforced STARTTLS and auth, and a `/health` endpoint using `verify()`

#### The alternative

Send mail through **Nodemailer** (the conventional Node SMTP client) configured so that STARTTLS is used whenever the relay advertises it and a failed upgrade aborts, credentials are presented whenever they are configured, and the relay's certificate is verified. A `GET /health` endpoint answers 200 or 503 from two checks: a `SELECT 1` on the database pool, and `transporter.verify()` (TCP connect, EHLO, STARTTLS, AUTH, QUIT).

#### What would be built

- **Dependency:** `nodemailer` 10.6.3 (latest on npm, 2026-12; ships its own `.d.ts`, so no `@types/nodemailer`). The database check reuses the `mssql` 12.x pool that the data layer already holds. No health-check library: two checks are about 40 lines, and none of `@godaddy/terminus` or `lightship` adds anything the slice asks for.
- **`server/src/mail/transport.ts`:** the one place a transport is created, from typed config:
  `MAIL_HOST`, `MAIL_PORT` (587), `MAIL_SECURE` (implicit TLS, false), `MAIL_REQUIRE_TLS` (**default `true`**), `MAIL_USER`/`MAIL_PASSWORD` (optional), `MAIL_TLS_CA_FILE` (optional extra CA), `MAIL_TLS_REJECT_UNAUTHORIZED` (default `true`).
  Options set: `requireTLS` from config; `ignoreTLS` and `opportunisticTLS` never set (Nodemailer's default with `secure:false` is to upgrade when STARTTLS is advertised and *fail* if the upgrade fails); `auth` and **`forceAuth: true`** when credentials are present. In Nodemailer 10.6.3 `verify()` and `send()` skip AUTH silently when the relay does not advertise it unless `forceAuth` is set (`dist/esm/smtp-transport/index.js:321-335`), so `forceAuth` is what makes "authenticated when credentials are set" real. `connectionTimeout`/`greetingTimeout` drop from the defaults (120 s / 30 s) to 5 s, so a dead relay is reported quickly.
  Config validation at start-up refuses `MAIL_PASSWORD` without TLS (`MAIL_REQUIRE_TLS=false` and `MAIL_SECURE=false`) unless `MAIL_ALLOW_PLAINTEXT_AUTH=true`, so credentials never leave in the clear by default.
- **Defaults:** the repository defaults are the safe ones (TLS required, certificates verified). `docker-compose.yml` and the CI env set `MAIL_REQUIRE_TLS=false` for the plain smtp4dev catcher, so the override is explicit and visible.
- **`server/src/health/route.ts`:** `GET /health` (not under `/api`, no auth, no session, `Cache-Control: no-store`). Runs both checks in parallel, each with a 5 s limit. Body: `{"status":"ok"|"unhealthy","checks":{"database":"ok"|"fail","mail":"ok"|"fail"}}` — no error text, host names or versions; failures go to the server log. The mail result is cached for 15 s so a monitor polling often does not open an SMTP session per poll; the database check is not cached.
- No mail is sent by the slice; the transport exists for the health check and for the later features (password reset), which will reuse the same module.

#### How it meets the requirements

- **QR-11 (floor):** met. Integration tests `[QR-11] health is unhealthy without database` (app built with a pool pointing at a closed port), `…without mail relay` (`MAIL_PORT` at a closed port), `…healthy with both` (CI's mssql and smtp4dev service containers).
- **QR-19 (floor):** met, including the "authenticated" half that a naïve Nodemailer setup misses. Test `[QR-19] mail connection upgrades to TLS when offered and authenticates` runs an in-process relay with **`smtp-server` 3.21.x** (same maintainer) and a certificate generated per run with **`selfsigned` 5.x**: asserts `session.secure` was true before `onAuth`, the configured user authenticated, and three negatives — relay without STARTTLS while `requireTLS` → unhealthy; untrusted certificate → unhealthy; credentials set but relay not advertising AUTH → unhealthy. `smtp-server` is a dev dependency only.
- **QR-15/QR-16:** the health route builds no links and is not a test route. **QR-18:** it passes through the same header middleware as every response. **QR-09:** a check that throws is caught and logged; the body never carries internals.
- **QR-10** shares the pool but not the route; the health check does not change how sign-in fails.
- **Stories S-01.01.\*, S-01.02.\*, S-01.03.\*, S-01.04.\*, S-01.07.\*:** none sends mail (S-01.01.07: legacy sends none on creation, OBS-01). This decision neither helps nor harms them. It does not meet QR-14 (not built, by scope).

#### Differences from legacy a user could observe

- `/health` exists only on the new application; legacy has none. Not a page a user visits; listed as **`approved-change`** (floor QR-11) for completeness.
- Mail over TLS and AUTH: not observable in the slice (no mail is sent). When password reset is built, any mail-side difference is `approved-change` (floor QR-19). Legacy's own relay setting is a bare host, `Web.config:34-38`.

#### Cost

- **Build:** small — one module, one route, one config schema block, five integration tests. About half a day.
- **Run:** one SMTP session per 15 s at most per instance while polled; negligible.
- **Test:** no new service container; the QR-19 test relay runs in the test process. The parity suite and the Windows legacy job are untouched (no parity spec reads `/health`). New-target CI already starts smtp4dev.
- **Reverse:** cheap. Everything is behind `mail/transport.ts` and `health/route.ts`; swapping to another client (for example an HTTP mail API) changes those two files and the QR-19 test. The `/health` URL and response shape are the only outward contract a monitor would depend on.

#### Risks and unknowns

- **Downgrade if `MAIL_REQUIRE_TLS=false`:** "STARTTLS when advertised" can be stripped by anyone on the path; hence the default `true`. If the organisation's relay offers no TLS at all, production must set `false`, and the floor is met only in its letter.
- **Health depends on the relay's patience:** some relays rate-limit or greylist frequent EHLO/AUTH; the 15 s cache bounds this. A real relay with AUTH failures may lock the account — a wrong password would show up as unhealthy, which is wanted.
- **`verify()` does not prove a message can be delivered** (no `MAIL FROM`/`RCPT TO`); it proves connect, TLS and auth only. Accepted: the floor asks for reachability.
- **Spike (≤ 1 hour):** does Nodemailer 10.6.3 against `smtp-server` behave as read in its source — `forceAuth` fails on a relay without AUTH, `requireTLS` fails without STARTTLS, untrusted cert fails? If yes, build as above. If any negative passes silently, add an explicit post-connect assertion in `transport.ts` (or reconsider the client).

### DR-10-c: A mail-sending service API (HTTP) instead of SMTP

#### The alternative

The application sends mail through a provider's HTTPS API (concretely Amazon SES v2) rather than an SMTP relay. `/health` reports unhealthy when either a database query or an authenticated read-only call to the mail API fails.

#### What would be built

- **Mail module** `server/src/mail/`: one `sendMail(message)` function built on `@aws-sdk/client-sesv2` (3.11xx, current Dec 2026). Message composition goes through `nodemailer` (10.x), whose SES transport takes the SESv2 client (`SES: { sesClient, SendEmailCommand }`). Changing the provider later then means swapping a transport, not rewriting the mail code. Configuration: `MAIL_API_REGION`, credentials from the standard AWS credential chain (no keys in the repository), `MAIL_FROM`, and `MAIL_API_ENDPOINT`, which is set only for local runs and CI.
- **Health** `server/src/health/`: `GET /health` runs `SELECT 1` on the pool, then `GetAccountCommand` on SESv2. That call is authenticated, has no side effect and costs nothing. Each check has a 2-second timeout. The response is 200 `{"status":"ok"}` or 503 with which dependency failed and no internals.
- **Local and CI stand-in:** `aws-ses-v2-local` (2.11, an npm package that imitates the SESv2 HTTP API, stores messages and shows them over HTTP) runs as a service in `docker-compose` and the CI job, replacing smtp4dev on the new-application side. Note: smtp4dev appears in the fixed-constraint wording of the environment, and this alternative changes that for the new target only.
- No tables. The mail module and the health route are the whole of it.

#### How it meets the requirements

- **S-01.01.\*, S-01.02.\*, S-01.03.\*, S-01.04.\*, S-01.07.\*:** neutral. The slice sends no mail (OBS-01: legacy sends none on account creation). No story's behavior depends on this decision.
- **QR-19 (mail over an encrypted, authenticated connection when offered):** met in substance but **not as written**. HTTPS with SigV4 request signing is always encrypted and authenticated, and the SDK verifies the certificate by default, so there is no "only when the relay offers it" case to get wrong. But QR-19 is phrased in SMTP terms ("STARTTLS required when advertised") and names the test `[QR-19] mail connection upgrades to TLS when offered and authenticates`. That requirement and its test would have to be rewritten as "mail API calls use HTTPS with verified certificates and signed requests". Locally, the stand-in is plain HTTP, so the test can only prove that a non-HTTPS endpoint is refused unless the endpoint is explicitly configured. That is weaker evidence than an SMTP test against a relay that advertises STARTTLS.
- **QR-11 (unhealthy without DB or mail relay):** met. The three named integration tests run against the stand-in by stopping it, or by pointing it at a closed port. A real call to `GetAccount` is a stronger signal than an SMTP `NOOP`: it proves the credentials and the sending permission, not only that a socket opens.
- **QR-16 (no links from Host):** neutral. Mail bodies are not built in this slice.
- **QR-15, QR-17, QR-18:** unaffected.
- **Economy:** **does not meet it well.** The conventional choice for a Node app that must send through an organization's relay is SMTP with Nodemailer. Legacy uses an SMTP relay (`RecruitmentWeb/Web.config:34-38`, `smtp.ucdavis.edu`). An HTTP API is justified only if the owner has no relay or wants a provider, and nothing in the inputs says so (an assumption; it would need a `question` item).

#### Differences from legacy a user could observe

None in the slice, because no mail is sent. When mail features are built (password reset, referee requests), the sender domain, bounce handling and delivery path would change. Recipients might see different headers or the "via" display, or a spam-filter outcome that differs from the organization's relay. These are not floor items. If a user can observe them, they would be regressions to list with a recommendation, unless the owner approves the provider.

#### Cost

- **Build:** small, about the same as SMTP: one module, one route, about 60 lines, plus a stand-in service.
- **Run:** a provider account, a verified sender domain (DNS records: SPF, DKIM, DMARC), and per-message fees. The organization must agree to send applicant e-mail addresses and the content of future mail to an outside processor. That is a data-protection decision the owner has not made.
- **Test:** the new target's parity driver reads mail from the stand-in's HTTP store, while the legacy driver reads smtp4dev at `mail-url`. That is allowed (per-target drivers read what a user would read), but it means two mail readers instead of one. CI changes one service container. The legacy job is unaffected. There is no extra Windows cost.
- **Reverse later:** low. Because Nodemailer is kept for composing messages, going back to SMTP means changing the transport factory and the health probe (`transporter.verify()`), and rewriting QR-19's test. The provider-side setup (DNS, account) would be thrown away.

#### Risks and unknowns

1. **The stand-in's fidelity.** `aws-ses-v2-local` may not implement `GetAccount` the way real SES does, and it accepts any signature, so the health check and authentication are never exercised against the real service in CI. *Spike:* run the stand-in, call `SendEmail` and `GetAccount` through Nodemailer's SES transport, and read the store. Limit: 1 hour. If `GetAccount` is unsupported, the health probe uses a cheaper call it does support, or a small fake route. If the store cannot be read reliably, this alternative loses its test story and SMTP wins.
2. **The organization's policy on outside mail processors** is unknown and cannot be settled by a spike. It is a business question. If the answer is "use our relay", this alternative is void.
3. **Rate limits and quotas.** SES sandbox accounts can send only to verified addresses, and `/health` polling adds API calls. That is cheap, but it is a dependency on a vendor's availability, so a provider outage marks the app unhealthy.
4. **QR-19 wording.** Adopting this requires re-editing an approved quality requirement and its test title. Reviewers may read that as weakening the floor ("encrypted, authenticated connection where the relay offers one" presumes a relay).

## Appendix B: the attack

Written by a separate subagent that wrote none of the alternatives, testing each against the named requirements. Story criteria are cited as they stood before record REV-02 moved the criteria that need the campus sign-on to S-09.01.01; for example, S-01.02.07 criterion 2 (and S-01.04.01 crit. 3 and S-01.04.03 crit. 2, their CAS parts) are now criteria of S-09.01.01.

### Attack on DR-10 (mail connection and health check)

Read: context.md, decisions.md, DR-10-a/b/c, QR-09..QR-20 (`build-1/docs/quality-requirements.md`), legacy `RecruitmentWeb/Web.config:33-39,138`, `Recruitment.Core/Abstractions/MessageGateway.cs`, the CI template `ci-pipeline/templates/workflows/ci-node.yml`. Library claims were checked against the npm registry (2026-12-03) and the unpacked sources of `nodemailer@10.6.3` and `smtp-server@3.21.9`.

#### Facts checked

| Claim | Where | Verdict |
|---|---|---|
| Legacy relay is a bare host, no SSL, no credentials | a, b | **True.** `Web.config` `<network host="smtp.ucdavis.edu"/>`; `MessageGateway.SendMessage` does `new SmtpClient()` + `Send`; no `EnableSsl` or `.Credentials` anywhere in `RecruitmentWeb/`, `Recruitment.Core/`, `Recruitment.BLL/`. ELMAH `ErrorMailModule` commented out (`Web.config:138`). |
| Nodemailer latest is 10.6.3, ships its own types | b, c | **True** (npm `version = 10.6.3`; `dist/esm/*.d.ts`). a's "nodemailer 7.x" is out of date. |
| `verify()` skips AUTH silently when the relay does not advertise it unless `forceAuth` | b | **True.** `dist/esm/smtp-transport/index.js` ~l.320: `if (perCallAuth && (connection.allowsAuth \|\| options.forceAuth)) login…; else finalize()`. Without `forceAuth` a relay that hides AUTH yields a "healthy" unauthenticated session. b's cited line range is approximately right. |
| With `secure:false` and no `ignoreTLS`/`opportunisticTLS`, Nodemailer upgrades when STARTTLS is advertised and fails if the upgrade fails | b | **True.** `smtp-connection/index.js:1508` sends STARTTLS when advertised; `_actionSTARTTLS` (l.1605-1622) errors with `ETLS` unless `opportunisticTLS`. `requireTLS` wins over `ignoreTLS`/`opportunisticTLS` (l.130-133). |
| `smtp-server` 3.21.x exposes `session.secure`; default timeouts 120 s / 30 s | b | **True** (`smtp-server` `smtp-connection.js:393`; Nodemailer l.107-108). |
| Nodemailer SES transport takes `{ sesClient, SendEmailCommand }` from SESv2 | c | **True** (`ses-transport/index.js:27-28`). `@aws-sdk/client-sesv2` 3.1184.0 and `aws-ses-v2-local` 2.11.0 exist. |
| "Healthy with both" runs on CI's mssql **and smtp4dev** service containers | b | **Wrong for the job it runs in.** The template's `backend` job (where integration tests run, `test:ci`) has only `mssql`; smtp4dev is only in the `e2e` job (`ci-node.yml:81-83, 154-155`). Either the backend job gains a mail service (a pipeline/gate change, needing its own reviewed PR) or the test uses the in-process `smtp-server` b already brings. b does not say which. |
| smtp4dev on port 25; b's default port 587 | b | Coupling: CI must override `MAIL_PORT`. Not stated. |

#### DR-10-a: as legacy, no TLS enforcement, no health check

- **QR-11 (floor): fails.** No endpoint; its three tests cannot exist; reported not met. The author says so.
- **QR-19 (floor): fails.** The QR's own text binds "the mail connection the foundation sets up (the health check uses it)"; a's "nothing to build" leaves no connection to test. If it later adds Nodemailer with `ignoreTLS:true` ("as legacy taken literally") it actively violates the floor.
- **Floor "no unsafe default unless overridden": at risk** if a later slice adopts a's `{secure:false}` config with credentials: Nodemailer would send AUTH in clear against a relay without STARTTLS.
- **Stories S-01.01.\*–S-01.07.\*: hold** (no mail in the slice, OBS-01). Parity unaffected.
- **Economy: holds trivially**, but two QRs ask for this. Omitting a floor item is none of the four difference kinds.
- Verdict: not admissible. Useful only as the baseline.

#### DR-10-b: Nodemailer, STARTTLS required by default, `forceAuth`, `/health` with `SELECT 1` + `verify()`

Against named requirements:

- **QR-11: holds, with a hidden precondition.** "Unhealthy without database" is only reportable if the process starts and stays up with the database (and relay) unreachable. If the data layer (DR-04) connects the `mssql` pool eagerly at start-up and exits on failure, or if `ci/start-app.sh` migrates before starting, there is no process to answer 503. The design must state as a numbered statement: start-up does not require the database or the relay; the pool connects lazily and reconnects. b's test "app built with a pool pointing at a closed port" assumes this without saying so. Also, the 15 s cache of the mail result is a test hazard: tests of "unhealthy without relay" and "healthy with both" in one process share the cache unless it is per-app-instance or injectable. And a just-died relay is reported healthy for up to 15 s; acceptable, but write it down as the QR's bound.
- **QR-19: holds**, and better than a naïve setup: `forceAuth` closes the silent-unauthenticated hole verified above; `requireTLS` default `true` is stronger than the floor ("where the relay offers one"). Two caveats. (1) With `requireTLS:true` the default refuses a relay that offers no TLS at all, so the "where the relay offers one" case is *only* reachable via the override; the test must cover both settings (override `false` + relay advertising STARTTLS → still upgrades; stripped STARTTLS → plaintext, by design). (2) The QR-19 tests must build the transport through the same config path the app uses (`transport.ts` from env), not a hand-made transporter, or they do not hold the rule.
- **Floor "no unsafe default": holds** (TLS on, cert verification on in repo defaults; override visible in compose/CI). Better still: run smtp4dev with its STARTTLS mode in CI/compose so the repository never needs `MAIL_REQUIRE_TLS=false`; smtp4dev's default TLS mode is none, so this costs a container setting and a CA for its generated cert (`MAIL_TLS_CA_FILE`). Worth a spike line.
- **QR-09: at risk, minor.** Body names which dependency failed. That is not a stack trace or SQL, so it meets QR-09's letter, but it is unauthenticated reconnaissance. Record it as deliberate.
- **QR-18: holds** if `/health` passes through the header middleware (stated). **QR-16: holds.** **QR-15/DR-09:** `/health` must not be confused with a test-only route; it is always on, which is correct for a monitor.
- **QR-12/QR-13 / DR-07 coupling:** if DR-07 uses a global per-client limiter, `/health` must be excluded or a monitor trips it; and conversely an anonymous caller can force an SMTP session to the relay every 15 s. With wrong credentials that is 4 failed AUTHs a minute against the organisation's relay forever, which can lock the relay account or ban the app's address, which then breaks real mail later. Bound: cache failures longer (e.g. back-off) or authenticate the probe only every few minutes. Not fatal; must be in risks.
- **Economy: at risk.** Seven mail settings (`MAIL_SECURE`, `MAIL_REQUIRE_TLS`, `MAIL_TLS_CA_FILE`, `MAIL_TLS_REJECT_UNAUTHORIZED`, `MAIL_ALLOW_PLAINTEXT_AUTH`, user, password) for a slice that sends no mail. `MAIL_TLS_CA_FILE` is justified by the untrusted-cert negative test; `MAIL_ALLOW_PLAINTEXT_AUTH` and its start-up rule are not asked for by any QR (with `requireTLS` defaulting to true and `forceAuth`, clear-text AUTH already needs two explicit overrides). `MAIL_SECURE` (implicit TLS, port 465) is not asked for either. Trim or justify each in the design. No health library: correct under economy (two checks).
- **Testing rules: hold.** No parity spec reads `/health`; mail transport tests are backend integration tests, not one-side-only parity specs. No retries involved. `smtp-server` as dev dependency is the conventional way to test Nodemailer; fine.
- **Differences:** `/health` as `approved-change` (floor QR-11), correct kind. No user-observable mail difference in the slice.
- **Couplings:** DR-04 (b names the `mssql` pool; under DR-04-c Prisma it is `$queryRaw`), DR-02 (an SPA fallback route must not shadow `/health`; under a full-stack framework it is a resource route), CI pipeline (backend job lacks a mail service; port 25 vs 587).

#### DR-10-c: HTTPS mail API (SES v2) with a stand-in

- **Fixed constraint: fails.** context.md lists "an smtp4dev mail catcher as service containers" for the new application's tests as fixed. c replaces it on the new side. It also introduces a vendor and a data processor the owner has not chosen; that needs a `question` item before design approval, so it cannot be chosen now.
- **QR-19: at risk / fails as written.** c admits the QR and its test title must be rewritten. In CI the stand-in is plain HTTP and accepts any signature, so neither "encrypted" nor "authenticated" is ever demonstrated, only that a non-HTTPS endpoint is refused unless configured; that override is itself an unsafe-default hazard if left set. Weaker evidence than b's in-process TLS relay.
- **QR-11: holds in CI, couples availability to a vendor** in production; and `GetAccount` support in `aws-ses-v2-local` is unverified (c's own risk 1).
- **Economy: fails.** The conventional choice for an organisation with an SMTP relay (legacy's `smtp.ucdavis.edu`) is SMTP; c gives no requirement that asks for an API. It still pulls in Nodemailer, so it adds the AWS SDK on top rather than instead.
- **Defects/differences:** later mail would differ in sender path and headers; not a floor item, so a regression to list. Future parity would need a second mail reader.

#### Conclusion

**DR-10-b survives best.** It is the only alternative that meets both floor items (QR-11, QR-19) as written, its library claims hold against the 10.6.3 source (including the `forceAuth` point, which is the non-obvious part), and it is cheap to reverse. To adopt it, the design must add: (1) a statement that the process starts and serves `/health` with the database and relay down (lazy pool), tied to the QR-11 tests; (2) where "healthy with both" runs, since the backend CI job has no smtp4dev (use the in-process `smtp-server`, or add the service in a reviewed gate PR); (3) a cache that is per app instance and a back-off on failure so an unauthenticated poller cannot drive repeated AUTH failures to the relay; (4) `/health` excluded from DR-07's limiter; (5) trimming `MAIL_ALLOW_PLAINTEXT_AUTH` and `MAIL_SECURE` unless a QR asks; (6) QR-19 tests built through the app's own config path, covering both `requireTLS` settings.

**What would change it:** if the owner says there is no relay or names a mail provider, c becomes the candidate (with QR-19 reworded and a real-endpoint check). If the organisation's relay offers no TLS, b still stands but with `MAIL_REQUIRE_TLS=false` in production, meeting the floor only in its letter.

**Spike (≤ 1 h, on `spike/dr10-mail`):** against `smtp-server` with a `selfsigned` cert, confirm the three negatives through the app's `transport.ts` (no STARTTLS while required → fail; untrusted cert → fail; credentials set, AUTH not advertised, `forceAuth` → fail) and the positive; and check whether `rnwood/smtp4dev:v3` with STARTTLS enabled lets CI and compose keep the safe default without `MAIL_REQUIRE_TLS=false`.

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
- Revised in the same pull request after the design attack (`docs/design-attack.md`).
- Approved by the operator in his review of 2026-12-04 on `86f92c5`.
- After the approval (commit `ec7ec8d`, logged in `docs/design-changes.md`): appendix A's note on the subagents' inputs names record DSN-02.
- After the approval: commit `ec7ec8d` edited this record's decision and summary for the separate API then proposed, which the rules forbid for an approved record; `b5a6860` restored them as approved and marked the parts the API would replace (`docs/design-changes.md`).
- After the operator chose shared rules (#424), DR-11 no longer amends this record; its status line says approved only.
- At handover (logged in `docs/design-changes.md`): appendix A's note on the parity contract names where the process files were archived, in the knowledge base.

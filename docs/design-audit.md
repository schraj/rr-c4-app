second reviewer unavailable: usage limit

# Design audit (stage 9): both reviewers

The per-reviewer files named here were moved at handover to the knowledge base, `schraj/rr-c4-notes`, under `archive/rr-c4-app-process/docs/`.

- **Second reviewer:** GPT-6.2 Astra reported a usage limit at 2026-12-05 13:30 UTC and again in the one allowed retry at 18:32 UTC (`docs/second-reviewer-log.md`). Its column reads `unavailable`. Every mark below is the reviewer's (the Claude subagent that wrote none of the design or code): `docs/design-audit-claude.md` (9.2) and `docs/economy-review-claude.md` (9.6). Its re-check of the fixes, at `d2fce85`, is summarised here; the full text is in the knowledge base (`rr-c4-notes`, `records/AUD-01-stage9-recheck-of-fixes.md`).
- **Parts of the reviewer's brief that needed the legacy source,** and would have been left out of Astra's: the comparison of creation and sign-in with `Recruitment.Providers/CAESDOMembershipProvider.cs` and `RecruitmentWeb/Login/CreateUser.aspx.cs` (A1, A25, A28), legacy's colour cues (A34), and `login.aspx.cs`'s `ReturnURL` reading (E-50).
- **Rule for differing marks:** a departure found by either reviewer is a departure. With one reviewer, its marks stand.
- **True at:** `main` after #468 (`a8c4be1`) for the audit itself; the later notes on the fix round and the handover are true at `e7640d0`.

## 1. Counts

| | holds | departs | cannot tell | not built |
|---|---|---|---|---|
| 9.2 audit, statements A1–A28, A33–A36 | 27 | 5 (A11, A19, A23, A34, A36) | 0 | — |
| 9.2 audit, quality requirements | 19 | 0 | 0 | 1 (QR-14) |
| Re-check of the fixes | 13 | 1 (A11, a second form) | 0 | — |

Every departure was fixed in code, except A36's OPTIONS clause, where the design text was aligned to what the code does (React Router's 405, as for any unknown path, which A12 already records). A36 is a commitment, and that change is logged in `docs/design-changes.md` for the reviewer's class.

## 2. Statements and quality requirements

| Id | Reviewer (9.2, at `68323e9`) | Astra | What was done | Reviewer's re-check (at `d2fce85`) |
|---|---|---|---|---|
| A1 [C] | holds | unavailable | — | holds (new wording, DC-126) |
| A2 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A3 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A4 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A5 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A6 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A7 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A8 [C] | holds | unavailable | — | holds (check column, DC-127) |
| A9 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A10 [C] | holds | unavailable | holds as audited; Node's own 400/431/408 answers now carry the security headers (note 2; #458) | holds; 408 not tested (N5) → test added in #468 |
| A11 [C] | departs | unavailable | fixed in #458: an error raised for the request is logged by class and status only, address-shaped text masked; test `[A11] [QR-09] an address in a path that cannot be decoded is not logged …` | **departs** (low): a segment with `%40` and a bad escape logged unmasked (N2) → fixed in #468, test `[A11] a path segment holding an encoded @ is masked even when the segment cannot be decoded` |
| A12 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A13 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A14 [C] | holds | unavailable | — | holds (check column, DC-125) |
| A15 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A16 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A17 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A18 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A19 | departs | unavailable | fixed in #458: the deadline reads `clock.elapsed()`; the lint refuses `Date()`, `performance.now`, `process.hrtime` | holds |
| A20 [C] | holds | unavailable | — | holds (DC-128) |
| A21 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A22 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A23 | departs | unavailable | fixed in #458: `DatabaseSettings` defined in `core/types.ts` | holds; a re-export through `core/index.ts` not caught (N5) → lint zone and test added in #468 |
| A24 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A25 [C] | holds | unavailable | holds; a regression the audit found beside it (refusals that are not outages gave the 500 page) fixed in #458, two tests | holds; the regression's fix holds. New finding N1 (creation hashing inside the deadline) → fixed in #468 |
| A26 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A27 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A28 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A33 [C] | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A34 [C] | departs | unavailable | fixed in #458: the 301 has no body; test `[A34] [A36] a legacy address's redirect is not an HTML response: it has no body` | holds |
| A35 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| A36 [C] | departs | unavailable | design aligned in #458: OPTIONS gets React Router's 405, as any unknown path (A12 records the same); A36/A5 wording aligned | holds; the OPTIONS clause not tested (N5) → test added in #468; stale comment (N3) corrected in #468 |
| QR-01 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-02 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-03 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-04 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-05 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-06 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-07 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-08 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-09 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-10 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-11 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-12 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-13 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-14 | not built | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-15 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-16 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-17 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-18 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-19 | holds | unavailable | — | not in the re-check (untouched by the fixes) |
| QR-20 | holds | unavailable | — | not in the re-check (untouched by the fixes) |

## 3. The reviewer's new findings in the re-check

| # | Severity | Finding | What was done |
|---|---|---|---|
| N1 | medium | Since #466's queue of two hashes, a creation's hashes counted against A25's 4 s database deadline, so a burst could log a healthy database as unreachable and refuse the creation | Fixed in #468: creation hashes before the database operation; unit test `[A25] creation hashes the password and the answer before the database operation and its deadline start`; bite `bite/fix2-hash-inside-deadline` |
| N2 | low | A11: `%40` plus a bad escape logged unmasked | Fixed in #468 (A11 row) |
| N3 | low | Stale comment in `legacy-addresses.ts` | Fixed in #468 |
| N4 | low | The mail-reader control builds its own nodemailer transport and covers only the new driver's readers | Kept: test-side only, outside A14's scope (application code). The legacy driver's readers are proven by the legacy runs of the S-01.01.06 and S-01.04.06 specs |
| N5 | low | A10's 408, A23's re-export through `core/index.ts`, A36's OPTIONS: no failing check | Fixed in #468: three tests, each shown to bite |
| N6 | low | `scripts/trace.ts` reads the check names from `run-all.ts` with a regex | To fix in the gate pull request that touches the design-change check (ledger rrc4-3v1) |
| N7 | low, cannot tell | A script link clicked before `script-links.js` runs might cause a CSP violation report | Kept as cannot tell, and not claimed by any test. `script-links.js` is a synchronous classic script at the end of the body (`web/app/root.tsx:86`), so a click could land first only while the page is still being parsed. No reliable way was found to make a click land in that window. Recorded for the closing reviews |

## 4. Stage 9.3: checks that did not bite, and what was done

The bite results are in `docs/bite-results.yaml`, and the trace shows them per statement. Records: `rr-c4-notes` `records/BITE-01…04`. Every row below is a `does-not-bite` entry. Each one is either fixed, with the bite that shows it, or kept with the reason why.

| Break (bite) | Ids | Check that stayed green | What was done |
|---|---|---|---|
| `a6-host`: `req.headers.host` | A6, QR-16 | lint `project/no-request-host` | **Fixed in #462.** The rule refuses `x.headers.host` and `req.host`. It bites now: `bite/a6-host-after462` and the fixture tests on `bite/checks462-old-rules` (BITE-03). |
| `a12-setting-assigned`: bracketed assignment | A12 | check `test-routes-setting` | **Fixed in #462.** It bites now: `bite/a12-setting-assigned-after462`, and a fixture test (BITE-03). |
| `a18-table-types` | A18 | unit `[A18] the table types list the columns…` (type-level, so it cannot fail at run time) | **Design text fixed in #465.** A18's check column names `npm run typecheck`, which bites (`a18-table-types-tsc`). |
| `e-a11-internals-error` | A11, A26, S-01.07.02 | `[S-01.07.02] [A11] [A26] … without internals @new-only` | **Fixed in #461.** The spec also looks for Node's words, and it bites (`bite/e2epr-a11-internals-error`). |
| `e-a11-internals-refusal` | A11, A17, S-01.07.03 | `[S-01.07.03] [A11] [A17] … without internals @new-only` | **Fixed in #461.** It bites (`bite/e2epr-a11-internals-refusal`). |
| `e-a24-host-args-off` (+ `-2`) | A24 | the two host controls | **Fixed in #461.** A new control, `[A24] the launch's resolver rule alone, with no per-request block, …`, bites (`bite/e2epr-resolver-rule-off`). |
| `b-mismatch-creates` | S-01.01.03 | `… no account is created`; `[A21] without script …` | **Fixed in #461.** The no-script spec also checks that no account exists. It bites (`bite/e2epr-mismatch-creates`). |
| `d-isButtonShown-true` | S-01.04.01 (reader) | the whole new suite | **Fixed in #461.** A spec now expects a button to be absent. It bites (`bite/e2epr-isButtonShown-true`). |
| `d-isHomePageShown-true` | S-01.04.01 (reader) | the whole new suite | **Fixed in #461.** A spec now expects `false`. It bites (`bite/e2epr-isHomePageShown-true`). |
| `d-new-mail-empty`, `d-new-markMailbox-future` | S-01.01.06 (readers) | `[S-01.01.06] no e-mail is sent…` | **Fixed in #461.** A mail-reader control expects a mail sent after the mark. It bites for both (`bite/e2epr-new-*`). |
| `e-a3-no-trim` | A3 | `[S-01.01.05] … trailing spaces`; `[S-01.02.08] … letter case` | **Kept; not observable through these specs.** SQL Server's `=` ignores trailing spaces. A3's trim is held by `[S-01.01.04] … spaces around it` (leading spaces), which bites. |
| `e-a4-trim` | A4 | `[S-01.01.06] [A4] … exactly as typed` | **Kept.** The spec types no spaces. A4 is held by `[S-01.02.08] [A4] … spaces kept`, which bites. |
| `e-a21-script-spaces` | A21, S-01.01.02, S-01.02.04 | `[S-01.01.02] [A21] a password of only spaces is marked *…` | **Kept; not observable.** The server repeats the trimmed required-field check and shows the same `*`. A user sees no difference. |
| `e-a26-email-129` | A26, QR-06, S-01.01.09 | `[S-01.01.09] … over 128 … not created` | **Kept.** There are two layers: the `nvarchar(128)` column refuses the insert with the same message. The unit check of the limit bites. |
| `e-a26-signin-name-254` | A26, S-01.02.04 | `[S-01.02.04] [A26] a user name longer than 255 …` | **Kept; not observable.** No account over 128 characters can exist. The unit check bites. |
| `e-a28-no-trim` | A28 | `[S-01.02.08] [A3] [A28] …` | **Kept.** The S-01.01.02 and S-01.01.10 password specs bite. |
| `e-a28-confirm-trimmed` | A28, S-01.01.03 | `[S-01.01.03] [A28] the comparison is exact…` | **Kept.** The spec runs with script, and the browser compares exactly first. The integration check of the server comparison bites. |
| `e-a34-image` | A34, S-01.04.04 | `[S-01.04.04] [A34] no stylesheet or image request fails…` | **Kept; a narrow gap.** An image at the favicon's own URL comes from Chromium's memory cache, so no request is seen. Any other image URL bites, and so do the `no-public-images` check and the lint. |
| `a1-no-hash-limit` (local) | A1 | `[A1] hashing under load leaves other requests answering` | **Kept.** It bites on CI (run 47541765048, 3177 ms against a 1000 ms limit) but not on the build Mac, where the load is too light to delay `/health`. The unit test `[A1] a burst of hashes … at most HASHES_AT_ONCE …` bites everywhere. |

**Not shown to bite: the D-27 legacy pin** (`[S-01.04.06] an account created with a faculty member's login …`). The pin creates `fac01`, which can exist only once per legacy instance. On the VM it has existed since 14:44 UTC, so a run there stops before the assertions. Its new-side partner bites on four separate breaks (BITE-02).

## 5. Stage 9.6: economy and fidelity

The reviewer's items are in `docs/economy-review-claude.md`; Astra's file says `second reviewer unavailable: usage limit`. Each item, and what was done:

| Item | Disposition | Where |
|---|---|---|
| E-01, E-68 | fixed: `ScrollRestoration` removed | #458 |
| E-02, E-79 | kept, design amended: A15 states that health logs each change of state | #458 |
| E-03 | kept, design amended: section 4 notes the static cache headers | #458 |
| E-04 | kept: graceful shutdown is the conventional choice for a Node server under a process manager (section 4) | — |
| E-05 | kept: the test route's statuses are what the drivers' set-up reads; documented in section 6 | — |
| E-06 | kept, design amended: A9 names the fallback group | #458 |
| E-07, E-69 | kept: `e2e/pending/` is the parity-e2e skill's documented holding folder; it is empty by stage 9's rule, and the switch costs nothing | — |
| E-08, E-78 | done: allowlist narrowed and A12's wording aligned | #462 |
| E-09 | to fix at stage 14.5 with the residue removal | residue PR |
| E-10, E-15, E-34 | fixed: `typescript` and `@types/node` declared once, at the root | #458 |
| E-11–E-14, E-16–E-31, E-33, E-35, E-36 | needed, as the reviewer found | — |
| E-14 | needed; no check runs `prettier --check` (recorded; not a statement) | — |
| E-32 | fixed: `tedious` declared at the root for `ci/wait-db.ts` | #459 |
| E-37 | fixed: `x-powered-by` left to helmet | #458 |
| E-38 | fixed: `ipaddr.js` in place of the hand-written IPv6 parser | #458 |
| E-39, E-40 | fixed: `docs/bite-results.yaml` and the exceptions file read with the `yaml` package | #457 |
| E-41 | kept with a reason: the plan job runs the selector before `npm ci`, so it cannot import `typescript`; the pattern now reads dynamic `import()` too, with a fixture | #460 |
| E-42 | kept with a reason: `URLSearchParams` reads "+" as a space, but in a `mailto:` link (RFC 6068) "+" is a plus sign; the reviewer accepts it | `e2e/drivers/page-reading.ts` |
| E-43, E-44 | kept, design amended: DR-03's appendix and section 11 say why | #458 |
| E-45 | kept: the design (A26) needs the body read from a clone before React Router reads it | — |
| E-46, E-47 | fixed: one home address; routes taken from the site map | #458 |
| E-48, E-49 | fixed: shared `field` and `Required` | #458 |
| E-50 | fixed: one query reader, as legacy's `Request.QueryString` | #458 |
| E-51, E-52 | kept: core's exports are fixed by A33 [C], and A23 keeps `core/db` inside core, so the server side cannot share them | — |
| E-53, E-67 | fixed: a lint test ties the guarded name to `auth/session.ts` | #458 |
| E-54 | kept: each tool's own way to load `.env` (Node's flag, Kysely's config, Vitest's set-up); a wrapper would add code | — |
| E-55, E-56 | fixed: one smtp4dev set-up and one wait for SQL Server | #459 |
| E-57, E-73 | fixed with A19's departure: `clock.elapsed()` | #458 |
| E-58 | done in part: the drivers' shared actions in `browser-driver.ts`, and in #468 its constants (`NO_MAIL_WAIT_MS`, `SETUP_QUESTION`, `SETUP_ANSWER`). Kept: the two mail readers, because the spec lint (a gate) lets a driver fetch only a catcher URL it declares itself. A gate change for this alone was judged not worth it; the reviewer's view ("not done in full") is recorded beside it | #461, #468 |
| E-59 | done: one reader of `targets.json` | e2e PR |
| E-60 | kept: unifying the trace's title reader with the spec lint's would change the spec lint, a gate, for no behaviour; the reviewer's verdict "not done" stands beside it | — |
| E-61 | fixed: one test log sink | #458 |
| E-62 | fixed: one way to read the nonce | #458 |
| E-63 | reason not accepted by the reviewer; **to fix**: section 8 amended so the type check runs in `lint` only, then the `client` job's step removed in a gate pull request | this PR (design), gate PR |
| E-64 | kept: the tests need fresh and untrusted certificates inside the run | — |
| E-65 | fixed: `LEGACY_CAS_URL` removed | #460 |
| E-66 | done: `baseline` removed from `targets.json` | #461 |
| E-70 | done in `web/` (#458); the statement checks and `scripts/trace.ts` in #468; `scripts/checks/design-change-log.ts` in the gate pull request with N6 | #458, #468, gate PR |
| E-71, E-75 | fixed: comment and section 8 aligned | #458 |
| E-72, E-74, E-76, E-77, E-80 | fixed: design text aligned | #458 |

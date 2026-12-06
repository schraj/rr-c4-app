# Parity: the final comparison of the slice

**True at:** commit `aac059f`, the head of pull request #510, the last code change, merged to `main` as `e7640d0`. Computed from GitHub Actions run [47700287037](https://github.com/schraj/rr-c4-app/actions/runs/47700287037), the pull request's `parity-full` run. In it, the legacy job ran all of `e2e/specs/accounts.spec.ts`, the suite's only spec file, on a fresh legacy instance (`schraj/recruitments-legacy-env@v2`, `windows-2022`): 105 tests, all passed. The new-target job ran the same file against the new application (109 tests, all passed) and the controls (`e2e-controls/`, 7, all passed). The pull request's second run on the same head, [47700287077](https://github.com/schraj/rr-c4-app/actions/runs/47700287077) (from the label), gave the same results. The comparison's own summary is the run's artifact `parity-summary-aac059f…`. The per-criterion table below is generated from the run's two JUnit reports and a map of each criterion to its tests (see "How the table is made").

The previous version of this file was computed at stage 10 from run 47561588908 (`b75162e`, #472). This one gives the same counts and the same table.

## What "preserved" counts

A story is **preserved** only when every one of its acceptance criteria is shown, in one of two ways:
- by a parity test that ran on both applications and passed on both;
- or by an approved exception, where every test the criterion rests on passed on its own side and has its entry in `e2e/parity-exceptions.yaml`.

An exception is either a `legacy-bug` pair or an `approved-change` or `one-side-only` test, each approved by the reviewer at stage 9.4 and again, by its full title, on #501.

A criterion held only by unit or integration tests, held only in part by a parity test, or held by nothing is **not shown**, and its story is **not preserved**. That holds even when the behaviour is built and tested on the new side. The comparison tool's own count (below) is per story and looser: a story counts there when any of its tests is in parity or approved.

## The comparison

125 tests: **89 in parity**, 16 regression, 20 not run, 0 divergence, 0 broken, 0 pending. All 36 differences are approved exceptions:
- each "regression" is a legacy pin (`@legacy-only`) that the new application does not run;
- each "not run" is a new-only test (`@new-only`).

By kind: `legacy-bug` 29 (D-01, D-02, D-03, D-04, D-05, D-18, D-21, D-23, D-27); `approved-change` 5 (D-08, D-09, D-10, D-25); `one-side-only` 2 (D-19). No test failed on either side, and with no retries on either target, no test was flaky. The comparison lists no stale exception. The comparison's own story count: 29 in scope, 27 with a test, 27 "preserved (parity or approved)", 2 untested (S-01.01.07, S-01.01.08).

**Triage.**
- Every non-parity result is an approved exception, so there is nothing to fix and nothing to approve.
- Divergences, broken tests and flaky tests: none.
- One difference is a `regression`, listed in `docs/differences.md` with a recommendation. It is **D-15**: legacy loads Google's script loader and Google Analytics on every page, and the new application loads neither. No test runs it, because every test blocks outside hosts. The recommendation was to keep them out, and the owner decided so (Q-03, #5; answers round #503: "keep them out").

The features not built (F-01.05 password reset and change, F-01.06) are outside the comparison (`PARITY_NOT_BUILT`). So are the other epics, listed as not built in `docs/system-design.md` section 13.

## Stories, criterion by criterion

Stories in scope: **29**. Preserved: **12**. Not preserved: **17**. Criteria: 87, of which 61 shown on both applications or under an approved exception.

| Story | Criteria | Shown | Preserved | Criteria not shown |
|---|---|---|---|---|
| S-01.01.01 Create-account form asks for five required fields | 4 | 4 | yes | — |
| S-01.01.02 Password must meet the length and symbol rule | 5 | 5 | yes | — |
| S-01.01.03 Password confirmation must match | 2 | 2 | yes | — |
| S-01.01.04 An e-mail address can hold only one account | 2 | 2 | yes | — |
| S-01.01.05 No e-mail format check | 3 | 1 | **no** | 2, 3 |
| S-01.01.06 A new account is signed in at once | 4 | 4 | yes | — |
| S-01.01.07 What an account creation stores | 4 | 0 | **no** | 1, 2, 3, 4 |
| S-01.01.08 Account creation when the database fails | 3 | 0 | **no** | 1, 2, 3 |
| S-01.01.09 Length limits on the account fields | 3 | 3 | yes | — |
| S-01.01.10 Account stored but unusable after a long or padded e-mail | 4 | 3 | **no** | 4 |
| S-01.01.11 Creating an account while signed in | 2 | 2 | yes | — |
| S-01.02.01 Sign-in form | 4 | 3 | **no** | 3 |
| S-01.02.02 Sign in with a correct e-mail and password | 2 | 1 | **no** | 2 |
| S-01.02.03 Remember me next time | 3 | 2 | **no** | 1 |
| S-01.02.04 Failed sign-in | 5 | 4 | **no** | 3 |
| S-01.02.05 Repeated failed sign-ins are not limited | 3 | 2 | **no** | 3 |
| S-01.02.06 Applicant pages require sign-in and return after it | 3 | 1 | **no** | 1, 2 |
| S-01.02.07 Staff sign-in option on the sign-in page | 1 | 1 | yes | — |
| S-01.02.08 How the e-mail and password are compared at sign-in | 3 | 2 | **no** | 3 |
| S-01.03.01 Sign out | 4 | 3 | **no** | 4 |
| S-01.04.01 Header menu for a visitor | 3 | 2 | **no** | 3 |
| S-01.04.02 Header menu for a signed-in applicant | 2 | 2 | yes | — |
| S-01.04.03 Home page | 3 | 2 | **no** | 2 |
| S-01.04.04 Page frame: breadcrumb and footer | 2 | 2 | yes | — |
| S-01.04.05 Pages load third-party scripts | 3 | 0 | **no** | 1, 2, 3 |
| S-01.04.06 Applicant whose sign-in name matches a staff login | 2 | 1 | **no** | 2 |
| S-01.07.01 Error page | 3 | 3 | yes | — |
| S-01.07.02 Unhandled errors | 3 | 2 | **no** | 3 |
| S-01.07.03 Markup-like text is refused by request validation | 2 | 2 | yes | — |

### Each criterion not shown

| Story | Criterion | Why | Held instead by |
|---|---|---|---|
| S-01.01.05 | 2. The e-mail is stored with the letter case typed at creation. | not-e2e: How the e-mail is stored is not visible on any page of the slice (docs/differences.md: 'how data is stored' is not observable); only the integration test reads the stored letter case. | `web/test/integration/core-accounts.test.ts: [A3] creation, sign-in and the limiter treat padded and case-varied spellings of one address as one` |
| S-01.01.05 | 3. Once created, an account with such a value signs in and uses the applicant pages like any other. | partial: Signing in and not being asked again on an applicant page are asserted; using the applicant pages is not, because they are not built (system-design section 2 lists this half as not preserved). | `web/test/integration/create-account.test.ts: [S-01.01.05] [A3] an e-mail without @, or typed with spaces after it, creates an account that signs in with the address alone and is not sent to sign in from applicant pages` |
| S-01.01.07 | 1. An account is stored with the trimmed e-mail, a salted hash of the password (never the password itself), the security question and the security answer in clear text, "active" set, and no creating staff member. | not-e2e: What is stored is not visible on any page (docs/differences.md excludes hashing and storage); the new application also hashes the security answer instead of keeping it in clear (unobservable-fix D-07), and no test reads a 'creating staff member' column. | `web/test/integration/core-accounts.test.ts: [A2] [QR-07] a created account has one create event, a blank profile and is active`; `web/test/integration/create-account.test.ts: [A1] [QR-08] no password or answer in clear in the database, the log or any response`; `web/test/integration/core-accounts.test.ts: [A1] [QR-08] no password or answer in clear in the database or core's log, after creation and failed and successful sign-ins`; `web/test/unit/core-secrets.test.ts: [A1] [QR-08] password and answer hashes are versioned argon2id and verify` |
| S-01.01.07 | 2. An account-history entry of type "Create" with the date and time is recorded. | not-e2e: The history entry is not visible to the user (QR-07: 'Not visible to the user'). | `web/test/integration/core-accounts.test.ts: [A2] [QR-07] a created account has one create event, a blank profile and is active`; `web/test/integration/core-accounts.test.ts: [A19] [A2] created_at and the create event's time come from the injected clock` |
| S-01.01.07 | 3. A blank applicant profile (first name, last name, address, city and state empty) is created and linked to the account. | not-e2e: The applicant profile is not shown on any page of the slice; the integration test reads the blank profile row. | `web/test/integration/core-accounts.test.ts: [A2] [QR-07] a created account has one create event, a blank profile and is active` |
| S-01.01.07 | 4. Signing in and signing out record nothing. | not-e2e: What is recorded in the database is not visible to the user (QR-07). | `web/test/integration/core-accounts.test.ts: [A2] [QR-07] signing in writes no event`; `web/test/integration/sign-in.test.ts: [A2] [QR-07] signing in and out writes no event` |
| S-01.01.08 | 1. If the database rejects the account insert (unreachable database, missing reference data, or a failure inside the insert), the message "Your account was not created. Please try again." is shown, even when the account row was in fact stored before the failure. | not-e2e: The VM's database cannot be stopped, so only the new side can run it (one-side-only D-14); the 'row stored before the failure' half is removed by the one-transaction fix (unobservable-fix D-06). | `web/test/integration/create-account.test.ts: [A25] [QR-10] database refused, pool exhausted, or query hanging: sign-in and creation answer within 6 s with their ordinary messages and change nothing`; `web/test/integration/create-account.test.ts: [A25] a refused insert that is not a duplicate shows "not created"`; `web/test/integration/create-account.test.ts: [A25] a stall after the first insert of the creation transaction answers "not created" within 6 s, stores nothing, and the pool serves the next request once the database answers`; `web/test/integration/core-database-failures.test.ts: [A25] a refused insert that is not a duplicate gives not-created` |
| S-01.01.08 | 2. If creating the blank profile fails, the visitor sees the unhandled-error page; the account exists without a profile (inferred). | not-e2e: Legacy cannot be made to show this fault from its pages; the new application creates account and profile in one transaction (unobservable-fix D-06), held by integration tests only. | `web/test/integration/core-database-failures.test.ts: [A2] [QR-10] a failure after the account insert leaves no rows`; `web/test/integration/core-database-failures.test.ts: [A2] [QR-10] a failure after the event insert leaves no rows` |
| S-01.01.08 | 3. Account creation needs the staff permission database (CATBERT) on the same server: the insert looks up the creating staff login there. | none: Not reproduced: the staff part is not built, so the new application has no staff permission database (docs/differences.md note; system-design section 2 reports it not preserved). | nothing |
| S-01.01.10 | 4. Such an account has no applicant profile. | not-e2e: The applicant profile is not visible on any page of the slice; the new application always creates it with the account (D-01, D-04 fixes, one transaction D-06), and no legacy pin reads it. | `web/test/integration/core-accounts.test.ts: [A2] [QR-07] a created account has one create event, a blank profile and is active` |
| S-01.02.01 | 3. The box links "New User?" to account creation and "Forgot Password?" to password reset. The "New User?" link does not carry the return address. | partial: 'New User?' leading to creation without the return address is asserted; 'Forgot Password?' is checked only for presence, since password reset (F-01.05) is not built (system-design section 2). | nothing |
| S-01.02.02 | 2. Without "Remember me next time." the sign-in lasts for the browser session and ends after 120 minutes without activity (inferred: framework sliding expiry). | partial: The browser-session lifetime runs on both; the end after 120 idle minutes is too long to wait for in a parity test (one-side-only D-13, no exceptions entry) and is held only by the integration test. | `web/test/integration/session.test.ts: [A8] [QR-01] session renewed only after half its lifetime and ends 120 idle minutes after the last renewal` |
| S-01.02.03 | 1. With "Remember me next time." ticked, the sign-in survives closing the browser; it is set to expire 120 minutes after sign-in and is renewed by activity like any sign-in (inferred: framework sliding expiry). | partial: Surviving a browser restart runs on both; the 120-minute expiry and renewal by activity are held only by integration tests (one-side-only D-13, too long to wait for). | `web/test/integration/session.test.ts: [A8] [QR-02] remembered sign-in cookie expires 120 minutes after the last renewal`; `web/test/integration/session.test.ts: [A8] [QR-04] sign-in cookie attributes, before and after renewal` |
| S-01.02.04 | 3. If the account database cannot be reached, the same failure message is shown (the error is swallowed). | not-e2e: The VM's database cannot be stopped from the tests, so only the new side can run it (one-side-only D-14, docs/differences.md). | `web/test/integration/sign-in.test.ts: [A25] [QR-10] [S-01.02.04] with the database unreachable, the sign-in page answers within 6 s with the ordinary failure message and signs nobody in`; `web/test/integration/core-database-failures.test.ts: [A25] [QR-10] database refused, pool exhausted, or query hanging: attemptSignIn and createApplicantAccount answer within 6 s and change nothing` |
| S-01.02.05 | 3. Failed attempts are not recorded anywhere. | not-e2e: Records are not visible to the user; the integration tests show failed sign-ins write no database row, while the new application does count them in its limiter (D-08). | `web/test/integration/sign-in.test.ts: [A2] [QR-07] signing in and out writes no event`; `web/test/integration/core-accounts.test.ts: [A2] [QR-07] signing in writes no event` |
| S-01.02.06 | 1. Opening any page under the applicant area while not signed in sends the visitor to the sign-in page with the requested page as return address. | partial: The sign-in page is asserted, but the return address is read only through the hidden Kerberos line (it is an applicant address), not as the requested page; the spec says the return address cannot be compared (DR-13). | `web/test/integration/sign-in.test.ts: [A22] signed out, any applicant path in any case leads to sign-in with path and query kept`; `web/test/integration/request-validation.test.ts: [A17] a signed-out request to an applicant page with markup in its query is sent to sign-in` |
| S-01.02.06 | 2. After signing in from there the visitor lands on that page; the "New User?" link drops the return address, so an account created from there lands on the home page. | partial: Following a return address and New User? dropping it are asserted with the error page as return address; landing on the applicant page itself is not, because applicant pages are not built (system-design section 2). | nothing |
| S-01.02.08 | 3. An account marked inactive still signs in. | not-e2e: No legacy page can deactivate an account, so only the new application can run the test (one-side-only D-16, docs/differences.md). | `web/test/integration/sign-in.test.ts: [A27] [S-01.02.08] an account made inactive in the database still signs in through the sign-in page`; `web/test/integration/core-accounts.test.ts: [A27] an account made inactive in the database still signs in through core` |
| S-01.03.01 | 4. Signing out does not go to the configured log-out page and does not clear the cached-roles cookie. | partial: Not going to the configured log-out page is asserted; that the cached-roles cookie is not cleared is not, since drivers never read cookies by name and the new application has no roles cookie. | nothing |
| S-01.04.01 | 3. "In Progress Applications" leads to sign-in, with that page as return address. (Where "Admin Functions" leads is part of S-09.01.01.) | partial: The sign-in page is asserted, but the return address is read only as 'an applicant address' through the hidden Kerberos line, not as the in-progress page; signing in from there to that page is not tested because it is not built. | `web/test/integration/sign-in.test.ts: [A22] signed out, any applicant path in any case leads to sign-in with path and query kept` |
| S-01.04.03 | 2. "View Positions" opens the public position list. (Where "Admin Functions" and "Committee Review" lead is part of S-09.01.01.) | partial: Only the button's presence is asserted; the public position list is not built (system-design section 2 reports this criterion not preserved). | nothing |
| S-01.04.05 | 1. Every page built on the common frame loads jQuery through Google's loader (www.google.com) and reports the page view to Google Analytics. | none: Not run: every test blocks the outside hosts and the new application loads none of the scripts (D-15, a regression pending Q-03, with no exceptions entry); the integration test listed asserts the opposite of the criterion. | `web/test/integration/page-frame.test.ts: [S-01.04.05] [A10] no page loads a script from another origin, with or without the response's nonce` |
| S-01.04.05 | 2. Pages in the staff area additionally load the UserVoice feedback widget for staff whose details were loaded at CAS sign-in. | none: Not run: the staff area is not built and the new application loads no UserVoice script (D-15, regression pending Q-03). | nothing |
| S-01.04.05 | 3. If the outside hosts are unreachable the pages still render; menus and table features that need jQuery do not work (inferred). | partial: That pages still render without the outside hosts is asserted; that jQuery-dependent menus and table features stop working is not (the test asserts the menu still opens, which is CSS hover on both). | nothing |
| S-01.04.06 | 2. If the signed-in name holds a staff role in the permission database, the staff menu is shown instead. | partial: The new-only test asserts the applicant menu and the staff area not available, but no legacy pin shows the staff menu for a name holding a staff role (established from the code only; question #463), so the pair does not cover this criterion. | nothing |
| S-01.07.02 | 3. Unhandled errors are logged to the error-log database, except "not found" errors, request-validation rejections and cryptographic errors; no error e-mail is sent. | not-e2e: Logging is not seen from the pages (spec comment under S-01.07.02); the integration tests do not cover the cryptographic-error exclusion or that no error e-mail is sent. | `web/test/integration/errors.test.ts: [A11] [QR-09] an unexpected error is logged once with path and time, and the response shows no internals`; `web/test/integration/errors.test.ts: [A11] a request-validation refusal and a 404 are not logged`; `web/test/integration/errors.test.ts: [A35] [A11] an error raised in an Express middleware is logged once with its own path`; `web/test/integration/request-validation.test.ts: [A17] a refused query value or form field on sign-in and creation stores nothing, counts nothing and logs nothing` |

## What the criteria not shown come to

The not-shown criteria fall into five groups. None is a test that failed.

1. **Not visible to a user.** What is stored or recorded: S-01.01.05 criterion 2, S-01.01.07, S-01.01.10 criterion 4, S-01.02.05 criterion 3, S-01.07.02 criterion 3. Integration tests on the new side hold these, by statement number (A2, A3, QR-07, QR-08, QR-09). Exact storage is not expected by the brief.
2. **Legacy cannot be made to show them, or the wait is too long** (`one-side-only` in `docs/differences.md`):
   - the database unreachable (D-14: S-01.01.08 criterion 1, S-01.02.04 criterion 3);
   - a failure while creating the profile, inferred, which legacy cannot be made to show and which the new application avoids by creating account and profile in one transaction (D-06: S-01.01.08 criterion 2);
   - an inactive account (D-16: S-01.02.08 criterion 3);
   - the 120-minute expiry (D-13: S-01.02.02 criterion 2, S-01.02.03 criterion 1).

   The new side's integration tests hold them. These differences have no parity test, so they have no exception entry.
3. **They need parts that are not built:**
   - the applicant pages behind a return address (S-01.01.05 criterion 3, S-01.02.06 criteria 1–2, S-01.04.01 criterion 3);
   - password reset (S-01.02.01 criterion 3);
   - the position list (S-01.04.03 criterion 2);
   - the staff permission database (S-01.01.08 criterion 3);
   - a staff role for an applicant's name (S-01.04.06 criterion 2: the new application has no staff identities, DR-14, and question #463 was agreed).
4. **A difference with no test on either side:** the third-party scripts, D-15 (S-01.04.05 criteria 1–2), listed as a regression above.
5. **Only in part:**
   - the cached-roles cookie, which no driver reads by name (S-01.03.01 criterion 4);
   - that jQuery-dependent features stop working without the outside hosts (S-01.04.05 criterion 3). The pages are shown to render, and the new application's menu works.

## How the table is made

- A subagent that wrote none of the tests mapped each acceptance criterion of the 29 in-scope stories (`requirements/requirements.json`) to the tests that assert it. It read the test bodies and the driver functions they call, and it marked a test that only visits a page as not asserting. Its map was checked by script: every test it names as running on both is untagged, every test under an exception has an entry, and every unit or integration test it names exists.
- The map found S-01.01.02 criterion 5 only partly held. A test was added for it in #472, proven on legacy three times (knowledge base PROOF-02, PROOF-03).
- It also found S-01.01.10 criterion 3 wrong as written. The story was corrected and republished (REV-18, #407).
- The table is generated from the map and the run's JUnit reports by a script kept in the knowledge base with the map (`records/PAR-01`).

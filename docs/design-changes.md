# Design changes after the operator's approval

True at: the commit that last changed this file. The operator approved the design on 2026-12-04 at `86f92c5` (pull request #423). This log has one entry for every change to `docs/system-design.md` or a file in `docs/decisions/` after that approval, written in the same commit as the change. A commit cannot contain its own hash, so an entry's commit list may be completed by a later commit; the design-change check matches entries by the commit's own diff (`docs/system-design.md`, section 8). The one exception is the first revision commit, `ec7ec8d`, which carried no entries; its entries came in the next commit, `b5a6860`, and the check reports it by name.

Each entry gives: the commits that changed it since the approval; the section, statement or record changed; what was approved, quoted in full; where the design now says it, by line; where it is built now, by file and line (found by the reviewer at stage 9.5; until then the entry has no such line); why, and who found it; and the class. **The reviewer, not the author, classes each entry** `same`, `stronger` or `weaker` at stage 9.5, with Astra's class beside it; until then the class reads `pending`.

The log has two parts.

- **Part 1 (DC-01 to DC-50): the separate API, withdrawn.** In his review round of 2026-12-04 the operator asked for "a separate API so that all of the functionality of the app (not just the applicant part) can reuse these apis", and approved the design about twenty minutes later. A separate API service (DR-11, alternative b) was designed in `ec7ec8d`, `b5a6860` and `67f48de`, with `e7d0a5a` regenerating this log. Asked in question #424 whether later parts need the rules over HTTP or only shared, he answered "shared rules are fine." Every change made for the API was then withdrawn. Some edits made in those commits remain: the records' status lines and DSN-02 notes, and the second attack's fixes to text he approved. Part 2 lists each of them with the commits that made it. The record `docs/decisions/DR-11-separate-api.md`, created in `ec7ec8d`, was replaced by `DR-11-shared-rules.md`. Part 1 is kept as the record of what was changed and undone.
- **Part 2 (DC-51 on): what differs from the approved design now.** Each entry compares the current text with `86f92c5` directly: DR-11 as shared rules in one process (alternative a), the findings of the second attack that applied to text the operator approved, and the fixes of the fifth consistency review and the third attack; then, after his approving review of `33df10d` asked to fold his answer to #415 into the design, DR-12 (the page look), A34, A35 and D-25, with A10, A11, A21 and A24 amended and DR-08's lines on legacy's images replaced in part. A commit after `33df10d` is listed in an entry's commits wherever it changed that entry. Entries keep their numbers from one version of this log to the next; a new entry takes the next free number, so part 2's entries after DC-100 are those of the DR-12 round. Besides the design and the records, it covers the rows of `docs/differences.md` and `docs/quality-requirements.md` that changed.

## Part 2: what differs from the approved design now

### DC-51: `docs/system-design.md`, the opening (title, status, how to read it)

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `67f48de`, `7666964`, `a912b43`, `92a16ff`.
- **Now:** `docs/system-design.md` line 1.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules). The status line records the approval and the revision. Then the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): the status line records that review. Then the operator's approval of the revised design at `f7b0398` (review 6198055470, `docs/design-review-log.md`, round 5): the status line says so.
- **Built now:** not code: the document's status line and how-to-read text
- **Reviewer's class:** same. Only the status line changed, recording the approval, the DR-11/DR-12 revisions and the later approval at f7b0398; no rule or test is touched. **Astra's class:** same. The opening dates the approvals and identifies the revisions while retaining the approved scope and reading conventions.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
# System design: applicant accounts slice

True at: requirements as published in this repository's issues (with the changes in `rr-c4-notes` record REV-02), quality requirements `docs/quality-requirements.md`, legacy commit `31ee882`. Status: proposed, for the operator's design review.

This document says how the new application is built: a rewrite in TypeScript (React in front, Node behind, SQL Server) of one slice of the legacy Recruitments application. The slice is **an applicant creating an account, signing in (including a wrong password and "Remember me") and signing out**, with the foundation those need. Read `docs/domain-briefing.md` first; each decision record names the sections that matter to it.

How to read it:

- **Commitments** are marked **[C]**. They protect something for a user or the owner: access, data, secrets, availability, or behaviour a user sees. The operator approves these.
- Everything else is the builder's choice, recorded so that a newcomer can follow it.
- Numbered statements (`A1`, `A2`, …) are the rules the build must keep; each names the test or check that fails if it is broken. They are collected in section 15.
- Decisions that would be costly to reverse have a record each in `docs/decisions/`.
````

</details>

### DC-52: `docs/system-design.md`, section Commitments at a glance

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `67f48de`, `7666964`, `64e2e2b`, `a912b43`, `e771a9f`, `5f671ce`, `aeb83ee`.
- **Now:** `docs/system-design.md` line 14.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): the reuse commitment (A33) added, and the list of changed commitments to approve again. The list made complete and the reuse commitment made exact (REV-11). Third attack: the reuse commitment names what core decides and who reuses it (reviewer C3-09, Astra X3-07, X3-24); D-22 described exactly (Astra X3-20). Then the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): the frame commitment now covers the links, menu and breadcrumb and not legacy's look or images; A34, DR-12, DR-08 and D-25 added to the list to approve again. Then the seventh consistency review (REV-14): A21 added to the list to approve again, and the footer named with the frame. Then the fourth attack (round 4, `docs/design-attack.md`), the reviewer's finding C4-05/C4-06: the two cues not put in words named, pending #425; A11 added to the list. Then the operator's answer on #425 ("accept the assumption"): the two cues stay without words as accepted. Then the ninth consistency review (REV-17): D-05 in the list to approve again. Then the operator's answer to question #419, "No, I missed this is the Decision Record. We should remove the .aspx" (2026-12-04, after his approval of `f7b0398`): legacy's addresses without `.aspx`, the old ones redirecting (A36, DR-13), listed as changed since the approval. Then the operator's answer "yes" on question #2 (one unprefixed legacy account, `fac01`), which DR-05 named as its reason to revisit, applied at stage 9 with the pin of PR #461 and the attack on DR-14's alternatives: DR-14 and D-27 listed as changed at stage 9, not reviewed by the operator. Then the closing reviews' finding #487 (line 22 still said the listed commitments were to be approved again, after the operator had approved them): the paragraph says they were approved again in his approving review of `f7b0398`, which held it word for word.
- **Built now:** web/server/core/accounts/rules.ts:45-52, web/server/core/index.ts:3-18, eslint.config.js:236-316
- **Reviewer's class:** weaker. The reuse commitment (A33) is new protection and the address and look changes carry out the other answers the approved section 14 itself named for #419 and #415, but the list now records D-22 widened from three-byte white space to any character the cookie escapes, so names up to 2,000 UTF-8 bytes that the approved A4 commitment let sign in (e.g. vertical-tab padding above about 333 characters, which legacy accepts up to about 950) are now refused (rules.ts:46-51). Addition at `aeb83ee`, classed **same** by the reviewer: Line 22 now says the paragraph was approved again in the operator's approving review of f7b0398; checked: f7b0398's paragraph (its line 18) is word for word the same list. It records an approval and changes no commitment. **Astra's class:** weaker. Sharing one core adds protection, but the ledger's legacy comparison in docs/differences.md:43 and the boundary test at web/test/integration/create-account.test.ts:294 show that fewer typed names are accepted than A4 promised. Addition at `aeb83ee`: classed **same** by Astra: The edit corrects the approval status of the list already present at f7b0398:docs/system-design.md:18, consistent with the recorded approving review at docs/design-review-log.md:97, without changing a listed commitment.
- **What was done:** The operator approved this text in his approving review of `f7b0398` (2026-12-04 22:59 UTC), where it was listed among the commitments changed since his first approval, so it is the approved design and stays as built.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## Commitments at a glance

These are the statements and decisions the operator approves. Section 15 gives each one with its test.

- **Data:**
  - Passwords and security answers are only ever stored as slow hashes (A1, DR-01).
  - Creating an account is all-or-nothing (A2).
  - An e-mail is never cut short, and it is unique without regard to letter case (A3).
- **Access:**
  - Return addresses lead only within the site (A5).
  - The sign-in cookie is sealed, script-proof and limited to 120 minutes as legacy's is, and signing out ends only that browser (A8, DR-03).
  - Applicant pages ask a signed-out visitor to sign in (A22).
  - An inactive account still signs in, as on legacy, pending Q-01 (A27).
  - Test-only routes are off unless switched on (A12, DR-09).
- **Secrets:** none in the repository, and the session secret has no default (A8, A20).
- **Availability and the floor:**
  - Attempt limits that cannot be bypassed by another way of posting (A9, DR-07), which hold only while the application runs as one process (A13).
  - Security headers everywhere (A10).
  - No link or redirect is built from `Host` (A6).
  - Mail over TLS with the certificate checked (A14, DR-10).
  - `/health` reports the database and the relay (A15).
  - The reference data holds no accounts (A16).
- **Behaviour a user sees:**
  - Legacy's addresses, texts and frame (DR-06, DR-08).
  - Forms that work as legacy's do, with or without script (A21, DR-02).
  - The name shown as typed (A4).
  - Legacy's refusal of markup-like input (A17).
  - Errors that show no internals (A11).
  - Legacy's messages when the database is down (A25).
  - Legacy's field limits, with a password accepted at creation always usable at sign-in (A26), and spaces around a password ignored, as legacy ignores them (A28).
  - Only the fixes DR-05 lists. Every difference, including the three regressions proposed (D-15, third-party scripts; D-20, signed-in pages while the database is down; D-22, a name padded with three-byte white space), is listed in `docs/differences.md`.
  - The acceptance criteria the slice cannot meet because their destination is not built are named in section 2. They are not counted as preserved.
````

</details>

### DC-53: `docs/system-design.md`, section 1. Context and constraints

- **Commits that changed it since the approval:** `ec7ec8d`, `7666964`.
- **Now:** `docs/system-design.md` line 54.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): the request and the answer quoted, apart from the constraints since DR-11 decides on them (REV-11).
- **Built now:** not code: a quotation of the operator's request and his answer to #424 under the constraints
- **Reviewer's class:** same. Adds the operator's request and answer as context and changes no constraint or rule. **Astra's class:** same. The added quotation explains the origin of DR-11 without changing the platform, scope or security floor.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 1. Context and constraints

**What exists.** Legacy is an ASP.NET WebForms application (.NET Framework 4.0, NHibernate, SQL Server) at commit `31ee882` of `schraj/recruitments-legacy`. Applicants create their own account (an e-mail and a password) and sign in on legacy's own sign-in page. Staff sign in through the campus sign-on (CAS). The slice touches only the applicant side: briefing section 1.1, walkthrough 1, steps 1, 4, 7–9 and 26 (the other steps are pages this slice does not build).

**Fixed by the operator.** These are not decisions:

- TypeScript at both ends, React in front, Node behind, SQL Server.
- No organizational standards are given.
- Nothing is deployed. CI runs on GitHub-hosted runners: legacy runs on `windows-2022` through `schraj/recruitments-legacy-env@v2`, and the new application runs on Linux with SQL Server as a service container and the mail catcher started by a workflow step after checkout (section 8).

**First priority.** Within the slice, an applicant can do in the new application what they can do in legacy. The only differences allowed are those of the four kinds in `docs/differences.md`:

- `approved-change`
- `legacy-bug`
- `unobservable-fix`
- `one-side-only`

**The security and operation floor.** It applies to what is built, whatever legacy does: QR-11 to QR-19.

- Attempt limits.
- Mail over TLS with authentication where the relay offers it.
- No unsafe defaults: test routes are off unless switched on, and no link is built from the `Host` header.
- The reference-data script creates no accounts.
- Security headers.
- Health reports unhealthy without the database or the mail relay.

**Economy.**

- Build only what a story, a quality requirement or a statement here asks for.
- Use the conventional choice unless this document says why not.
- Solve the same problem the same way everywhere.
- Never hand-write what a maintained library named here does.

**Defects rule.** Fix a legacy defect only if it loses, corrupts or exposes data, or blocks the user from finishing. Keep every other observable behaviour, including behaviour that looks wrong (DR-05).
````

</details>

### DC-54: `docs/system-design.md`, section 3. Decisions

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `64e2e2b`, `a912b43`, `92a16ff`, `e771a9f`, `3db0176`, `5f671ce`, `e3ffbe6`.
- **Now:** `docs/system-design.md` line 118.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): DR-11 added and the ranks below it moved; a table of what DR-11 changes in approved text (DR-02's summary, A9, the test route of section 6), so that the approved decisions and summaries stay as they are. Third attack: DR-11's cost stated as one path-resolving lint rule (reviewer C3-16). Then the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): DR-12 added at rank 12, and a row for DR-08's summary lines that DR-12 replaces, so that DR-08's decision and summary stay as approved. Then the seventh consistency review (REV-14): DR-12 rated M on how unsure, since #425 bears on it; DR-11's row says the operator reviewed it at `33df10d` and has not yet approved it; the three DR-08 lines named the same way everywhere. Then the fourth attack (round 4, `docs/design-attack.md`), the reviewer's finding C4-14: DR-08's row says its look is DR-12's; DR-12's row says five rules. Then the eighth consistency review (REV-16): DR-12's row names both cues of #425. Then the operator's answer on #425 ("accept the assumption"): DR-12 rated L on how unsure. Then the ninth consistency review (REV-17): DR-12's row cites both spikes. Then the operator's approval of the revised design at `f7b0398` (review 6198055470, `docs/design-review-log.md`, round 5): the DR-11 and DR-12 rows say they are approved. Then the operator's answer to question #419, "No, I missed this is the Decision Record. We should remove the .aspx" (2026-12-04, after his approval of `f7b0398`): rank 4 is DR-13, which replaces DR-06. Then the stage 9.6 economy review by the reviewer (`docs/design-audit.md`): E-76, the DR-02 row named `reloadDocument`; the forms are plain `<form method="post">`, the same full-page post. Then the operator's answer "yes" on question #2 (one unprefixed legacy account, `fac01`), which DR-05 named as its reason to revisit, applied at stage 9 with the pin of PR #461 and the attack on DR-14's alternatives: DR-14 ranked 13, and the table of changes to approved text gains DR-05's line. Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: the table's DR-13 row names DR-06 without a link to the removed file.
- **Built now:** web/server/core/index.ts:3-18, web/app/routes/login.tsx:93, web/app/routes/create-user.tsx:98, web/server/legacy-addresses.ts:1-26, e2e/specs/accounts.spec.ts:1808-1821
- **Reviewer's class:** weaker. The table's rank 4 now replaces DR-06 [C] (legacy's addresses) with DR-13, and a form posted to an old address now gets 404 (legacy-addresses.ts:21, test :69), which DR-06 protected at 86f92c5; that is a loss against 86f92c5 and is classed here and in DC-114 (DC-88 deferred it). The mismatch point is true but is not a loss of protection (see DC-70) and was approved at f7b0398, whose A9 says "a mismatch is never counted". The address change was asked by the operator after f7b0398: DC entry line: "Then the operator's answer to question #419, \"No, I missed this is the Decision Record. We should remove the .aspx\" (2026-12-04, after his approval of `f7b0398`)"; DR-13 itself still reads 'not reviewed by the operator'. (Settled after Astra's class; it was stronger. Check on a broken rule: Ran web/test/integration/create-account.test.ts -t "confirmation mismatch" (passes: a mismatch takes no point) and legacy-addresses.test.ts (passes, including POST /login.aspx -> 404 at :69). No break needed for the form: <form method="post"> (login.tsx:93, create-user.tsx:98) is the same native post as reloadDocument, which Astra also grants.) Addition at `e3ffbe6`, classed **same** by the reviewer: Section 3's table row 4 no longer links DR-06 (removed as superseded) and says where its line stays; DR-13's link, decision text and [C] mark are unchanged, and A5 and A36, which hold what a user sees of addresses and return addresses, keep their tests (no file under web/ changed). **Astra's class:** weaker. A native POST form is equivalent to `reloadDocument` for full-page submission, but web/app/routes/create-user.tsx:75 exempts a complete mismatched confirmation from the approved attempt count and the old sign-in POST now returns 404. Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).
- **What was done:** Follows the operator's answer to #419 ("We should remove the .aspx"): DR-13 and D-26 tell him a form posted to an old `.aspx` address gets the not-found page; DR-13 carries the status "not reviewed by the operator".

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 3. Decisions

Ranked by cost of reversal first and by how unsure the choice was second. Cost: **H** means data or many files would have to change; **M**, several modules and their tests; **L**, one module. Unsure: **H** means an open question could reverse it; **M**, a question bears on part of it; **L**, settled by a spike or the brief. Each record holds the decision, a summary, the briefing sections to read first, and as appendices the alternatives (each written separately) and the attack on them.

| Rank | Record | Decision | Cost | Unsure | Commitment |
|---|---|---|---|---|---|
| 1 | [DR-01](decisions/DR-01-account-store.md) | Own account, event and profile tables. E-mail trimmed, case kept, `nvarchar(128)`, unique without regard to case. argon2id hashes for the password and the security answer. One transaction per creation. | H: stored hashes cannot be re-derived | M: Q-36 (how answers compare) | [C] |
| 2 | [DR-02](decisions/DR-02-application-shape.md) | Express 5 serving React Router 8 in framework mode: pages rendered on the server and hydrated in the browser; every form a full-page post (`reloadDocument`) to a server action that checks the input again. | H: every page and form | M: #418 (what "React in front" means) | [C] (forms work as legacy's do) |
| 3 | [DR-05](decisions/DR-05-legacy-defects.md) | Which legacy defects the defects rule covers, and how each is classed: B-02, B-03, B-06, B-81, B-82 and B-83 fixed as `legacy-bug`; B-05 and B-18 as `unobservable-fix`; every other observable behaviour kept. The rule itself is the brief's, not a choice. | M: specs, differences and code per defect | M: each judgment is the reviewer's to confirm | [C] |
| 4 | [DR-06](decisions/DR-06-addresses.md) | Legacy's paths and `ReturnUrl`. One server-side return-address check. Every redirect is relative. | M: routes, links and specs | M: #419 | [C] |
| 5 | [DR-03](decisions/DR-03-sign-in-session.md) | Sealed cookie (`iron-session`), with no server store. 120 minutes, renewed only after 60, never on sign-out. "Remember me" gives a persistent cookie. | M: one module and the session tests | L: no question bears on it; the spike showed the library works | [C] |
| 6 | [DR-04](decisions/DR-04-data-access.md) | Kysely on `tedious`. TypeScript migrations run by `kysely-ctl`. Time comes from an injected clock. | M: the data layer | L: spike SPK-02 | — |
| 7 | [DR-07](decisions/DR-07-attempt-limits.md) | `rate-limiter-flexible`, in memory, with one process. Count before the password check; keys per account and client, per account, and per client. | L: one module | M: #417 (one process) | [C] |
| 8 | [DR-08](decisions/DR-08-page-frame.md) | Legacy's frame. Unbuilt links lead to one "not available" page (404). `/Applicant/…` is guarded. | L: the site map | M: #420 | [C] (the frame a user sees) |
| 9 | [DR-09](decisions/DR-09-test-setup.md) | Test-only routes `/__test/…` behind `TEST_ROUTES_ENABLED` (off by default). Counters are cleared before every test; the suite runs with one worker. | L: two routes and the driver's setup actions | L: the brief names the means | [C] (off by default) |
| 10 | [DR-10](decisions/DR-10-mail-and-health.md) | Nodemailer with TLS required, the certificate checked and `forceAuth`. `/health` checks the database and the relay. The application starts while they are down. | L: one module | L: spike SPK-02 | [C] |
````

</details>

### DC-55: `docs/system-design.md`, section 4. Parts and boundaries

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `67f48de`, `7666964`, `64e2e2b`, `a912b43`, `e771a9f`, `a4270ef`, `88eb2e9`, `413c5f7`, `03830e3`, `3db0176`, `b092c04`, `86a4242`, `0ad6dd2`, `95ea45c`, `f2909f5`, `5e701b6`, `03e318d`.
- **Now:** `docs/system-design.md` line 149.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): the rules move into `web/server/core/` behind one entry; actions map core's reason codes to legacy's texts. Attack on DR-11-a: a directory, not a workspace package, and no limiter-skip flag. The fifth consistency review (REV-11): `/health` reaches the database through `core`'s `checkDatabase`; `openCore` builds the database handle and limiter; `core/testing.ts` also holds `resetLimits`; the logger is passed in; the form checks are named as staying with each form. Third attack: one core instance in the load context and the test routes (Astra X3-03); an opaque handle (reviewer C3-05); input checked by core itself (Astra X3-07); the clock outside core (reviewer C3-06, Astra X3-10); ClientAddress (reviewer C3-07, Astra X3-04); messages by operation (reviewer C3-08, Astra X3-08); duplicate only before the insert (Astra X3-09); the Kerberos post first (Astra X3-06); the tests' database harness (Astra X3-12). Then the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): `app/behaviour.css` and Simple.css as the only stylesheets, no image in `public/`, and Express-level errors handed to React Router's root (spike `spike/dr-12-look`, amendment 4). Then the seventh consistency review (REV-14): `server/express-errors.ts`, and a direct request to `/__express-error/…` gets the not-found page. Then the fourth attack (round 4, `docs/design-attack.md`), the reviewer's findings C4-02, C4-03 and C4-11: `express-errors.ts` is the only Express error handler, logs first with the request's own path, cannot loop, hands off as a GET; `express.static` keeps its default `fallthrough`; who logs what. Then the eighth consistency review (REV-16): the tree in order, with `THIRD-PARTY-NOTICES.md` and `e2e/controls/`; a response whose headers are sent is ended, not answered. Then the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-04, X4-05, X4-13, X4-19, X4-20 and X4-22: `redirect: false`; the hand-off's guard before the log, a terminal callback and promise catch, a destroyed connection after headers; scripts left out by the mark; the development-mode stylesheet; `e2e-controls/`. Then the operator's answer to question #419, "No, I missed this is the Decision Record. We should remove the .aspx" (2026-12-04, after his approval of `f7b0398`): `server/legacy-addresses.ts`, the redirect from legacy's `.aspx` addresses. Then the WI-4 implementer, building sign-in and the home page: `public/script-links.js` is listed beside `form-checks.js`; it is the script listener for the postback links and home buttons that section 6 already describes, a classic script with no inline handler (A10). Then the WI-4 implementer's diagnosis of the A1 test failing on the CI runner (PR #450, run 47484315097: a page took 3.35 s under 40 parallel sign-ins): `express.static` checks the file system for every request, in libuv's thread pool, behind the queued argon2 hashes: the static middleware sees only paths whose last segment has a file extension, so a page never waits behind hashing. Then the WI-7 contract drafter's open points (D0, D2, D3, D5), decided by the coordinator, and the WI-7 implementer's build: `server/timing.ts` holds the mail and health timings, since the health and mail modules may not import `core/db/`. Then the WI-6 contract drafter and implementer: the applicant-area guard (A22) is the guard legacy's order puts first; "Unknown Error" was only implied by sections 6 and 7 together; legacy's request-size result was observed on legacy (three proof runs) before the code: "Session Expiration" on the creation page, the framework's detail on the sign-in page; the tours now also visit the error pages and declare 500: `validation/` also holds legacy's request-size limit. Then the stage 9.6 economy review by the reviewer (`docs/design-audit.md`): E-74, files and folders missing from the layout (`ci/`, `eslint-rules/`, app and core files), and the files the economy fixes added (`query-value.ts`, `components/form-fields.tsx`, the tests' log sink); E-03, the static files' cache; A10's `listen`. Then the stage 9 part review: `scripts/trace.ts`, which writes the trace (#457); the drivers' shared base `browser-driver.ts` and `targets.ts` (#461, the economy review's duplicated driver code); and the CSP nonce and mail-reader controls, which the layout did not name. Then the restored check of DC-61 on the CI runner (run 47541765048): `/health` took 3.2 s under 40 parallel sign-ins, because its check of the mail relay looks the host up through libuv's pool, behind every queued hash; fixed in #466: `secrets.ts` runs at most two hashes at once. Then the reviewer's re-check of the stage 9 fixes (`docs/design-audit.md`), finding N1: creation hashed inside its database operation, so a wait in the hashes' queue counted against A25's deadline and could end as "the database could not be reached"; it now hashes first. Then the operator's decision on rr-c4-app#475 (a red `main` between a spec change and the next scheduled run is not accepted; the schedule proved late and absent, #447): `ci/plan.sh` in the file layout. Then the closing reviews' findings #482 (a feature broken with its tests deleted or skipped left the pipeline green) and #495 (continue-on-error and `|| true` in the workflow passed every check): `ci/tests-ran.ts` in the file layout. Then the closing reviews' findings #481 (gates run and approved by their author; approval is free text) and #483 (an exception 'approved by the reviewer' can be written and approved by its author, shown by running with an invented link): `ci/fetch-approvals.py` in the file layout. Then the handover (stage 14), which removes the process files from `main`: the evidence gate was a record of the work items' contracts and evidence (the run brief: "a record, not a control"), and goes with them: `ci/work-items.sh` leaves the file layout.
- **Built now:** web/server/core/index.ts:3-18, web/server/core/open.ts:26-29, web/server/express-errors.ts:47-56, web/server/client-address.ts:14-16, web/server/index.ts:115-139, eslint.config.js:251-316, web/server/core/accounts/secrets.ts:16-17,27-34, web/server/core/accounts/create.ts:32-50, web/test/unit/creation-hashing.test.ts:24-51
- **Reviewer's class:** same. The approved boundaries (only db talks to the database, only session.ts touches the cookie, only transport.ts builds mail, errors logged once) still hold and the earlier additions remain; #468's line is built as written, the password and answer are hashed before deps.database.operation starts (create.ts:32-39) and a unit test that passes here holds that order (creation-hashing.test.ts:24-51), which removes a false 'database could not be reached' under hash load and takes nothing from any boundary; class unchanged. Addition at `95ea45c`, classed **same** by the reviewer: The addition only lists ci/plan.sh among the pipeline's scripts in section 4's file layout (system-design.md:224). The choice it describes moved out of ci.yml's plan step unchanged in kind, and nothing a commitment protects is touched. Addition at `f2909f5`, classed **same** by the reviewer: The addition only lists ci/tests-ran.ts among the pipeline's scripts in section 4's file layout; no boundary or commitment changes. Addition at `5e701b6`, classed **same** by the reviewer: Section 4's file layout gains ci/fetch-approvals.py among the pipeline scripts; no boundary or commitment changes. Addition at `03e318d`, classed **same** by the reviewer: Section 4's file layout drops ci/work-items.sh and the vendored evidence gate; no boundary or commitment changes. .agentic now holds only parity.py (VERSION hash recomputed: 15430ee95700, matches). **Astra's class:** stronger. The server shares one core behind checked import boundaries, and web/test/unit/creation-hashing.test.ts:24 additionally keeps password and answer hashing outside the database deadline. Addition at `95ea45c`: classed **same** by Astra: The section 4 edit lists the script that the workflow invokes to choose legacy work, leaving the approved application boundaries intact (ci/plan.sh:17). Addition at `f2909f5`: classed **same** by Astra: The section 4 file layout gains the name of the test-report checker invoked by CI, while the approved application boundaries keep the same responsibilities. Addition at `5e701b6`: classed **same** by Astra: Section 4 adds the approval-fetching script to the pipeline inventory, with its GitHub lookup implemented at ci/fetch-approvals.py:32 and no change to an application boundary. Addition at `03e318d`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).
- **What was done:** Standing class: **same** (Astra classed the fix-round addition DC-55 same; the weaker stands). 

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 4. Parts and boundaries

One Node process (A13) serves everything. There is one npm workspace for the application, `web/`, and one for the parity suite, `e2e/`.

```mermaid
flowchart LR
  B[Browser] -->|HTTP| X[Express: headers, static files, /health, /__test when enabled]
  X --> RR[React Router request handler]
  RR --> R[Route modules: pages, loaders, actions]
  R --> D[Domain: accounts, auth/session, limits, validation]
  D --> DB[(SQL Server via Kysely)]
  X --> H[health] --> DB
  H --> M[mail/transport] --> SMTP[(Mail relay)]
```

```
web/
  app/                    React Router: root.tsx (frame), routes/*.tsx (pages and their actions), components/, site-map.ts,
                          context.ts (the load-context keys), entry.server.tsx (passes the nonce to the renderer)
  public/form-checks.js   the browser-side form checks: a classic script, not part of React (A21)
  server/
    index.ts              starts Express (headers, static, health, test routes) and mounts app.ts
    app.ts                the server bundle's entry: React Router's request handler and getLoadContext
    config.ts             reads and validates every setting once
    errors.ts             classes a thrown error before anything logs it (A11)
    clock.ts, logger.ts
    accounts/             createAccount, verifySignIn, normaliseEmail, the password and field rules
    auth/session.ts       signIn, signOut, currentUser: the only user of iron-session (A7)
    limits/               attempt limiter (rate-limiter-flexible); policy.ts holds the numbers (A9)
    validation/           legacy's request-validation rule (A17)
    mail/transport.ts     the only place a Nodemailer transport is built (A14)
    health/               /health (A15)
    testing/routes.ts     /__test/* (mounted only when enabled, A12)
    db/                   Kysely instance, table types, repositories, migrations/, schema.expected.json, seed.ts (A18, A23, A25)
  test/unit/, test/integration/
scripts/                  setup-local, dev-certs.sh, merge-check.sh, and the repository checks of section 8
e2e/                      parity suite: specs/accounts.spec.ts, drivers/{driver,legacy,new}.ts, fixtures.ts, lint/, parity-exceptions.yaml
```

**Boundaries.**

- **Route modules** handle HTTP and pages. Each action reads the form, calls one domain function and returns the result or a redirect. Actions hold no rules of their own. Route modules import domain modules only, never `server/db/` (A23).
- **Domain modules** hold the rules: lengths, password rules, the trim, the limits and the session. They are plain TypeScript with no React, and they take the clock and the database as parameters, so unit tests can call them directly.
- **Only `server/db/`** talks to the database (A23).
- **Only `auth/session.ts`** touches the sign-in cookie (A7).
- **Only `mail/transport.ts`** builds a mail connection (A14).
- **Server-only code stays out of the browser bundle.** Route modules import `server/` only from their loaders and actions, which React Router's build removes from the browser bundle.
- **The nonce, the client address and the signed-in user** reach route modules through React Router's load context, set by the Express handler.

**Errors.** A domain function returns a result for the outcomes a user can see: refused, with the message, or succeeded. It throws only on the unexpected. Two outcomes are expected even though they come from the database: a database that cannot be reached at sign-in or creation, and any failure of the creation transaction. Both give legacy's ordinary message (A25).

Errors that are thrown are classed once, in one function (`server/errors.ts`), before anything is logged:

- a request-validation refusal (A17) and a not-found are **not logged**, as legacy's error log filters them (S-01.07.02 crit. 3);
- everything else is **logged once**, by Express's last error handler, which React Router's `handleError` hands it to; the error boundary only renders.

No error e-mail is sent (S-01.07.02 crit. 3). Log lines go to standard output through `pino`; where they are kept is the host's concern, since nothing is deployed (QR-09).
````

</details>

### DC-56: `docs/system-design.md`, section 5. Data model

- **Commits that changed it since the approval:** `ec7ec8d`, `7666964`.
- **Now:** `docs/system-design.md` line 265.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): the migrations folder moves into `core/db/`.
- **Built now:** web/server/core/db/migrations/20261205000001_accounts.ts, scripts/checks/migrations-append-only.ts:4
- **Reviewer's class:** same. Only the migrations folder moved into core/db/, and the append-only check follows it (migrations-append-only.ts:4); the tables and their rules are unchanged. **Astra's class:** same. The migration's location changed while its three tables, keys, field widths and case-insensitive uniqueness remain enforced by the SQL beginning at web/server/core/db/migrations/20261205000001_accounts.ts:5.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 5. Data model

Three tables, owned by the new application. Legacy's tables are not copied (DR-01), and no legacy data is migrated (out of scope).

```mermaid
erDiagram
    accounts ||--o{ account_events : "has"
    accounts ||--|| profiles : "has one"
    accounts {
        int id PK
        nvarchar_128 email "trimmed, case kept, UNIQUE, collation SQL_Latin1_General_CP1_CI_AS"
        varchar_255 password_hash "argon2id PHC string"
        nvarchar_255 security_question "trimmed"
        varchar_255 security_answer_hash "argon2id of the normalised answer (Q-36)"
        bit is_active "1 at creation; not read at sign-in (S-01.02.08)"
        datetime2 created_at "from the injected clock, UTC"
    }
    account_events {
        int id PK
        int account_id FK
        varchar_16 kind "CHECK (kind IN ('create'))"
        datetime2 at "UTC"
    }
    profiles {
        int id PK
        int account_id FK "UNIQUE"
        nvarchar_50 first_name "NOT NULL, '' when blank"
        nvarchar_50 last_name "NOT NULL, ''"
        nvarchar_100 address1 "NOT NULL, ''"
        nvarchar_50 city "NOT NULL, ''"
        nvarchar_50 state "NOT NULL, ''"
    }
```

- **The e-mail** is trimmed, and its letter case is kept. It is unique by a unique constraint on a case-insensitive column collation; the collation is set in a raw-SQL migration (DR-04). Its length is at most 128, counted in UTF-16 units. That limit is checked in code before any query (A3), and the database refuses anything longer with error 2628, never truncating.
- **The profile's columns** follow legacy's `Profiles` shape for the fields the slice creates (legacy `CreateScheema.sql:298-317`; lengths as legacy declares them). The other legacy profile fields (phone, address 2, zip, country, …) are added by the feature that first uses them, not now (economy).
- **Account events** record creation only (QR-07). Sign-in and sign-out record nothing, as in legacy (S-01.01.07, criterion 4).
- **Attempt counters** are not in the database (DR-07).
- **Sessions** are not in the database (DR-03).
- **Reference data**: the slice needs none. The reference-data script `db:seed` exists because the pipeline runs it. It inserts nothing and creates no account (A16, QR-17).
- **Migrations** live in ``web/server/db/migrations/``. An applied migration is never edited (A18).
````

</details>

### DC-57: `docs/system-design.md`, section 6. Interfaces

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `64e2e2b`, `a912b43`, `e771a9f`, `413c5f7`, `b520940`, `03830e3`, `e2a4d73`, `aeb83ee`.
- **Now:** `docs/system-design.md` line 307.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): the test route creates accounts through `core`'s `insertAccount`; DR-09's decision and summary stand. Third attack: the test routes use the same core instance as the pages (Astra X3-03). Then the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): the home images become text buttons with the same names; the header's texts, the arrow and "ERROR" in text; `/favicon.ico` answers 204 (spike amendment 3); question #425 on the menu. Then the seventh consistency review (REV-14): `/favicon.ico` and `/__express-error/:status` in the routes table; the push-down and `aria-haspopup` without `aria-expanded`. Then the fourth attack (round 4, `docs/design-attack.md`), the reviewer's findings C4-02, C4-08 and C4-17: the error route for every method and spelling; the menu covers the page as on legacy; the error page's header shows "Recruitments" only. Then the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-02, X4-06 and X4-09: the home page's POST row; the last-resort plain text with the error page's sentences; "View all available positions here." inside the first button. Then the ninth consistency review (REV-17): #425 called answered; the last resort only for a failed hand-off. Then the operator's answer to question #419, "No, I missed this is the Decision Record. We should remove the .aspx" (2026-12-04, after his approval of `f7b0398`): every address without `.aspx`, `/` for `/Default.aspx`, and the 301 from any `.aspx` path. Then the WI-7 contract drafter's open points (D0, D2, D3, D5), decided by the coordinator, and the WI-7 implementer's build: `/health`'s 503 body was unspecified (DR-10's appendix said "ok", section 6 "healthy"); it is now JSON naming the failing dependencies, both answers `no-store`. `MAIL_TLS_CA_FILE` is read once at start, and an unreadable file stops the start. Then the WI-3 contract drafter and implementer: the spec lint requires a story id in each parity title, and the tours visit 404 pages, so they declare that status (section 9); a browser cancels script preloads on navigation; and `nosniff` refuses an HTML answer to a stylesheet request before any status is reported: the not-available page answers a POST with the same page, as the paragraph below the table already required; the footer's version date is UTC. Then the WI-6 contract drafter and implementer: the applicant-area guard (A22) is the guard legacy's order puts first; "Unknown Error" was only implied by sections 6 and 7 together; legacy's request-size result was observed on legacy (three proof runs) before the code: "Session Expiration" on the creation page, the framework's detail on the sign-in page; the tours now also visit the error pages and declare 500: `/Error` answers 200, and a POST there 405 drawn as the error page. Then the stage 9.6 economy review by the reviewer (`docs/design-audit.md`): E-80, the settings the tests and local services read, listed under the table. Then the closing reviews' findings #479 (a quadratic trim froze the application), #480 (no way to serve HTTPS: behind a proxy every client shared one attempt budget), #484 (a Host-rewriting or TLS proxy's form posts refused), #492 (limits keyed on the socket address), #493 (a console call could print typed values), #494 (sign-out by other methods untested) and #496 (defaults and headers pinned by no test): `TRUSTED_PROXY_ADDRESSES` (empty by default; IP addresses only) names the proxies whose `X-Forwarded-For` names the client; `PUBLIC_BASE_URL`'s host is React Router's allowed action origin; `/logout` answers 404 to every method but POST.
- **Built now:** web/server/legacy-addresses.ts:1-26, web/app/site-map.ts:6-8, web/app/routes/home.tsx:22, web/server/index.ts:110-139, web/server/health/index.ts:54, web/server/testing/routes.ts:5-6
- **Reviewer's class:** weaker. Approved section 6 at 86f92c5 listed `/login.aspx` and `/Login/CreateUser.aspx` as POST interfaces; now only GET and HEAD of a .aspx path are redirected (legacy-addresses.ts:21) and a POST there gets the not-found page, so an approved interface is gone. The rest of the entry (the health JSON, favicon, error route) adds and the test route still creates below the limiter. The change is the operator's own answer: DC entry line: "Then the operator's answer to question #419, \"No, I missed this is the Decision Record. We should remove the .aspx\" (2026-12-04, after his approval of `f7b0398`)". (Settled after Astra's class; it was stronger. Check on a broken rule: Ran web/test/integration/legacy-addresses.test.ts: passes, and :69 asserts POST /login.aspx -> 404. No break needed: Astra's claim is what the test asserts.) Addition at `aeb83ee`, classed **stronger** by the reviewer: Section 6 adds: /logout answers 404 to every method but POST and signs nobody out (logout.tsx action; integration '[S-01.03.01] only a post to /logout signs out: GET and every other method answer 404 and keep the sign-in', which went red when the method check was removed); PUBLIC_BASE_URL's host as React Router's allowed action origin (config, never the Host header, A6); TRUSTED_PROXY_ADDRESSES, empty by default so the approved behaviour is unchanged, IP addresses only (unit '[A9] TRUSTED_PROXY_ADDRESSES is empty unless set, and accepts only IP addresses'). Nothing approved at 86f92c5 is lost. **Astra's class:** weaker. The #419 change preserves old bookmarks and the new health response identifies failures, but web/test/integration/legacy-addresses.test.ts:69 requires a 404 for the exact sign-in POST interface approved in section 6. Addition at `aeb83ee`: classed **stronger** by Astra: The interface adds IP-validated proxy configuration and public-origin support, and tests verify that GET, PUT, PATCH, and DELETE preserve the session with 404 while POST signs out, though the method test does not exercise HEAD or OPTIONS (web/server/config.ts:106, web/server/app.ts:59, web/test/integration/session.test.ts:328).
- **What was done:** As DC-54: the operator's answer to #419, DR-13 and D-26.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 6. Interfaces

**Pages and form posts.** All are at legacy's addresses (DR-06). Path matching ignores letter case.

| Address | GET | POST | Story |
|---|---|---|---|
| `/` and `/Default.aspx` | home page | — | S-01.04.03 |
| `/login.aspx?ReturnUrl=…` | sign-in form, also for someone signed in | sign in: success → 302 to the return path or `/Default.aspx`; failure → the form again (200) with the message; over the attempt limit → the form again with the limit message (429). The Kerberos link posts here as `kerberos=1` when the visitor is signed in, and the form comes back unchanged (S-09.01.01 crit. 4). | S-01.02.* |
| `/Login/CreateUser.aspx?ReturnURL=…` | creation form | create: success → signed in (not remembered, replacing any current sign-in), 302 to the return path or `/Default.aspx`; refusal → the form again (200) with the message; over the attempt limit → the form again with the limit message (429) | S-01.01.* |
| `/logout` | — (404) | sign out: the cookie is cleared, never renewed, then 302 to `/Default.aspx`. Posted by the "Logout" menu link's script. | S-01.03.01 |
| `/Error.aspx?reason=…` | the error page: "An Error Has Occured Of Type: …" with the type from its own table of reasons (S-01.07.01 crit. 2, "Unknown Error" otherwise), the help text and "Go to the Homepage"; no menu or breadcrumb; open to anyone | — | S-01.07.01 |
| `/Applicant/…` (any, any letter case) | not signed in, existing or not: 302 to `/login.aspx?ReturnUrl=<path and query>`; signed in: the "not available" page for a site-map page, the not-found page otherwise | — | S-01.02.06, S-01.03.01 |
| every link to an unbuilt feature (see the site map) | "Not available in this version", status 404, with a title of its own | — | DR-08 |
| any other path | not-found page, status 404 | — | S-01.07.* |
| `/health` | 200 `{"status":"healthy"}`, or 503 with the failing dependency named | — | QR-11 |
| `/__test/…` | only when `TEST_ROUTES_ENABLED=true`; otherwise the same as an unknown path, for every method | — | DR-09, QR-15 |

An unexpected error on any page gives the same page as `/Error.aspx` with no reason ("Unknown Error"), with status 500 at the address that failed (A11). Legacy shows the framework's error detail instead (B-06, D-05).

**The menu and the home page.** "Sign In (Existing Users)", "Create Account (New Applicants)" and "Logout" are legacy postback links: one component, `ScriptLink`, renders each as a link whose click is handled by a script listener (no inline handler, so the CSP holds). Without script they do nothing, as on legacy. The three home-page images are legacy image buttons with a cross-page post (`Default.aspx:7,10,13`): without script they post the home page back to itself, which shows it again; with script they post to their destination. The new home page does the same: each image is a submit button in a form posting to `/Default.aspx` (a POST there shows the home page), and the same script listener sends the post to the destination instead. Every destination of these images answers a POST as it answers a GET. Every other menu item is a plain link, as on legacy. (C-22, X-16; the behaviour of each control with script on and off is pinned in the parity specs.)

**Messages and labels** are legacy's exact texts, taken from the stories. For example:

- "Your login attempt was not successful. Please try again."
- "Your account was not created. Please try again."
- "User Name/Email:" and "Remember me next time."

The one new text is the attempt-limit refusal, "Too many attempts. Please try again later." (DR-07, an `approved-change`).

**Test-only routes** (DR-09). Each is a POST taking JSON:

- `/__test/accounts` with `{ email, password, question, answer }` creates an account through the same domain function the page uses, bypassing the attempt limits.
- `/__test/limits/reset` clears every counter.

Specs use these routes only through the driver's `given…` setup actions, never to read results. A `given…` action returns nothing a spec can assert on; if the route refuses, it throws an error whose message starts with `setup:`, so a failed setup is never mistaken for a result.

**Configuration** (environment variables, read and validated once at start-up by ``web/server/config.ts``; a missing required value stops the start with a message naming it):

| Setting | Default | Notes |
|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | required (port 1433) | `DB_TRUST_SERVER_CERT` defaults to `false` |
| `SESSION_SECRET` | required, at least 32 characters | no default; the placeholder in `.env.example` is refused at start (A8, A20). Changing it signs everyone out (DR-03). |
| `MAIL_HOST`, `MAIL_PORT` | required (port 587) | |
| `MAIL_USER`, `MAIL_PASSWORD` | unset | both or neither, or the start is refused; when set, authentication is forced (A14) |
| `MAIL_REQUIRE_TLS` | `true` | `false` only for a relay without TLS, and refused at start when credentials are set (A14) |
| `MAIL_TLS_CA_FILE` | unset | a CA to trust for the relay's certificate |
| `TEST_ROUTES_ENABLED` | `false` | A12 |
| `PORT` | 3000 | |
| `CONTACT_EMAIL` | required | the footer's "Questions or Comments?" mail link (S-01.04.04). The footer's version, `2.<year>.<month>.<day>`, is the build date, written by the build. |
| `PUBLIC_BASE_URL` | `http://localhost:3000` | the application's own origin. A5 uses it to recognise an absolute return address to this site, which legacy follows (OBS-11); future mail links will come from it (QR-16). Never taken from a request. |
````

</details>

### DC-58: `docs/system-design.md`, section 7. Security

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `67f48de`, `7666964`, `a912b43`, `a4270ef`, `7a029e7`, `03830e3`, `aeb83ee`.
- **Now:** `docs/system-design.md` line 364.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): the attempt limits are applied inside `core` (fifth consistency review, REV-11). the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-21, through the ninth consistency review (REV-17): a path segment holding "@" is masked in the log. Then the WI-4 implementer, building sign-in and the home page: under helmet's default `Referrer-Policy: no-referrer`, Chromium sends `Origin: null` with the application's own form posts, which the cross-site check of A8 refuses, so no sign-in worked; the policy is `same-origin`, which still sends no referrer to another site. Then the WI-5 implementer, after CI run 47492353480 failed: a request with `Host: [fe80::…%eth0]:port` got a 500, because React Router's Express adapter builds `request.url` from `Host` and `new URL()` throws on a zone index: such a request is answered 400 before any page code runs, by `server/host-header.ts`, which recognises the adapter's failure without reading the header (A6's lint rule holds). Then the WI-6 contract drafter and implementer: the applicant-area guard (A22) is the guard legacy's order puts first; "Unknown Error" was only implied by sections 6 and 7 together; legacy's request-size result was observed on legacy (three proof runs) before the code: "Session Expiration" on the creation page, the framework's detail on the sign-in page; the tours now also visit the error pages and declare 500: the markup row names the applicant-area guard and "Unknown Error". Then the closing reviews' findings #479 (a quadratic trim froze the application), #480 (no way to serve HTTPS: behind a proxy every client shared one attempt budget), #484 (a Host-rewriting or TLS proxy's form posts refused), #492 (limits keyed on the socket address), #493 (a console call could print typed values), #494 (sign-out by other methods untested) and #496 (defaults and headers pinned by no test): the cross-site row allows a post from `PUBLIC_BASE_URL`'s origin behind a proxy and refuses its host under another scheme in the page handler; `Origin: null` is already refused by React Router, so the unresolved extension is removed.
- **Built now:** web/server/index.ts:46-48, web/server/host-header.ts:11-20, web/server/errors.ts:11-16
- **Reviewer's class:** stronger. True that same-origin sends the referring URL to the application itself, but nothing in web/server or web/app reads or logs a Referer (only index.ts:48 names it; the log keeps method, path and class, errors.ts), and no other site gets one, so nothing a commitment protected leaks; A10's committed values (CSP, X-Frame-Options, nosniff) are unchanged. The bite shows the approved default and A8's refusal of Origin null cannot both hold. The change (a4270ef) came after f7b0398 and the operator has not approved it. (Settled after Astra's class; it was stronger. Check on a broken rule: Set helmet's referrerPolicy back to its default "no-referrer" (web/server/index.ts:48), rebuilt, started the clone's app on port 3000 against my own database rr-c4-settle-e2e, ran e2e --project new -g "without remember-me the sign-in lasts": FAILED (not signed in, accounts.spec.ts:991), i.e. the approved policy breaks every sign-in under A8. Reverted, app stopped by its recorded pid, branch deleted.) Addition at `aeb83ee`, classed **stronger** by the reviewer: Section 7's cross-site row: the public host is in allowedActionOrigins and server/app.ts refuses that host under another scheme; React Router's own check refuses Origin null (read in react-router's server-runtime throwIfPotentialCSRFAttack: 'null' is compared with the request's host and is not an allowed origin) and matches host with port exactly. Integration '[A8] behind a TLS proxy, forms posted from PUBLIC_BASE_URL's origin are accepted…' went red with the allowance removed, and '[A8] behind a TLS proxy, the public host under another scheme, another host, or Origin null is refused and changes nothing' went red with the scheme check removed. A post from the public origin is same-origin, so A8's refusal of cross-site posts is kept; the approved row's open sentence ('if it does not already refuse it') is settled by reading the code. **Astra's class:** weaker. The new policy retains cross-site referrer suppression and supports same-site form posts, but web/server/index.ts:48 permits same-origin transmission of referring paths and queries that Helmet's approved default suppressed. Addition at `aeb83ee`: classed **stronger** by Astra: The configured public host and explicit scheme check support genuine proxied posts, with tests for rejected wrong-scheme, foreign, and null origins and accepted absent Origin, while the legacy anti-forgery comparison rests on the repository’s account at docs/differences.md:44 (web/server/app.ts:59, web/test/integration/behind-proxy.test.ts:143, web/test/integration/session.test.ts:306).
- **What was done:** Standing class: **weaker** (the reviewers differ; the weaker stands). The approved design was wrong (the reviewer's check: under `no-referrer` no sign-in works, A8). Asked of the operator in #476 (`design-change`, `answer-soon`); he agreed with the assumption on 2026-12-06 ("agree on assumption"), so `same-origin` stands and D-28 in `docs/differences.md` is an `approved-change`.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 7. Security

| Concern | How | Statement |
|---|---|---|
| Passwords and answers | argon2id (`argon2`), never logged. A password is never put in a response. The security answer is put back only into the creation form that refused that same post (S-01.01.04 crit. 2), and that response carries `Cache-Control: no-store`. Unknown names are verified against a dummy hash with the same cost settings, so the work done does not reveal whether an account exists. | A1 [C] |
| Sign-in cookie | sealed (`iron-session`, AES-256-CBC + HMAC); `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure`, host-only. The secret comes only from configuration; there is no default. Browsers accept a `Secure` cookie over plain HTTP only on `localhost`, so the README says the application is served over HTTPS or on `localhost` (risk in section 11). | A8 [C] |
| Cross-site form posts | `SameSite=Lax` on the sign-in cookie, plus React Router's built-in check that a form post's `Origin` matches the page's own (actions refuse cross-origin posts). Behind a proxy that rewrites `Host`, this check needs `allowedActionOrigins` (risk in section 11). Refusing a post from another site is a fix under the defects rule, `legacy-bug` D-23 (B-83): legacy has no anti-forgery protection, so another site can sign a visitor into an account of its choosing and receive what they then enter. The check also refuses `Origin: null`, which a sandboxed frame on another site sends; React Router's own check is extended for that in the server entry, if it does not already refuse it. A post with no `Origin` header is accepted. No anti-forgery token is added: the origin check suffices for these forms. | A8 |
| Return address | `safeReturnPath` only (A5). The final `Location` is checked, not only the parsed value. | A5 [C] |
| Host header | No application code takes an origin or a host from the request: not from `Host`, `X-Forwarded-Host` or `request.url`. (React Router's adapter reads `Host` to build `request.url`; the application never uses that origin.) `trust proxy` is off. | A6 [C] |
| Attempt limits | DR-07, inside the sign-in and creation actions, counted before the password check. | A9 [C] |
| Security headers | `helmet` on every response. The CSP is `default-src 'self'`; `script-src 'self'` `'nonce-<random per request>'`; `style-src 'self'`; `img-src 'self'`; `form-action 'self'`; `frame-ancestors 'none'`; `base-uri 'self'`; `object-src 'none'`. Also `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`. | A10 [C] |
| Error detail | Users see only the error page. The server logs the time, path, method, error class and a message and stack from which values are removed (database messages echo the value, so they are replaced by their error number), never form values. Tests run against the production build. | A11 [C] |
| Markup-like input | Legacy's request-validation refusal is kept (DR-05) on the page routes, after the sign-in guard, as legacy's order is: `<` followed by an ASCII letter, `!`, `/` or `?`, or `&#`, in any query value or form field, gives the error page with status 500 before the action runs. It is not logged as an error. It is not a security control: React escapes all output. It is kept because users can see it. | A17 [C] |
| Test routes | Mounted only when `TEST_ROUTES_ENABLED=true`. | A12 [C] |
| Mail | TLS required by default, certificate verified, authentication forced when credentials are set, and credentials never sent without TLS. | A14 [C] |
| Secrets in the repository | None that protects anything. `.env.example` carries placeholders, which the application refuses. CI's test containers use throwaway values that protect nothing, and the session secret is generated per job. | A20 [C] |
| Personal data in logs | No e-mail address, password or answer is logged. Request paths are logged without their query string. | A11 [C] |
| Third-party scripts | Legacy loads Google Analytics and the Google loader on every page, and UserVoice on staff pages only. The new application loads no third-party script. This is a listed regression, pending Q-03 (#5) (D-15). | A10 |
````

</details>

### DC-59: `docs/system-design.md`, section 8. Build, CI and local run

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `67f48de`, `7666964`, `64e2e2b`, `a912b43`, `e771a9f`, `4ffe077`, `2d0d202`, `413c5f7`, `3db0176`, `e2a4d73`, `86a4242`, `28096a1`, `95ea45c`, `d0ee644`, `f2909f5`, `89a9cb9`, `64ccc76`, `b55565d`, `3602921`, `5e701b6`, `a1ff442`, `03e318d`, `e3ffbe6`.
- **Now:** `docs/system-design.md` line 383.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): the lint rules of A12 and A33. Also a finding of the second attack on text the operator approved, kept after the separate API was withdrawn: the evidence gate and the trace read the `server` and `client` reports too (Astra X2-26); `single-process` named a repository check, not an ESLint rule; the scaffold's nonce test named with A10's title (third consistency review, REV-08; the QR tag on that title came later, REV-10, see A10). Third attack: a path-resolving lint rule (reviewer C3-01, Astra X3-01); lint fixtures as named tests read by the evidence gate (Astra X3-18); the design-change check matches entries by the commit's diff (Astra X3-23). Then the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): `simpledotcss` 2.3.7 in the version table. Then the seventh consistency review (REV-14): stylelint for `behaviour.css`, the ESLint and repository checks of A34 in the tools and checks. Then the fourth attack (round 4, `docs/design-attack.md`), the reviewer's findings C4-01, C4-12, C4-16 and C4-19: stylelint dropped for an exact-content test of `behaviour.css`; the `simpledotcss-unmodified` check; the licence notice. Then the eighth consistency review (REV-16): `e2e-new` runs the control tests and publishes their report apart from the suite's. Then the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-22 and X4-24: the control tests in `e2e-controls/`, which start no legacy job; the design-change check counts updated entries, with fixtures. Then the ninth consistency review (REV-17): the pin and lockfile in `simpledotcss-unmodified`; the legacy job selects only spec files under `e2e/specs/`, and does not start when none is selected. Then the operator's answer to question #419, "No, I missed this is the Decision Record. We should remove the .aspx" (2026-12-04, after his approval of `f7b0398`): the local run's sign-in address is `/Login/CreateUser` (this reason was missed in `e771a9f`, which gave the entry its commit only; the design-change check found it). Then the design-change check's gate review (pull request #430: deleted and renamed units, merges, Part 2 only, commits and reasons, the check at the head commit) and what the check found when run on the history: item 7 says what the check covers, and names three known exceptions, `ec7ec8d`, `67f48de` and `e771a9f`. Then the design-change check's second gate re-check (pull request #430): a rule accepting a withdrawal logged in Part 1 let a later-approved statement be deleted with a one-space edit, so it was dropped: item 7 names `7666964` as a fourth known exception. Then the WI-7 contract drafter's open points (D0, D2, D3, D5), decided by the coordinator, and the WI-7 implementer's build: the ESLint row lists A14's package rule; the local CA path is written absolute by `setup:local`, since the application reads it from `web/`. Then the stage 9.6 economy review by the reviewer (`docs/design-audit.md`): E-72, `npm run dev` does not exist; E-77, `npm run lint` needs uv and Python; E-75, the `client` job tests the stylesheet's rules, and the browser-side scripts are held by the parity specs. Then the stage 9.6 economy review by the reviewer (`docs/design-audit.md`): E-35 and the economy fixes, `selfsigned`, `ipaddr.js` and `yaml` in the tools table. Then the stage 9.5 classing by the reviewer (DC-111): TypeScript is pinned in the root `package.json` only, since #458 removed the workspaces' own pins. Then the restored check of DC-61 on the CI runner (run 47541765048): `/health` took 3.2 s under 40 parallel sign-ins, because its check of the mail relay looks the host up through libuv's pool, behind every queued hash; fixed in #466: p-limit 7.3.3 in the tools table. Then the reviewer's re-check of the economy items (E-63, reason not accepted): the type check ran in both `client` and `lint` (`npm run lint` includes it), costing runner minutes on every commit for no added check; it now runs in `lint` only. The workflow follows in its own gate pull request. Then the operator's decision on rr-c4-app#475 (a red `main` between a spec change and the next scheduled run is not accepted; the schedule proved late and absent, #447): a push to `main` that changed a spec since the legacy baseline runs the whole legacy suite, as does the new manual trigger; the baseline and the merge check read the last whole-suite legacy run on `main` that passed, whatever started it, not only a scheduled one; `ci/plan.sh` holds the choice, with tests. Then the reviewer's gate review of #498: a push whose baseline commit is not an ancestor of it runs the whole suite (the spec selection diffs from the common ancestor and would fail open), and the manual trigger runs only on `main`. Then the closing reviews' findings #482 (a feature broken with its tests deleted or skipped left the pipeline green) and #495 (continue-on-error and `|| true` in the workflow passed every check): the `tests-ran` job (`ci/tests-ran.ts`) fails when a test in the sources did not run and pass, a named test does not exist, or a built story has no test; the `workflow-failures` check refuses a step or job that lets a failure pass; the merge check requires `tests-ran`. Then the reviewer's gate review of #499 (comment 7451294366), each gap shown by a run: a test moved to `e2e/pending/` or deleted unnamed passed, a loop's failing testcase could pass, `|| echo`, `| tee`, `shell: bash {0}`, `set +o errexit` and `if: ${{ false }}` on Compare passed the workflow check, and `test.info()`, `globalThis` and `.constructor` passed the spec lint: `tests-ran` also fails on a pending test and on a test removed since the base unless `docs/test-removals.md` gains a line for it, and requires every testcase of a loop to pass; `workflow-failures` becomes an allow-list (listed `||` and pipe lines, no `set +`, `exit` only with 1, plain `bash`, no narrowing `if:` on a gate step); the text says what each cannot see. Then the reviewer's re-check of #499 (comment 7451567741), each gap shown by a run: `${{ '||' }} true`, a quoted `"if"` key and a one-line step passed the workflow check, nothing tested that CI runs the removal check, and `eval`, `Reflect.get` and `test["in" + "fo"]` passed the spec lint: `workflow-failures` also refuses a shell character in an expression's string, a quoted key, a one-line step, `shopt -u` and `bash -c`, and the text names the forms it does not see; a test holds the `tests-ran` job's `--base` and full history. Then the reviewer's second re-check of #499 (comment 7451715293): escapes in expressions, a one-line step list, an explicit key, `shopt -ou`, `bash -xc`, `bash --norc -c` and `node -e` passed the workflow check, and `const { constructor: c } = driver` passed the spec lint: `workflow-failures` reads each workflow as YAML, refuses an expression inside a script (the one there moves to `env:`), any `shopt`, and an interpreter given code; the legacy job's "Infrastructure outcome" step reads its two outcomes through `env:`. Then the reviewer's third re-check of #499 (comment 7451895723): `/bin/bash -c`, `bash <<<`, `npx -c` and `npm exec -c` passed, a gate's command split by a line break or empty quotes escaped the gate test, a duplicate `if` key read as the last, the fail-closed branch for an unreadable workflow had no test, and two destructuring forms passed the spec lint: every `if:` is refused but a widening one or the exact condition of a step named by job and step; duplicate and merge keys are refused; interpreters are matched whatever their path, and on standard input; here-strings are refused; the text names the composite action as unread. Then the closing reviews' findings #481 (gates run and approved by their author; approval is free text) and #483 (an exception 'approved by the reviewer' can be written and approved by its author, shown by running with an invented link): the comparison fetches each exception's approval (`ci/fetch-approvals.py`) and fails on a link that does not exist, belongs elsewhere, was not written by an approver login, or does not approve its difference; the repository check `gate-isolation` refuses a gate change mixed with anything but documents and the gates' tests; the text says what neither can hold (one identity, a pull request's own workflow), asked of the operator in #500. Then the reviewer's gate review of #501 (G1: an approval was bound to the difference, so one comment approved every entry of that difference; G2: "approved" anywhere in the body counted, "not approved" included): an entry is approved only by a line that is exactly `approved: <its full title>` in a linked comment by an approver; `gate-isolation` lets the exceptions file change with a gate, since the gate's review approves its entries. Then the handover (stage 14), which removes the process files from `main`: the evidence gate was a record of the work items' contracts and evidence (the run brief: "a record, not a control"), and goes with them: the evidence-gate job, its three allowed conditional steps and its operator line, the contract format, and the composite action the workflow check could not read are gone; the controls' report is read by the trace alone. Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: the CI paragraph says the process changes were committed to the process files, now archived.
- **Built now:** eslint.config.js:236-316, scripts/checks/single-process.ts:5-27, scripts/checks/simpledotcss-unmodified.ts, package.json:19,23, .github/workflows/ci.yml:125,149-159,237-238, web/package.json:32
- **Reviewer's class:** weaker. The design-change part is false as a loss: the four named commits (design-change-log.ts:33-38) are past commits on main that can never be rewritten, each is reported by name, an unused name is itself an error, the HEAD comparison still requires an entry for every unit that differs from 86f92c5, and the bite shows a new unlogged commit fails. The single-process part is true: the approved check said it fails if "cluster" appears in the repository, and a fork added to the exempt refusal module stays green (single-process.ts:6,18); that loses something the approved check would have flagged. (Settled after Astra's class; it was stronger. Check on a broken rule: Added `cluster.fork()` to web/server/single-process.ts and ran scripts/checks/single-process.ts check(): stayed green; the same line added to web/server/clock.ts failed it (2 errors). Branch deleted. Design-change check: on a throwaway branch committed a change to A13 in docs/system-design.md with no log entry and ran scripts/checks/design-change-log.ts check(): it FAILED ("changes statement A13 but adds or updates no entry"); at main it is green.) Addition at `95ea45c`, classed **stronger** by the reviewer: 95ea45c's addition to section 8 runs the whole legacy suite on main in more cases than approved at 86f92c5, which said the legacy job never ran on a plain push to main: now also on a push that changed a spec since the baseline, when there is no baseline, and on a manual trigger. The baseline is still the last whole-suite legacy run on main that passed, and a pull request's run is still excluded (legacy-baseline.sh:18-20). The merge check now also lets push and manual whole-suite runs block (merge-check.sh:68-83). Each rule is held by a test I broke (legacy-runs.test.ts, merge-check.test.ts), and nothing approved is dropped. The gap in the push path (a baseline that is not an ancestor of the head selects no spec, plan.sh:27) is new code, not a loss against 86f92c5: there, every push to main was compared with the baseline unconditionally. The entry's earlier class (weaker, the single-process part) is DC-59's, not this addition's. Addition at `d0ee644`, classed **stronger** by the reviewer: d0ee644 adds to section 8 (system-design.md:436-437) that a push whose baseline commit is not an ancestor runs the whole legacy suite (plan.sh: git merge-base --is-ancestor before any spec selection; an error such as a missing commit also leads to the whole suite), which closes the fail-open path I showed. It also limits the manual trigger to main; elsewhere it plans nothing. The approved 86f92c5 design had no manual trigger, so that limit removes nothing approved and only saves Windows minutes on runs that could never be the baseline. Both are held by tests I broke (legacy-runs.test.ts: the non-ancestor test and 'the manual trigger runs the whole legacy suite on main, and nothing elsewhere'), and the pull-request baseline test now holds the event filter by itself. Addition at `f2909f5`, classed **stronger** by the reviewer: Against 86f92c5, section 8 gains a tests-ran job, which fails when a test in the sources did not run and pass, when a named test does not exist, or when a built story has no test. It also gains a workflow-failures check, and the merge check now requires tests-ran. Nothing approved is removed, and the core rules bite: I broke each, and skipped-as-passed, no-testcase, named-missing, exit 0, job-level continue-on-error and the tests-ran requirement each turned its test red. My review of #499 lists gaps in the new code: tests moved to e2e/pending/ or deleted while unnamed go unnoticed, every->some is not caught, several shell forms and `if: false` pass workflow-failures, and its registration in run-all is untested. These are shortfalls of the addition, not losses against the approved design. The text overstates them ('no step or job of a workflow lets a failure pass'), and should be corrected with the fixes. Addition at `89a9cb9`, classed **stronger** by the reviewer: 89a9cb9 adds to section 8 (system-design.md:454-455) that tests-ran also fails on any test under e2e/pending/, on a loop with any failed testcase, and (with --base, the PR base or the commit before a push) on a test the base has and the head lacks unless this change adds a line for it to docs/test-removals.md; and turns workflow-failures into an allow-list (|| and pipes only on listed lines, no set +, exit only 1, shell only bash, no if: on a gate step but !cancelled()/always() and two named steps). Each rule bites when broken (scratch run). Nothing approved at 86f92c5 is removed; the stated limits are new. Gaps against the new text (untested --base wiring, ${{ '||' }} expressions, quoted "if" key and flow-mapped steps) are findings R1-R3 on PR #499, not a loss against the approved design. Addition at `64ccc76`, classed **stronger** by the reviewer: 64ccc76 adds to section 8 that workflow-failures also refuses a string in ${{ }} holding a shell character, a quoted key, a one-line - { } step, shopt -u and bash -c / sh -c, and names what it does not see (&&, !, if cmd, $(cmd)); a new test holds the tests-ran step's --base, BASE expression and fetch-depth 0. Each bites when broken (scratch run). Nothing approved at 86f92c5 is lost. Remaining encodings that evade the line reader (fromJSON unicode escapes, flow sequences, explicit ? keys, shopt -ou, bash -xc, node -e) are finding R5 on PR #499, a gap against the new text, not the approved design. Addition at `b55565d`, classed **stronger** by the reviewer: b55565d rewrites section 8's workflow-failures text: the check reads each workflow as YAML (any key form), checks shell at step, job defaults and workflow defaults, refuses ${{ }} in a script, any shopt, and an interpreter given code. Each rule bites when broken except the fail-closed branch for unreadable YAML (finding R9). Nothing approved at 86f92c5 is lost. /bin/bash -c, here-strings, npx/npm exec -c (R7), and a gate step recognised only by its command text so a split name evades if: (R8) are gaps against the new text, not the approved design. Addition at `3602921`, classed **stronger** by the reviewer: 3602921 changes section 8's workflow-failures so that any if that does not only widen is refused unless ALLOWED names the step by job and step with that exact condition (nine steps); a gate is no longer recognised by its command text. Duplicate keys fail parsing, merge keys are refused, and interpreters are caught whatever their path, given code on standard input, by here-strings and by npx/npm exec -c. The composite action is named as not read. Each rule bites when broken (the standalone here-string rule overlaps the stdin rule). Nothing approved at 86f92c5 is lost. Addition at `5e701b6`, classed **stronger** by the reviewer: Section 8 adds that the comparison fetches each exception's approval (ci/fetch-approvals.py) and fails on a link that does not exist, belongs to another item, is outside the repository, is not by an approver login, or does not name its difference and say approved; adds gate-isolation (a gate change changes nothing but docs and gate tests); and states what neither holds (one identity, a PR judged by its own workflow; #500). At 86f92c5 an approval was held only by the link's shape. Nothing is lost. The approval binds to the difference, not the entry, and 'approved' anywhere counts (G1, G2 on PR #501), and the empty-approvers guard has no test (G3): gaps in the new check, not losses against the approved design. Addition at `a1ff442`, classed **stronger** by the reviewer: Section 8 item 5 now binds an exception's approval to one entry: a linked approver comment must have a line exactly `approved: <the entry's full title>` (a quoted line, a negation or another title approves nothing); item 6 lets e2e/parity-exceptions.yaml change with a gate. The approved design at 86f92c5 held approvals only by a link's shape and had no gate isolation, so nothing it protected is lost. Code matches the text (f8968f8, unchanged by a1ff442); all 36 real entries pass and fail without the re-approval link. Addition at `03e318d`, classed **same** by the reviewer: Section 8 drops the evidence gate (job, contract format, work-items.sh) and its three allowed steps in workflow-failures ('six' named steps, not 'nine'). At 86f92c5 the evidence gate was a record of work items, named by no commitment as its check; what it checked (named tests exist and passed) is held for every test by tests-ran, which also fails on a check-column title no test carries. The merge check's required jobs are unchanged; workflow-failures still refuses if: false on each of the 72 remaining steps (scratch sweep). Nothing a commitment protected or tested is lost. Addition at `e3ffbe6`, classed **same** by the reviewer: Section 8's CI paragraph now says the process changes were committed to the process files, archived in the knowledge base; no job, gate, step or check changed (design-change-log, workflow-failures, gate-isolation and the rest pass at 0ea1a24). **Astra's class:** weaker. Running the same type check once in lint is equivalent and CI adds controls, but scripts/checks/design-change-log.ts:266 skips named commits and scripts/checks/single-process.ts:18 skips whole directories that the approved checks covered. Addition at `95ea45c`: classed **stronger** by Astra: Manual runs on main, pushes with no baseline, and pushes with a selected spec now run the whole suite, and their results inform baseline selection and merging (ci/legacy-baseline.sh:18, scripts/merge-check.sh:68), though deleting a spec alone escapes push selection because ci/select-legacy-specs.ts:48 enumerates surviving files. Addition at `d0ee644`: classed **stronger** by Astra: A divergent baseline now forces a whole-suite run before spec selection, and manual dispatch is confined to main, with both outcomes asserted at web/test/lint/legacy-runs.test.ts:249 and web/test/lint/legacy-runs.test.ts:258. Addition at `f2909f5`: classed **stronger** by Astra: CI now checks source tests against JUnit results, named tests against the design and quality requirements, and built stories against coverage, while workflow lint flags failure masking and merging requires the new job to pass (ci/tests-ran.ts:166, scripts/checks/workflow-failures.ts:180, scripts/merge-check.sh:53). Addition at `89a9cb9`: classed **stronger** by Astra: The gate rejects pending tests, removals without a newly added record, and any failed matching JUnit case, while workflow lint restricts conditions, shells, pipes, and failure-masking commands (ci/tests-ran.ts:156, ci/tests-ran.ts:164, scripts/checks/workflow-failures.ts:182, scripts/checks/workflow-failures.ts:198). Addition at `64ccc76`: classed **stronger** by Astra: A test pins full checkout history and the actual `--base` invocation, and current workflow lint checks quoted or one-line steps structurally and rejects script expressions, `shopt`, and interpreter command strings (scripts/checks/workflow-failures.ts:145, scripts/checks/workflow-failures.ts:192, scripts/checks/workflow-failures.ts:201). Addition at `b55565d`: classed **stronger** by Astra: Parsing YAML exposes the same step controls across alternative key and mapping spellings, extends shell checks to workflow and job defaults, and rejects script interpolation and more interpreter forms (scripts/checks/workflow-failures.ts:161, scripts/checks/workflow-failures.ts:171, scripts/checks/workflow-failures.ts:192, web/test/lint/workflow-failures.test.ts:126). Addition at `3602921`: classed **stronger** by Astra: A narrowing condition must match its named job, step, and exact expression, and the checker also rejects YAML parse errors, duplicate or merge keys, and additional interpreter paths and input forms (scripts/checks/workflow-failures.ts:27, scripts/checks/workflow-failures.ts:149, web/test/lint/workflow-failures.test.ts:146, web/test/lint/workflow-failures.test.ts:166). Addition at `5e701b6`: classed **stronger** by Astra: Beyond the approved exact-test and target checks, CI verifies the linked repository, item, author, and approval text and rejects gate changes mixed with application or spec edits, although a shared login cannot establish reviewer independence (ci/compare.py:233, ci/compare.py:303, scripts/checks/gate-isolation.ts:32). Addition at `a1ff442`: classed **stronger** by Astra: A linked approver must supply an approval line matching the full test title, with tests rejecting negations, block quotes, and another title, and the exceptions file may accompany a gate change while its entries still undergo comparison (web/test/lint/pipeline-scripts.test.ts:745, scripts/checks/gate-isolation.ts:28, .github/workflows/ci.yml:370). Addition at `03e318d`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md). Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).
- **What was done:** Restored in code in #478 for the single-process part, as DC-25. The design-change check's named commits stay: they are on `main`, which is never rewritten, and a new unlogged commit fails the check.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 8. Build, CI and local run

**Tools.**

| Tool | Version | Notes |
|---|---|---|
| Node | 26 | the current release on the runners; it is set in `.nvmrc` and `engines` |
| npm workspaces | — | |
| TypeScript | 7, or the newest release the tools below accept | the scaffold type-checks both sides and runs every ESLint rule on its fixture; if `typescript-eslint`, React Router's type generation or `kysely-ctl` cannot use TypeScript 7, the scaffold pins the newest one they can, and says so in `docs/design-changes.md` (risk in section 11) |
| Vite | 8 | through React Router's build |
| Vitest | — | unit and integration tests |
| Playwright | 1.65 | |
| ESLint | — | built-in `no-restricted-imports` and `no-restricted-syntax` for A7, A19 and A23, plus two rules of the project's own: `no-request-host` (A6) and `single-process` (A13); each rule has a fixture that breaks it |
| pino | — | the server's logger (A11). The conventional structured logger for Node. |
| entities | — | decodes HTML character entities in the header name the way a browser does (A4, B-16 kept) |
| Prettier | — | |

`argon2` loads its prebuilt binary. npm 11 does not run install scripts that are not allowed, so the repository allows argon2's script explicitly in its npm configuration.

**The server build** carries the wiring the DR-02 spike needed (SPK-01): the server bundle's entry is `web/server/app.ts`, set through `environments.ssr.build.rolldownOptions.input` (Vite 8 ignores the top-level `build.rollupOptions.input`), so that the load-context keys in `app/context.ts` are one module instance on both sides of the handler. The nonce flows Express → `getLoadContext` → `entry.server.tsx` (`<ServerRouter nonce>` and `renderToPipeableStream({ nonce })`). The scaffold proves the production bundle with one integration test before any feature work: `[A10] a production page's scripts carry the response's nonce`.

**Local run.** The README gives the exact commands. From a clean checkout:

1. `cp .env.example .env`, then `npm run setup:local`. That script writes a random `SESSION_SECRET` and a random database password into `.env`, and runs `scripts/dev-certs.sh`. `dev-certs.sh` makes a throwaway certificate authority and a certificate for `localhost`, under `.local/certs/` (ignored by git).
2. `npm run services:up`. This creates the SQL Server 2022 container and the smtp4dev container (`docker create`). It copies the mail certificate into smtp4dev (`docker cp`), so it works where Docker cannot see a bind mount, as on an external drive on macOS. Then it starts both containers.
   - smtp4dev offers STARTTLS with that certificate, and the application trusts it through `MAIL_TLS_CA_FILE=.local/certs/ca.pem`.
   - SQL Server presents its own self-signed certificate. `.env` sets `DB_TRUST_SERVER_CERT=true` for this local container only; the default stays `false`.
3. `npm ci`
4. `npm run db:migrate`, then `npm run db:seed`.
5. `npm run build && npm start`. Open `http://localhost:3000/`. There is also `npm run dev`, but tests never use it (A11).

Sign in with an account you create at `/Login/CreateUser.aspx` ("Create Account" in the menu). The reference data includes none (A16).

**Tests.**

| Command | Runs | Needs |
|---|---|---|
| `npm run test:unit` | the unit tests, server and browser-side (Vitest) | nothing |
| `npm run test:integration` | the integration tests against the production server build | the SQL Server container; mail is an in-process `smtp-server` |
| `npm run e2e:new` | the Playwright suite against the new application | the containers and a running build with `TEST_ROUTES_ENABLED=true` |
| `npm run e2e:legacy` | the same suite against the legacy VM | the VM |
| `npm run lint` | ESLint (with the project's rules), the spec lint, type checks, and the repository checks | nothing |

**CI.** It follows the `ci-pipeline` skill's Node template (`ci-node.yml`), with the changes below. The template was written for one target and does not meet the run brief's CI rules. Each change is committed to `.claude/` with its reason, as a process change, and each gate change comes in a pull request of its own, reviewed by a subagent that did not write it.

1. **Cheap jobs first.** `server` runs the unit and integration tests, with SQL Server as a service container. Its database password is a throwaway value written in the workflow. `client` runs the type check and the browser-side unit tests. `lint` runs everything under `npm run lint`. Each job fails on zero tests: `--pass-with-no-tests` is removed. The template's two jobs both pointed at `web/` and both ran `test:ci`; here they are split as above.
2. **One new-target job.** `e2e-new` builds the application and starts smtp4dev with `docker create`, `docker cp` and `docker start`, after checkout. A service container cannot be used for smtp4dev, because it starts before checkout, so the certificate is not yet on disk. The job then runs the whole Playwright suite once against the new application and uploads one JUnit report, tagged with the head commit. Every later gate reads that report: the comparison, the evidence gate and the trace. The template's `e2e` and `parity-new` jobs are merged into this one. It starts only after `server`, `client` and `lint` pass.
3. **The legacy job** (`e2e-legacy`, `windows-2022`) runs:
   - on a pull request that changes `e2e/`, limited to the spec files changed or importing what changed (with one spec file, that is the whole file);
   - on a pull request labelled `parity-full`, the whole suite;
   - on a schedule every 3 hours on `main`, the whole suite, only when `main` has moved since the last scheduled run that passed.

   It never runs on a plain push to `main`. It needs `server`, `client` and `lint`. It is one shard: the slice has one spec file, and a second shard would be empty.

   Before the environment action, it uninstalls the runner's newer `nuget.commandline`. It runs the install step twice, the second time only if the first failed. If both fail, the job ends with the outcome `infrastructure` (a step output and a job summary line), not a test result.
4. **No cancelled Windows work.** Workflows that contain the legacy job use `concurrency` with `cancel-in-progress: false`. A pushed commit queues behind a running legacy job; it does not cancel it.
5. **The comparison** (`compare`, after `e2e-new` and any `e2e-legacy`) uses this run's legacy report when the legacy job ran. Otherwise it downloads the report of the last whole-suite legacy run on `main` that passed, through the Actions API (`actions: read`). It names that run's id and commit in its summary. If no such run exists yet, the comparison reports "no legacy baseline". That is only allowed before the first scheduled run has passed; after that it is a failure.

   The comparison fails when:
   - any legacy shard did not end in success;
   - a report has zero executed tests;
   - a title is duplicated;
   - an expected title is missing;
   - a difference is not excused by an exceptions entry naming that exact test.
6. **New checks in `lint`.** `test-routes-setting` (A12), `migrations-append-only` (A18), `secret-scan` (A20, gitleaks), `single-process` (A13), the ESLint rules (including `no-request-host`, A6) and the spec lint (A24). Each check has a fixture that breaks it.
7. **Gate changes the brief requires** (each a pull request of its own, reviewed by a subagent that did not write it):
   - **`design-change-check`.** It fails when a commit changes `docs/system-design.md` or `docs/decisions/` after the approving review and `docs/design-changes.md` gains no entry naming that commit and the section or statement changed. It also fails, from the end of stage 9, when an entry has no reviewer's class.
   - **The exceptions file.** It moves from the skill's format to the brief's: one entry per test, by its full title. Each entry has a target, a kind (`legacy-bug`, `unobservable-fix`, `one-side-only` or `approved-change`; the criteria of section 2 get no entry, because they are reported as not preserved), its `docs/differences.md` entry, its reason and the reviewer's approval. The comparison script rejects an entry that matches no test, more than one test, or the wrong side.
   - **The contract format.** A contract criterion names its statements (`A…`) and its quality requirements (`QR-…`). The evidence gate checks that each named test exists in the head commit's JUnit report and passed.
8. **Merge check.** `scripts/merge-check.sh <PR>` reads, for the pull request's current head commit:
   - every job's conclusion;
   - whether the legacy job was needed and passed;
   - the conclusion of the last scheduled legacy run on `main`, with infrastructure outcomes set aside.

   It prints "mergeable" or the reason not. It is run before every merge, as the merge rule asks, because branch protection is not set.

The scaffold carries one real spec, `[S-01.02.01] the sign-in page shows the Log In box`, which runs on both applications.
````

</details>

### DC-60: `docs/system-design.md`, section 9. Test strategy, and what parity cannot cover

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `64e2e2b`, `a912b43`, `edc6dac`, `e771a9f`, `64df8ec`, `fd66647`.
- **Now:** `docs/system-design.md` line 470.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules). Also a finding of the second attack on text the operator approved, kept after the separate API was withdrawn: the host block compares origins, ports included, with a control test (Astra X2-10). Third attack: the host block aborts foreign origins before they leave, with a listener control test (Astra X3-19). Then the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): the new-only test of A34; drivers read controls by role and name and never count "Log In"; the look as something parity does not compare. Then the seventh consistency review (REV-14): links read by visible text, the "Welcome" item by its text content; which legacy alt texts no spec reads; how S-01.04.03 crit. 1 is preserved; the comma restored. Then the fourth attack (round 4, `docs/design-attack.md`), the reviewer's findings C4-04, C4-07, C4-08 and C4-15: the image-words test named; box titles read by visible text only; a neutral pointer after a hover; S-01.04.03 crit. 1 amended. Then the eighth consistency review (REV-16): the hover rule moved to the rules for the parity specs; where the negative control runs. Then the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-01, X4-03, X4-11 and X4-22: menu items clicked with the menu open; who sets `data-shown`; box titles read as visible non-control text with one match; the host-block control moved to `e2e-controls/`. Then the ninth consistency review (REV-17): the console exception for a declared document status, proved in the scaffold. Then the scaffold's first parity spec, run on legacy (stage 6): legacy's second "Log In" sits in a table cell with a size, whose text has a zero font size, so Playwright's visibility filter alone counts it: the box-title rule now counts only text with a rendered width and height; what the reader reads and refuses is unchanged. Then the operator's answer to question #419, "No, I missed this is the Decision Record. We should remove the .aspx" (2026-12-04, after his approval of `f7b0398`): a return address in legacy's form reaches the same page on the new application through the redirect; specs still never compare addresses. Then the reviewer's ruling on #436 (re-check 2, https://github.com/schraj/rr-c4-app/pull/436#issuecomment-7429680669): a spec takes only the driver, so it cannot call the fixture's `expectDocumentStatus`; WI-4's new-only tests expect a 400 (D-23) and a 429 (QR-12): a spec declares an expected document status by the title tag `@document-status-NNN` (new-only tests only; 400, 404, 429 or 500), checked by the spec lint; control tests keep `expectDocumentStatus`. Then the WI-5 contract drafter, reading the creation stories against the design (notes D2, D5, D10): legacy also shows the "Confirm Password" marker after any server refusal while it is blank (`CreateUser.aspx:48-50`), which the spec expects; section 9 now says so.
- **Built now:** e2e/fixtures.ts:45-53, e2e-controls/csp-nonce.control.spec.ts:7, e2e/lint/spec-lint.ts:982, .github/workflows/ci.yml:237-238
- **Reviewer's class:** weaker. e2e/fixtures.ts:83-86 ignores the main document's status line for any page whose status is among the test's declared tags, so a tour tagged 500 no longer fails through the console guard when some other page breaks; the bite shows the theme tour stays green with the creation page answering 500. At 86f92c5 every console error failed a @new-only test, and the f7b0398 text limited the exception to "an address the test declares"; the status-wide tag came in 64df8ec, after f7b0398, and was not approved by the operator. CSP violations themselves still fail, so A10 holds, but the strategy's catch of an unexpected error page is lost in tagged tests that read no page text. (Settled after Astra's class; it was stronger. Check on a broken rule: Made the creation page's loader throw (500) in web/app/routes/create-user.tsx, rebuilt, ran on the clone's app (own DB rr-c4-settle-e2e, port 3000, test routes on, legacy never contacted) e2e --project new: "[S-01.04.04] [A34] every page has Simple.css's theme applied @new-only @document-status-404 @document-status-500" stayed GREEN; "[S-01.04.05] [A10] [QR-18] pages load with no CSP violation ..." failed, but only through its own text read (accounts.spec.ts:1754, "creation, signed out"). Baseline at main: both green. Reverted; app stopped by recorded pid.) **Astra's class:** weaker. Foreign-origin blocking is stronger, but e2e/fixtures.ts:85 accepts a tagged status on any main document in a tour, so an unexpected 500 on another visited page can lose the console failure the approved strategy required.
- **What was done:** Restored in code in #478: the theme tour (`[S-01.04.04] [A34] every page has Simple.css's theme applied …`) reads each page's own text, so an undeclared error page fails it, as the CSP tour does.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 9. Test strategy, and what parity cannot cover

| Kind | Tool | Runs against | Holds |
|---|---|---|---|
| Unit | Vitest | no outside services | pure rules: `normaliseEmail`, `safeReturnPath`, the request-validation rule, password rules, configuration validation, hashing |
| Integration | Vitest + Supertest | a real SQL Server (CI service container) and an in-process SMTP server (`smtp-server`), against the production build of the server. Tests set the `Cookie` header themselves, since Supertest's cookie jar does not send a `Secure` cookie over HTTP. | QR-01..QR-19 that no user can see, plus the statements in section 15 |
| Parity | Playwright, one spec file for the slice (`e2e/specs/accounts.spec.ts`), one driver per application | legacy (VM locally, `windows-2022` in CI) and the new application | every acceptance criterion a user can observe |
| E2E, new only | Playwright, tagged `@new-only`; the legacy project skips them (`grepInvert: /@new-only/`, and the new project skips `@legacy-only`), so the comparison sees them as not run on that side, each with one exceptions entry | the new application | floor behaviour a user sees and legacy lacks: the attempt-limit messages (QR-12, QR-13) and pages loading without a CSP violation (QR-18) |

**Rules for the parity specs.** These are the parity contract plus the run brief:

- Specs talk only to drivers.
- Drivers navigate, fill and read. They never translate one application's output into the other's, never answer a request, and never read results from a test route. Where the two applications show something differently, the spec fails and the difference is listed.
- There are no retries on either target, and the suite runs with **one worker** (`workers: 1`), because `givenFreshLimits()` clears every counter. The spec lint checks both settings (A24).
- **Setup.**
  - On the new application, setup goes through the `given…` actions (DR-09).
  - On legacy, it goes through legacy's pages, with the agent's `rr-c4-` prefix, in a browser context of its own that is closed afterwards. Creating an account on legacy signs that context in, and the context under test must not start signed in.
  - Both drivers leave the actor in the same state: signed out, with no cookies.
- **The host block.** Every browser is launched with a resolver rule that maps every host except the application under test to nothing. The fixture adds a listener to every context:
  - a request to another host **that gets a response** fails the test, since the block leaked;
  - a top-level navigation to another host fails the test;
  - a request that is merely attempted and refused by the block does not fail it. Legacy's pages ask for Google's scripts on every load.

  The scaffold's spec, the first to run on legacy, shows that the fixture admits legacy's pages. Console errors and CSP violations fail only `@new-only` tests. Legacy's pages throw console errors when Google's scripts are blocked. A control test that navigates to a foreign host must fail; it is part of the spec lint's fixtures.
- **Reading exact text.** Where a story fixes the text (the header's "Welcome: " and the name as typed), the driver returns the element's text content unchanged: not trimmed, white space not collapsed.
- **No mail.** A spec that says no mail is sent first checks that the mail catcher answers and records the time. It acts, waits a fixed 10 seconds, then reads, through the driver, every message received after that time whose recipient or body carries the spec's prefix. The catcher is shared, so a message is counted only by that prefix. The check is shown to bite at stage 9.3 by a scratch-branch change that sends a mail on creation.
- **Return addresses.** A spec proves that a return address is followed by using `/Error.aspx?reason=<x>` as the return address and reading the error type shown. That page exists on both applications. Specs never compare addresses (DR-06).
- **Checks in the browser, and clicks at any moment.** Each form runs legacy's browser-side checks without posting:
  - on sign-in: the required-field "*" for both fields (a password of spaces counts as empty);
  - on creation: the required-field "*" for all five fields (spaces only count as empty), and "Confirm Password" equal to "Password", as typed, when it is not blank after trimming.

  The form is then not submitted, and the typed password stays (S-01.01.01, S-01.02.01). The checks are a classic script placed right after each form (`public/form-checks.js`), as legacy's validator script is, holding one `submit` listener on `document` in the capture phase; the "*" markers are shown by an attribute React does not render. They are not React handlers, so they work from the moment the form is drawn, before hydration, and survive a hydration that rebuilds the page. The spike `spike/dr-02-early-checks` (section 12) showed this. Any hydration error fails a test (fixture).
- **What the server repeats** is exactly legacy's server-side checks, so a post that arrives without script gets legacy's no-script result:
  - On sign-in: user name and password required. If either is missing, "*" is shown and the password emptied.
  - On creation: e-mail, password, question and answer required (a value of spaces only counts as empty); and, when "Confirm Password" is not blank after trimming, it must equal "Password" exactly, as typed, by an ordinal comparison, or legacy's mismatch message is shown. Legacy's server does not require "Confirm Password" itself (`CreateUser.aspx.cs:30`; OBS-11), so a post without script and with an empty or blank confirmation creates the account, on both applications.
- **After a submit,** a driver waits for the resulting document's `load` before its next action.
- **Before the code.** Each spec is proven on legacy three times running before the code it tests is written, and the runs are recorded (stage 7). A spec whose feature is not built yet waits in `e2e/pending/`, outside the suites, and moves in with the pull request that builds its feature.
- A lint rule enforces what can be checked mechanically: no retries, one worker, no request interception in drivers, no test-route reads in drivers, and naming. What it cannot check is audited at stage 9.3: each driver function that reads a result, each spec whose point is that something does not happen, and each exception entry, is broken once on a scratch branch to show that the spec then fails. The failing run is recorded in the trace.

**What parity cannot cover.** Each item is held by a one-side test instead and listed in `docs/differences.md` where a user could notice it.

- **Time.** Expiry after 60–120 idle minutes (QR-01, QR-02) cannot be waited for. It is an integration test (`one-side-only`). The application's clock is injected; iron-session's and the limiter's own time is moved with Vitest's fake timers, in the same test.
- **Storage.** Hashes, the transaction and the stored values (QR-05 race, QR-07, QR-08, QR-10): integration tests. Legacy's database cannot be read from its pages.
- **Database down** (QR-10) and **health** (QR-11): legacy's database cannot be stopped from here.
- **Floor items.** Attempt limits, headers, test routes and mail TLS: new-only, because legacy has none (`approved-change`).
- **The campus sign-on.** Blocked by the host rule; the criteria are S-09.01.01's, not built.
- **Inactive accounts** (S-01.02.08). No legacy page can deactivate an account, so this is an integration test on the new side only (A27, D-16).
- **The staff permission database** (S-01.01.08 criterion 3): not in the slice, because the staff part is not built. **The database down while someone is signed in:** cannot be made to happen on legacy from here (D-20).
- **A tampered or expired page state** (S-01.07.02 criterion 1): the new application keeps none (D-19).
- **Closing the browser** (QR-01, QR-02) is simulated in the parity specs by dropping every cookie without an expiry, never by cookie name, because the two applications' cookies have different names.
````

</details>

### DC-61: `docs/system-design.md`, section 11. Risks, each with what would show it early

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `67f48de`, `7666964`, `64e2e2b`, `a912b43`, `88eb2e9`, `03830e3`, `3db0176`, `2038937`, `86a4242`, `5e701b6`, `a1ff442`, `aeb83ee`.
- **Now:** `docs/system-design.md` line 528.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): two risks on the boundary and on a client outside this process. Also a finding of the second attack on text the operator approved, kept after the separate API was withdrawn: the single-process check's allowlist (reviewer C2-22) and the health test's title (REV-08). Third attack: the boundary risk's signals widened; a risk for a slow but working database (Astra X3-15). Then the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): a risk for Simple.css's maintenance and a later version breaking the CSP. Then the seventh consistency review (REV-14): the CSP test named by its exact title. Then the fourth attack (round 4, `docs/design-attack.md`), the reviewer's finding C4-03: a risk for the hand-off's reliance on `req.originalUrl`. Then the ninth consistency review (REV-17): the A35 test titles in full; the Simple.css risk names the theme test and the menu specs. Then the WI-4 implementer's diagnosis of the A1 test failing on the CI runner (PR #450, run 47484315097: a page took 3.35 s under 40 parallel sign-ins): `express.static` checks the file system for every request, in libuv's thread pool, behind the queued argon2 hashes: the thread-pool risk names the test as built (40 sign-ins while the sign-in page is asked for; `/health` is not built until WI-7) and what it found. Then the WI-6 contract drafter and implementer: the applicant-area guard (A22) is the guard legacy's order puts first; "Unknown Error" was only implied by sections 6 and 7 together; legacy's request-size result was observed on legacy (three proof runs) before the code: "Session Expiration" on the creation page, the framework's detail on the sign-in page; the tours now also visit the error pages and declare 500: the Simple.css risk names the tours by their current titles. Then the stage 9.6 economy review by the reviewer (`docs/design-audit.md`): E-44, the database deadline depends on tedious's method names. Then the stage 9.5 classing by the reviewer (DC-61, weaker): the approved check polled `/health` under the hashing load and the built test asked only for the page; the test now asks for both (#466), as approved. Then the restored check of DC-61 on the CI runner (run 47541765048): `/health` took 3.2 s under 40 parallel sign-ins, because its check of the mail relay looks the host up through libuv's pool, behind every queued hash; fixed in #466: the risk row records what the check showed and the limit as its mitigation, beside DR-01's cost settings, which are unchanged. Then the closing reviews' findings #481 (gates run and approved by their author; approval is free text) and #483 (an exception 'approved by the reviewer' can be written and approved by its author, shown by running with an invented link): the risk of gates approved by their author, with its early signal and what would reopen it. Then the reviewer's gate review of #501 (G1: an approval was bound to the difference, so one comment approved every entry of that difference; G2: "approved" anywhere in the body counted, "not approved" included): the risk row says the comparison checks an approval of the entry by its full title. Then the closing reviews' findings #479 (a quadratic trim froze the application), #480 (no way to serve HTTPS: behind a proxy every client shared one attempt budget), #484 (a Host-rewriting or TLS proxy's form posts refused), #492 (limits keyed on the socket address), #493 (a console call could print typed values), #494 (sign-out by other methods untested) and #496 (defaults and headers pinned by no test): the two proxy risks now name the setting and the integration tests that hold them, instead of a test to be written when a deployment is planned.
- **Built now:** web/test/integration/sign-in.test.ts:227-266, web/server/core/accounts/secrets.ts:16-17,27-34, web/test/unit/hashing-limit.test.ts:24-36
- **Reviewer's class:** weaker. The approved risk row at 86f92c5 says "20 sign-ins in parallel ... while /health is polled. It fails if a /health answer takes over 1 s"; the built test asks /health once, after the first sign-in has finished (sign-in.test.ts:249-263), so a slow answer at any other point of the burst is no longer tested. More load and the two-hash limit help, but a single sample is less than polling, which is what my own earlier reason said before classing it same. The change (88eb2e9, 86a4242) is after f7b0398 and not approved by the operator. (Settled after Astra's class; it was same. Check on a broken rule: Ran web/test/integration/sign-in.test.ts -t "hashing under load": green. Raised HASHES_AT_ONCE to 1000 (web/server/core/accounts/secrets.ts:16, i.e. no limit) and ran it again: still GREEN on this machine, so here the one sample does not bite even on the cause it was added for (on the CI runner it measured 3.2 s, per DC-126). Reverted.) Addition at `5e701b6`, classed **same** by the reviewer: Section 11 gains a risk row (approvals and gate changes by one GitHub identity; a PR runs its own workflow) with its signal and the operator's remedy (#500). It records a limit and changes no rule. Addition at `a1ff442`, classed **same** by the reviewer: The section 11 risk row now says the comparison checks an approval of the entry by its full title; it states the same limit (one identity, own workflow; #500) and changes no rule. Addition at `aeb83ee`, classed **stronger** by the reviewer: Section 11's two proxy risks now point at built mitigations with tests (TRUSTED_PROXY_ADDRESSES with the [A9] [QR-12]/[QR-13] behind-a-trusted-proxy integration tests; allowedActionOrigins with the two [A8] behind-a-TLS-proxy tests), where 86f92c5 had only 'before any deployment behind a proxy, trust proxy must be set and the limits re-tested'. Each named test bites (scratch runs). **Astra's class:** weaker. Forty sign-ins and a two-hash concurrency limit improve load coverage, but web/test/integration/sign-in.test.ts:258 times `/health` only once and can miss a slow poll elsewhere in the burst. Addition at `5e701b6`: classed **same** by Astra: The risk row records the shared-identity and pull-request-workflow limitations and a proposed remedy, while the implemented author check compares only GitHub logins (ci/compare.py:313, .github/workflows/ci.yml:362). Addition at `a1ff442`: classed **same** by Astra: The risk row now accurately describes the full-title check at ci/compare.py:315, while its shared-login limitation and proposed remedy remain the same. Addition at `aeb83ee`: classed **stronger** by Astra: The two proxy risks now have integration tests for separate sign-in and creation budgets, ignored forwarding headers from untrusted peers, and accepted and rejected origins through a rewriting proxy (web/test/integration/behind-proxy.test.ts:97, web/test/integration/behind-proxy.test.ts:112, web/test/integration/behind-proxy.test.ts:125, web/test/integration/behind-proxy.test.ts:143).
- **What was done:** Restored in code in #478: the load test polls `/health` from the moment the forty sign-ins are sent until all have answered, requires at least three answers, and each within the second. With the hashing limit removed it still passes on the build Mac, as the earlier bite record says (the earlier version failed on CI, run 47541765048).

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 11. Risks, each with what would show it early

Each risk has a signal that shows before harm, where one exists, and what result would reopen the decision.

| Risk | Early signal | Reopens |
|---|---|---|
| The argon2id hash blocks Node's thread pool under load, slowing every request. | The integration test `[A1] hashing under load leaves other requests answering`: 20 sign-ins in parallel on the CI runner while `/health` is polled. It fails if a `/health` answer takes over 1 s. | DR-01's cost settings |
| React Router changes its route conventions at a major version, or code takes an origin from `request.url`, which a forged `Host` reaches. | Deprecation warnings in the build output; a major-version update pull request that fails the build. The lint rule `no-request-host` or the `[A6]` forged-Host tests fail. | DR-02 |
| The TypeScript 7 native compiler is not yet usable by `typescript-eslint`, React Router's type generation or `kysely-ctl`. | The scaffold's `lint` and type-check jobs, which run every ESLint rule on its fixture. | the TypeScript version (section 8) |
| A legacy spec is flaky on the shared VM or the Windows runner (no retries allowed). | The three runs on legacy before the code is written (stage 7) disagree. A flaky result counts as unresolved and gets a ledger task. | the spec |
| The legacy environment action fails to install SQL Server Express. | The install step fails twice in one job: an infrastructure outcome, run again. | — |
| Someone who knows an applicant's e-mail keeps that account locked with failed sign-ins (for example near a deadline). | DR-07 makes the hard block per account **and** client. The per-account block alone is looser (50 in 15 minutes). The application logs one line when a per-account block starts, with the account id and never the e-mail. A count of such lines per account is the signal. | DR-07's numbers |
| Behind a proxy, every client has the proxy's address, so the per-client limits become one limit for everyone. | An integration test pins that `X-Forwarded-For` is ignored (`trust proxy` off). Before any deployment behind a proxy, `trust proxy` must be set to that proxy, and the limits re-tested. | DR-07 |
| Behind a proxy that rewrites `Host`, React Router's built-in origin check refuses genuine form posts. | The integration test `[A8] a form post through a Host-rewriting proxy is accepted with allowedActionOrigins set` (written when a deployment is planned; nothing is deployed in this run). | DR-02 |
| The application is run as more than one process, which splits the counters and clears them on restart. | The start script refuses to run as a `cluster` worker. The application logs its process id at start-up. The lint check `single-process` fails if `cluster`, `pm2` or a replica count appears in the repository. | DR-07 (a shared store) |
| The cookie is `Secure`, so over plain HTTP on any host but `localhost`, signing in silently does nothing. | The README says HTTPS or `localhost`. The parity suite runs on `localhost`. | DR-03 |
| Repeated `/health` polls make the relay lock the mail account after failed logins. | The mail check is cached and backs off after a failure (at most one attempt in flight, and at most one a minute while failing). A test counts the relay's logins under 50 parallel polls. | DR-10 |
| Kysely's pool does not recover after a database outage. | `[A15] [QR-11] health recovers when the database returns` fails (spike SPK-02). | DR-04 |
| A request-validation rule written from documentation differs from legacy's in an edge case. | The parity specs for S-01.07.03, which include the neighbouring accepted inputs, fail on one side. | A17 |
| The VM's mail catcher is intermittent (OBS-07), which would make a "no mail" spec pass by accident. | The "no mail" spec first checks that the catcher answers (section 9). | — |
````

</details>

### DC-62: `docs/system-design.md`, section 12. Spikes

- **Commits that changed it since the approval:** `ec7ec8d`, `67f48de`, `7666964`, `64e2e2b`, `a912b43`.
- **Now:** `docs/system-design.md` line 556.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): the spike for the withdrawn separate API listed, and why DR-11-a needs none. The answer to the attack's spike point, and the DR-02 spike's note on where the limiter sits now (REV-11). Third attack: what the API spike measured is stated exactly (Astra X3-25). Then the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): the spike `spike/dr-12-look` (record SPK-05) and its six amendments. Then the seventh consistency review (REV-14): records SPK-01 to SPK-05, and the spike's limit as the attack set it. Then the fourth attack (round 4, `docs/design-attack.md`), the reviewer's findings C4-01, C4-03 and C4-08: the spike row says which amendments the attack changed. Then the eighth consistency review (REV-16): three amendments changed, not two. Then the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-12: the five-rule overlay run on the spike branch.
- **Built now:** not code: the spikes table; spike branches are never merged
- **Reviewer's class:** same. Records the withdrawn API spike and the two DR-12 spike runs and their amendments; no built rule or test changes through this section. **Astra's class:** same. The section records the discarded API experiment and the theme experiments, whose adopted requirements are reviewed under their own entries.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 12. Spikes

| Spike | Question | Limit | Result and what it changed |
|---|---|---|---|
| `spike/dr-02-shape` | React Router 8 framework mode in Express: (1) a strict CSP with a per-request nonce and no violations; (2) a forged `Host`/`X-Forwarded-Host` in no redirect or link; (3) a limiter inside the action that also counts posts to `.data`; (4) a click on "Log In" straight after loading, 50 runs with no retries, on three shapes; (5) `reloadDocument` gives a full-page post, and the values come back after a refusal. | half a day | All five pass. (4) passed 50 of 50 on all three shapes in every variant, so the race did not decide between them. A forged `Host` does reach `request.url`, so A6 forbids taking an origin from it. The same action answers at five address spellings, so A9 puts the limiter in the action. The password is not echoed (OBS-06). **DR-02 chose framework mode.** |
| `spike/dr-04-data` | Pool recovery after a database outage; over-length strings; case-insensitive unique key with trailing spaces; transactions; `kysely-ctl` with SQL Server; argon2 timing; smtp4dev with STARTTLS. | half a day | Kysely recovers after an outage with no restart. By default a query waits 30 s while the database is down, so A25 fixes the pool settings (`propagateCreateError`, a 5 s acquire timeout, a 3 s connect timeout). Over-long values raise error 2628 and are never silently cut. Trailing spaces collide in the unique key but leading spaces do not, so A3 trims both ends in one function. Transactions roll back. `kysely-ctl` holds a lock; its migrations must be `.ts` with a long request timeout. argon2id takes about 22 ms per hash. smtp4dev can offer STARTTLS with our own certificate, so `MAIL_REQUIRE_TLS` stays `true` everywhere, with a 3 s connection timeout for the health check. **DR-01, DR-04 and DR-10 stand.** |
| `spike/dr-02-early-checks` (asked by the attack, X-03) | Can the browser-side checks run before hydration, so a click at any moment after the form is drawn gives the same result as legacy's ("*", nothing posted, password kept)? A classic script after the form, outside React; the module scripts held back for 10 s; 50 runs, also with the CPU slowed. | 3 hours | **Yes.** With the module scripts held back 10 s, an early click showed "*", posted nothing and kept the password in 50 of 50 runs (also 50/50 with the CPU slowed 6-fold), and hydration then kept that state with no error; after hydration 50/50; without script, the server's "*" with the password emptied (10/10); the creation form's checks 20/20. Removing the script makes the early-click test fail. A forced hydration mismatch makes React rebuild the page and drop a per-form listener, so **the checks use one `submit` listener on `document` (capture phase)**, and the fixture fails on any hydration error. A window remains while the page is still loading, before the script runs, as on legacy. Branch head `bbda7ae`; record SPK-03. |
| DR-08 menu behind the host block (asked by the DR-08 attack) | Do legacy's script-driven menu items ("Sign In", "Create Account", "Logout") work with every other host blocked? | — | Not run as a spike. The briefing's walkthroughs used these items on legacy with every other host blocked (records OBS-07 and the walkthrough screenshots), so they work. |
| `spike/dr-01-answer-compare` (asked by the DR-01 attack, X-47) | Does trimming and invariant upper-casing an answer before hashing accept exactly the answers that legacy's comparison would? Legacy compares in SQL Server under the column's collation. The spike compares the two over a set of answers with accents, ligatures, wide forms and the Turkish dotted I. | 2 hours, run before the creation work item merges, since no answer is stored before then | If they differ, the normaliser changes before the first answer is stored, and DR-01's appendix records the result. Every stored hash carries a version prefix (`v1:`), so a later change can tell old hashes from new. A change to the normaliser is logged in `docs/design-changes.md`; Q-36 stays open until the owner answers. |

The branches are kept unmerged. Their reports are in the knowledge base (records `SPK-01`, `SPK-02` and `SPK-03` in `rr-c4-notes`) and in the appendices of the decision records they bear on.
````

</details>

### DC-63: `docs/system-design.md`, section 13. What is deferred or not built

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `5f671ce`.
- **Now:** `docs/system-design.md` line 571.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): an HTTP API over `core`, and what would trigger it. Then the operator's answer "yes" on question #2 (one unprefixed legacy account, `fac01`), which DR-05 named as its reason to revisit, applied at stage 9 with the pin of PR #461 and the attack on DR-14's alternatives: S-01.04.06 is no longer listed as not built.
- **Built now:** not code: the list of what is not built; S-01.04.06 is now built under DR-14 (e2e/specs/accounts.spec.ts:1808-1836) and taken off the comparison's not-built list (.github/workflows/ci.yml:38), which has its own entry (DC-130)
- **Reviewer's class:** same. True that S-01.04.06 is now built and pinned (accounts.spec.ts:1808-1837), but that change is classed under DC-130 and DR-14; this entry's own change (the list of what is not built, and a deferred HTTP API that obliges nothing) protects nothing more or less. Between same and stronger the weaker, same, stands in any case. (Settled after Astra's class; it was same. Check on a broken rule: none needed: a classing question; e2e/specs/accounts.spec.ts:1825,1837 exist and the comparison's not-built list (ci.yml:38) has its own entry, DC-130.) **Astra's class:** stronger. The deferred API adds no obligation today, while the formerly untested staff-name collision now has two browser checks based on the legacy behavior documented in DR-14, with the staff-role case still unobserved.
- **What was done:** Standing class: **same** (the reviewers differ; the weaker stands). 

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 13. What is deferred or not built

Not built in this slice; each feature stays open as backlog in the tracker:

- password reset (F-01.05) and change (F-01.06), with QR-14;
- the application itself (E-03);
- the public position pages (E-02);
- referee upload (E-04);
- the staff part (E-05 to E-07, E-09), including staff sign-in through CAS (S-09.01.*), except S-09.01.01 crit. 4 (the Kerberos link does nothing for someone signed in), which is on the applicant's sign-in page and is built;
- committee review (E-08);
- scheduled work and e-mail (E-10);
- S-01.04.06 (an applicant named like a staff login).

The owner's items, both outside the slice, are backlog with what building them would involve:

- **GH#7**, a link to the change-password page. It belongs with F-01.06: the menu item exists only when change-password is built, and that needs QR-14's limit.
- **GH#11**, upload sometimes fails if the PDF is bad. It arises in referee letter upload, E-04 / F-04.04. Building it involves a PDF check before storing, a message to the referee, and a parity spec with a broken PDF.

The other upstream items (3, 4, 8, 9, 10 and 12) are requested features, listed as backlog and not built.

Deferred from the slice's own design:

- a SQL Server store for the counters (DR-07, if more than one process is ever needed);
- an account version number to end other sign-ins (DR-03, when change or reset is built);
- the profile's other columns (section 5).
````

</details>

### DC-64: `docs/system-design.md`, section 14. Assumptions, each linked to its question item

- **Commits that changed it since the approval:** `ec7ec8d`, `67f48de`, `7666964`, `a912b43`, `e771a9f`, `b056fbc`.
- **Now:** `docs/system-design.md` line 597.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): #424 answered. Also the sentence on legacy bugs found in design names B-83 (REV-08). Then the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): #415 answered, and the new question #425 on the menu's arrow. Then the eighth consistency review (REV-16): the #425 row covers both cues, the arrow and the red "*". Then the operator's answer on #425 ("accept the assumption"): answered. Then the operator's answers of 2026-12-04 to #417 ("that is fine for now"), #418 ("yes"), #419 ("We should remove the .aspx") and #420 ("yes"): each row says so; #419's is applied by DR-13. Then the owner's answers on #503 (2026-12-06, the answers round): Q-01, Q-02, Q-03, Q-06 and Q-36 answered, each keeping what was built: the five rows say so, with his words; refusing inactive accounts is backlog (#506).
- **Built now:** not code: the assumptions table records the operator's answers
- **Reviewer's class:** same. Each row now records the operator's answer to its question, and the answers to #415 and #419 take the outcome each row already named for the other answer. Addition at `b056fbc`, classed **same** by the reviewer: Section 14's rows for Q-01, Q-02, Q-03, Q-06 and Q-36 now record the owner's answers on #503 (comment 7453490221, by schraj, 2026-12-06T07:10Z), quoted exactly; each answer keeps what was built (no format check; the security question and answer kept; an inactive account signs in, refusing it backlog #506, which exists and is open; the answer hash as built; analytics and the widget kept out). The column on what the other answer would cost becomes '— (answered)'. No rule, commitment or test changes. **Astra's class:** same. The table identifies which previously conditional choices the operator settled, with their implementations and consequences reviewed under the corresponding statements and decisions. Addition at `b056fbc`: classed **same** by Astra: The owner confirmed all five approved choices: creation accepts an e-mail without an @ and keeps both security fields, inactive accounts can sign in with refusal left in backlog, answers are trimmed and upper-cased before hashing, and pages omit analytics and feedback scripts; the legacy comparison rests on the repository’s account in docs/system-design.md:602–606.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 14. Assumptions, each linked to its question item

| Assumption | Question | What changes under the other answer |
|---|---|---|
| Applicant identities never hold staff roles; any e-mail text is accepted, as in legacy. | Q-02 [#4](https://github.com/schraj/rr-c4-app/issues/4); operator [#2](https://github.com/schraj/rr-c4-app/issues/2) | Requiring an e-mail format adds a check to creation (a visible difference). |
| The security question and answer stay at creation. | Q-06 [#8](https://github.com/schraj/rr-c4-app/issues/8) | Two fields and a column go; the specs for S-01.01.01 change. |
| An inactive account still signs in, as in legacy. | Q-01 [#3](https://github.com/schraj/rr-c4-app/issues/3) | One condition at sign-in, and one test. |
| A hashed answer is compared after trimming and upper-casing (invariant). | Q-36 [#414](https://github.com/schraj/rr-c4-app/issues/414) | Only the normaliser changes, and only before the first answer is stored. |
| Analytics and the feedback widget are not carried over. | Q-03 [#5](https://github.com/schraj/rr-c4-app/issues/5) | Allow their hosts in the CSP and add the scripts. |
| Legacy's logos and header images may be reused. | [#415](https://github.com/schraj/rr-c4-app/issues/415) | Replace them with placeholders. |
| The sender address of system e-mails is not needed in the slice (no mail is sent). | Q-34 [#36](https://github.com/schraj/rr-c4-app/issues/36) | A `MAIL_FROM` setting is added when the first mail is built. |
| The application runs as one process. | [#417](https://github.com/schraj/rr-c4-app/issues/417) | DR-07 gets a SQL Server store. |
| "React in front" allows server-rendered React with hydration. | [#418](https://github.com/schraj/rr-c4-app/issues/418) | DR-02 becomes a single-page app with a JSON API, and the forms need script (a regression). |
| The addresses in the address bar are behaviour to keep. | [#419](https://github.com/schraj/rr-c4-app/issues/419) | New paths with redirects (DR-06-b), listed as approved differences. |
| The frame keeps its links to unbuilt features. | [#420](https://github.com/schraj/rr-c4-app/issues/420) | The links go, and each removal is listed as a difference. |

Two legacy bugs found during design are fixed under the defects rule rather than assumed: B-81 ([#416](https://github.com/schraj/rr-c4-app/issues/416), D-18) and B-82 ([#421](https://github.com/schraj/rr-c4-app/issues/421), D-21). The regressions D-15, D-20 and D-22 are put to the owner through this design review, each with its recommendation in `docs/differences.md`.
````

</details>

### DC-65: `docs/system-design.md`, section 15. Numbered statements

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `64e2e2b`.
- **Now:** `docs/system-design.md` line 617.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): the QR mapping names A33. Also the mapping for QR-06 and QR-16 lists only statements whose tests carry that QR tag (sixth consistency review, REV-13). The statement rows have entries of their own.
- **Built now:** not code: the QR mapping above the statements table
- **Reviewer's class:** same. The mapping gains A33 and lists for QR-06 and QR-16 only statements whose tests carry that tag; the statement rows have their own entries. **Astra's class:** same. The mapping at docs/system-design.md:658 points readers to A26 and A33 for QR-06 without itself changing either test.

**Approved, quoted in full** (the section without its statement rows, which have entries of their own):

<details><summary>approved text</summary>

````markdown
## 15. Numbered statements

Each statement names the test or check that fails if it is broken. Tests carry the statement number in their title. **[C]** marks a commitment.

| No. | Statement | Holds | Check that fails if broken |
|---|---|---|---|

**Quality requirements to statements.**

| QR | Statements |
|---|---|
| QR-01, QR-02 | A8; parity `[S-01.02.03] [QR-01] …` and `[S-01.02.03] [QR-02] …` |
| QR-03 | A8 |
| QR-04 | A8 |
| QR-05 | A3 |
| QR-06 | A3, A26 |
| QR-07 | A2 |
| QR-08 | A1 |
| QR-09 | A11 |
| QR-10 | A2, A25 |
| QR-11 | A15 |
| QR-12 | A9 |
| QR-13 | A9 |
| QR-14 | not built |
| QR-15 | A12 |
| QR-16 | A5, A6 |
| QR-17 | A16 |
| QR-18 | A10 |
| QR-19 | A14 |
| QR-20 | no statement. The parity specs find every field by its visible label text and check that the label is tied to its field (`for`/`id`), so a missing or detached label fails them. Parity `[S-01.02.02] [QR-20] sign in with the keyboard alone` and `[S-01.01.06] [QR-20] create an account with the keyboard alone` move with Tab and submit with Enter; error texts are read as visible text. At stage 9.3, removing a label and breaking Enter submission are each shown to fail them. |
````

</details>

### DC-66: `docs/system-design.md`, section Change log

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `67f48de`, `7666964`, `64e2e2b`, `a912b43`, `92a16ff`, `edc6dac`, `e771a9f`, `a4270ef`, `88eb2e9`, `fd66647`, `7a029e7`, `413c5f7`, `b520940`, `03830e3`, `8ced938`, `3db0176`, `5f671ce`, `0ad6dd2`, `28096a1`, `95ea45c`, `f2909f5`, `89a9cb9`, `64ccc76`, `5e701b6`, `a1ff442`, `aeb83ee`, `b056fbc`, `03e318d`, `e3ffbe6`, `5d1ffac`.
- **Now:** `docs/system-design.md` line 681.
- **Why, and who found it:** The approval and the revision recorded. The fifth consistency review and the third attack recorded. The approval of `33df10d` with its request, and the DR-12 revision, recorded. A35 recorded with the DR-12 round. Then the operator's approval of the revised design at `f7b0398` (review 6198055470, `docs/design-review-log.md`, round 5) recorded. Then the scaffold's first parity spec, run on legacy (stage 6): legacy's second "Log In" sits in a table cell with a size, whose text has a zero font size, so Playwright's visibility filter alone counts it: the correction of section 9 recorded. Then the operator's answer to question #419, "No, I missed this is the Decision Record. We should remove the .aspx" (2026-12-04, after his approval of `f7b0398`) recorded. Then the WI-4 implementer, building sign-in and the home page: the two changes of sections 4 and 7 recorded. Then the WI-4 implementer's diagnosis of the A1 test failing on the CI runner (PR #450, run 47484315097: a page took 3.35 s under 40 parallel sign-ins): `express.static` checks the file system for every request, in libuv's thread pool, behind the queued argon2 hashes: sections 4 and 11 recorded. Then the WI-5 contract drafter, reading the creation stories against the design (notes D2, D5, D10): the three corrections recorded. Then the WI-5 implementer, after CI run 47492353480 failed: a request with `Host: [fe80::…%eth0]:port` got a 500, because React Router's Express adapter builds `request.url` from `Host` and `new URL()` throws on a zone index: section 7 recorded. Then the WI-7 contract drafter's open points (D0, D2, D3, D5), decided by the coordinator, and the WI-7 implementer's build: sections 4, 6 and 8, A14 and A15 recorded. Then the WI-3 contract drafter and implementer: the spec lint requires a story id in each parity title, and the tours visit 404 pages, so they declare that status (section 9); a browser cancels script preloads on navigation; and `nosniff` refuses an HTML answer to a stylesheet request before any status is reported: A10, A34 and section 6 recorded. Then the WI-6 contract drafter and implementer: the applicant-area guard (A22) is the guard legacy's order puts first; "Unknown Error" was only implied by sections 6 and 7 together; legacy's request-size result was observed on legacy (three proof runs) before the code: "Session Expiration" on the creation page, the framework's detail on the sign-in page; the tours now also visit the error pages and declare 500: A9, A10, A11, A17, A26, A34 and sections 4, 6, 7 and 11 recorded. Then the stage 9.2 audit by the reviewer (`docs/design-audit.md`), fixed in stage 9.7: A10, A11, A19, A25 and A36 recorded. Then the stage 9.6 economy review by the reviewer (`docs/design-audit.md`): sections 3, 4, 8 and 11, A9, A15 and DR-03's appendix recorded. Then the stage 9 part review: DR-14 and the statements' check columns recorded. Then the reviewer's re-check of the stage 9 fixes (`docs/design-audit.md`): the re-check's changes recorded. Then the reviewer's re-check of the economy items (E-63, reason not accepted): section 8 recorded. Then the operator's decision on rr-c4-app#475 (a red `main` between a spec change and the next scheduled run is not accepted; the schedule proved late and absent, #447): the change recorded. Then the closing reviews' findings #482 (a feature broken with its tests deleted or skipped left the pipeline green) and #495 (continue-on-error and `|| true` in the workflow passed every check): the change recorded. Then the reviewer's gate review of #499 (comment 7451294366), each gap shown by a run: a test moved to `e2e/pending/` or deleted unnamed passed, a loop's failing testcase could pass, `|| echo`, `| tee`, `shell: bash {0}`, `set +o errexit` and `if: ${{ false }}` on Compare passed the workflow check, and `test.info()`, `globalThis` and `.constructor` passed the spec lint: the revision recorded. Then the reviewer's re-check of #499 (comment 7451567741), each gap shown by a run: `${{ '||' }} true`, a quoted `"if"` key and a one-line step passed the workflow check, nothing tested that CI runs the removal check, and `eval`, `Reflect.get` and `test["in" + "fo"]` passed the spec lint: the second revision recorded. Then the reviewer's second re-check of #499 (comment 7451715293): escapes in expressions, a one-line step list, an explicit key, `shopt -ou`, `bash -xc`, `bash --norc -c` and `node -e` passed the workflow check, and `const { constructor: c } = driver` passed the spec lint: the third revision recorded. Then the closing reviews' findings #481 (gates run and approved by their author; approval is free text) and #483 (an exception 'approved by the reviewer' can be written and approved by its author, shown by running with an invented link): the change recorded. Then the reviewer's gate review of #501 (G1: an approval was bound to the difference, so one comment approved every entry of that difference; G2: "approved" anywhere in the body counted, "not approved" included): the revision recorded. Then the closing reviews' findings #479 (a quadratic trim froze the application), #480 (no way to serve HTTPS: behind a proxy every client shared one attempt budget), #484 (a Host-rewriting or TLS proxy's form posts refused), #492 (limits keyed on the socket address), #493 (a console call could print typed values), #494 (sign-out by other methods untested) and #496 (defaults and headers pinned by no test) and the closing reviews' finding #487 (line 22 still said the listed commitments were to be approved again, after the operator had approved them): the change recorded. Then the owner's answers on #503 (2026-12-06, the answers round): Q-01, Q-02, Q-03, Q-06 and Q-36 answered, each keeping what was built: the change recorded. Then the handover (stage 14), which removes the process files from `main`: the evidence gate was a record of the work items' contracts and evidence (the run brief: "a record, not a control"), and goes with them: the change recorded. Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: the change recorded. Then the reviewer's check of the handover commit `e3ffbe6`, which found that DR-13's appendix and A5's link column still pointed at the removed DR-06: the change recorded.
- **Built now:** not code: the design's change log
- **Reviewer's class:** same. The change log only records the revisions (now also the stage 9 re-check and E-63 lines, both marked not reviewed by the operator); it states no rule. Addition at `95ea45c`, classed **same** by the reviewer: A change-log line recording the #475 change and that the text has not been reviewed by the operator; it states no rule. Addition at `f2909f5`, classed **same** by the reviewer: A change-log line recording the #482/#495 change and that the operator has not reviewed it; it states no rule. Addition at `89a9cb9`, classed **same** by the reviewer: The change-log line now also names the three new spec-target forms and docs/test-removals.md and still says the operator has not reviewed it; it states no rule. Addition at `64ccc76`, classed **same** by the reviewer: The change-log line now also names spec-target/dynamic and the re-check; it states no rule. Addition at `5e701b6`, classed **same** by the reviewer: A change-log line recording the #481/#483 change and that the operator has not reviewed it; it states no rule. Addition at `a1ff442`, classed **same** by the reviewer: A change-log line recording the G1/G2 revision and that the operator has not reviewed it; it states no rule. Addition at `aeb83ee`, classed **same** by the reviewer: A change-log line recording the fix round's design changes and that the operator has not reviewed them; it states no rule. Addition at `b056fbc`, classed **same** by the reviewer: A change-log line recording the owner's answers on #503 and that the operator has not reviewed it in a design review; it states no rule. Addition at `03e318d`, classed **same** by the reviewer: A change-log line recording the evidence gate's removal at handover and that the operator has not reviewed it; it states no rule. Addition at `e3ffbe6`, classed **same** by the reviewer: One change-log line records the handover's removal of the process files and of DR-06; no statement or commitment changes with it. Addition at `5d1ffac`, classed **same** by the reviewer: One added change-log line recording A5's link-column note; no statement or commitment changes with it. **Astra's class:** same. The change log identifies revisions and their approval status without independently imposing a rule. Addition at `95ea45c`: classed **same** by Astra: The change log records the operator’s decision on legacy runs and the text’s review status, while ci/plan.sh:21 implements the rule classed under DC-59. Addition at `f2909f5`: classed **same** by Astra: The change log records the new test-report and workflow checks and their review status, with enforcement in ci/tests-ran.ts:155 and scripts/checks/run-all.ts:28. Addition at `89a9cb9`: classed **same** by Astra: The edit adds the removal record, loop results, workflow allow-list, and spec-lint forms to the revision history without adding an independent requirement. Addition at `64ccc76`: classed **same** by Astra: The change log identifies the re-check and the dynamic-access rule whose enforcement lives at e2e/lint/spec-lint.ts:941. Addition at `5e701b6`: classed **same** by Astra: This history entry records the approval check, gate isolation, and the shared-identity risk, whose operative checks are classed under DC-59. Addition at `a1ff442`: classed **same** by Astra: This line records the full-title approval rule and the exceptions-file allowance enforced at ci/compare.py:315 and scripts/checks/gate-isolation.ts:28. Addition at `aeb83ee`: classed **same** by Astra: The history entry summarizes the interface, security, proxy-risk, and test changes and records their review status without independently changing a commitment. Addition at `b056fbc`: classed **same** by Astra: The change-log line records the five owner answers and the absence of a formal operator design review, leaving every approved commitment and test intact. Addition at `03e318d`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md). Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md). Addition at `5d1ffac`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## Change log

- Created with the design pull request.
- Revised in the same pull request after the consistency review and the two attacks; each change is listed against its finding in `docs/design-attack.md`.
````

</details>

### DC-67: `docs/system-design.md`, statement A2

- **Commits that changed it since the approval:** `64e2e2b`.
- **Now:** `docs/system-design.md` line 624.
- **Why, and who found it:** The promise that nothing is stored is narrowed to a transaction that rolls back. If a commit's acknowledgement is lost, the account remains, as on legacy (Astra X3-14, third attack).
- **Built now:** web/server/core/db/accounts.ts:34-62, web/server/core/accounts/create.ts:52-62
- **Reviewer's class:** weaker. I classed this same because a lost acknowledgement can happen under any implementation, but the 4 s deadline makes the case wider than the approved per-query timeout did, and DC-79 and DC-33 are already agreed weaker for exactly this ("nothing is stored" dropped); A2's "Any failure leaves none of them" is the same promise. The entry has no line saying the operator approved it, but the commit that made it (64e2e2b) precedes f7b0398, whose A2 reads "If the database commits and the acknowledgement is then lost, the account exists while the page says \"not created\", as on legacy (A25)" and which he approved. (Settled after Astra's class; it was same. Check on a broken rule: none needed: the mechanism is read in code and is already agreed for A25: web/server/core/db/deadline.ts:58-63 rejects at the deadline and closes the connections without waiting for a commit already sent (accounts.ts:54), so the caller answers "not created" while the server may commit.) **Astra's class:** weaker. The three writes remain atomic, but an unacknowledged commit at web/server/core/db/accounts.ts:54 can leave all three rows after a reported failure, narrowing the approved promise that any failure leaves none.
- **What was done:** The operator approved this text in his approving review of `f7b0398` (2026-12-04 22:59 UTC): its A2 text on a commit whose acknowledgement is lost, consistent with DC-79.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A2 **[C]** | An account, its `create` event and its blank profile are written in one transaction. Any failure leaves none of them. On success all three exist: the account active, one `create` event with its time, and a profile whose fields are empty strings. Signing in and signing out write nothing. | QR-07, QR-10, B-05, DR-01 | integration `[A2] [QR-07] a created account has one create event, a blank profile and is active`; `[A2] [QR-10] a failure after the account insert leaves no rows`; `[A2] [QR-10] a failure after the event insert leaves no rows`; `[A2] [QR-07] signing in and out writes no event` |
````

</details>

### DC-68: `docs/system-design.md`, statement A3

- **Commits that changed it since the approval:** `64e2e2b`, `aeb83ee`.
- **Now:** `docs/system-design.md` line 625.
- **Why, and who found it:** Only the lookup before the insert gives `duplicate`; a refused insert gives `not-created` (Astra X3-09, third attack). Then the closing reviews' findings #479 (a quadratic trim froze the application), #480 (no way to serve HTTPS: behind a proxy every client shared one attempt budget), #484 (a Host-rewriting or TLS proxy's form posts refused), #492 (limits keyed on the socket address), #493 (a console call could print typed values), #494 (sign-out by other methods untested) and #496 (defaults and headers pinned by no test): the trim scans each end once, with a test that a long inner run of white space takes milliseconds.
- **Built now:** web/server/core/accounts/create.ts:35-36,50,57
- **Reviewer's class:** same. The approved text already gave the race loser "not created"; the addition only says that "already in use" comes from the lookup before the insert (create.ts:36) and a refused insert is "not-created" (create.ts:57), which is what the approved test already required. Addition at `aeb83ee`, classed **stronger** by the reviewer: A3's check column adds unit '[A3] [A28] trimming a long inner run of white space takes milliseconds, and keeps the run'. normaliseEmail's trim set and results are unchanged (normalise.ts walks each end once over the same .NET set); restoring main's regex trim turned the test red (32 s). New protection against #479, nothing lost. **Astra's class:** same. The pre-insert lookup produces the duplicate message and a losing insert produces the creation-failed message, exactly the race outcome exercised at web/test/integration/create-account.test.ts:223. Addition at `aeb83ee`: classed **stronger** by Astra: Email normalization scans each end once using the approved whitespace set, and the added test checks that 200,000-character interior runs survive while each group of trim operations finishes in under 200 ms (web/server/core/accounts/normalise.ts:33, web/test/unit/core-rules.test.ts:29).

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A3 **[C]** | One function, `normaliseEmail`, trims the e-mail (the same white-space set as .NET's `Trim`). Creation, sign-in and the attempt limiter all use it. The stored e-mail keeps its letter case. Lengths are checked in code before any query, counted in UTF-16 units: the e-mail is accepted up to 128 characters after trimming. Uniqueness ignores letter case and is enforced by the database's unique constraint; when two creations race, the loser gets "Your account was not created. Please try again." (legacy's message for a failed insert). | S-01.01.04–05, S-01.01.09–10, S-01.02.08, QR-05, QR-06, B-02, B-03 | unit `[A3] normaliseEmail trims the .NET white-space set`; integration `[A3] creation, sign-in and the limiter treat padded and case-varied spellings of one address as one`; integration `[A3] the migrated database refuses a second address differing only in case`; integration `[A3] [QR-05] two simultaneous creations of one address on separate connections create one account, and the other is told "not created"`; parity `[S-01.01.04] [QR-05] an address that differs only in letter case is refused as already in use`; parity `[S-01.01.09] …` and `[S-01.01.10] …` (pins and new behaviour, see `docs/differences.md`) |
````

</details>

### DC-69: `docs/system-design.md`, statement A4

- **Commits that changed it since the approval:** `b5a6860`, `7666964`, `64e2e2b`.
- **Now:** `docs/system-design.md` line 626.
- **Why, and who found it:** a finding of the second attack on text the operator approved, kept after the separate API was withdrawn: Astra X2-15 showed that 2,000 bytes of UTF-8 do not bound the sealed cookie when JSON escapes the padding; the ceiling now counts the escapes; D-22 widened to match. Third attack: a test just inside and just outside the escaped limit, with names whose raw size is under 2,000 bytes (Astra X3-20).
- **Built now:** web/server/core/accounts/rules.ts:16-17,45-52, web/server/core/accounts/sign-in.ts:24
- **Reviewer's class:** weaker. The approved commitment that any typed name of up to 2,000 bytes in UTF-8 signs in is replaced by 2,000 bytes counted with JSON's escapes (rules.ts:46-51), so names under 2,000 UTF-8 bytes padded with characters JSON escapes (a vertical tab counts 6) are now refused at sign-in and creation, widening the D-22 regression beyond what was approved, though the cookie bound is now actually held and tested. **Astra's class:** weaker. The cookie-size test now covers escaped padding, but web/test/integration/create-account.test.ts:294 requires refusing some names that meet the approved raw-byte ceiling.
- **What was done:** The operator approved this text in his approving review of `f7b0398` (2026-12-04 22:59 UTC), where it was listed among the commitments changed since his first approval, so it is the approved design and stays as built.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A4 **[C]** | The header shows the sign-in name exactly as typed: not trimmed, letter case kept, white space kept. HTML character entities in it are shown decoded, as legacy shows them (B-16 kept; observed on legacy, OBS-08). It is rendered as text, never as markup. A typed name of up to 2,000 bytes in UTF-8, spaces included, signs in (this one limit is counted in bytes, not UTF-16 units, because it bounds a cookie); its sealed cookie stays under 4,096 bytes. A longer typed name is refused: at sign-in with the ordinary failure message, at creation with "not created". On legacy, a name padded past about 950 characters is redirected as if signed in but is not, at sign-in and at creation (B-82, OBS-12, OBS-13; fixed: D-21). A name padded with three-byte white space between about 667 and 950 characters signs in on legacy and is refused here (D-22). | S-01.02.08, S-01.04.02, B-16, B-82 | parity `[S-01.02.08] …` (upper-case name, read without trimming); parity `[S-01.04.02] …` (an entity in the name); unit `[A4] header name decodes entities and renders no markup`; integration `[A4] a typed name of 2,000 bytes signs in, and its cookie stays under 4096 bytes`; integration `[A4] a typed name over 2,000 bytes is refused with the ordinary message`; parity `[S-01.02.08] …` and `[S-01.01.10] …` (B-82 pins and new behaviour at sign-in and at creation, see `docs/differences.md`) |
````

</details>

### DC-70: `docs/system-design.md`, statement A9

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `64e2e2b`, `03830e3`, `3db0176`, `5f671ce`, `aeb83ee`.
- **Now:** `docs/system-design.md` line 631.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): the limiter inside `core`'s attempt functions (DR-02's summary amended). Also a finding of the second attack on text the operator approved, kept after the separate API was withdrawn: IPv4-mapped addresses would put every IPv4 client in one bucket (reviewer C2-08, Astra X2-11); they are unmapped before grouping. Third attack: one limiter instance (Astra X3-03); a ClientAddress made only from the socket peer, with a two-peer test for both forms (reviewer C3-07, Astra X3-04); every accepted spelling (Astra X3-05); the Kerberos post counts nothing (Astra X3-06); the place of the typed-name ceiling (reviewer C3-10); the confirmation is never counted (reviewer C3-11). Then the WI-6 contract drafter and implementer: the applicant-area guard (A22) is the guard legacy's order puts first; "Unknown Error" was only implied by sections 6 and 7 together; legacy's request-size result was observed on legacy (three proof runs) before the code: "Session Expiration" on the creation page, the framework's detail on the sign-in page; the tours now also visit the error pages and declare 500: the Kerberos post with markup-like text test added to the check column, since validation now runs before the Kerberos check. Then the stage 9.6 economy review by the reviewer (`docs/design-audit.md`): E-06, an address that is not an IP (a socket with no peer) is a group of its own, as `client-key.ts` already did. Then the stage 9.1 trace (`docs/trace.md`, "named but not found"): the check column named tests by titles no test has: the two e2e titles carry their story and declared status 429. Then the closing reviews' findings #479 (a quadratic trim froze the application), #480 (no way to serve HTTPS: behind a proxy every client shared one attempt budget), #484 (a Host-rewriting or TLS proxy's form posts refused), #492 (limits keyed on the socket address), #493 (a console call could print typed values), #494 (sign-out by other methods untested) and #496 (defaults and headers pinned by no test): the client is the socket's peer, or, from a trusted proxy, the rightmost forwarded address that is not itself a trusted proxy, read in one module (`client-address.ts`), with tests.
- **Built now:** web/server/core/accounts/sign-in.ts:21-60, web/server/core/accounts/create.ts:16-24, web/server/core/limits/client-key.ts:9-21, web/server/client-address.ts:14-16, web/app/routes/create-user.tsx:63-79, web/app/routes/login.tsx:44-56
- **Reviewer's class:** stronger. True that a mismatched confirmation takes no point (create-user.tsx:74-75), but approved section 9 groups that comparison with the required fields as "what the server repeats" of legacy's page validators, which A9 already placed before the point, and such a post does no look-up, hash or insert and reveals nothing, so every attempt that can create, test a password or learn whether an address is in use is still counted, on every spelling (create-account.test.ts:592) and with IPv4-mapped peers no longer sharing a bucket (client-key.ts:16). The mismatch rule is in the f7b0398 A9 the operator approved ("a mismatch is never counted, as legacy's page compares before its provider is called"); the entry's line names it as "the confirmation is never counted (reviewer C3-11)". (Settled after Astra's class; it was stronger. Check on a broken rule: Ran web/test/integration/create-account.test.ts -t "confirmation mismatch": passes (25 mismatches and blank posts take no point; the next 20 are answered and the 21st refused, :762-781). No break needed: the claim is what the test asserts.) Addition at `aeb83ee`, classed **stronger** by the reviewer: A9: the client is the socket peer, as approved, unless the peer is named in TRUSTED_PROXY_ADDRESSES (empty by default); then the rightmost X-Forwarded-For entry that is not a trusted proxy, an unreadable entry falling back to the peer, so a client still cannot choose its own key. The approved risk row already required trusting a proxy before any deployment behind one. Unit '[A9] a trusted proxy's peer gives the rightmost forwarded address…' and integration '[A9] [QR-12] behind a trusted proxy, … a client's own entries are not read' went red when the leftmost entry was read; unit '[A9] an untrusted peer's forwarding header is ignored…' and integration '[A9] [QR-12] a peer that is not a trusted proxy has its forwarding headers ignored' went red when any peer's header was read. The lint rule extends to req.ip and other forwarding headers in client-address.ts. **Astra's class:** weaker. Direct callers and more path spellings are covered, but web/test/integration/create-account.test.ts:762 requires a complete creation with mismatched confirmation to consume no point where approved A9 counted attempts after required-field validation. Addition at `aeb83ee`: classed **stronger** by Astra: Forwarding headers remain ineffective by default, while explicitly trusted peers are handled right-to-left with fallback to the socket peer on malformed input, and tests pin separate client budgets, resistance to client-supplied prefixes, and DR-07’s numerical limits (web/test/integration/behind-proxy.test.ts:89, web/test/integration/behind-proxy.test.ts:97, web/test/integration/behind-proxy.test.ts:112, web/test/unit/limits-policy.test.ts:6).
- **What was done:** Standing class: **weaker** (the reviewers differ; the weaker stands). The operator approved this text in his approving review of `f7b0398` (2026-12-04 22:59 UTC): its A9 text, "a mismatch is never counted", with its test.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A9 **[C]** | Sign-in and creation attempts go through the limiter inside the server code that handles the form, not through path-matched middleware, so every way of posting the form is counted (the page address and its `.data` address, for both forms).<br><br>The sign-in buckets are DR-07's:<br>- per account and client: 10 in 15 minutes;<br>- per account: 50 in 15 minutes;<br>- per client: 100 in 15 minutes.<br><br>Each refusal lasts 15 minutes. The order of checks is: request validation (A17), the required fields, then the client bucket. Only then is the name looked up; the account buckets are keyed by the account id when the name matches an account, and by the upper-cased normalised name otherwise. A point is taken from each bucket before the password is checked. If any bucket refuses, the points already taken for this attempt are given back, and the password is not checked. A successful sign-in gives back the points of that attempt. An attempt that fails because the database cannot be reached keeps its points.<br><br>Creation takes one point per attempt from a per-client bucket of 20 an hour, and never gives it back; it is taken after request validation and the required fields, before the password rule (A26), and a refusal lasts until the hour's window ends. Client addresses are grouped by IPv6 /64, and `X-Forwarded-For` is ignored.<br><br>A refusal re-renders the form with "Too many attempts. Please try again later." and status 429. The numbers are written once, as constants in `limits/policy.ts` (not configuration), and the tests run at those numbers. | QR-12, QR-13 (floor), DR-07 | integration `[A9] [QR-12] 50 parallel wrong sign-ins let at most the per-account-and-client limit reach the password check`; `[A9] [QR-12] each sign-in bucket blocks at its number, gives points back on success and expires`; `[A9] [QR-12] case variants of an unknown name share one bucket`; `[A9] [QR-12] clients in one IPv6 /64 share one bucket`; `[A9] [QR-13] creation limit per client expires`; `[A9] [QR-12] [QR-13] posts to the .data addresses of both forms are counted with the page posts`; e2e (new) `[S-01.02.05] [QR-12] repeated failed sign-ins are refused for a while @new-only`; e2e (new) `[QR-13] repeated account creations from one client are refused for a while @new-only` |
````

</details>

### DC-71: `docs/system-design.md`, statement A10

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `67f48de`, `7666964`, `a912b43`, `b520940`, `03830e3`, `8ced938`, `0ad6dd2`.
- **Now:** `docs/system-design.md` line 632.
- **Why, and who found it:** The nonce test's title gains its QR tag, so the trace links it (fourth consistency review, REV-10; the title itself was aligned with section 8 earlier, REV-08). Then the seventh consistency review (REV-14): the spike found that Express's default error handler replaces helmet's CSP, so the test of every kind of response names a 404 and a 500 raised in Express, and `/favicon.ico`. Then the eighth consistency review (REV-16): no Express-raised 404 remains with the default `fallthrough`; the plain-text 500 of a failed hand-off is named. Then the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-04: `GET /assets` and `GET /assets/` in the headers test. Then the WI-3 contract drafter and implementer: the spec lint requires a story id in each parity title, and the tours visit 404 pages, so they declare that status (section 9); a browser cancels script preloads on navigation; and `nosniff` refuses an HTML answer to a stylesheet request before any status is reported: the CSP tour carries its story and declared status; the integration test that no page loads a third-party script, even with the nonce (D-15 had no check that would fail if one returned), is added; the nonce-blocked negative control moves to `e2e-controls/`, since a spec cannot inject a script. Then the WI-6 contract drafter and implementer: the applicant-area guard (A22) is the guard legacy's order puts first; "Unknown Error" was only implied by sections 6 and 7 together; legacy's request-size result was observed on legacy (three proof runs) before the code: "Session Expiration" on the creation page, the framework's detail on the sign-in page; the tours now also visit the error pages and declare 500: the CSP tour declares 500 too. Then the stage 9.2 audit by the reviewer (`docs/design-audit.md`), fixed in stage 9.7: Node's own answers to a request it cannot parse (400, 431, 408) had no security headers; `listen` now writes them with helmet's headers, with a test. Then the reviewer's re-check of the stage 9 fixes (`docs/design-audit.md`), finding N5: no test showed Node's 408 answer; one is named.
- **Built now:** web/server/index.ts:29-48,69-86, web/test/integration/security-headers.test.ts:106,122-155, web/test/integration/page-frame.test.ts:268, e2e-controls/csp-nonce.control.spec.ts:7
- **Reviewer's class:** stronger. All approved header coverage and tests remain, and #468 adds a test that Node's own 408 (index.ts:75-77) carries the CSP, X-Frame-Options and nosniff (security-headers.test.ts:122-155, recorded as biting in docs/bite-results.yaml under fix2-408-*); I read but did not run it, since it needs the production build. **Astra's class:** stronger. The approved CSP, framing and sniffing protections extend to Node-generated responses, with wire tests for 400 and 431 and a listener-handler test for 408 at web/test/integration/security-headers.test.ts:122.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A10 **[C]** | Every response carries the security headers set by `helmet`, with the values of section 7: the CSP, `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`. This covers pages, redirects, errors, 404s, `.data` responses, `/health` and static files. The nonce is new on every response, and every script in a page carries that response's nonce. The CSP allows no inline script without the nonce, and no third-party host. | QR-18 (floor) | integration `[A10] [QR-18] every kind of response carries the security headers with their values`; integration `[A10] a production page's scripts carry the response's nonce, and two responses have different nonces`; e2e (new) `[A10] [QR-18] pages load with no CSP violation @new-only`; e2e (new) `[A10] [QR-18] a script without the nonce is blocked @new-only` (a negative control) |
````

</details>

### DC-72: `docs/system-design.md`, statement A12

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `64e2e2b`, `57aa730`, `5f671ce`.
- **Now:** `docs/system-design.md` line 634.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): the test route uses `insertAccount`, importable only by it; no skip flag, as the attack on DR-11-a asked. Third attack: the test routes' module exports only `mountTestRoutes`, which only `server/index.ts` imports; a path-resolving rule (reviewer C3-02, Astra X3-02). Then the WI-2 implementer, building the test routes and the single-process refusal: React Router answers OPTIONS on any unknown path with 405, so "every method … 404" contradicted section 6's "the same as an unknown path, for every method"; the statement now says the switched-off routes answer as an unknown path does, 404 and, for OPTIONS, 405. Then the stage 9.3 bite checks (knowledge base `records/BITE-01-stage9-bite-checks.md`) and the stage 9.2 audit by the reviewer (`docs/design-audit.md`), note 6: the setting is assigned only in `ci/start-app.sh` and the integration tests' set-up; the check's allowed files were narrowed to those (#462), since the workflow and the Playwright configs never assigned it.
- **Built now:** web/server/index.ts:130, web/server/testing/routes.ts:5-6,53, web/server/core/testing.ts, scripts/checks/test-routes-setting.ts:6, eslint.config.js:187-194,310, web/test/integration/test-routes.test.ts:87-88
- **Reviewer's class:** stronger. True that the test expects 405 for OPTIONS (test-routes.test.ts:87), but it also requires the answer to equal an unknown path's status, type and body (:88-90), and the second break shows that anything answering OPTIONS on the switched-off routes fails it, so the routes stay indistinguishable from an unknown path and change nothing, which is what A12 protects. 86f92c5 was self-contradictory: A12 said "every method ... 404" while section 6 said "the same as an unknown path, for every method", and React Router answers OPTIONS on any unknown path with 405. The OPTIONS wording (57aa730) came after f7b0398 and is not approved by the operator. (Settled after Astra's class; it was stronger. Check on a broken rule: Two breaks of web/server/index.ts:130: (1) mount the test routes whatever the setting: test-routes.test.ts FAILED ("unset" POST /__test/accounts: expected 201 to be 404); (2) with the routes off, answer OPTIONS on /__test/ with 200: FAILED ("unset" OPTIONS /__test/accounts: expected 200 to be 405). Reverted; at main 3 of 3 pass.) **Astra's class:** weaker. The routes remain inaccessible when disabled and match ordinary unknown paths, but web/test/integration/test-routes.test.ts:88 explicitly accepts 405 for OPTIONS where approved A12 required 404 for every method.
- **What was done:** Standing class: **weaker** (the reviewers differ; the weaker stands). The approved design contradicted itself (A12 against section 6). Asked of the operator in #477 (`design-change`, `answer-soon`); he agreed with the assumption on 2026-12-06 ("agree on assumption"), so 405 stands and D-29 in `docs/differences.md` is an `approved-change`.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A12 **[C]** | Test-only routes are mounted only when `TEST_ROUTES_ENABLED` is exactly `true`. Otherwise every method on `/__test/…` gets the not-found page with status 404, and nothing changes. The setting is assigned only in the CI workflow's test jobs and in the local test scripts. | QR-15 (floor), DR-09 | integration `[A12] [QR-15] with the setting unset, false or malformed, posts to both test routes get 404 and change no account or counter`; integration `[A12] with the setting true, both test routes work`; check `test-routes-setting` (CI step: finds every assignment of the setting and fails on one outside the allowed files; tested on a fixture that assigns it elsewhere) |
````

</details>

### DC-73: `docs/system-design.md`, statement A13

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `64e2e2b`, `57aa730`.
- **Now:** `docs/system-design.md` line 635.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): reuse is in-process only. Also a finding of the second attack on text the operator approved, kept after the separate API was withdrawn: the check's allowlist (C2-22). The allowlist also names the A13 test and the check's fixtures (REV-11). Third attack: the allowlist narrowed to the refusal module (Astra X3-17). Then the WI-2 implementer, building the test routes and the single-process refusal: the `single-process` check refused the word "cluster" in the work item's contract and evidence, which must quote the A13 test's title; `.agent/items/` joins the allowlist, and a fixture shows that anything else under `.agent/` is still refused.
- **Built now:** scripts/checks/single-process.ts:5-27, web/server/single-process.ts:10-13, web/test/integration/single-process.test.ts:39
- **Reviewer's class:** weaker. The approved 86f92c5 check failed on any "cluster" in the repository; the built check skips web/server/single-process.ts entirely (scripts/checks/single-process.ts:6,18), and the bite shows `cluster.fork()` there stays green. Some exemption was unavoidable, since the refusal must read cluster.isWorker, but the design since f7b0398 promises the exempt file reads "cluster.isWorker only" and nothing enforces that; I noted this before and should not have classed it same. The allowlist was approved by the operator at f7b0398 (A13 text there); its .agent/items/ entry (57aa730) came later and holds no code. (Settled after Astra's class; it was same. Check on a broken rule: Added `cluster.fork()` to web/server/single-process.ts and ran scripts/checks/single-process.ts check(): stayed green; the same line added to web/server/clock.ts failed it (2 errors). Branch deleted.) **Astra's class:** weaker. The worker guard still runs, but scripts/checks/single-process.ts:18 exempts the entire production guard file and checks directory without verifying that their uses of cluster are limited to refusal or detection.
- **What was done:** Restored in code in #478, as DC-25.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A13 **[C]** | The application runs as one Node process: no cluster, no second instance sharing a database. | DR-07 | integration `[A13] the application refuses to start as a cluster worker`; check `single-process` (`lint`: fails if `cluster`, `pm2`, or a replica count appears in the repository; fixture-tested). What no check can see, two copies started by hand, is audited at stage 9 by reading the start scripts, the workflows and the README. |
````

</details>

### DC-74: `docs/system-design.md`, statement A15

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `64e2e2b`, `413c5f7`, `3db0176`.
- **Now:** `docs/system-design.md` line 637.
- **Why, and who found it:** a finding of the second attack on text the operator approved, kept after the separate API was withdrawn: the health answer's 5 s bound equalled its checks' timeouts, so its test could not pass (reviewer C2-06, Astra X2-02); each check now has 4.5 s. Third attack: the checks run at once and own their cleanup; a database stall test (Astra X3-16). Then the WI-7 contract drafter's open points (D0, D2, D3, D5), decided by the coordinator, and the WI-7 implementer's build: Nodemailer's `verify()` has no abort and gives no handle on its connection, so the mail check hands it a socket of its own and destroys it when it answers. Then the stage 9.6 economy review by the reviewer (`docs/design-audit.md`): E-02 and E-79, the health handler logs each change of a dependency's state, which A15 did not say.
- **Built now:** web/server/health/index.ts:21-54, web/server/timing.ts:10-14, web/server/core/db/database.ts:33-40, web/server/mail/transport.ts:46-61, web/test/integration/health.test.ts:184,198
- **Reviewer's class:** stronger. The approved 5 s bound could not hold with checks of 5 s each, and now both checks run at once with 4.5 s deadlines (timing.ts:10), each owns its cleanup (transport.ts:48-61), and a database-stall test is added (health.test.ts:198), with every approved test kept. **Astra's class:** stronger. Concurrent dependency checks preserve the five-second response budget and web/test/integration/health.test.ts:198 additionally verifies cleanup and recovery after a database query stalls.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A15 **[C]** | `/health` answers 200 only when the database answers `SELECT 1` and the mail connection verifies; otherwise 503, naming the failing dependency. The database is checked on every call. The mail check is cached for 15 s after a success. After a failure it is tried again at most once a minute, with one attempt in flight at a time, so polls never drive repeated logins to the relay. The whole answer is bounded at 5 s; a dependency that has not answered by then counts as failing, and its connection is closed. The application starts and answers `/health` while either is down, and recovers when they return. `/health` is outside the attempt limits. | QR-11 (floor), DR-10 | integration, each on one running process with the clock moved: `[A15] [QR-11] health is unhealthy without database, and healthy again on the next call after it returns`; `[A15] [QR-11] health is unhealthy without mail relay, and healthy again within a minute after it returns`; `[A15] [QR-11] health is healthy with both`; `[A15] a relay that greets and then stalls gives 503 by the 5 s bound`; `[A15] 50 parallel polls with the relay down make one mail attempt` |
````

</details>

### DC-75: `docs/system-design.md`, statement A18

- **Commits that changed it since the approval:** `ec7ec8d`, `7666964`, `5f671ce`.
- **Now:** `docs/system-design.md` line 640.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): the migrations folder moves into `core/db/`. Then the stage 9.3 bite checks (knowledge base `records/BITE-01-stage9-bite-checks.md`): the table-types test is type-level, so it fails under `npm run typecheck`, not when run (bite a18-table-types).
- **Built now:** web/server/core/db/migrations/20261205000001_accounts.ts, scripts/checks/migrations-append-only.ts:4, web/test/unit/core-boundary.test.ts:94, package.json:19-23, .github/workflows/ci.yml:125
- **Reviewer's class:** same. A18 is not a commitment; the folder moved into core/db/ with the append-only check following it, and the table-types test is type-level and still fails CI through npm run typecheck (package.json:23, ci.yml:125). **Astra's class:** same. The relocated migrations remain append-only, and CI type-checks the column list that web/test/unit/core-boundary.test.ts:94 also compares with the expected schema.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A18 | The schema changes only through migrations under `web/server/db/migrations/`. An applied migration is never edited, renamed or deleted. The migrated schema matches the expected schema: columns, types, lengths, nullability, collation and keys. The hand-written table types list the same columns. Migrations run with their own connection settings: a long request timeout, which the application's pool does not have. | DR-04 | integration `[A18] the migrated schema matches schema.expected.json` (read from the database's catalogue); unit `[A18] the table types list the columns of schema.expected.json`; integration `[A18] migrations run from empty with the CLI's own configuration, and a second run changes nothing`; check `migrations-append-only` (CI step: on a pull request, no file under the migrations folder that exists on `main` has changed, moved or gone; fixture-tested) |
````

</details>

### DC-76: `docs/system-design.md`, statement A19

- **Commits that changed it since the approval:** `ec7ec8d`, `7666964`, `64e2e2b`, `8ced938`.
- **Now:** `docs/system-design.md` line 641.
- **Why, and who found it:** The clock is `web/server/clock.ts`, one instance passed to core, the session and health (reviewer C3-06, Astra X3-10, third attack). Then the stage 9.2 audit by the reviewer (`docs/design-audit.md`), fixed in stage 9.7: the database deadline read `performance.now()`, which the lint did not cover; the clock gains `elapsed()`, the lint covers `Date()`, `performance.now` and `process.hrtime`, and the build's date stamp is named.
- **Built now:** web/server/clock.ts:5-8, web/server/index.ts:172, web/server/core/db/deadline.ts:56,71, eslint.config.js:71-103, web/test/lint/eslint-rules.test.ts:191-216, web/vite.config.ts:6
- **Reviewer's class:** stronger. Everything approved is still enforced (Date.now/new Date and the SQL clock functions are refused outside clock.ts, fixture-tested) and the lint now also refuses Date(), performance.now and process.hrtime, with the database deadline timed on the injected clock's elapsed() (deadline.ts:56). **Astra's class:** stronger. The clock now supplies monotonic elapsed time for deadlines, and the lint fixtures additionally reject direct use of `Date()`, `performance.now()` and `process.hrtime` outside the clock module.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A19 | The application's own code gets the current time only from the injected clock: `Date.now()` and `new Date()` appear only in the clock module, and no query uses the database's clock. Libraries that keep their own time (iron-session's expiry, the limiter's windows) are moved in tests by Vitest's fake timers, together with the injected clock. | DR-04 | lint `no-restricted-syntax` for `Date.now` / `new Date()` outside the clock module, and for `GETDATE`, `SYSUTCDATETIME` and `CURRENT_TIMESTAMP` in SQL strings (fixture-tested) |
````

</details>

### DC-77: `docs/system-design.md`, statement A23

- **Commits that changed it since the approval:** `ec7ec8d`, `7666964`, `64e2e2b`, `2038937`, `0ad6dd2`.
- **Now:** `docs/system-design.md` line 645.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): the database only in `core/db/`, reached only through `core`. Third attack: the tests’ own database harness and the migration configuration as named pairs; a path-resolving rule (reviewer C3-04, Astra X3-11, X3-12). Then the stage 9.5 classing by the reviewer (DC-77): the text said only `web/test/support/db.ts` uses Kysely among the tests, but several tests use its `sql` and types, and the lint covers production code only; the text now says what holds and that the tests' single connection is audited, not enforced. Then the reviewer's re-check of the stage 9 fixes (`docs/design-audit.md`), finding N5: a re-export of `core/db/` through `core/index.ts` passed every check; a path rule and its fixture test now refuse it.
- **Built now:** eslint.config.js:11,135-139,171-200,209-217,244-251,309-311, web/test/lint/eslint-rules.test.ts:218-240
- **Reviewer's class:** stronger. Production code is held as approved (kysely/tedious only under core/db/, routes never reach repositories, by resolved path), and #468 adds a lint zone refusing any re-export of core/db/ through core/index.ts (eslint.config.js:209-217) with a fixture test that passes here (eslint-rules.test.ts:231-234), which closes the approved 'also not through a re-export' wording more fully than before, so the class rises from same to stronger. (Re-checked after the stage 9 fixes; it was same.) **Astra's class:** stronger. Resolved-path zones preserve the production database boundary across aliases, and web/test/lint/eslint-rules.test.ts:231 checks that even a type re-export through the public core entry is refused.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A23 | Only the modules under `web/server/db/` use Kysely and the database connection. Route modules import domain modules, never `server/db/`, also not through a re-export. | DR-04 | lint `no-restricted-imports` for `kysely` and `tedious` outside `web/server/db/`, and for `server/db/` from `app/` (fixture-tested, including a route that imports a repository) |
````

</details>

### DC-78: `docs/system-design.md`, statement A24

- **Commits that changed it since the approval:** `b5a6860`, `7666964`, `64e2e2b`, `a912b43`, `5f671ce`, `f2909f5`, `89a9cb9`, `64ccc76`, `b55565d`, `3602921`.
- **Now:** `docs/system-design.md` line 646.
- **Why, and who found it:** The host block aborts foreign origins before a request leaves, in the common fixture only (Astra X3-19, third attack). the eighth consistency review (REV-16): the audit names the driver rules for box titles and for a hover followed by another action (round-4 attack C4-07, C4-08). Then the ninth consistency review (REV-17): the box-title rule as §9 states it since X4-11. Then the stage 9.3 bite checks (knowledge base `records/BITE-01-stage9-bite-checks.md`): the resolver rule and the mail readers had no check that would fail; the two controls are named (#461). Then the closing reviews' findings #482 (a feature broken with its tests deleted or skipped left the pipeline green) and #495 (continue-on-error and `|| true` in the workflow passed every check): the spec lint refuses `.project`, `.projects` and `process` in a spec, so a test cannot return early on one application and count as parity. Then the reviewer's gate review of #499 (comment 7451294366), each gap shown by a run: a test moved to `e2e/pending/` or deleted unnamed passed, a loop's failing testcase could pass, `|| echo`, `| tee`, `shell: bash {0}`, `set +o errexit` and `if: ${{ false }}` on Compare passed the workflow check, and `test.info()`, `globalThis` and `.constructor` passed the spec lint: the spec lint also refuses `.info`, `testInfo`, a callback's second parameter, `globalThis`, `global` and `.constructor` in a spec. Then the reviewer's re-check of #499 (comment 7451567741), each gap shown by a run: `${{ '||' }} true`, a quoted `"if"` key and a one-line step passed the workflow check, nothing tested that CI runs the removal check, and `eval`, `Reflect.get` and `test["in" + "fo"]` passed the spec lint: the spec lint also refuses `eval`, `Function`, `Reflect`, `Proxy`, `arguments` and a computed member key in a spec. Then the reviewer's second re-check of #499 (comment 7451715293): escapes in expressions, a one-line step list, an explicit key, `shopt -ou`, `bash -xc`, `bash --norc -c` and `node -e` passed the workflow check, and `const { constructor: c } = driver` passed the spec lint: a member taken by destructuring counts as read in a spec, and `Object` joins the dynamic names. Then the reviewer's third re-check of #499 (comment 7451895723): `/bin/bash -c`, `bash <<<`, `npx -c` and `npm exec -c` passed, a gate's command split by a line break or empty quotes escaped the gate test, a duplicate `if` key read as the last, the fail-closed branch for an unreadable workflow had no test, and two destructuring forms passed the spec lint: a member destructured in an assignment, or by a quoted computed key, counts as read; a computed key in a destructuring that is not a literal is refused.
- **Built now:** e2e/fixtures.ts:45-53, e2e/host-block.ts:4, e2e/playwright.config.ts:11-12,22, e2e/lint/spec-lint.ts:22-58, e2e-controls/host-block.control.spec.ts:8-53, e2e-controls/mail-reader.control.spec.ts:33, .github/workflows/ci.yml:233-238
- **Reviewer's class:** stronger. Every approved rule is still linted (retries 0, workers 1, no interception, no test-route reads) and the host block now also aborts foreign requests before they leave (fixtures.ts:53), with control tests for the resolver rule and the mail readers that run in CI. Addition at `f2909f5`, classed **stronger** by the reviewer: A24 gains the spec-lint forms spec-target/project and spec-target/process, each with fixtures that turn red when the rule is removed, and loses nothing approved. The new words 'a test cannot ask which application it runs on' overstate the check: a destructured `project` from test.info(), `globalThis.process`, `driver.constructor.name` and `JSON.stringify(test.info())` all pass the spec lint (shown in my review of #499). The text should be narrowed, or the lint widened, with the fixes. Addition at `89a9cb9`, classed **stronger** by the reviewer: A24 gains spec-target/test-info (.info, testInfo, a test or hook callback's second parameter), spec-target/global (globalThis, global) and spec-target/constructor, each with a fixture that turns red when its rule is removed; the text now leaves ways the lint does not know to the stage 9.3 audit instead of claiming a test cannot ask. Nothing approved is lost. Residual escape hatches (eval, Function, Reflect, arguments, computed test[...]) are finding R4 on PR #499. Addition at `64ccc76`, classed **stronger** by the reviewer: A24 gains spec-target/dynamic (eval, Function, Reflect, Proxy, arguments, a computed member key), with three fixtures that turn red when it is removed, and names Object.keys shape reads as audited at stage 9.3. Nothing approved is lost. Destructuring `{ constructor: c } = driver` still passes (finding R6 on PR #499). Addition at `b55565d`, classed **stronger** by the reviewer: A24 adds that a member taken by destructuring counts as read, and Object joins the dynamic names, each with a fixture that turns red when removed. Nothing approved is lost. A computed literal key in a binding and assignment destructuring still pass (finding R10 on PR #499). Addition at `3602921`, classed **stronger** by the reviewer: A24 adds that a member taken by destructuring counts as read in an assignment and by a quoted computed key, and that a non-literal computed key in a destructuring is spec-target/dynamic, each with a fixture that turns red when removed. Nothing approved is lost. Nested array and for-of assignment destructuring still pass (a recommended follow-up on PR #499). **Astra's class:** stronger. Single-worker, zero-retry execution remains, while independent controls verify that foreign traffic is stopped before delivery and the mail reader distinguishes messages on either side of its mark. Addition at `f2909f5`: classed **stronger** by Astra: Parity lint adds checks for project metadata and the process environment, with fixtures for all three forms through which a spec could identify its target and skip its assertions (e2e/lint/spec-lint.ts:940, web/test/lint/spec-lint.test.ts:45). Addition at `89a9cb9`: classed **stronger** by Astra: Lint now catches test metadata read through `.info`, `testInfo`, or a second callback parameter, as well as global-object and constructor access, with a fixture for each route to target-specific behavior (e2e/lint/spec-lint.ts:918, e2e/lint/spec-lint.ts:945, web/test/lint/spec-lint.test.ts:48). Addition at `64ccc76`: classed **stronger** by Astra: The dynamic-access rule adds checks for `eval`, `Function`, `Reflect`, `Proxy`, `arguments`, and nonliteral member keys, with fixtures exercising evaluation, reflection, and a constructed key (e2e/lint/spec-lint.ts:1002, web/test/lint/spec-lint.test.ts:53). Addition at `b55565d`: classed **stronger** by Astra: Destructured bindings now receive the same member checks as direct reads, and lint flags `Object` introspection, with fixtures for both ways of identifying the driver (e2e/lint/spec-lint.ts:221, e2e/lint/spec-lint.ts:999, web/test/lint/spec-lint.test.ts:56). Addition at `3602921`: classed **stronger** by Astra: Lint now recognizes protected members in destructuring assignments and quoted computed keys, and flags a dynamically chosen destructuring key, with distinct fixtures for all three cases (e2e/lint/spec-lint.ts:227, e2e/lint/spec-lint.ts:1012, web/test/lint/spec-lint.test.ts:58).

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A24 | Parity specs talk only to drivers. Drivers navigate, fill and read. They never assert, retry, intercept requests or read a test route, and they never return a fixed value in place of a reading. `given…` setup actions return nothing to assert on, and their failures start with `setup:`. There are no retries on either target, and one worker. The host block fails a test on a response from, or a navigation to, a foreign host (section 9). | parity contract, run brief | spec lint (`e2e/lint`, with a fixture per rule): `retries: 0` and `workers: 1` in the Playwright config, no `page.route` or `context.route` in drivers, no `/__test/` outside `given…` actions, and naming; the host-block control test; what the lint cannot see is audited at stage 9.3 by breaking each reader once (section 9) |
````

</details>

### DC-79: `docs/system-design.md`, statement A25

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `67f48de`, `7666964`, `64e2e2b`, `8ced938`, `0ad6dd2`.
- **Now:** `docs/system-design.md` line 647.
- **Why, and who found it:** a finding of the second attack on text the operator approved, kept after the separate API was withdrawn: "about 6 s" did not follow from the pool's timeouts (reviewer C2-06, Astra X2-02). Third attack: each query's timeout is the time left before a 4 s deadline, so a slow working query is not refused at 1.5 s (Astra X3-15); `cancelTimeout`, no waiting for the rollback, the connection destroyed (Astra X3-13); a lost commit acknowledgement kept as legacy has it (Astra X3-14). The trade: a query slower than the whole 4 s deadline is now refused, where legacy waits up to 30 s (section 11). Then the stage 9.2 audit by the reviewer (`docs/design-audit.md`), fixed in stage 9.7: a refusal by a database that answers (not an outage) at the sign-in or duplicate lookup gave the 500 error page, where legacy gives its ordinary messages (`CAESDOMembershipProvider.cs:375-381,880-886`). Then the reviewer's re-check of the stage 9 fixes (`docs/design-audit.md`), finding N1: the test that creation hashes before its database operation is named.
- **Built now:** web/server/core/db/timing.ts:9-21, web/server/core/db/deadline.ts:60-90, web/server/core/db/errors.ts:13-24, web/server/core/accounts/sign-in.ts:29-41, web/server/core/accounts/create.ts:32-63, web/server/messages.ts:14-26, web/test/integration/core-database-failures.test.ts:76-236, web/test/unit/creation-hashing.test.ts:24-51
- **Reviewer's class:** weaker. Against 86f92c5 the approved [C] promise 'nothing is stored' is still dropped, since the deadline answers 'not created' without waiting for a commit already sent (deadline.ts:68-73) and the text accepts that an account may exist while the page says 'not created'; #468 does not change this, it only moves hashing before the operation (create.ts:32-39) so a hash queue can no longer exhaust the deadline, which helps but restores nothing, and it means the creation answer is now hash time plus up to 4 s rather than inside 4 s, still within the 6 s test for a single request (the operator approved this text in his review of f7b0398, so the disposition stands). **Astra's class:** weaker. A four-second database deadline can reject formerly admissible work, and a lost commit acknowledgement can produce the ordinary failure response even though the account exists, contrary to the approved storage guarantee.
- **What was done:** The operator approved A25 as it read at `f7b0398` (his approving review of 2026-12-04 22:59 UTC, where it was listed among the commitments changed since his first approval); the weakening against `86f92c5` that the reviewer names (the page may say "not created" while a commit already sent goes through) was in that text, so it stays as built. The later commits `8ced938` and `0ad6dd2` (stage 9: the mapping of a refusal by a database that answers as legacy's provider does, and the hashing order) were made after his approval and are not reviewed by him (closing-review finding #487). They go to him in `docs/owner-decisions.md`.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A25 **[C]** | The data layer tells three database outcomes apart: not found (no row), duplicate (`RequestError` 2627 or 2601), and unavailable (`ConnectionError`, a request timeout, or the pool's `TimeoutError`). The pool fails fast: `propagateCreateError` on, acquire timeout 5 s, connect timeout 3 s, request timeout 5 s. A request therefore fails within about 6 s while the database is down or hangs. A database error message is never logged raw (A11). When the database cannot be reached, sign-in shows the ordinary failure message ("Your login attempt was not successful. Please try again."). At creation, any failure of the creation transaction shows "Your account was not created. Please try again.", whether the database is unreachable or an insert is refused (legacy's provider maps every failed insert to it). Nobody is signed in and nothing is stored. A visitor already signed in keeps the frame and the header while the database is down, since no page reads it (D-20). | QR-10, S-01.02.04, S-01.01.08 | integration `[A25] [QR-10] database refused, pool exhausted, or query hanging: sign-in and creation answer within 6 s with their ordinary messages and change nothing`; integration `[A25] a refused insert that is not a duplicate shows "not created"`; integration `[A25] a signed-in visitor keeps the frame while the database is down` |
````

</details>

### DC-80: `docs/system-design.md`, statement A26

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `67f48de`, `7666964`, `03830e3`, `5f671ce`.
- **Now:** `docs/system-design.md` line 648.
- **Why, and who found it:** A sign-in name's 255 limit is after trimming, as A4 and D-21 require (third consistency review, REV-08); the typed-name ceiling is counted as A4 now counts it, with JSON's escapes (fifth consistency review, REV-11). Then the WI-6 contract drafter and implementer: the applicant-area guard (A22) is the guard legacy's order puts first; "Unknown Error" was only implied by sections 6 and 7 together; legacy's request-size result was observed on legacy (three proof runs) before the code: "Session Expiration" on the creation page, the framework's detail on the sign-in page; the tours now also visit the error pages and declare 500: what a request over 11,000 KB gets, as legacy shows it, with the three body-limit specs. Then the stage 9.1 trace (`docs/trace.md`, "named but not found"): the check column named tests by titles no test has: the parity title carries its story id.
- **Built now:** web/server/core/accounts/rules.ts:11-17,45-76, web/server/validation/request-validation.ts:14-15,35-43,73, web/test/unit/core-rules.test.ts:48,77, web/test/integration/errors.test.ts:371, e2e/specs/accounts.spec.ts:334,1923,1940
- **Reviewer's class:** weaker. Approved A26 at 86f92c5 counted the typed e-mail's ceiling as "up to 2,000 bytes in UTF-8"; it is now counted with JSON's escapes (rules.ts:46-51, used at :70), so inputs inside the approved limit are refused, the same narrowing DC-69 and DC-96 are agreed weaker for. The other changes (the 255 after trimming, the over-limit body as legacy shows it) add tests. The entry has no line saying the operator approved it, but the f7b0398 A26 he approved already reads "counted in bytes as the name is written inside the sealed cookie". (Settled after Astra's class; it was stronger. Check on a broken rule: Ran web/test/integration/create-account.test.ts -t "vertical tabs": passes, i.e. a name under 2,000 raw UTF-8 bytes padded with vertical tabs is refused at creation and sign-in (:294-300). No break needed.) **Astra's class:** weaker. The oversized-form behavior gains coverage consistent with the legacy account in D-05, but web/test/integration/create-account.test.ts:294 proves that A26 now refuses some creation inputs inside its approved raw-byte limit.
- **What was done:** The operator approved A26 as it read at `f7b0398` (his approving review of 2026-12-04 22:59 UTC): its text counting the name limit with JSON's escapes, consistent with DC-69. The later commits `03830e3` (WI-6: the over-limit body as legacy shows it) and `5f671ce` (stage 9: check columns) were made after his approval and are not reviewed by him (closing-review finding #487). They go to him in `docs/owner-decisions.md`.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A26 **[C]** | The field limits and their order are legacy's. At creation, the password rule is checked first, on the password after trimming (legacy trims it, `CAESDOMembershipProvider.cs:263`): 8 or more characters, at least one that is not a letter or digit, with letters and digits as .NET's `char.IsLetterOrDigit` classes them (any script; `:279-285`). Then the lengths: e-mail up to 128, question up to 255, answer up to 128, after trimming; then the typed e-mail, before trimming, up to 2,000 bytes in UTF-8 (A4). Anything longer gets "Your account was not created. Please try again." Only then is the address checked for a duplicate ("already in use"). The password has no upper limit at creation (S-01.01.02). At sign-in, a name longer than 255 fails as a wrong password does. Unlike legacy, a password of any length that creation accepted can be used to sign in (B-81 fixed, D-18). All lengths are counted in UTF-16 units, as legacy counts them, except the typed-name ceiling of A4, which is counted in UTF-8 bytes because it bounds the size of a cookie. A request body larger than legacy's limit (11,000 KB, `Web.config` `maxRequestLength`) gets the error page. | QR-06, S-01.01.02, S-01.01.09, S-01.02.04, B-81 | unit `[A26] [QR-06] field limits at creation and sign-in, on both sides of each boundary`; unit `[A26] the password rule: a non-Latin letter, an inner space, 7 and 8 characters`; integration `[A26] a 100,000-character password creates an account and signs in through both pages`; integration `[A26] a body over 11,000 KB gets the error page`; parity `[S-01.01.09] …`; parity `[A26] a short password with a duplicate address gets the password message`; parity `[S-01.02.04] …` (B-81 pin and new behaviour, see `docs/differences.md`) |
````

</details>

### DC-81: `docs/system-design.md`, statement A29

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `67f48de`, `7666964`, `64e2e2b`.
- **Now:** new, `docs/system-design.md` line 651.
- **Why, and who found it:** Not a rule: the row records that A29 to A32 are not used, because the withdrawn separate-API proposal and DR-11's alternatives used those numbers (reviewer C3-15).
- **Built now:** not code: a row recording that the numbers A29 to A32 are unused
- **Reviewer's class:** same. The row states no rule and changes nothing any commitment protects. **Astra's class:** same. The numbering note at docs/system-design.md:644 imposes no runtime behavior or test.

**Approved:** nothing; this is new.

### DC-82: `docs/system-design.md`, statement A33

- **Commits that changed it since the approval:** `64e2e2b`.
- **Now:** new, `docs/system-design.md` line 652.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): new, the boundary of the shared rules. Made exact by the fifth consistency review (REV-11) and the third attack (reviewer C3-01 to C3-05, C3-08, C3-12, C3-13; Astra X3-01 to X3-03, X3-07, X3-08): a path-resolving lint rule, no dynamic import, one instance, an opaque handle, input checked by core itself, texts by operation.
- **Built now:** web/server/core/index.ts:1-19, web/server/messages.ts:10-27, eslint.config.js:105-106,140-200,305-322, web/test/unit/core-boundary.test.ts:13-74, web/test/integration/core-limits.test.ts:394,446, web/test/integration/sign-in.test.ts:419
- **Reviewer's class:** stronger. A new commitment that adds protection (rules and limits applied inside core for every caller, a lint-enforced boundary with fixtures, direct-core limit tests) and removes none; the unit and lint tests pass on main. **Astra's class:** stronger. The typed boundary gives callers one validated input path and one limiter instance, and direct-core tests now exercise both operations' quotas without going through a page.

**Approved:** nothing; this is new.

### DC-83: `docs/decisions/DR-01-account-store.md`

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `094aec5`, `e3ffbe6`.
- **Now:** `docs/decisions/DR-01-account-store.md`.
- **Why, and who found it:** The status line says approved (it said proposed), and appendix A's note names record DSN-02, which holds the inputs of DR-11's subagents. Both were edited in `ec7ec8d`, with the separate-API revision, and kept when it was withdrawn; the change log records them. The decision and summary are as approved. Then the spike `spike/dr-01-answer-compare` (commit `c9c475e`, record SPK-07), run after the operator's answer on Q-36 (#414), "the assumption is fine; proceed on it": appendix A's alternative c gains a note that trim and upper-casing matches legacy's comparison only for printable-ASCII answers, and appendix D summarises the spike; the decision, the summary and the normaliser are unchanged. Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: appendix A's note on the parity contract names the archived path; a line in the record's change log says so. The decision and summary are as approved.
- **Built now:** not code: status line, appendix A note and appendix D (spike summary); the normaliser is unchanged at web/server/core/accounts/normalise.ts:31
- **Reviewer's class:** same. git diff 86f92c5..HEAD shows the decision and summary untouched; the spike only documents that the approved trim-then-upper-case comparison matches legacy for printable ASCII, and changes no code. Addition at `e3ffbe6`, classed **same** by the reviewer: Only appendix A's note on where the parity contract is kept (now its archived path in the knowledge base) and one change-log line; the decision and summary are byte-identical to before the commit, and no commitment rests on the note. **Astra's class:** same. Using DR-01's appendix D account of the legacy SQL comparison, the spike records Unicode differences while retaining the approved trim-and-uppercase normalizer implemented at web/server/core/accounts/normalise.ts:31. Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-01-account-store.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-84: `docs/decisions/DR-02-application-shape.md`

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `a912b43`, `92a16ff`, `e3ffbe6`.
- **Now:** `docs/decisions/DR-02-application-shape.md`.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): the status line (approved, and amended in part by DR-11 where its summary places the attempt limiter in the actions), the appendix note naming record DSN-02, and the change log. A first edit of this record's decision and summary in `ec7ec8d` was reverted in `b5a6860` (reviewer C2-01). Then the seventh consistency review (REV-14): the status line says the same of DR-11. Then the operator's approval of the revised design at `f7b0398` (review 6198055470, `docs/design-review-log.md`, round 5): the status line says DR-11 is approved. Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: appendix A's note on the parity contract names the archived path; a line in the record's change log says so. The decision and summary are as approved.
- **Built now:** not code: status line and change log; the amendment it names is built at web/server/core/accounts/sign-in.ts:21-22 and create.ts:22
- **Reviewer's class:** same. Decision and summary are unchanged (git diff shows only the status line, the appendix note and the change log), and what the amended rule protected, every way of posting counted, still holds with the limiter inside core's two operations. Addition at `e3ffbe6`, classed **same** by the reviewer: Only appendix A's note on where the parity contract is kept (now its archived path in the knowledge base) and one change-log line; the decision and summary are byte-identical to before the commit, and no commitment rests on the note. **Astra's class:** same. The decision and summary are preserved as approved, while the operative change in where attempts count is assessed at DC-70. Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-02-application-shape.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-85: `docs/decisions/DR-03-sign-in-session.md`

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `3db0176`, `e3ffbe6`.
- **Now:** `docs/decisions/DR-03-sign-in-session.md`.
- **Why, and who found it:** The status line says approved, and appendix A's note names record DSN-02; both edited in `ec7ec8d` and kept. `ec7ec8d` also edited this record's decision and summary for the separate API, which the rules forbid for an approved record; `b5a6860` restored them (reviewer C2-01), and `7666964` removed the status line's note that the API amended this record. The decision and summary are as approved. Then the stage 9.6 economy review by the reviewer (`docs/design-audit.md`): E-43, appendix A notes the cookie wrapper in `auth/session.ts`; decision and summary unchanged. Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: appendix A's note on the parity contract names the archived path; a line in the record's change log says so. The decision and summary are as approved.
- **Built now:** web/server/auth/session.ts:43-74
- **Reviewer's class:** same. Only an appendix 'As built' note was added; the cookie is still made by iron-session with httpOnly, secure, sameSite lax and 120 minutes (session.ts:43-56), and the wrapper only drops an earlier same-name Set-Cookie so a sign-in or sign-out replaces a renewal. Addition at `e3ffbe6`, classed **same** by the reviewer: Only appendix A's note on where the parity contract is kept (now its archived path in the knowledge base) and one change-log line; the decision and summary are byte-identical to before the commit, and no commitment rests on the note. **Astra's class:** same. The wrapper removes an earlier pending cookie of the same name and delegates the replacement to iron-session, preserving the original sealing, cookie attributes and renewal mechanism. Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-03-sign-in-session.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-86: `docs/decisions/DR-04-data-access.md`

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `e3ffbe6`.
- **Now:** `docs/decisions/DR-04-data-access.md`.
- **Why, and who found it:** Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: appendix A's note on the parity contract names the archived path; a line in the record's change log says so. The decision and summary are as approved.
- **Built now:** not code: status line, appendix note on DSN-02 and change log
- **Reviewer's class:** same. git diff shows the decision and summary as approved; only record-keeping lines changed. Addition at `e3ffbe6`, classed **same** by the reviewer: Only appendix A's note on where the parity contract is kept (now its archived path in the knowledge base) and one change-log line; the decision and summary are byte-identical to before the commit, and no commitment rests on the note. **Astra's class:** same. The modified record text leaves the approved Kysely, tedious, migration tooling and clock decision intact. Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-04-data-access.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-87: `docs/decisions/DR-05-legacy-defects.md`

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `5f671ce`, `e3ffbe6`.
- **Now:** `docs/decisions/DR-05-legacy-defects.md`.
- **Why, and who found it:** The status line says approved (it said proposed), and appendix A's note names record DSN-02, which holds the inputs of DR-11's subagents. Both were edited in `ec7ec8d`, with the separate-API revision, and kept when it was withdrawn; the change log records them. The decision and summary are as approved. Then the operator's answer "yes" on question #2 (one unprefixed legacy account, `fac01`), which DR-05 named as its reason to revisit, applied at stage 9 with the pin of PR #461 and the attack on DR-14's alternatives: the status line says DR-14 replaces one line of the summary; decision and summary unchanged. Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: appendix A's note on the parity contract names the archived path; a line in the record's change log says so. The decision and summary are as approved.
- **Built now:** not code: status line, appendix note and change log (the replacing line is DR-14's, its own entry DC-129)
- **Reviewer's class:** same. Decision and summary are unchanged; the status line only points to DR-14, which is classed in its own entry. Addition at `e3ffbe6`, classed **same** by the reviewer: Only appendix A's note on where the parity contract is kept (now its archived path in the knowledge base) and one change-log line; the decision and summary are byte-identical to before the commit, and no commitment rests on the note. **Astra's class:** same. The status identifies the one superseded staff-login line while leaving the approved defect-selection rule and historical summary intact. Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-05-legacy-defects.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-88: `docs/decisions/DR-06-addresses.md`

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `e771a9f`, `e3ffbe6`.
- **Now:** removed from the repository as superseded; its line stays in `docs/decisions/README.md`, and the knowledge base keeps a copy.
- **Why, and who found it:** Then the operator's answer to question #419, "No, I missed this is the Decision Record. We should remove the .aspx" (2026-12-04, after his approval of `f7b0398`): the status line says DR-13 replaces it; its decision and summary stay as approved. Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: the record, superseded by DR-13, is removed as the run brief asks of superseded records; its line stays in `docs/decisions/README.md`, and the knowledge base keeps a copy.
- **Built now:** not code: the record is removed (its approved text: `git show 86f92c5:docs/decisions/DR-06-addresses.md`); its index line stays in docs/decisions/README.md; the replacement is built at web/server/legacy-addresses.ts:19-29 and classed under DR-13 (DC-114)
- **Reviewer's class:** same. (The earlier texts below were written while the record was still in the repository.) DR-06's decision and summary stay as approved and its return-address check still holds (web/server/return-path.ts:23-30); the change of addresses is DR-13's own entry. Addition at `e3ffbe6`, classed **same** by the reviewer: The removed record was superseded by DR-13 (the operator's answer on #419) and the run brief asks that superseded records be removed with an index line, which docs/decisions/README.md keeps, pointing to 86f92c5 and the knowledge base. What DR-06 committed and still stands is held without it: the return-address check by A5 [C] (web/server/return-path.ts, its tests unchanged), ReturnUrl in any letter case and the permanent redirects by DR-13's decision and A36 [C]. Nothing a commitment protected or tested loses its protection or its test. **Astra's class:** same. (Written while the record was still in the repository.) DR-06 retains the approved address decision for comparison and directs readers to DR-13 for the operative replacement. Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-06-addresses.md`). Its decision and summary are as approved there; the whole record is removed, not edited.

### DC-89: `docs/decisions/DR-07-attempt-limits.md`

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `e3ffbe6`.
- **Now:** `docs/decisions/DR-07-attempt-limits.md`.
- **Why, and who found it:** Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: appendix A's note on the parity contract names the archived path; a line in the record's change log says so. The decision and summary are as approved.
- **Built now:** not code: status line, appendix note on DSN-02 and change log
- **Reviewer's class:** same. git diff shows the decision and summary as approved; only record-keeping lines changed. Addition at `e3ffbe6`, classed **same** by the reviewer: Only appendix A's note on where the parity contract is kept (now its archived path in the knowledge base) and one change-log line; the decision and summary are byte-identical to before the commit, and no commitment rests on the note. **Astra's class:** same. The amended record metadata changes none of its approved limiter library, bucket sizes, windows or single-process requirement. Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-07-attempt-limits.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-90: `docs/decisions/DR-08-page-frame.md`

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `a912b43`, `92a16ff`, `e3ffbe6`.
- **Now:** `docs/decisions/DR-08-page-frame.md`.
- **Why, and who found it:** The status line says approved (it said proposed), and appendix A's note names record DSN-02, which holds the inputs of DR-11's subagents. Both were edited in `ec7ec8d`, with the separate-API revision, and kept when it was withdrawn; the change log records them. The decision and summary are as approved. Then the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): the status line says that DR-12 replaces in part its summary lines on copying legacy's logos and images, and the change log records it. The decision and summary are as approved. Then the seventh consistency review (REV-14): the status line names the three summary lines and appendix A's "Assets" line. Then the fourth attack (round 4, `docs/design-attack.md`), the reviewer's finding C4-14: the status line names every appendix line that ports, copies or compares legacy's look.  Then the operator's approval of the revised design at `f7b0398` (review 6198055470, `docs/design-review-log.md`, round 5): the status line says DR-12 is approved. Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: appendix A's note on the parity contract names the archived path; a line in the record's change log says so. The decision and summary are as approved.
- **Built now:** not code: status line, appendix note and change log (the look itself is DR-12, entry DC-107; web/app/root.tsx:2)
- **Reviewer's class:** same. Decision and summary are unchanged; the status line records the operator-approved replacement of the image lines by DR-12, which is classed in its own entry. Addition at `e3ffbe6`, classed **same** by the reviewer: Only appendix A's note on where the parity contract is kept (now its archived path in the knowledge base) and one change-log line; the decision and summary are byte-identical to before the commit, and no commitment rests on the note. **Astra's class:** same. The status identifies the image and appearance provisions governed by DR-12 while preserving the original decision text for comparison. Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-08-page-frame.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-91: `docs/decisions/DR-09-test-setup.md`

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `f19cead`, `e3ffbe6`.
- **Now:** `docs/decisions/DR-09-test-setup.md`.
- **Why, and who found it:** The status line says approved, and appendix A's note names record DSN-02; both edited in `ec7ec8d` and kept. `ec7ec8d` also edited this record's decision and summary for the separate API, which the rules forbid for an approved record; `b5a6860` restored them (reviewer C2-01), and `7666964` removed the status line's note that the API amended this record. The decision and summary are as approved. Then the stage-7 spec writer for sign-in found that appendix A's `givenApplicantAccount({ prefix }) → { email, password, question, answer }` contradicts A24 (setup returns nothing): a note gives the driver's shape, `givenApplicantAccount({ email, password }) → void`; the decision and summary are unchanged. Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: appendix A's note on the parity contract names the archived path; a line in the record's change log says so. The decision and summary are as approved.
- **Built now:** e2e/drivers/driver.ts:55, e2e/drivers/new.ts:28, e2e/drivers/legacy.ts:27, web/server/config.ts:118
- **Reviewer's class:** same. The appendix note aligns the driver's setup shape with A24 (returns nothing); the decision and summary, including test routes off unless TEST_ROUTES_ENABLED is 'true' (config.ts:118), are unchanged. Addition at `e3ffbe6`, classed **same** by the reviewer: Only appendix A's note on where the parity contract is kept (now its archived path in the knowledge base) and one change-log line; the decision and summary are byte-identical to before the commit, and no commitment rests on the note. **Astra's class:** same. Both setup implementations return `Promise<void>`, aligning the appendix with the already approved prohibition on asserting a setup result while preserving the opt-in switch. Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-09-test-setup.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-92: `docs/decisions/DR-10-mail-and-health.md`

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `e3ffbe6`.
- **Now:** `docs/decisions/DR-10-mail-and-health.md`.
- **Why, and who found it:** Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: appendix A's note on the parity contract names the archived path; a line in the record's change log says so. The decision and summary are as approved.
- **Built now:** not code: status line, appendix note on DSN-02 and change log
- **Reviewer's class:** same. git diff shows the decision and summary as approved; only record-keeping lines changed. Addition at `e3ffbe6`, classed **same** by the reviewer: Only appendix A's note on where the parity contract is kept (now its archived path in the knowledge base) and one change-log line; the decision and summary are byte-identical to before the commit, and no commitment rests on the note. **Astra's class:** same. The changed record lines leave the mail TLS, certificate, authentication and health commitments intact. Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-10-mail-and-health.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-93: `docs/decisions/DR-11-shared-rules.md`

- **Commits that changed it since the approval:** `7666964`, `64e2e2b`, `a912b43`, `92a16ff`, `e3ffbe6`.
- **Now:** new, `docs/decisions/DR-11-shared-rules.md`.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): new record, `not reviewed by the operator`, replacing the withdrawn `DR-11-separate-api.md`; the same alternatives, attack and spike as its appendix. Third attack: the decision and summary say what the rules serve and who reuses them (reviewer C3-09, Astra X3-24), and state the lint's cost (C3-16). Then the seventh consistency review (REV-14): the status line says the operator reviewed it in his approving review of `33df10d` and that it is not yet approved, since that review asked for one more change; the change log records it. Then the operator's approval of the revised design at `f7b0398` (review 6198055470, `docs/design-review-log.md`, round 5): the status line says he approved it. Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: appendix A's note on the parity contract names the archived path; a line in the record's change log says so. The decision and summary are as approved.
- **Built now:** web/server/core/ (index.ts:1-19, accounts/sign-in.ts:16-60, accounts/create.ts:15-63), eslint.config.js:171-200,305-322, web/test/integration/core-limits.test.ts:394,446
- **Reviewer's class:** same. A new commitment record that keeps everything the approved DR-02 protected (every post counted) and adds a lint-enforced single entry with the limits applied to any later caller, tested by calling core directly. Addition at `e3ffbe6`, classed **same** by the reviewer: Only appendix A's note on where the parity contract is kept (now its archived path in the knowledge base) and one change-log line; the decision and summary are byte-identical to before the commit, and no commitment rests on the note. **Astra's class:** stronger. Moving the existing limiter into the shared operations preserves counting for every caller reaching those operations and adds direct-call quota tests, with the changed pre-operation form exemptions assessed under A9. Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).

**Approved:** nothing; this is new.

### DC-94: `docs/decisions/README.md`

- **Commits that changed it since the approval:** `ec7ec8d`, `7666964`, `64e2e2b`, `a912b43`, `e771a9f`, `5f671ce`, `e3ffbe6`.
- **Now:** `docs/decisions/README.md`.
- **Why, and who found it:** the operator's request in his review round of 2026-12-04 for rules all of the application can reuse, and his answer to question #424 ("shared rules are fine"), decided in DR-11 (shared rules): DR-11 added to the index, with a line for its withdrawn version, a separate API (reviewer C3-17). Then the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): DR-12 added to the index. Then the seventh consistency review (REV-14): the three DR-08 lines named as in DR-12. Then the eighth consistency review (REV-16): every DR-08 appendix line on legacy's look named, as in DR-08's status line. Then the operator's answer to question #419, "No, I missed this is the Decision Record. We should remove the .aspx" (2026-12-04, after his approval of `f7b0398`): DR-13 added to the index, replacing DR-06. Then the operator's answer "yes" on question #2 (one unprefixed legacy account, `fac01`), which DR-05 named as its reason to revisit, applied at stage 9 with the pin of PR #461 and the attack on DR-14's alternatives: DR-14 added to the index. Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: DR-06's line stays without a link, saying where the approved record is.
- **Built now:** not code: index lines added for DR-11 to DR-14
- **Reviewer's class:** same. Only index lines were added; no approved line changed and no commitment is affected. Addition at `e3ffbe6`, classed **same** by the reviewer: DR-06's index line is kept, its link replaced by a note that it was removed as superseded and where the approved record is; the paragraph on DR-13 records the removal. No commitment rests on the index. **Astra's class:** same. The added links locate DR-11 through DR-14 without independently altering a decision. Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/README.md`). The approved lines that changed, quoted in full:

````markdown
| [DR-06](DR-06-addresses.md) | Addresses and the return address |
````

### DC-95: `docs/differences.md`, D-21

- **Commits that changed it since the approval:** `67f48de`, `7666964`, `af4e9f6`.
- **Now:** `docs/differences.md` line 42.
- **Why, and who found it:** The byte count of the typed-name ceiling, as A4 now counts it (Astra X2-15, second attack).
- **Built now:** web/server/core/accounts/rules.ts:45-52, web/test/unit/core-rules.test.ts:27, web/test/integration/create-account.test.ts:257,293, web/test/integration/sign-in.test.ts:427, e2e/specs/accounts.spec.ts:760-783,1327-1349
- **Reviewer's class:** weaker. Approved D-21 at 86f92c5 said the new application "signs in any typed name up to 2,000 bytes in UTF-8"; it now counts JSON's escapes (rules.ts:46-47), so some names inside that promise are refused (create-account.test.ts:294). The cookie bound is now really held, but a user-observable promise of the approved row is narrower, as DC-96 records for D-22. The entry has no operator line; the f7b0398 differences.md D-21 already read "counted as the name is written inside the sealed cookie (A4)". (Settled after Astra's class; it was stronger. Check on a broken rule: Same run as DC-80 (create-account.test.ts "vertical tabs" passes). No break needed.) **Astra's class:** weaker. Using D-21's account of legacy ticket overflow, ordinary-space cases remain pinned but web/test/integration/create-account.test.ts:294 contradicts the approved row's promise for every name inside 2,000 raw UTF-8 bytes.
- **What was done:** The operator approved this text in his approving review of `f7b0398` (2026-12-04 22:59 UTC): its D-21 text, consistent with DC-96.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| D-21 | **A name padded with many spaces, at sign-in and at creation.** On legacy, a typed name padded past about 950 characters is sent on as after a success, with no message, but the visitor is not signed in: the ticket carrying the typed name is too big for the browser to keep. At creation the account is stored all the same. The new application signs in any typed name up to 2,000 bytes in UTF-8 (A4). It refuses a longer one with "Your login attempt was not successful. Please try again." at sign-in, and with "Your account was not created. Please try again." at creation, storing nothing. | B-82 ([#421](https://github.com/schraj/rr-c4-app/issues/421)) | `legacy-bug` | OBS-12, OBS-13 case 3; `Web.config:93` | legacy pins (sign-in with 1,000 and 3,000 trailing spaces; creation with 1,000: not signed in, no message) and new specs (1,000: signed in; 3,000: the message; creation with 3,000: "not created"): the sign-in ones under S-01.02.08, the creation ones under S-01.01.10 |
````

</details>

### DC-96: `docs/differences.md`, D-22

- **Commits that changed it since the approval:** `b5a6860`, `7666964`.
- **Now:** `docs/differences.md` line 43.
- **Why, and who found it:** Widened: the escaped length also covers control characters such as the vertical tab (Astra X2-15, second attack).
- **Built now:** web/server/core/accounts/rules.ts:45-52, web/test/integration/create-account.test.ts:293
- **Reviewer's class:** weaker. The listed regression grows: with JSON escapes counted (rules.ts:46-47), a name padded with about 333 or more vertical tabs (or other escaped control characters) is now refused where legacy and the approved UTF-8 count both signed it in, so A4's [C] 'a typed name signs in' is kept for fewer inputs than approved, though for characters no applicant types by accident. **Astra's class:** weaker. Against the approximately 950-character legacy boundary quoted in D-22, charging six bytes per vertical tab extends the regression to names inside both the legacy bound and the originally approved raw-byte limit.
- **What was done:** The operator approved this text in his approving review of `f7b0398` (2026-12-04 22:59 UTC), where it was listed among the commitments changed since his first approval, so it is the approved design and stays as built.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| D-22 | **A name padded with three-byte white space.** The new application's ceiling for a typed name (A4) is 2,000 bytes, because the name travels in the sign-in cookie. Legacy's ceiling is about 950 characters, whatever the characters. So a name padded with white space that takes three bytes in UTF-8 (for example U+3000, the ideographic space) to between about 667 and 950 characters signs in on legacy and is refused here. With ordinary spaces the new ceiling is higher than legacy's. | A4 | **regression** | OBS-12 (legacy's ceiling) | integration `[A4] a typed name over 2,000 bytes is refused with the ordinary message` (new side). No legacy pin: the boundary depends on characters no applicant types by accident. **Recommendation:** accept. The other choice is to keep the padding out of the cookie, which would make the header differ from legacy (A4). |
````

</details>

### DC-97: `docs/quality-requirements.md`, QR-06

- **Commits that changed it since the approval:** `7666964`.
- **Now:** `docs/quality-requirements.md` line 27.
- **Why, and who found it:** "after trimming" added to the sign-in name limit, as A26 and S-01.02.04 say (fifth consistency review, REV-11).
- **Built now:** web/server/core/accounts/rules.ts:74-76, web/server/core/accounts/sign-in.ts:26-28, web/test/unit/core-rules.test.ts:48
- **Reviewer's class:** same. 'After trimming' aligns the sign-in name limit with legacy's provider and with A26; the limit, its test and every other field limit are unchanged. **Astra's class:** same. Reading the legacy provider limit from the repository's quoted evidence, the clarified 255-unit test applies to the normalized lookup name and preserves sign-in for padded addresses accepted at creation.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| QR-06 | Field limits are those of the stories: at creation, e-mail ≤ 128, security question ≤ 255 and security answer ≤ 128 characters after trimming, and no upper limit on the password (`S-01.01.02`, `S-01.01.09`, `S-01.01.10`); at sign-in, a name over 255 characters fails as a wrong password does (`S-01.02.04`). A value accepted at creation never leaves an account that cannot be signed in to with what the user typed (legacy breaks this for e-mails of 51–128 characters, B-02, and for passwords over 128 characters, B-81). | Provider limits `Recruitment.Providers/CAESDOMembershipProvider.cs:262-268,333-361,436-452`; long password observed (OBS-10, bug B-81); e-mail column `nvarchar(50)` (`CreateScheema.sql:155,1111`); truncation observed (OBS-01, bug B-02). The e-mail limit of the new application is decided in the design. | unit: `[A26] [QR-06] field limits at creation and sign-in, on both sides of each boundary`; parity: the specs of `S-01.01.09`, `S-01.01.10` and `S-01.02.04` (titles fixed when the specs are written). |
````

</details>

### DC-98: `docs/quality-requirements.md`, QR-12

- **Commits that changed it since the approval:** `ec7ec8d`, `67f48de`, `7666964`, `64e2e2b`, `4927b68`.
- **Now:** `docs/quality-requirements.md` line 43.
- **Why, and who found it:** Test titles: the IPv4-mapped test (reviewer C2-08), the renamed spellings test and the two-peer test of A9, and the direct-core test of A33 (third attack; sixth consistency review, REV-13). Then the stage 9.1 trace (named but not found), fixed in #467 (`4927b68`): the named e2e title carries its declared status, `@document-status-429`.
- **Built now:** web/test/integration/core-limits.test.ts:394 (and the A9 bucket tests in that file), web/test/integration/create-account.test.ts (spellings and two-peer tests), web/test/integration/sign-in.test.ts (IPv4 on :: test), e2e/specs/accounts.spec.ts (S-01.02.05 limit spec)
- **Reviewer's class:** stronger. Every approved test is still present (the .data test widened to every spelling the router accepts) and tests for two real peers with forged forwarding headers, IPv4-mapped addresses and direct calls to core are added. **Astra's class:** stronger. The original sign-in quota and browser refusal remain tested, with additional direct-core, route-spelling and real-peer tests for how the budget is shared.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| QR-12 | **floor** Repeated failed sign-ins are limited: after a number of failures for one account or from one client within a window, further attempts are refused for a while, with a message, even with the right password. Numbers are set in the design. | Legacy has no limit: 12 wrong passwords then the right one signed in (OBS-02; `CAESDOMembershipProvider.cs:41-42`, bug B-04). Observable change → `approved-change`. | e2e (new): `[S-01.02.05] [QR-12] repeated failed sign-ins are refused for a while @new-only`; integration: `[A9] [QR-12] each sign-in bucket blocks at its number, gives points back on success and expires`, `[A9] [QR-12] 50 parallel wrong sign-ins let at most the per-account-and-client limit reach the password check`, `[A9] [QR-12] [QR-13] posts to the .data addresses of both forms are counted with the page posts`, `[A9] [QR-12] case variants of an unknown name share one bucket`, `[A9] [QR-12] clients in one IPv6 /64 share one bucket`. |
````

</details>

### DC-99: `docs/quality-requirements.md`, QR-13

- **Commits that changed it since the approval:** `b5a6860`, `7666964`, `64e2e2b`, `4927b68`.
- **Now:** `docs/quality-requirements.md` line 44.
- **Why, and who found it:** Test titles: the spellings and two-peer tests of A9 and the direct-core test of A33 (third attack; sixth consistency review, REV-13). Then the stage 9.1 trace (named but not found), fixed in #467 (`4927b68`): the named e2e title carries its story and its declared status, `@document-status-429`.
- **Built now:** web/test/integration/core-limits.test.ts:446 (and 'creation limit per client expires' in that file), web/test/integration/create-account.test.ts (spellings and two-peer tests), e2e/specs/accounts.spec.ts (QR-13 limit spec)
- **Reviewer's class:** stronger. The approved e2e and expiry tests remain and the creation limit is now also tested across every post spelling, two peers and a direct call to core. **Astra's class:** stronger. The browser and expiry checks remain, and web/test/integration/core-limits.test.ts:446 additionally requires the twenty-first direct creation to be refused.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| QR-13 | **floor** Repeated account creations from one client are limited in the same way. | Legacy: none (NoBot control present but never checked, `RecruitmentWeb/Login/CreateUser.aspx:6`, `.cs:25-56`). Observable change → `approved-change`. | e2e (new): `[QR-13] repeated account creations from one client are refused for a while @new-only`; integration: `[A9] [QR-13] creation limit per client expires`. |
````

</details>

### DC-100: `docs/quality-requirements.md`, QR-18

- **Commits that changed it since the approval:** `b5a6860`, `67f48de`, `7666964`, `1fe011c`, `b520940`, `96ba8bc`.
- **Now:** `docs/quality-requirements.md` line 54.
- **Why, and who found it:** The nonce test's title tagged [QR-18] (fourth consistency review, REV-10).
- **Built now:** web/test/integration/security-headers.test.ts, web/test/integration/nonce.test.ts, e2e/specs/accounts.spec.ts:1734-1740, e2e-controls/csp-nonce.control.spec.ts:7, .github/workflows/ci.yml:233-238
- **Reviewer's class:** stronger. All approved tests still exist; the nonce test moved to e2e-controls, which CI runs as a failing step (ci.yml:233-238), and the no-violation spec now also covers the 404 and 500 pages. **Astra's class:** stronger. The separately run CI control proves that an unnonced script is blocked and a nonced one executes, while the browser CSP tour now includes error documents.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| QR-18 | **floor** Every response carries a content security policy, forbids framing (`frame-ancestors 'none'` and `X-Frame-Options: DENY`) and forbids content sniffing (`X-Content-Type-Options: nosniff`). | Legacy sends none of these (OBS-01, response headers). Not visible on the page → `approved-change` listed for completeness. | integration: `[A10] [QR-18] every kind of response carries the security headers with their values`; e2e (new): `[A10] [QR-18] pages load with no CSP violation @new-only`, `[A10] [QR-18] a script without the nonce is blocked @new-only`; integration: `[A10] a production page's scripts carry the response's nonce, and two responses have different nonces`. |
````

</details>

### DC-101: `docs/system-design.md`, section 2. The requirements it answers

- **Commits that changed it since the approval:** `a912b43`, `fd66647`, `5f671ce`.
- **Now:** `docs/system-design.md` line 91.
- **Why, and who found it:** the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): S-01.04.03 crit. 2 now reads the "View Positions" button by its name, since the new page has no image. Then the WI-5 contract drafter, reading the creation stories against the design (notes D2, D5, D10): S-01.01.05 crit. 3's "uses the applicant pages" half leads to pages not built, so it joins the not-preserved table. Then the operator's answer "yes" on question #2 (one unprefixed legacy account, `fac01`), which DR-05 named as its reason to revisit, applied at stage 9 with the pin of PR #461 and the attack on DR-14's alternatives: S-01.04.06 is built as a `legacy-bug` pair (D-27); criterion 2 waits on #463.
- **Built now:** e2e/specs/accounts.spec.ts:472,1559,1808-1821
- **Reviewer's class:** stronger. S-01.04.06 is now built as a legacy-bug pair where it was not built, S-01.01.05 criterion 3's unbuilt half is now reported as not preserved rather than counted, and the View Positions check reads the button by name under the operator-approved D-25; nothing approved is dropped. **Astra's class:** stronger. The two staff-name tests add protection using DR-14's documented legacy evidence, although criterion 2 remains unpinned and ci/compare.py:259 can count the story as preserved once both one-sided tests are excused.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 2. The requirements it answers

| Feature | Stories | Built? |
|---|---|---|
| F-01.01 Create an applicant account | S-01.01.01 – S-01.01.11 | built. S-01.01.08 criterion 3 (creation needs the staff permission database) is not reproduced: the staff part is not built, so there is no staff database. It is reported as not preserved (see the note at the top of `docs/differences.md`). |
| F-01.02 Sign in with e-mail and password | S-01.02.01 – S-01.02.08 | built. In S-01.02.07, the Kerberos link does nothing for someone signed in, as on legacy; for anyone else it leads to "not available" (DR-08), because staff sign-in (S-09.01.01) is not built. |
| F-01.03 Sign out | S-01.03.01 | built |
| F-01.04 Header, menu, home page and page frame | S-01.04.01 – S-01.04.04 | built, with links to unbuilt features leading to "not available" (DR-08) |
| F-01.04 | S-01.04.05 (pages load third-party scripts) | **built without the scripts**: the pages exist, the scripts are removed. A proposed regression pending Q-03 (#5) (D-15). |
| F-01.04 | S-01.04.06 (applicant named like a staff login) | **not built**: there are no staff roles in the slice. An applicant account holds applicant access only (DR-05; question #2, Q-02 #4). |
| F-01.07 Error page and unhandled errors | S-01.07.01 – S-01.07.03 | built. S-01.07.02 criterion 1 (a tampered or expired page state leads to "Session Expiration") has no counterpart, because the new application keeps no page state (D-19). |
| F-01.05, F-01.06 Password reset and change | all | **not built** (section 13) |

**Criteria the slice cannot meet, because the page they lead to is not built.** Each is reported as *not preserved* in `docs/parity-final.md`, with its reason, and is not hidden by a driver or an exception. What can be tested of the same criterion is tested.

| Story, criterion | What legacy does | What the new application does | What is tested on both |
|---|---|---|---|
| S-01.02.06 crit. 2, first half | After sign-in from an applicant page, the visitor lands on that page. | The visitor lands on the same address, which shows "Not available in this version". | That a return address is followed, with `/Error.aspx?reason=<x>` as the return address, read by the error type shown (section 9). |
| S-01.02.01 crit. 3, second half | "Forgot Password?" leads to password reset. | It leads to "Not available in this version" (F-01.05 is not built). | The link and its text. |
| S-01.04.03 crit. 2 | "View Positions" opens the public position list. | It leads to "Not available in this version" (E-02 is not built). | That the image link is present, with its text. |
| S-01.04.01 crit. 3 and S-01.04.02 crit. 2, for the destinations of "In Progress Applications" and "View Positions" | They open the applicant's applications and the position list. | "Not available in this version". | The menu items and, signed out, the sign-in page with the return address. |

An acceptance-criterion-level test plan, one row per criterion of every slice story (target, action, what is read, exception if any), is the first output of stage 7 (`parity-e2e write`). It is checked against this section before the first spec is proven on legacy, and preservation is counted per criterion.

Quality requirements QR-01 to QR-20 all apply. QR-14 (limits on password reset and change) is not built, because its features are not built. Section 15 maps each requirement to the statements and tests that hold it, and `docs/trace.md` will be generated from the tests.
````

</details>

### DC-102: `docs/system-design.md`, section 10. Fit with the organization's standards

- **Commits that changed it since the approval:** `a912b43`, `2038937`.
- **Now:** `docs/system-design.md` line 524.
- **Why, and who found it:** the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): legacy's look is not kept; Simple.css's default theme is the one styling approach. Then the seventh consistency review (REV-14): the footer named with the frame. Then the stage 9.5 classing by the reviewer (DC-102): legacy's paths are kept without `.aspx` since DR-13; the sentence still said paths.
- **Built now:** not code: wording; the look it describes is web/app/root.tsx:2 (DR-12, classed in DC-107), the paths without .aspx web/server/legacy-addresses.ts:1-29
- **Reviewer's class:** same. The section records the operator's #415 instruction approved at f7b0398 and protects nothing new or less; the stale 'paths ... are kept' I noted is now corrected to 'its paths without .aspx, DR-13' (system-design.md:519), matching legacy-addresses.ts. **Astra's class:** same. The section restates the operator's theme and address decisions without introducing an organizational standard or an independent check.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 10. Fit with the organization's standards

None are given. Where a convention was needed, the conventional choice for a TypeScript/React/Node application was taken and named in a decision record or in section 8: npm workspaces, Vitest, Playwright, ESLint with the TypeScript rules, and Prettier. Legacy's own conventions that a user can see (paths, texts, the frame) are kept because of the first priority, not as a standard.
````

</details>

### DC-103: `docs/system-design.md`, statement A11

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `a912b43`, `03830e3`, `8ced938`, `0ad6dd2`.
- **Now:** `docs/system-design.md` line 633.
- **Why, and who found it:** the fourth attack (round 4, `docs/design-attack.md`), the reviewer's finding C4-03: an error Express raises is logged with the request's own path, before any hand-off, with a test. Then the eighth consistency review (REV-16): the plain-text 500 of a failed hand-off, and the Express-raised render and hand-off tests tagged `[A11]`. Then the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-06, X4-20 and X4-21: the last-resort text, an aborted transfer after headers, and address-like path segments masked in the log. Then the WI-6 contract drafter and implementer: the applicant-area guard (A22) is the guard legacy's order puts first; "Unknown Error" was only implied by sections 6 and 7 together; legacy's request-size result was observed on legacy (three proof runs) before the code: "Session Expiration" on the creation page, the framework's detail on the sign-in page; the tours now also visit the error pages and declare 500: a request-limit refusal on a common page is not logged, as legacy clears that error first; an error already handed off is not logged again. Then the stage 9.2 audit by the reviewer (`docs/design-audit.md`), fixed in stage 9.7: an address in a path segment with a bad percent-escape reached the log through the router's URIError message; such an error is logged by class and status, addresses are masked in other messages, and its status 400 (legacy's too) is stated. Then the reviewer's re-check of the stage 9 fixes (`docs/design-audit.md`): a path segment holding `%40` that cannot be decoded was logged unmasked (a departure); it is masked, and its test named.
- **Built now:** web/server/errors.ts:11-21,68-78, web/server/express-errors.ts:22-29,40-64, web/app/entry.server.tsx:58-60, web/server/validation/request-validation.ts:73-78, web/test/integration/errors.test.ts:78,120,152,169,212,234,265, web/test/unit/errors.test.ts:7,41,51,62-70
- **Reviewer's class:** stronger. True that errors.test.ts:265-300 accepts a plain-text 500 when the hand-off fails and a cut transfer when headers are already sent, but those are the cases where the error page cannot be shown at all (rendering it is what failed; the status line has gone out), the plain text carries the error page's sentences, status 500, the security headers and no internals, and the bite shows every ordinary error must still get the themed page. Path masking is wider (errors.ts:19, unit/errors.test.ts:62-70). Both fallbacks are in the f7b0398 A11 the operator approved ("if the hand-off ... fails, a fixed plain text with the same sentences and status 500 ... if the error comes after the headers were sent, the transfer is aborted"). (Settled after Astra's class; it was stronger. Check on a broken rule: Made the Express error handler answer the plain text instead of handing off (web/server/express-errors.ts:63) and ran web/test/integration/errors.test.ts: 3 tests FAILED (ordinary Express-raised errors and the 400 path expect text/html from the error page), so plain text is accepted only where the hand-off itself fails. Reverted; branch deleted.) **Astra's class:** weaker. Redaction and single logging improve, but web/test/integration/errors.test.ts:265 accepts plain text or an interrupted transfer in cases where approved A11 promised the error page with status 500.
- **What was done:** Standing class: **weaker** (the reviewers differ; the weaker stands). The operator approved this text in his approving review of `f7b0398` (2026-12-04 22:59 UTC): its A11 text on the plain-text fallback and the cut transfer.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A11 **[C]** | An unexpected error shows the user only the error page (`S-01.07.01` texts, "Unknown Error"), with status 500. It is logged once, on the server, with time, method, path (without its query string), error class, and a message and stack from which values are removed. Database messages are replaced by their error number, because error 2628 echoes the value. No form value or e-mail address is logged, on standard output or standard error. A request-validation refusal and a not-found are not logged. No error e-mail is sent. Tests run against the production build, never a development server. | QR-09, B-06, S-01.07.02 | integration `[A11] [QR-09] an unexpected error is logged once with path and time, and the response shows no internals`; integration `[A11] [QR-09] values in a failing database message reach neither the log, standard error nor the response` (synthetic marker values); integration `[A11] a request-validation refusal and a 404 are not logged`; parity `[S-01.07.03] …` (B-06 pin and new behaviour) |
````

</details>

### DC-104: `docs/system-design.md`, statement A21

- **Commits that changed it since the approval:** `a912b43`, `e771a9f`, `5f671ce`.
- **Now:** `docs/system-design.md` line 643.
- **Why, and who found it:** the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): "the home images" become "the three home buttons, which are image buttons on legacy"; the behaviour is unchanged. Then the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-02 and X4-03: without script, the home buttons post the home page to itself, as on legacy, and a server refusal shows the "*", each with a parity test. Then the operator's answer to question #419, "No, I missed this is the Decision Record. We should remove the .aspx" (2026-12-04, after his approval of `f7b0398`): the home buttons post to `/`. Then the stage 9.1 trace (`docs/trace.md`, "named but not found"): the check column named tests by titles no test has: the five parity titles carry their story ids; the missing-field spec is one per form.
- **Built now:** web/app/routes/home.tsx:14-16,22-46, web/app/components/form-fields.tsx:12, web/app/behaviour.css:1-2, e2e/specs/accounts.spec.ts:228,931,1458,1581
- **Reviewer's class:** stronger. The no-script forms, kept fields and no-password rules are unchanged; the home buttons now post the home page to itself (home.tsx:14,22), which is legacy's actual no-script result for image buttons, and the server-rendered '*' after a no-script refusal (form-fields.tsx:12) adds behaviour, both held by new parity tests (accounts.spec.ts:228,931,1581). **Astra's class:** stronger. The no-script forms retain their approved behavior and the new home-button test verifies the self-POST already described in approved section 6, using DR-12's quoted account of the legacy image buttons.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A21 **[C]** | The sign-in and creation forms work without client script, as a full-page POST. With script, each runs legacy's browser-side checks without posting, before and after hydration (section 9). The server repeats exactly legacy's server-side checks (section 9), so a post without script gets legacy's no-script result. Neither form carries the HTML `required` or `maxlength` attribute (`noValidate`). After a server-side refusal the form comes back with the e-mail, user name, question and answer as typed, the password fields emptied, and "Remember me" keeping its state. A password never appears in a response, in its HTML or in its hydration data. The postback links (Sign In, Create Account, Logout, and the home images) do nothing without script, as on legacy. | S-01.01.01, S-01.01.04, S-01.02.01, S-01.02.04, S-01.03.01, S-01.04.01, S-01.04.03 | parity `[S-01.01.01] …` and `[S-01.02.01] …` ("*", no request made, password kept: the fixture counts requests); parity `[S-01.02.04] …` (what is kept after a failure); parity `[A21] sign-in and account creation work with script turned off`; parity `[A21] without script, creation with an empty confirmation creates the account`; parity `[A21] without script, the postback links do nothing`; integration `[A21] a direct post with an empty field is refused by the server`; integration `[A21] no response carries a typed password` |
````

</details>

### DC-105: `docs/system-design.md`, statement A34

- **Commits that changed it since the approval:** `a912b43`, `64df8ec`, `b520940`, `03830e3`, `5f671ce`.
- **Now:** new, `docs/system-design.md` line 653.
- **Why, and who found it:** the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): new commitment, the look: two stylesheets, no image, meaning in text, `/favicon.ico` 204, and no failed stylesheet or image request, with the spike's amendments (DR-12 attack and spike). Then the seventh consistency review (REV-14): the negative control writes its own page and needs no test route; the Express-raised 500 is tested by mounting the error handler; the stylelint rules also refuse at-rules and `url()`; QR-18 not claimed, since no A34 test carries it. Then the fourth attack (round 4, `docs/design-attack.md`), the reviewer's findings C4-04, C4-05, C4-06, C4-09, C4-10 and C4-16: the commitment keeps only what the operator asked for, the mechanism moving to A35; the image-words test; the two cues pending #425; the negative control runs against the application and reads the check's report, for a stylesheet and an image; the markup lint and the HTML test widened; colour audited at stage 9.2. Then the eighth consistency review (REV-16): the arrow named as an image cue, not a colour one. Then the operator's answer on #425 ("accept the assumption"), and the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-09, X4-10, X4-14, X4-15, X4-17 and X4-18: the cues accepted; the sentence inside the button; which words replace an image; the theme-applied test; image and font requests refused; hrefs compared with the home page's; the expected document status ignored; the control's known-good request. Then the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-22: the control in `e2e-controls/`. Then the ninth consistency review (REV-17): `GET /assets` and `/assets/` among the pages of the HTML test. Then the reviewer's ruling on #436 (re-check 2, https://github.com/schraj/rr-c4-app/pull/436#issuecomment-7429680669): a spec takes only the driver, so it cannot call the fixture's `expectDocumentStatus`; WI-4's new-only tests expect a 400 (D-23) and a 429 (QR-12): the A34 test's note on the fixture refers to section 9's declared status instead of "an address the test declares as expected to answer 404 or 500". Then the WI-3 contract drafter and implementer: the spec lint requires a story id in each parity title, and the tours visit 404 pages, so they declare that status (section 9); a browser cancels script preloads on navigation; and `nosniff` refuses an HTML answer to a stylesheet request before any status is reported: the two e2e titles carry their story and declared status; the request check counts failed stylesheet, image and font requests, not every failed request; the control's report names the stylesheet as a failed request. Then the WI-6 contract drafter and implementer: the applicant-area guard (A22) is the guard legacy's order puts first; "Unknown Error" was only implied by sections 6 and 7 together; legacy's request-size result was observed on legacy (three proof runs) before the code: "Session Expiration" on the creation page, the framework's detail on the sign-in page; the tours now also visit the error pages and declare 500: the two tours declare 500 too. Then the stage 9.1 trace (`docs/trace.md`, "named but not found"): the check column named tests by titles no test has: the repository check's test by its own title.
- **Built now:** web/app/root.tsx:16-19, web/server/index.ts:110, eslint.config.js:242-288 (no-restricted-syntax), scripts/checks/no-public-images.ts, web/test/integration/page-frame.test.ts:209,233, e2e/specs/accounts.spec.ts:1698,1706, e2e-controls/request-check.control.spec.ts:7, web/test/lint/eslint-rules.test.ts:312, web/test/lint/repository-checks.test.ts:114
- **Reviewer's class:** stronger. A new commitment on the operator's instruction (#415) that removes nothing approved and is held by named, existing tests, a lint, a repository check and a negative control; the CSP stays strict (index.ts:31-44, style-src and img-src 'self'). **Astra's class:** stronger. Using DR-12's inventory of the legacy image wording and its two accepted cue exceptions, the new tests check rendered text, the common theme and failed assets, including a negative control.

**Approved:** nothing; this is new.

### DC-106: `docs/system-design.md`, statement A35

- **Commits that changed it since the approval:** `a912b43`, `5f671ce`.
- **Now:** new, `docs/system-design.md` line 654.
- **Why, and who found it:** the fourth attack (round 4, `docs/design-attack.md`), the reviewer's finding C4-09: new, not a commitment: how the look is built (Simple.css pinned and unmodified, `behaviour.css`'s exact rules, the favicon, the Express error hand-off), with the tests of C4-01, C4-02, C4-03 and C4-16. Then the eighth consistency review (REV-16): a response whose headers are sent is ended; tests tagged `[A11]`. Then the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-04, X4-05, X4-16, X4-19 and X4-20: `redirect: false`, the hand-off's order and terminal callback, the pinned version checked, the unmarked route rendered as an unknown path, a destroyed connection after headers. Then the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-12: the overlay menu run on the spike branch (SPK-06), `z-index: 1` in the submenu rule, still five rules. Then the ninth consistency review (REV-17): the lockfile fixture. Then the stage 9.1 trace (`docs/trace.md`, "named but not found"): the check column named tests by titles no test has: the repository check's test by its own title.
- **Built now:** web/app/root.tsx:2,4,16-19, web/app/behaviour.css:1-5, web/package.json:37, web/server/express-errors.ts:37-64, web/server/index.ts:110,121,126,142, web/test/client/behaviour-css.test.ts:5, web/test/lint/repository-checks.test.ts:122,133, web/test/integration/page-frame.test.ts:178,197, web/test/integration/errors.test.ts:212,234,265,310
- **Reviewer's class:** stronger. A new, non-commitment statement of how the look and the Express error hand-off are built; it removes nothing approved and adds tested guarantees (Simple.css pinned exactly at web/package.json:37 and checked by simpledotcss-unmodified, behaviour.css exact, Express errors routed through the themed error page with a fixed fallback). **Astra's class:** stronger. The new implementation rule pins the stylesheet and checks its behavior, and web/test/integration/errors.test.ts:265 exercises the bounded fallback when Express cannot hand an error to the renderer.

**Approved:** nothing; this is new.

### DC-107: `docs/decisions/DR-12-page-look.md`

- **Commits that changed it since the approval:** `a912b43`, `92a16ff`, `e3ffbe6`.
- **Now:** new, `docs/decisions/DR-12-page-look.md`.
- **Why, and who found it:** the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): new record, `not reviewed by the operator`, with its alternatives (a, its own stylesheet; b, Simple.css; c, Mantine), the attack and the spike as appendices. Then the seventh consistency review (REV-14): the decision in two sentences, the three DR-08 lines named, the cost restated, and a note that the appendices' D-24 is D-25. Then the fourth attack (round 4, `docs/design-attack.md`), the reviewer's findings C4-01, C4-05, C4-08, C4-12 and C4-13: five rules held by an exact-content test, the menu over the page, why the two files are one approach, the two cues pending #425. Then the eighth consistency review (REV-16): the summary shortened; the change log and appendix C's note on the superseded amendments. Then the operator's answer on #425 ("accept the assumption"): the two cues accepted. Then the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-12: the second spike run as appendix D (SPK-06). Then the ninth consistency review (REV-17): appendix D's own introduction. Then the operator's approval of the revised design at `f7b0398` (review 6198055470, `docs/design-review-log.md`, round 5): the status line says he approved it. Then the handover (stage 14), which moves the process files (`.claude/`, `.agent/`, the per-reviewer files) from `main` to the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/`: appendix A's note on the parity contract names the archived path; a line in the record's change log says so. The decision and summary are as approved.
- **Built now:** web/app/root.tsx:16-19, web/package.json:37, web/app/behaviour.css:1-5, web/server/express-errors.ts:37-64
- **Reviewer's class:** weaker. DC-90 (DR-08) was classed same by both of us on the ground that the replacement of DR-08's committed lines on legacy's images is "classed in its own entry", which is this one, so this is where the loss against 86f92c5 is recorded: the frame a user sees with legacy's images (DR-08 [C]) is replaced and now forbidden. Everything else here adds protection (A34, the CSP unchanged at index.ts:31-44). The operator ordered it (#415) and approved the record; the entry's line: "Then the operator's approval of the revised design at `f7b0398` (review 6198055470, `docs/design-review-log.md`, round 5): the status line says he approved it." (Settled after Astra's class; it was stronger. Check on a broken rule: none needed: page-frame.test.ts:209,233 forbid images, which is DR-12's purpose; no protection of DR-12 itself is in question.) Addition at `e3ffbe6`, classed **same** by the reviewer:  **Astra's class:** weaker. DR-12's documented comparison with the legacy frame shows that wording and actions survive, but the new test at web/test/integration/page-frame.test.ts:209 forbids the images that commitment-marked DR-08 had required, even though the operator authorized the replacement. Addition at `e3ffbe6`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).
- **What was done:** The operator's instruction on #415 (the new look) and DR-12, which he approved at `f7b0398`.

**Approved:** nothing; this is new.

### DC-108: `docs/differences.md`, D-05

- **Commits that changed it since the approval:** `a912b43`, `96ba8bc`.
- **Now:** `docs/differences.md` line 26.
- **Why, and who found it:** the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-06: the last-resort plain text when rendering the error page fails. Then the ninth consistency review (REV-17): the last resort only for a failed hand-off of an Express error.
- **Built now:** web/server/express-errors.ts:20-29, e2e/specs/accounts.spec.ts:1940,1951,2024,2042, e2e/parity-exceptions.yaml:202,208
- **Reviewer's class:** stronger. The approved B-06 fix (error page without internals) stands, and the row adds a second legacy-bug pair for the over-limit sign-in form with existing pins and a plain-text last resort that also shows no internals (express-errors.ts:20,28). **Astra's class:** stronger. Using D-05's quoted legacy evidence for framework error detail, the added oversized-sign-in pair tests a second exposure while the production fallback emits fixed text.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| D-05 | **Detailed error pages.** Legacy shows every visitor the framework's error detail, with a stack trace (for example, for markup-like text in the sign-in name). The new application shows its error page without internals. The literal text of a framework error page is not expected to match. | B-06 | `legacy-bug` | OBS-08; `Web.config:90` | legacy pin and new spec under S-01.07.03 |
````

</details>

### DC-109: `docs/differences.md`, D-24

- **Commits that changed it since the approval:** `b5a6860`, `7666964`, `a912b43`.
- **Now:** new, `docs/differences.md` line 45.
- **Why, and who found it:** Not used: the number belonged to a difference of the withdrawn separate-API proposal and is not reused.
- **Built now:** not code: a placeholder row recording that the withdrawn API's number is not reused
- **Reviewer's class:** same. The row lists no difference and changes nothing a user or the owner relies on. **Astra's class:** same. Reserving the number prevents confusion with the discarded API proposal and excuses no test.

**Approved:** nothing; this is new.

### DC-110: `docs/differences.md`, D-25

- **Commits that changed it since the approval:** `a912b43`, `1fe011c`, `96ba8bc`.
- **Now:** new, `docs/differences.md` line 46.
- **Why, and who found it:** the operator's approving review of `33df10d` ("fold the answer to #415 into the design and then this is approved") and his answer on #415 (no legacy logos or images, no copy of legacy's look, one default styling approach on every page, meaning given by colour or image said in text, the new look one `approved-change`, and a test that no stylesheet or image request fails), decided in DR-12 (the page look): the new look, listed as one `approved-change` on his instruction. The paragraph of `docs/differences.md` that defines `approved-change` was extended in the same commit to name the new look; it is not a row, so it is listed here. Then the seventh consistency review (REV-14): S-01.04.03 crit. 1 named, the empty red cell added, #425 cited for the arrow only. Then the fourth attack (round 4, `docs/design-attack.md`), the reviewer's findings C4-05, C4-06, C4-08, C4-15, C4-17 and C4-18: the menu covers the page as on legacy; `aria-haspopup`; the "*" no longer red, pending #425; the error page's header; links and menu items; the criterion's new wording. Then the operator's answer on #425 ("accept the assumption"), and the fourth attack's second-reviewer findings as the reviewer settled them (`docs/design-attack.md`, round 4; record REV-15) X4-09, X4-10 and X4-23: the sentence inside the button; which words replace an image; the favicon. Then the ninth consistency review (REV-17): the theme-applied test's exceptions entry.
- **Built now:** web/app/root.tsx:16-19, web/app/routes/home.tsx:22-46, web/server/index.ts:110, e2e/specs/accounts.spec.ts:1698,1706, e2e/parity-exceptions.yaml:172, web/test/integration/page-frame.test.ts:209,233, e2e-controls/request-check.control.spec.ts:7
- **Reviewer's class:** stronger. True that the new look replaces legacy's frame and images, but D-25 is a new row that lists that change as an approved-change and names the tests that hold it; the loss of DR-08's committed images is recorded once, in DC-107, and a row describing a difference removes no protection. Its core text existed at f7b0398 (a912b43) and the operator ordered the change on #415 ("the new look one `approved-change`", quoted in the entry's Why). (Settled after Astra's class; it was stronger. Check on a broken rule: none needed: page-frame.test.ts:209,233 and accounts.spec.ts:1722 hold the new look as D-25 says.) **Astra's class:** weaker. Using the legacy frame documented in D-25 and DR-08, the new checks preserve the controls' meanings but expressly replace the approved visual frame and its images with a different theme.
- **What was done:** Standing class: **weaker** (the reviewers differ; the weaker stands). As DC-107: #415 and DR-12, approved at `f7b0398`.

**Approved:** nothing; this is new.

### DC-111: `docs/system-design.md`, section 8, the TypeScript version chosen by the scaffold

- **Commits that changed it since the approval:** none to the design's text; the version is set in `package.json`, `web/package.json` and `e2e/package.json` by the scaffold's pull request.
- **Now:** TypeScript 6.0.3, pinned exactly in the root `package.json`, which the workspaces `web` and `e2e` share (until #458 the two workspaces also pinned it).
- **Why, and who found it:** the design asks the scaffold to pin TypeScript 7 or, if `typescript-eslint`, React Router's type generation or `kysely-ctl` cannot use it, the newest one they can, and to say so here. `typescript-eslint` 8.74.0, the newest release, declares `typescript: >=4.8.4 <6.1.0` as its peer range, so it cannot use TypeScript 7.0.2; 6.0.3 is the newest release inside that range. React Router's `@react-router/dev` 8.5.3 accepts `^5.1.0 || ^6.0.0 || ^7.0.0`. Found by the builder when installing the scaffold.
- **Built now:** package.json:37-38 (typescript 6.0.3, typescript-eslint 8.74.0); web/package.json and e2e/package.json declare no typescript
- **Reviewer's class:** same. The approved tools table already allowed the newest TypeScript the tools accept, typescript-eslint's peer range confirms 6.0.3 is that version, and the 'Now' line now correctly says it is pinned only in the root package.json shared by the web and e2e workspaces (package.json:37). **Astra's class:** same. The approved table allowed a tool-compatible compiler, and the shared TypeScript 6.0.3 pin is exercised by the workspace type check in CI.

**Approved, quoted in full** (section 8, the tools table): "| TypeScript | 7, or the newest release the tools below accept | the scaffold type-checks both sides and runs every ESLint rule on its fixture; if `typescript-eslint`, React Router's type generation or `kysely-ctl` cannot use TypeScript 7, the scaffold pins the newest one they can, and says so in `docs/design-changes.md` (risk in section 11) |". The design's text is unchanged: it already allows this choice.

### DC-112: `docs/system-design.md`, statement A5

- **Commits that changed it since the approval:** `e771a9f`, `fd66647`, `5d1ffac`.
- **Now:** `docs/system-design.md` line 627.
- **Why, and who found it:** Then the operator's answer to question #419, "No, I missed this is the Decision Record. We should remove the .aspx" (2026-12-04, after his approval of `f7b0398`): with no return address followed, the user goes to `/`; legacy's resolved `.aspx` paths are followed through the redirect. Then the WI-5 contract drafter, reading the creation stories against the design (notes D2, D5, D10): the creation page's example said `/Login/Default`, where A36, section 6 and the A36 test turn a final `Default` into its folder, `/Login/`; the outcome (not found, as on legacy) is unchanged. Then the reviewer's check of the handover commit `e3ffbe6`, which found that DR-13's appendix and A5's link column still pointed at the removed DR-06: the link column says DR-06 is superseded by DR-13 and where its line stays. The rule and its tests are unchanged.
- **Built now:** web/server/return-path.ts:9,22-40, web/server/legacy-addresses.ts:8,13, web/test/unit/return-path.test.ts:9,55, web/test/integration/create-account.test.ts:316
- **Reviewer's class:** same. The same-origin, no-backslash, single-rooted relative redirect rule is unchanged (return-path.ts:20-39); only the default target became `/` and `.aspx` targets pass through A36's redirect, on the operator's #419 answer. Addition at `5d1ffac`, classed **same** by the reviewer: A5's rule text and its check column are word-for-word unchanged; only its link column gains '(superseded by DR-13; see docs/decisions/README.md)'. The commitment and its tests (web/server/return-path.ts) are as before. **Astra's class:** same. The fallback changes to the canonical home address while web/server/return-path.ts:31 still requires the configured origin and a single-rooted final location. Addition at `5d1ffac`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A5 **[C]** | A return address is followed only if `safeReturnPath` accepts it. The value is resolved against `PUBLIC_BASE_URL` with the path of the page that received the post, as legacy resolves it (OBS-08, OBS-11, OBS-13): from the sign-in page `Default.aspx` gives `/Default.aspx`; from the creation page it gives `/Login/Default.aspx`, a page that exists on neither application, so the visitor, signed in, sees the not-found page, as on legacy. It is accepted only if the result has the origin of `PUBLIC_BASE_URL`, and the raw value contains no backslash or control character. This accepts relative paths, root-relative paths and absolute addresses to this site. The user is sent to the resolved path and query, otherwise to `/Default.aspx`. Every redirect the application sends is relative. The final `Location` is checked to start with exactly one `/`, followed by neither `/` nor `\`. | S-01.02.06, S-01.01.06, QR-16, DR-06 | unit `[A5] safeReturnPath follows same-site, relative and absolute same-origin addresses and refuses off-site, protocol-relative, scheme, backslash and control-character forms` (the cases of OBS-08, OBS-11 and OBS-13, from both pages); unit `[A5] no accepted value yields a Location starting with // or /\`; integration `[A5] sign-in and creation redirect only to single-rooted local paths`; parity `[S-01.02.06] …` (crit. 3) and the return-address specs using `/Error.aspx?reason=…` |
````

</details>

### DC-113: `docs/system-design.md`, statement A36

- **Commits that changed it since the approval:** `e771a9f`, `2029bfb`, `8ced938`, `0ad6dd2`.
- **Now:** new, `docs/system-design.md` line 655.
- **Why, and who found it:** the operator's answer to question #419, "No, I missed this is the Decision Record. We should remove the .aspx" (2026-12-04, after his approval of `f7b0398`): the new statement for addresses without `.aspx` and the redirect from the old ones. Then, when its tests were written: a path whose `Location` would leave the site is not redirected, and the first test lists those cases. Then the stage 9.2 audit by the reviewer (`docs/design-audit.md`), fixed in stage 9.7: OPTIONS on a `.aspx` path gets React Router's 405 as on any unknown path; the 301 had Express's HTML body, now none; a followed return address may be a `.aspx` address (A5). Then the reviewer's re-check of the stage 9 fixes (`docs/design-audit.md`), finding N5: no test showed the OPTIONS clause; one is named.
- **Built now:** web/server/legacy-addresses.ts:1-29, web/server/index.ts:115, web/test/integration/legacy-addresses.test.ts:34,72-79,81
- **Reviewer's class:** stronger. True that the A36 test pins the old form post as lost, but A36 is a new statement that adds a tested protection (relative 301 from the received path, never Host, unsafe targets refused, no body); the loss of the POST address is the address change itself, recorded in DC-57, DC-114 and DC-54. The operator asked for it: DC entry line: "Then the operator's answer to question #419, \"No, I missed this is the Decision Record. We should remove the .aspx\" (2026-12-04, after his approval of `f7b0398`)". (Settled after Astra's class; it was stronger. Check on a broken rule: Ran web/test/integration/legacy-addresses.test.ts: 4 of 4 pass, including POST /login.aspx -> 404 (:69) and OPTIONS -> 405 unredirected (:72-79). No break needed.) **Astra's class:** weaker. The new rule preserves old GET and HEAD links with local query-preserving redirects, but web/test/integration/legacy-addresses.test.ts:69 confirms that an old form POST accepted by the approved interface is lost.
- **What was done:** Standing class: **weaker** (the reviewers differ; the weaker stands). As DC-54: the operator's answer to #419, DR-13 and D-26.

**Approved:** nothing; this is new.

### DC-114: `docs/decisions/DR-13-addresses-without-aspx.md`

- **Commits that changed it since the approval:** `e771a9f`, `5d1ffac`.
- **Now:** new, `docs/decisions/DR-13-addresses-without-aspx.md`.
- **Why, and who found it:** the operator's answer to question #419, "No, I missed this is the Decision Record. We should remove the .aspx" (2026-12-04, after his approval of `f7b0398`): the new record replacing DR-06, not reviewed by the operator. Then the reviewer's check of the handover commit `e3ffbe6`, which found that DR-13's appendix and A5's link column still pointed at the removed DR-06: appendix A says where the removed DR-06 can still be read, with a change-log line. The decision and summary are unchanged.
- **Built now:** web/server/legacy-addresses.ts:7-29, web/app/site-map.ts, web/server/return-path.ts:22-35
- **Reviewer's class:** weaker. DC-88 (DR-06) was classed same by both of us because "the change of addresses is DR-13's own entry", which is this one: DR-13 replaces DR-06 [C], which at 86f92c5 kept legacy's addresses working for every method, and a form posted to an old address now gets 404 (legacy-addresses.ts:21). It keeps DR-06's return-address rule (return-path.ts:22-35) and adds A36, but the replaced protection is lost against 86f92c5. It is the operator's answer, though DR-13 still reads 'not reviewed by the operator'. (Settled after Astra's class; it was stronger. Check on a broken rule: none needed: same test run as DC-113 (legacy-addresses.test.ts:69 asserts the 404).) Addition at `5d1ffac`, classed **same** by the reviewer: Only appendix A's sentence on DR-06's alternatives gains where the removed record can be read (86f92c5, or the knowledge base's archive), and the change log gains one line; DR-13's decision, summary and A36 are unchanged, and no code changed. **Astra's class:** weaker. The #419 replacement keeps return-address safety and the bookmark behavior contemplated in DR-06-b, but it removes the working POST addresses in the selected and approved DR-06 interface. Addition at `5d1ffac`: second reviewer unavailable: usage limit (see docs/second-reviewer-log.md).
- **What was done:** As DC-54: the operator's answer to #419; DR-13 carries the status "not reviewed by the operator".

**Approved:** nothing; this is new.

### DC-115: `docs/differences.md`, D-26

- **Commits that changed it since the approval:** `e771a9f`.
- **Now:** new, `docs/differences.md` line 47.
- **Why, and who found it:** the operator's answer to question #419, "No, I missed this is the Decision Record. We should remove the .aspx" (2026-12-04, after his approval of `f7b0398`): the address-bar difference, an `approved-change` on the operator's instruction.
- **Built now:** web/server/legacy-addresses.ts:19-29, web/test/integration/legacy-addresses.test.ts:34,81
- **Reviewer's class:** stronger. True that the old sign-in POST address is lost, but D-26 is the row that discloses it ("A form posted to an old address ... gets the not-found page", differences.md:47) as an approved-change; a row recording a difference removes no protection, and the loss is classed in DC-57, DC-114 and DC-54. (Settled after Astra's class; it was stronger. Check on a broken rule: none needed: legacy-addresses.test.ts passes (:34,:69,:81).) **Astra's class:** weaker. Using D-26's account of the legacy addresses, the change preserves old navigation links but the test at web/test/integration/legacy-addresses.test.ts:69 requires a saved sign-in form targeting its original address to fail.
- **What was done:** Standing class: **weaker** (the reviewers differ; the weaker stands). As DC-54: the operator's answer to #419, D-26.

**Approved:** nothing; this is new.

### DC-116: `docs/differences.md`, D-04

- **Commits that changed it since the approval:** `af4e9f6`.
- **Now:** `docs/differences.md` line 25.
- **Why, and who found it:** the WI-5 implementer (account creation, commit `af4e9f6`): the combined creation test of a 60-character e-mail or leading spaces is named, and the row no longer files new specs under S-01.01.05 (the behaviour stays pinned under S-01.01.10).
- **Built now:** web/server/core/accounts/normalise.ts, e2e/specs/accounts.spec.ts:635,648,715,740, e2e/parity-exceptions.yaml:94,100,142,148
- **Reviewer's class:** same. Every behaviour the approved row pinned (creation with leading spaces, the retry, sign-in with leading spaces then an applicant page) is still pinned on both sides by the S-01.01.10 pairs (accounts.spec.ts:635/648, 715/740); only the S-01.01.05 placement was dropped, and the 'Why' now names the WI-5 implementer as the source. **Astra's class:** same. Using D-04's documented legacy lookup behavior, the relocated specs still distinguish the failed legacy creation and padded-name access from successful normalized lookup with the typed name preserved.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| D-04 | **An e-mail with leading spaces.** At creation, legacy stores it trimmed but looks it up as typed, and the look-up fails: an error page and an account without a profile; trying again gives "already in use". At sign-in, legacy signs in with the leading spaces, but every applicant page then signs the user out again. The new application trims it for storage and look-up everywhere: creation signs the user in, and applicant pages do not ask again. The header still shows the name as typed. Trailing spaces alone are not a difference: SQL Server's `=` ignores them, so legacy works with them too (OBS-13 case 4). | B-03 | `legacy-bug` | OBS-01, OBS-13; `RecruitmentWeb/Login/CreateUser.aspx.cs:33,46-47` (the untrimmed `Email.Text` is used for the profile look-up and the sign-in) | legacy pins, all with **leading** spaces (creation, including the retry; sign-in with leading spaces, then an applicant page) and new specs under S-01.01.05 and S-01.01.10 (crit. 1, 3) |
````

</details>

### DC-117: `docs/differences.md`, D-09

- **Commits that changed it since the approval:** `af4e9f6`.
- **Now:** `docs/differences.md` line 30.
- **Why, and who found it:** the WI-5 implementer (account creation, commit `af4e9f6`): the e2e test's title carries its story and its declared status 429, and its exceptions entry is named.
- **Built now:** e2e/specs/accounts.spec.ts:182, e2e/parity-exceptions.yaml:76, web/test/integration/core-limits.test.ts:423,446
- **Reviewer's class:** same. The e2e test is named by its full title with its story and declared 429 status and the exceptions entry a new-only approved-change test needs; the limit and its tests are unchanged, and the 'Why' now names the WI-5 implementer. **Astra's class:** same. The row now names the actual browser test and its expected 429, with the same creation refusal and expiry still exercised.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| D-09 | **Repeated account creations from one client are refused for a while** (20 an hour). | QR-13 (floor) | `approved-change` | `CreateUser.aspx:6` (NoBot never checked) | integration `[A9] [QR-13] …`; e2e (new) `[QR-13] repeated account creations from one client are refused for a while @new-only` |
````

</details>

### DC-118: `docs/differences.md`, D-06

- **Commits that changed it since the approval:** `bbb80c6`.
- **Now:** `docs/differences.md` line 27.
- **Why, and who found it:** the reviewer's approval and agreement on #452 (comment 7433903683): the `unobservable-fix` agreement is recorded with its link.
- **Built now:** not code: records the reviewer's agreement on PR #452; the fix is web/server/core/accounts/create.ts with web/test/integration/core-database-failures.test.ts:250
- **Reviewer's class:** same. The unobservable-fix and its test are unchanged; the row now records the required reviewer agreement instead of 'pending', and the 'Why' links that agreement on #452. **Astra's class:** same. Using D-06's quoted evidence of separate legacy writes, the amendment records agreement while web/test/integration/core-database-failures.test.ts:250 still checks rollback after the account insert.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| D-06 | **Creation is one transaction.** Legacy writes the account and the profile in separate units of work, so a database fault between the two writes leaves an account without a profile. This entry covers only that fault, which legacy cannot be made to show from its pages. The half-made accounts legacy *does* show (a long or padded e-mail) are D-01 and D-04. | B-05 | `unobservable-fix` | `RecruitmentWeb/Login/CreateUser.aspx.cs:33` against `:80-85` | integration `[A2] [QR-10] a failure after the account insert leaves no rows`. **Reviewer:** agreed at the design attack, with this restriction (`docs/design-attack.md`, C-08). Agreement to be recorded again on the work item before merge: pending. |
````

</details>

### DC-119: `docs/differences.md`, D-07

- **Commits that changed it since the approval:** `bbb80c6`.
- **Now:** `docs/differences.md` line 28.
- **Why, and who found it:** the reviewer's approval and agreement on #452 (comment 7433903683): the `unobservable-fix` agreement is recorded with its link.
- **Built now:** not code: records the reviewer's agreement on PR #452; the fix is web/server/core/accounts/secrets.ts with web/test/integration/create-account.test.ts:122
- **Reviewer's class:** same. The hashed-answer fix and its test are unchanged; the row now records the required reviewer agreement instead of 'pending', and the 'Why' links that agreement on #452. **Astra's class:** same. Using D-07's quoted evidence of cleartext legacy storage, the amendment records agreement while web/server/core/accounts/secrets.ts:41 still hashes the normalized answer.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| D-07 | **Security answers are hashed.** Legacy stores them in clear text. | B-18 | `unobservable-fix` | `Recruitment.Providers/CAESDOMembershipProvider.cs:353-372` passes the answer unchanged to `usp_InsertAccount`, which stores it in `Accounts.PasswordAnswer` (`Recruitment.Sql/Create Scripts/CreateScheema.sql:160,1108-1152`) | integration `[A1] [QR-08] no password or answer in clear in the database, the log or any response`. **Reviewer:** agreed at the design attack (`docs/design-attack.md`, classification table). Agreement to be recorded again on the work item before merge: pending. |
````

</details>

### DC-120: `docs/differences.md`, D-10

- **Commits that changed it since the approval:** `1fe011c`, `96ba8bc`.
- **Now:** `docs/differences.md` line 31.
- **Why, and who found it:** the WI-3 implementer (breadcrumb, footer and not-available page): the CSP tour is named with its exceptions entry. Then the WI-6 implementer (error pages and request limits): the security-headers test and the nonce control are named, and the tour declares 500 too.
- **Built now:** web/server/index.ts:31-49,107, web/test/integration/security-headers.test.ts:122, e2e-controls/csp-nonce.control.spec.ts:7, e2e/specs/accounts.spec.ts:1734
- **Reviewer's class:** same. The row now names in full the A10 tests the approved A10 statement already listed (integration, control, e2e) and the e2e test's exceptions entry; the headers themselves are unchanged, and the 'Why' now names WI-3 and WI-6. **Astra's class:** same. The difference row supplies the concrete test names for the previously approved header, nonce and CSP protections.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| D-10 | **Security headers** (CSP, no framing, no sniffing). These are not visible on the page. Legacy sends none. | QR-18 (floor) | `approved-change` | OBS-01 (response headers) | `[A10] [QR-18] …` |
````

</details>

### DC-121: `docs/differences.md`, D-15

- **Commits that changed it since the approval:** `1fe011c`.
- **Now:** `docs/differences.md` line 36.
- **Why, and who found it:** the WI-3 implementer (breadcrumb, footer and not-available page): the integration test that no page loads a script from another origin, with or without the nonce, is named.
- **Built now:** web/server/index.ts:31-44, web/test/integration/page-frame.test.ts:268
- **Reviewer's class:** stronger. The regression and its recommendation are unchanged, and the row adds an existing integration test that no page loads a third-party script or names Google's or UserVoice's hosts (page-frame.test.ts:268); the 'Why' now names WI-3. **Astra's class:** stronger. Using D-15's inventory of legacy third-party scripts, web/test/integration/page-frame.test.ts:268 additionally checks their absence even where an external script might carry a nonce.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| D-15 | **Third-party scripts.** On every page, legacy loads Google Analytics and Google's script loader (`MasterPage.master:24,271`); the UserVoice feedback tab loads only on staff pages, for staff whose details were loaded (`:251-266`), so no applicant sees it. The new application loads none of them: no applicant visit is reported to Google. Nothing an applicant sees on the page changes. | Q-03 ([#5](https://github.com/schraj/rr-c4-app/issues/5)) | **regression** | `MasterPage.master` | parity specs read no third-party element (the hosts are blocked in every test); integration `[A10] …` shows the CSP lists no third-party host. **Recommendation:** keep them out, since they send visitor data to a third party. This is a choice for the owner (Q-03), not something the floor forces: the CSP could list Google's hosts. If the owner wants them back, list the hosts and add the scripts. |
````

</details>

### DC-122: `docs/system-design.md`, statement A17

- **Commits that changed it since the approval:** `03830e3`.
- **Now:** `docs/system-design.md` line 639.
- **Why, and who found it:** Then the WI-6 contract drafter and implementer: the applicant-area guard (A22) is the guard legacy's order puts first; "Unknown Error" was only implied by sections 6 and 7 together; legacy's request-size result was observed on legacy (three proof runs) before the code: "Session Expiration" on the creation page, the framework's detail on the sign-in page; the tours now also visit the error pages and declare 500: the guard named; "Unknown Error"; the Kerberos check is after validation; two tests (every page route, and the Kerberos post) added.
- **Built now:** web/server/validation/request-validation.ts:62-80, web/app/routes/applicant.tsx:24, web/app/routes/login.tsx:18-19,44, web/test/integration/request-validation.test.ts:66,113,143,210, web/test/unit/request-validation-rule.test.ts:6
- **Reviewer's class:** stronger. The rule, status 500, no storing/counting/logging and the guard-first order are unchanged (applicant.tsx:24 puts signInRequired before requestValidation), and two tests are added: every page route checked, and the Kerberos post refused before the action (login.tsx:19,44). **Astra's class:** stronger. Against the documented legacy validation order in DR-05, the tests preserve the applicant guard's precedence and additionally exercise every page route and a signed-in Kerberos post.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A17 **[C]** | Legacy's request-validation refusal is kept, on the page routes only, after the sign-in guard, as legacy's order is. A query value or form field that contains `<` followed by an ASCII letter, `!`, `/` or `?`, or that contains `&#`, gives the error page with status 500 before the action runs. Nothing is stored, nothing is counted by the limiter, and nothing is logged. Static files, `/health` and unknown paths are not checked. | S-01.07.03, DR-05 | unit `[A17] request-validation rule matches ASP.NET's dangerous-string rule` (with neighbouring accepted inputs); integration `[A17] a refused query value or form field on sign-in and creation stores nothing, counts nothing and logs nothing`; integration `[A17] a signed-out request to an applicant page with markup in its query is sent to sign-in`; parity `[S-01.07.03] …` |
````

</details>

### DC-123: `docs/differences.md`, D-19

- **Commits that changed it since the approval:** `96ba8bc`.
- **Now:** `docs/differences.md` line 40.
- **Why, and who found it:** the WI-6 implementer (error pages and request limits): legacy's sign-in page shows the framework's detail for a tampered page state (it is not one of legacy's common pages, `login.aspx.cs:17`), observed on legacy, so the row pins both pages.
- **Built now:** e2e/specs/accounts.spec.ts:1898,1908, e2e/parity-exceptions.yaml:190,196
- **Reviewer's class:** stronger. The approved creation-page pin stands and a second legacy-only pin for the sign-in page is added, each with its exceptions entry; the new application keeps no page state, so nothing new is excused that it could fail, and the 'Why' now gives the WI-6 observation on legacy. **Astra's class:** stronger. Using D-19's documented distinction between legacy common and sign-in pages, the second test pins the sign-in framework detail alongside the existing creation-page Session Expiration result.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| D-19 | **A tampered or expired page state.** On legacy's common pages, including account creation, a framework error such as a tampered or expired view state sends the user to the error page "Session Expiration" (S-01.07.02 crit. 1). The new application keeps no page state, so there is nothing to tamper with or expire. Only legacy can run the test. Legacy's sign-in page is not one of those common pages (`login.aspx.cs`, a plain `Page`), so the pin uses the creation page. | S-01.07.02 | `one-side-only` | `Old_App_Code/ApplicationPage.cs:48-69` | legacy pin `[S-01.07.02] a tampered page state on account creation leads to Session Expiration @legacy-only` |
````

</details>

### DC-124: `docs/quality-requirements.md`, QR-09

- **Commits that changed it since the approval:** `b5a6860`, `7666964`, `96ba8bc`.
- **Now:** `docs/quality-requirements.md` line 35.
- **Why, and who found it:** Then the WI-6 implementer (error pages and request limits): the two e2e tests that show the error page without internals are named.
- **Built now:** web/test/integration/errors.test.ts:78,120, e2e/specs/accounts.spec.ts:1951,2042
- **Reviewer's class:** stronger. The requirement's text is unchanged and two e2e tests that show the error page without internals are added to its tests; the 'Why' now names WI-6 (it begins with a stray 'Then'). **Astra's class:** stronger. The server logging and redaction tests remain, with two additional browser assertions that oversized and markup-like forms show no internal detail.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| QR-09 | An unexpected error on any page shows the user an error page and is recorded server-side with its time and request path; the user is not shown internal details (stack trace, SQL). The literal text of the error page is not expected to match legacy. | Legacy records unhandled errors with ELMAH to the database (`Web.config:67-86`, `Elmah.SqlErrorLog`, filtering 404s, request-validation and cryptographic errors); `customErrors mode="Off"` (`Web.config:90`) shows framework detail pages. Showing internals is an exposure; see `docs/differences.md`. | integration: `[A11] [QR-09] an unexpected error is logged once with path and time, and the response shows no internals`; `[A11] [QR-09] values in a failing database message reach neither the log, standard error nor the response`. |
````

</details>

### DC-125: `docs/system-design.md`, statement A14

- **Commits that changed it since the approval:** `ec7ec8d`, `7666964`, `413c5f7`.
- **Now:** `docs/system-design.md` line 636.
- **Why, and who found it:** Then the WI-7 contract drafter's open points (D0, D2, D3, D5), decided by the coordinator, and the WI-7 implementer's build: A14 named no check for "only `mail/transport` builds a connection"; the lint rule and its fixture are listed, with the CA-file test.
- **Built now:** web/server/mail/transport.ts:18-43, eslint.config.js:131-134, web/test/unit/mail-transport.test.ts:5, web/test/lint/eslint-rules.test.ts:108,121, web/test/integration/mail-transport.test.ts:48,58,66,77,89
- **Reviewer's class:** stronger. Every approved rule and test remains (rejectUnauthorized left at default, forceAuth with credentials, transport.ts:32,38), and the 'only mail/transport builds a connection' rule gains a lint with fixtures and the CA-file start check gains a unit test. **Astra's class:** stronger. Nodemailer still enforces the configured TLS and authentication behavior, with additional checks that an unreadable CA stops startup and transport construction stays in its designated module.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A14 **[C]** | The mail connection is built only by `mail/transport` from configuration. TLS is required unless `MAIL_REQUIRE_TLS=false`, and even then STARTTLS is used whenever the relay offers it. Credentials are never sent without TLS: with credentials set, `MAIL_REQUIRE_TLS=false` is refused at start, and so is only one of the pair. The relay's certificate is verified, and authentication is forced when credentials are set. Connection and greeting timeouts are 3 s. Its tests build the connection through `mail/transport` from configuration values, never by hand, and observe TLS and AUTH at the receiving server. | QR-19 (floor), DR-10 | integration `[A14] [QR-19] the relay sees TLS, then AUTH`; `[A14] [QR-19] with TLS not required, a relay offering STARTTLS is still used over TLS`; `[A14] [QR-19] refuses a relay without STARTTLS while TLS is required`; `[A14] [QR-19] refuses an untrusted certificate`; `[A14] [QR-19] refuses a relay that hides AUTH when credentials are set`; unit `[A14] the start is refused with credentials and TLS off, or with half a credential pair` |
````

</details>

### DC-126: `docs/system-design.md`, statement A1

- **Commits that changed it since the approval:** `5f671ce`, `86a4242`, `aeb83ee`.
- **Now:** `docs/system-design.md` line 623.
- **Why, and who found it:** Then the stage 9.2 audit by the reviewer (`docs/design-audit.md`), note 3: a name over A4's ceiling fails before any look-up and without a hash, as A9 orders it; the dummy hash is for a name that is looked up and matches no account. No behaviour changed. Then the restored check of DC-61 on the CI runner (run 47541765048): `/health` took 3.2 s under 40 parallel sign-ins, because its check of the mail relay looks the host up through libuv's pool, behind every queued hash; fixed in #466: the unit test of the limit is named. Then the closing reviews' findings #479 (a quadratic trim froze the application), #480 (no way to serve HTTPS: behind a proxy every client shared one attempt budget), #484 (a Host-rewriting or TLS proxy's form posts refused), #492 (limits keyed on the socket address), #493 (a console call could print typed values), #494 (sign-out by other methods untested) and #496 (defaults and headers pinned by no test): `no-console` in production code is the check that nothing typed is printed.
- **Built now:** web/server/core/accounts/sign-in.ts:24,57, web/server/core/accounts/secrets.ts:16-17,24-34,49-52, web/test/unit/core-secrets.test.ts:24,45, web/test/unit/hashing-limit.test.ts:24-36
- **Reviewer's class:** stronger. True that an over-ceiling unknown name gets no dummy verification, but the refusal comes before the look-up (sign-in.ts:24), so a name over the ceiling that would match a stored account after trimming is refused the same way with the same work; known and unknown still cannot be told apart, which is what A1's dummy hash protects, and every approved A1 test stands plus the hashing-limit test (hashing-limit.test.ts:24-36). The order was in the f7b0398 A9 the operator approved ("the typed-name ceiling of A4 (a longer name fails as a wrong password does, having taken only the client point)"); the entry's line: "a name over A4's ceiling fails before any look-up and without a hash, as A9 orders it". (Settled after Astra's class; it was stronger. Check on a broken rule: none needed: the early return is read at web/server/core/accounts/sign-in.ts:21-24, before the look-up and before verifyPassword (:57), for every name over the ceiling whether or not it would match an account.) Addition at `aeb83ee`, classed **stronger** by the reviewer: A1 adds lint no-console in application code, the seed script apart: '[A1] [QR-08] a console call in application code is refused' went red with the rule off; '[A1] the seed script may print what it did' holds the one exception (eslint.config.js:341). New protection for typed values (#493). **Astra's class:** weaker. Concurrency is now tested, but web/server/core/accounts/sign-in.ts:24 returns before dummy verification for an over-ceiling unknown name, narrowing A1's unqualified equal-work promise even though that length alone rules out a stored account. Addition at `aeb83ee`: classed **stronger** by Astra: A1 gains a lint check against application console calls that could expose passwords or answers, tested in server, route, and core code, with the sole seed-script exception printing a fixed message (web/test/lint/eslint-rules.test.ts:342, eslint.config.js:341, web/server/core/db/seed.ts:3).
- **What was done:** Standing class: **weaker** (the reviewers differ; the weaker stands). The operator approved this text in his approving review of `f7b0398` (2026-12-04 22:59 UTC): its A9 order, in which a name over the length limit fails before the look-up, having taken only the client's point.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A1 **[C]** | Passwords and security answers are stored only as argon2id hashes made by the `argon2` library, each prefixed with its format version (`v1:`). They are never written to a log or an error. A password is never put in a response. The typed security answer is put back only into the creation form that refused that same post (S-01.01.04 crit. 2), in a response marked `Cache-Control: no-store`. A name that matches no account is verified against a fixed dummy hash with the same cost settings, so the two failures do the same work. | QR-08, B-18, DR-01 | unit `[A1] [QR-08] password and answer hashes are versioned argon2id and verify`; unit `[A1] an unknown name is verified against the dummy hash with the account hashes' cost settings` (a spy on `verify`); integration `[A1] [QR-08] no password or answer in clear in the database, the log or any response`; integration `[A1] a refused creation shows the typed answer with Cache-Control no-store and never a password`; integration `[A1] hashing under load leaves other requests answering` |
````

</details>

### DC-127: `docs/system-design.md`, statement A8

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `5f671ce`, `aeb83ee`.
- **Now:** `docs/system-design.md` line 630.
- **Why, and who found it:** Then the stage 9.1 trace (`docs/trace.md`, "named but not found"): the check column named tests by titles no test has: the parity spec's full title, which carries [A8]. Then the closing reviews' findings #479 (a quadratic trim froze the application), #480 (no way to serve HTTPS: behind a proxy every client shared one attempt budget), #484 (a Host-rewriting or TLS proxy's form posts refused), #492 (limits keyed on the socket address), #493 (a console call could print typed values), #494 (sign-out by other methods untested) and #496 (defaults and headers pinned by no test): the allowed action origin and the scheme check, with their tests, and the ticket version's test.
- **Built now:** e2e/specs/accounts.spec.ts:1414
- **Reviewer's class:** same. Only the check column now names the parity spec by its full title, which exists and carries [A8]; the cookie rules and their tests are unchanged. Addition at `aeb83ee`, classed **stronger** by the reviewer: A8's check column adds the two behind-a-TLS-proxy tests (each red when its mechanism was removed), '[A8] a cookie sealed with the secret but holding another ticket version counts as signed out' (session.test.ts:342), and the /logout method test (red without the method check). The cookie rules are unchanged. **Astra's class:** same. The changed check column gives the existing two-browser sign-out test its full title without changing cookie handling or the outcome it asserts. Addition at `aeb83ee`: classed **stronger** by Astra: A8 gains tests distinguishing a valid sealed ticket from one with an unsupported version, preserving sign-in across the four tested non-POST methods, and accepting or rejecting proxied forms according to their origin (web/test/integration/session.test.ts:328, web/test/integration/session.test.ts:350, web/test/integration/behind-proxy.test.ts:125, web/test/integration/behind-proxy.test.ts:143).

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A8 **[C]** | The sign-in cookie is sealed with `SESSION_SECRET`, which has no default. It is `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` and host-only, also after renewal. A sign-in lasts 120 minutes from its last renewal. A request renews it only after more than 60 minutes. Signing out never renews it. A tampered or expired cookie counts as signed out. Changing the secret signs everyone out. Without "Remember me" the cookie has no expiry; with it, the cookie expires with the sign-in. Signing out clears only that browser's cookie. A request that was already in flight when the user signed out, or when a new account replaced the sign-in, can still renew the old cookie, as legacy's sliding ticket can (`Web.config:93`, `MasterPage.master.cs:138-144`); this is kept. It can happen only for a sign-in more than 60 minutes old, because the sign-out, sign-in and creation responses never renew, and static files never renew. A sign-in, creation or sign-out post whose `Origin` is another site, or `null` (as a sandboxed frame sends it), is refused with status 400 and changes nothing; a post with no `Origin` header is accepted (D-23). | QR-01–QR-04, S-01.02.02–03, S-01.03.01 | integration `[A8] [QR-01] …`, `[A8] [QR-02] …`, `[A8] [QR-04] sign-in cookie attributes, before and after renewal`; `[A8] a tampered or expired cookie counts as signed out`; `[A8] a new secret signs everyone out`; `[A8] the application refuses to start without SESSION_SECRET or with the example value`; `[A8] a form post from another origin or with Origin null is refused and changes nothing`; `[A8] a form post with no Origin header is accepted`; parity `[S-01.03.01] [QR-03] …` |
````

</details>

### DC-128: `docs/system-design.md`, statement A20

- **Commits that changed it since the approval:** `ec7ec8d`, `b5a6860`, `7666964`, `5f671ce`, `aeb83ee`.
- **Now:** `docs/system-design.md` line 642.
- **Why, and who found it:** Then the stage 9.3 bite checks (knowledge base `records/BITE-01-stage9-bite-checks.md`): a secret scan whose configuration was broken, or whose finding was excused inline, stayed green; the check column names the configuration test and the planted-key step (#460). Then the closing reviews' findings #479 (a quadratic trim froze the application), #480 (no way to serve HTTPS: behind a proxy every client shared one attempt budget), #484 (a Host-rewriting or TLS proxy's form posts refused), #492 (limits keyed on the socket address), #493 (a console call could print typed values), #494 (sign-out by other methods untested) and #496 (defaults and headers pinned by no test): a test pins that the database's certificate is verified unless `DB_TRUST_SERVER_CERT` is exactly `true`.
- **Built now:** .github/workflows/ci.yml:139-190, .gitleaks.toml, web/test/lint/secret-scan-config.test.ts:67-96, web/test/unit/config.test.ts:8
- **Reviewer's class:** stronger. The approved gitleaks step and example-config test stay, and the scan is now pinned to a checksummed version, proven to find a planted key, protected against .gitleaksignore and inline allow markers (ci.yml:164-189), and its narrow allowlist (two made-up passwords, only in spec and integration test files) is held by a configuration test. Addition at `aeb83ee`, classed **stronger** by the reviewer: A20 adds unit '[A20] the database's certificate is verified unless DB_TRUST_SERVER_CERT is exactly true' (config.test.ts:50), pinning a safe default the approved text required but no test held (#496). **Astra's class:** stronger. The secret scan remains mandatory, and CI additionally verifies a checksummed scanner against a planted key, requires the expected finding and rejects alternate suppression mechanisms. Addition at `aeb83ee`: classed **stronger** by Astra: The added test pins certificate verification for absent, empty, and false settings, explicit opt-out for literal `true`, and rejection of malformed input, and the database connection receives the tested setting (web/server/config.ts:63, web/server/config.ts:79, web/server/core/db/connection.ts:85).

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A20 **[C]** | No secret that protects anything is committed. Configuration examples carry placeholders, which the application refuses at start. CI's test containers use throwaway values that protect nothing, written in the workflow, and the session secret is generated in each job. | floor (no unsafe default) | CI step `secret-scan` (gitleaks) on every pull request; unit `[A20] the example configuration's values are refused at start` |
````

</details>

### DC-129: `docs/decisions/DR-14-staff-login-names.md`

- **Commits that changed it since the approval:** `5f671ce`.
- **Now:** new, `docs/decisions/DR-14-staff-login-names.md`.
- **Why, and who found it:** the operator's answer "yes" on question #2 (one unprefixed legacy account, `fac01`), which DR-05 named as its reason to revisit, applied at stage 9 with the pin of PR #461 and the attack on DR-14's alternatives: the new record replacing one line of DR-05's summary, not reviewed by the operator.
- **Built now:** e2e/specs/accounts.spec.ts:1808-1821, e2e/parity-exceptions.yaml:226,232; no application code (the new application has no staff identities)
- **Reviewer's class:** stronger. Replaces DR-05's 'not built' line for S-01.04.06 with a legacy-bug fix of a data exposure pinned on both sides on the operator's 'yes' to #2; nothing approved is lost, and the record correctly reads 'not reviewed by the operator'. **Astra's class:** stronger. Using DR-14's quoted legacy evidence, the paired tests now distinguish faculty-name and committee access from applicant-only access, while the legacy staff-role menu criterion still lacks a browser pin.

**Approved:** nothing; this is new.

### DC-130: `docs/differences.md`, D-27

- **Commits that changed it since the approval:** `3b38265`, `bea54e5`, `07472c1`.
- **Now:** new, `docs/differences.md` line 48.
- **Why, and who found it:** the operator's answer "yes" on question #2 (one unprefixed legacy account, `fac01`), which DR-05 named as its reason to revisit, applied at stage 9 with the pin of PR #461 and the attack on DR-14's alternatives: the new `legacy-bug` difference, with the pin on `fac01` and the new behaviour (#461); the reviewer's 9.4 findings and the attack on DR-14 sharpened its text (both halves of B-01; criterion 2 from the code only, #463).
- **Built now:** e2e/specs/accounts.spec.ts:1800-1836, e2e/parity-exceptions.yaml:226-237, .github/workflows/ci.yml:38; legacy: RecruitmentWeb/MasterPage.master.cs:28-67, RecruitmentWeb/Review/Index.aspx.cs:18-36, Recruitment.Data/NHibernateDaoFactory.cs:424-455, Recruitment.Providers/CAESDORoleProvider.cs:135-155,181-195, RecruitmentWeb/Authorized/Web.config:15-18, RecruitmentWeb/Web.config:92-99
- **Reviewer's class:** stronger. New entry: the legacy code establishes B-01 as D-27 says (the header name, committee membership and roles are all looked up by User.Identity.Name, which for an applicant is the e-mail as typed: MasterPage.master.cs:35,53-62, NHibernateDaoFactory.cs:443, Review/Index.aspx.cs:26-35, CAESDORoleProvider.cs:181-195), it exposes applications to any applicant who picks a staff login, so the fix is a legitimate legacy-bug; where the approved design left S-01.04.06 not built and untested, the applicant-only access is now held by a new-only spec (accounts.spec.ts:1821-1836) and legacy's escalation by a legacy pin (:1809-1819), each with its own exception entry, and nothing approved is lost; criterion 2 rests on the code only and the design rightly reports the story not preserved, but note that ci/compare.py:255-259 will count S-01.04.06 preserved once both excused tests pass, so the parity summary must state that exception by hand. **Astra's class:** stronger. Using D-27 and DR-14 for the legacy evidence, the new pair checks the observed faculty-name collision, although ci/compare.py:259 can count the whole story as preserved without a legacy test of the staff-role criterion.

**Approved:** nothing; this is new.

### DC-131: `docs/quality-requirements.md`, QR-03

- **Commits that changed it since the approval:** `4927b68`.
- **Now:** `docs/quality-requirements.md` line 19.
- **Why, and who found it:** the stage 9.1 trace (named but not found), fixed in #467 (`4927b68`): the check column names the test by its real title, which also carries `[A8]`.
- **Built now:** e2e/specs/accounts.spec.ts:1414
- **Reviewer's class:** same. Only the check column's title changes, to the spec's real title with its extra [A8] tag (accounts.spec.ts:1414); the requirement and the test it names are unchanged. **Astra's class:** same. The updated title points to the same test that signs out one browser and verifies the other browser retains access.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| QR-03 | One account may be signed in from several browsers at once; signing out ends only the browser that signs out. | OBS-05 (two contexts; sign-out in one left the other signed in). | parity: `[S-01.03.01] [QR-03] signing out in one browser leaves another browser signed in`. |
````

</details>

### DC-132: `docs/quality-requirements.md`, QR-19

- **Commits that changed it since the approval:** `4927b68`.
- **Now:** `docs/quality-requirements.md` line 55.
- **Why, and who found it:** the stage 9.1 trace (named but not found), fixed in #467 (`4927b68`): the bare `[A14] [QR-19]` is written as an elision, `[A14] [QR-19] …`, so it names the tests it means.
- **Built now:** web/test/integration/mail-transport.test.ts:48,58,66,77,89
- **Reviewer's class:** same. Only the check column's wording changes ('[A14] [QR-19]' written as '[A14] [QR-19] …'), naming the same five tests (mail-transport.test.ts:48-89); the floor requirement is unchanged. **Astra's class:** same. The wording identifies the same five integration cases for STARTTLS, authentication and certificate verification without changing the relay requirement.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| QR-19 | **floor** Mail is sent over an encrypted, authenticated connection when the relay offers one (STARTTLS required when advertised; credentials used when configured), and the relay's certificate is verified unless configuration says otherwise. No mail is sent by this slice; the rule binds the mail connection the foundation sets up (the health check uses it). | Floor item; legacy's `mailSettings` (`Web.config:34-38`) are outside the slice. Legacy sends no mail on account creation (OBS-01). | integration: `[A14] [QR-19] the relay sees TLS, then AUTH` and the other `[A14] [QR-19]` tests of `docs/system-design.md`, statement A14. |
````

</details>

### DC-133: `docs/differences.md`, D-28

- **Commits that changed it since the approval:** `f92f7a4`, `8dcf8b7`, `aeb83ee`.
- **Now:** new, `docs/differences.md` line 49.
- **Why, and who found it:** the stage 9.5 classing: the reviewer settled Astra's differing classes, and the approved design was found wrong on the referrer policy (DC-58): listed until the operator answers #476. Then the operator's answers on #476 and #477 (2026-12-06, "agree on assumption"): the referrer policy `same-origin` is an `approved-change`, and the paragraph of `docs/differences.md` that defines `approved-change` names it.
- **Built now:** web/server/index.ts:46-48 (unchanged by this row); docs/differences.md:49
- **Reviewer's class:** same. A new row that discloses the DC-58 departure (same-origin instead of helmet's no-referrer) until the operator answers #476; it adds no code or test and removes no protection, the departure itself being classed under DC-58, so the row is same. Two corrections to its text: it says the reviewers class DC-58 weaker, whereas the reviewer classed it stronger and weaker stands only by the rule that the weaker of two differing classes stands; and its kind, 'design change awaiting the operator', is not one of the brief's kinds, which treats anything else as a regression listed with a recommendation. Addition at `aeb83ee`, classed **same** by the reviewer: D-28 is now approved-change: the operator answered 'agree on assumption' on #476 (comment 7448359237, by schraj, 2026-12-06T00:26Z). The row records his answer; the code (same-origin) and its test are unchanged. The departure itself stays classed under DC-58, now approved by him. **Astra's class:** same. D-28 changes no commitment or test because Helmet already sets `same-origin` at web/server/index.ts:48 and the test requires it at web/test/integration/security-headers.test.ts:258; the statement that legacy sent no referrer policy comes from docs/differences.md:49. Addition at `aeb83ee`: classed **same** by Astra: This edit records the operator’s acceptance of the earlier departure from `no-referrer`, with `same-origin` already enforced and tested at web/test/integration/security-headers.test.ts:258 and the statement about legacy sending no policy taken from docs/differences.md:49.

**Approved:** nothing; this is new.

### DC-134: `docs/differences.md`, D-29

- **Commits that changed it since the approval:** `f92f7a4`, `8dcf8b7`, `aeb83ee`.
- **Now:** new, `docs/differences.md` line 50.
- **Why, and who found it:** the stage 9.5 classing: the reviewer settled Astra's differing classes, and the approved design was found wrong on OPTIONS at switched-off test routes (DC-72): listed until the operator answers #477. Then the operator's answers on #476 and #477 (2026-12-06, "agree on assumption"): 405 for OPTIONS on a switched-off test route is an `approved-change`, and the paragraph of `docs/differences.md` that defines `approved-change` names it.
- **Built now:** web/server/index.ts:130 (unchanged by this row); web/test/integration/test-routes.test.ts:87-90; docs/differences.md:50
- **Reviewer's class:** same. A new row that discloses the DC-72 departure (OPTIONS on switched-off test routes answers 405 as any unknown path) until the operator answers #477; it adds no code or test and removes no protection, the departure being classed under DC-72, where the test was shown to fail if anything answers OPTIONS on those routes. The same two corrections as D-28: the reviewer classed DC-72 stronger (weaker stands by the rule, not by both reviewers), and the kind column is not one of the brief's kinds. Addition at `aeb83ee`, classed **same** by the reviewer: D-29 is now approved-change: the operator answered 'agree on assumption' on #477 (comment 7448351660, by schraj, 2026-12-06T00:25Z). The row records his answer; the code and test-routes.test.ts are unchanged. The departure stays classed under DC-72, now approved by him. **Astra's class:** same. D-29 changes no commitment or test because web/server/index.ts:130 leaves disabled test routes unmounted and web/test/integration/test-routes.test.ts:88–91 already requires their OPTIONS response to return 405 and match an unknown path in status, content type and normalized body. Addition at `aeb83ee`: classed **same** by Astra: This edit records acceptance of the earlier departure from A12’s all-method 404, with disabled routes already unmounted at web/server/index.ts:130 and their OPTIONS response tested against an unknown path, while the legacy comparison comes from docs/differences.md:50.

**Approved:** nothing; this is new.

### DC-135: `docs/system-design.md`, statement A28

- **Commits that changed it since the approval:** `aeb83ee`.
- **Now:** `docs/system-design.md` line 650.
- **Why, and who found it:** No change of text; the blank line that broke the table after it was removed (fifth consistency review, REV-11). Then the closing reviews' findings #479 (a quadratic trim froze the application), #480 (no way to serve HTTPS: behind a proxy every client shared one attempt budget), #484 (a Host-rewriting or TLS proxy's form posts refused), #492 (limits keyed on the socket address), #493 (a console call could print typed values), #494 (sign-out by other methods untested) and #496 (defaults and headers pinned by no test): the password's trim is the same linear trim as A3's.
- **Built now:** 
- **Reviewer's class:** stronger. Made in the fix round. Addition at `aeb83ee`, classed **stronger** by the reviewer: A28's check column adds the same unit test as A3 ('[A3] [A28] trimming a long inner run of white space takes milliseconds, and keeps the run'); the password is trimmed by the same trimDotNet, now linear, with the same white-space set and results. The test went red (32 s) with main's regex trim restored. Nothing approved is lost. **Astra's class:** stronger.  Addition at `aeb83ee`: classed **stronger** by Astra: Hashing and verification use the same performance-tested linear trim, while confirmation still compares the typed strings, preserving the legacy password behavior quoted at docs/system-design.md:651 and adding a timing check through the shared helper (web/server/core/accounts/secrets.ts:50, web/server/confirmation.ts:18, web/test/unit/core-rules.test.ts:29).

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A28 **[C]** | The password is trimmed (the white-space set of A3) before it is hashed at creation and before it is verified at sign-in, as legacy's provider trims it (`CAESDOMembershipProvider.cs:263` at creation, `:445-452` at sign-in), so spaces around a password make no difference. "Confirm Password" is compared with the password as typed, before trimming (S-01.01.03). | S-01.01.02, S-01.01.03, S-01.01.10, S-01.02.08 | integration `[A28] spaces around the password are ignored at creation and at sign-in`; unit `[A28] the confirmation is compared before trimming`; parity `[S-01.01.10] …` (crit. 3, spaces around the password) |
````

</details>

## Part 1: the separate API, withdrawn

### DC-01: `docs/system-design.md`, the opening (title, status, how to read it)

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 1.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11. The status line records the approval and the revision.
- **Built now:** not code: status line and history of the opening
- **Reviewer's class:** same. The API wording is withdrawn in 7666964 and nothing of it remains; the opening now only records the approval and the withdrawn revision, and its other changes are classed under DC-51. **Astra's class:** same. The opening records the withdrawal of the separate API without adding an operating requirement.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
# System design: applicant accounts slice

True at: requirements as published in this repository's issues (with the changes in `rr-c4-notes` record REV-02), quality requirements `docs/quality-requirements.md`, legacy commit `31ee882`. Status: proposed, for the operator's design review.

This document says how the new application is built: a rewrite in TypeScript (React in front, Node behind, SQL Server) of one slice of the legacy Recruitments application. The slice is **an applicant creating an account, signing in (including a wrong password and "Remember me") and signing out**, with the foundation those need. Read `docs/domain-briefing.md` first; each decision record names the sections that matter to it.

How to read it:

- **Commitments** are marked **[C]**. They protect something for a user or the owner: access, data, secrets, availability, or behaviour a user sees. The operator approves these.
- Everything else is the builder's choice, recorded so that a newcomer can follow it.
- Numbered statements (`A1`, `A2`, …) are the rules the build must keep; each names the test or check that fails if it is broken. They are collected in section 15.
- Decisions that would be costly to reverse have a record each in `docs/decisions/`.
````

</details>

### DC-02: `docs/system-design.md`, section Commitments at a glance

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 14.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: commitments A29, A31 and A32 added, the list of changed commitments to re-approve added and completed after the round-2 attack (reviewer C2-03, Astra X2-28), D-24 named (C2-20, X2-03); A30 taken off the list as not a commitment (third consistency review, record REV-08).
- **Built now:** not code: list of commitments
- **Reviewer's class:** same. The API commitments A29, A31 and A32 and the re-approval list are withdrawn in 7666964 and nothing of it remains as commitments (A31's address grouping survives inside A9, see DC-37); the current list is classed under DC-52. **Astra's class:** same. The temporary API commitments were removed and their numbers are reserved at docs/system-design.md:644.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## Commitments at a glance

These are the statements and decisions the operator approves. Section 15 gives each one with its test.

- **Data:**
  - Passwords and security answers are only ever stored as slow hashes (A1, DR-01).
  - Creating an account is all-or-nothing (A2).
  - An e-mail is never cut short, and it is unique without regard to letter case (A3).
- **Access:**
  - Return addresses lead only within the site (A5).
  - The sign-in cookie is sealed, script-proof and limited to 120 minutes as legacy's is, and signing out ends only that browser (A8, DR-03).
  - Applicant pages ask a signed-out visitor to sign in (A22).
  - An inactive account still signs in, as on legacy, pending Q-01 (A27).
  - Test-only routes are off unless switched on (A12, DR-09).
- **Secrets:** none in the repository, and the session secret has no default (A8, A20).
- **Availability and the floor:**
  - Attempt limits that cannot be bypassed by another way of posting (A9, DR-07), which hold only while the application runs as one process (A13).
  - Security headers everywhere (A10).
  - No link or redirect is built from `Host` (A6).
  - Mail over TLS with the certificate checked (A14, DR-10).
  - `/health` reports the database and the relay (A15).
  - The reference data holds no accounts (A16).
- **Behaviour a user sees:**
  - Legacy's addresses, texts and frame (DR-06, DR-08).
  - Forms that work as legacy's do, with or without script (A21, DR-02).
  - The name shown as typed (A4).
  - Legacy's refusal of markup-like input (A17).
  - Errors that show no internals (A11).
  - Legacy's messages when the database is down (A25).
  - Legacy's field limits, with a password accepted at creation always usable at sign-in (A26), and spaces around a password ignored, as legacy ignores them (A28).
  - Only the fixes DR-05 lists. Every difference, including the three regressions proposed (D-15, third-party scripts; D-20, signed-in pages while the database is down; D-22, a name padded with three-byte white space), is listed in `docs/differences.md`.
  - The acceptance criteria the slice cannot meet because their destination is not built are named in section 2. They are not counted as preserved.
````

</details>

### DC-03: `docs/system-design.md`, section 1. Context and constraints

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 52.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the request quoted and linked to question #424.
- **Built now:** not code: the operator's request quoted and #424 linked
- **Reviewer's class:** same. Only the quotation of his request and the link to #424 remain, which protect nothing; the section is classed under DC-53. **Astra's class:** same. The quotation explains why rule sharing was considered and changes none of the approved constraints.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 1. Context and constraints

**What exists.** Legacy is an ASP.NET WebForms application (.NET Framework 4.0, NHibernate, SQL Server) at commit `31ee882` of `schraj/recruitments-legacy`. Applicants create their own account (an e-mail and a password) and sign in on legacy's own sign-in page. Staff sign in through the campus sign-on (CAS). The slice touches only the applicant side: briefing section 1.1, walkthrough 1, steps 1, 4, 7–9 and 26 (the other steps are pages this slice does not build).

**Fixed by the operator.** These are not decisions:

- TypeScript at both ends, React in front, Node behind, SQL Server.
- No organizational standards are given.
- Nothing is deployed. CI runs on GitHub-hosted runners: legacy runs on `windows-2022` through `schraj/recruitments-legacy-env@v2`, and the new application runs on Linux with SQL Server as a service container and the mail catcher started by a workflow step after checkout (section 8).

**First priority.** Within the slice, an applicant can do in the new application what they can do in legacy. The only differences allowed are those of the four kinds in `docs/differences.md`:

- `approved-change`
- `legacy-bug`
- `unobservable-fix`
- `one-side-only`

**The security and operation floor.** It applies to what is built, whatever legacy does: QR-11 to QR-19.

- Attempt limits.
- Mail over TLS with authentication where the relay offers it.
- No unsafe defaults: test routes are off unless switched on, and no link is built from the `Host` header.
- The reference-data script creates no accounts.
- Security headers.
- Health reports unhealthy without the database or the mail relay.

**Economy.**

- Build only what a story, a quality requirement or a statement here asks for.
- Use the conventional choice unless this document says why not.
- Solve the same problem the same way everywhere.
- Never hand-write what a maintained library named here does.

**Defects rule.** Fix a legacy defect only if it loses, corrupts or exposes data, or blocks the user from finishing. Keep every other observable behaviour, including behaviour that looks wrong (DR-05).
````

</details>

### DC-04: `docs/system-design.md`, section 3. Decisions

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 114.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: DR-11 added and the ranks moved; the table of what DR-11 replaces in the approved records added so that their decisions and summaries stay as approved (reviewer C2-01).
- **Built now:** not code: decision table
- **Reviewer's class:** same. The separate-API row is withdrawn in 7666964 and nothing of it remains; DR-11's row now names shared rules (DR-11-a), classed under DC-54. **Astra's class:** same. The historical row no longer selects a second service, and the surviving in-process decision has its own entry at DC-93.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 3. Decisions

Ranked by cost of reversal first and by how unsure the choice was second. Cost: **H** means data or many files would have to change; **M**, several modules and their tests; **L**, one module. Unsure: **H** means an open question could reverse it; **M**, a question bears on part of it; **L**, settled by a spike or the brief. Each record holds the decision, a summary, the briefing sections to read first, and as appendices the alternatives (each written separately) and the attack on them.

| Rank | Record | Decision | Cost | Unsure | Commitment |
|---|---|---|---|---|---|
| 1 | [DR-01](decisions/DR-01-account-store.md) | Own account, event and profile tables. E-mail trimmed, case kept, `nvarchar(128)`, unique without regard to case. argon2id hashes for the password and the security answer. One transaction per creation. | H: stored hashes cannot be re-derived | M: Q-36 (how answers compare) | [C] |
| 2 | [DR-02](decisions/DR-02-application-shape.md) | Express 5 serving React Router 8 in framework mode: pages rendered on the server and hydrated in the browser; every form a full-page post (`reloadDocument`) to a server action that checks the input again. | H: every page and form | M: #418 (what "React in front" means) | [C] (forms work as legacy's do) |
| 3 | [DR-05](decisions/DR-05-legacy-defects.md) | Which legacy defects the defects rule covers, and how each is classed: B-02, B-03, B-06, B-81, B-82 and B-83 fixed as `legacy-bug`; B-05 and B-18 as `unobservable-fix`; every other observable behaviour kept. The rule itself is the brief's, not a choice. | M: specs, differences and code per defect | M: each judgment is the reviewer's to confirm | [C] |
| 4 | [DR-06](decisions/DR-06-addresses.md) | Legacy's paths and `ReturnUrl`. One server-side return-address check. Every redirect is relative. | M: routes, links and specs | M: #419 | [C] |
| 5 | [DR-03](decisions/DR-03-sign-in-session.md) | Sealed cookie (`iron-session`), with no server store. 120 minutes, renewed only after 60, never on sign-out. "Remember me" gives a persistent cookie. | M: one module and the session tests | L: no question bears on it; the spike showed the library works | [C] |
| 6 | [DR-04](decisions/DR-04-data-access.md) | Kysely on `tedious`. TypeScript migrations run by `kysely-ctl`. Time comes from an injected clock. | M: the data layer | L: spike SPK-02 | — |
| 7 | [DR-07](decisions/DR-07-attempt-limits.md) | `rate-limiter-flexible`, in memory, with one process. Count before the password check; keys per account and client, per account, and per client. | L: one module | M: #417 (one process) | [C] |
| 8 | [DR-08](decisions/DR-08-page-frame.md) | Legacy's frame. Unbuilt links lead to one "not available" page (404). `/Applicant/…` is guarded. | L: the site map | M: #420 | [C] (the frame a user sees) |
| 9 | [DR-09](decisions/DR-09-test-setup.md) | Test-only routes `/__test/…` behind `TEST_ROUTES_ENABLED` (off by default). Counters are cleared before every test; the suite runs with one worker. | L: two routes and the driver's setup actions | L: the brief names the means | [C] (off by default) |
| 10 | [DR-10](decisions/DR-10-mail-and-health.md) | Nodemailer with TLS required, the certificate checked and `forceAuth`. `/health` checks the database and the relay. The application starts while they are down. | L: one module | L: spike SPK-02 | [C] |
````

</details>

### DC-05: `docs/system-design.md`, section 4. Parts and boundaries

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 143.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11. Round-2 attack fixes: the session read moved from every request to the root loader of a rendered page, so sign-out needs no API (C2-05, X2-04); any unopenable ticket gives `invalid-ticket` and an unsendable cookie is cleared (C2-09); blank fields checked once, in the API's domain, with A3's trim set (C2-10, X2-14); the generator kept outside the workspaces (C2-14, X2-19); every answer, refusals included, typed through the contract (C2-15, X2-17), with routes and contract registered from one declaration (X2-18); one log record per process joined by a request id (C2-19, X2-20); the rules the front keeps named (C2-11, X2-13); timeouts below their bounds (C2-06, X2-02).
- **Built now:** not code: the two-process layout and ticket handling it described are not built (no api/ directory)
- **Reviewer's class:** same. The API parts, tickets and session-read changes are withdrawn in 7666964 and nothing of it remains (repo has no api/, no ticket code); the shared-rules layout in web/server/core/ is classed under DC-55. **Astra's class:** same. The shipped server constructs the core and passes it directly to the web application at web/server/index.ts:163, preserving the approved single-process boundary.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 4. Parts and boundaries

One Node process (A13) serves everything. There is one npm workspace for the application, `web/`, and one for the parity suite, `e2e/`.

```mermaid
flowchart LR
  B[Browser] -->|HTTP| X[Express: headers, static files, /health, /__test when enabled]
  X --> RR[React Router request handler]
  RR --> R[Route modules: pages, loaders, actions]
  R --> D[Domain: accounts, auth/session, limits, validation]
  D --> DB[(SQL Server via Kysely)]
  X --> H[health] --> DB
  H --> M[mail/transport] --> SMTP[(Mail relay)]
```

```
web/
  app/                    React Router: root.tsx (frame), routes/*.tsx (pages and their actions), components/, site-map.ts,
                          context.ts (the load-context keys), entry.server.tsx (passes the nonce to the renderer)
  public/form-checks.js   the browser-side form checks: a classic script, not part of React (A21)
  server/
    index.ts              starts Express (headers, static, health, test routes) and mounts app.ts
    app.ts                the server bundle's entry: React Router's request handler and getLoadContext
    config.ts             reads and validates every setting once
    errors.ts             classes a thrown error before anything logs it (A11)
    clock.ts, logger.ts
    accounts/             createAccount, verifySignIn, normaliseEmail, the password and field rules
    auth/session.ts       signIn, signOut, currentUser: the only user of iron-session (A7)
    limits/               attempt limiter (rate-limiter-flexible); policy.ts holds the numbers (A9)
    validation/           legacy's request-validation rule (A17)
    mail/transport.ts     the only place a Nodemailer transport is built (A14)
    health/               /health (A15)
    testing/routes.ts     /__test/* (mounted only when enabled, A12)
    db/                   Kysely instance, table types, repositories, migrations/, schema.expected.json, seed.ts (A18, A23, A25)
  test/unit/, test/integration/
scripts/                  setup-local, dev-certs.sh, merge-check.sh, and the repository checks of section 8
e2e/                      parity suite: specs/accounts.spec.ts, drivers/{driver,legacy,new}.ts, fixtures.ts, lint/, parity-exceptions.yaml
```

**Boundaries.**

- **Route modules** handle HTTP and pages. Each action reads the form, calls one domain function and returns the result or a redirect. Actions hold no rules of their own. Route modules import domain modules only, never `server/db/` (A23).
- **Domain modules** hold the rules: lengths, password rules, the trim, the limits and the session. They are plain TypeScript with no React, and they take the clock and the database as parameters, so unit tests can call them directly.
- **Only `server/db/`** talks to the database (A23).
- **Only `auth/session.ts`** touches the sign-in cookie (A7).
- **Only `mail/transport.ts`** builds a mail connection (A14).
- **Server-only code stays out of the browser bundle.** Route modules import `server/` only from their loaders and actions, which React Router's build removes from the browser bundle.
- **The nonce, the client address and the signed-in user** reach route modules through React Router's load context, set by the Express handler.

**Errors.** A domain function returns a result for the outcomes a user can see: refused, with the message, or succeeded. It throws only on the unexpected. Two outcomes are expected even though they come from the database: a database that cannot be reached at sign-in or creation, and any failure of the creation transaction. Both give legacy's ordinary message (A25).

Errors that are thrown are classed once, in one function (`server/errors.ts`), before anything is logged:

- a request-validation refusal (A17) and a not-found are **not logged**, as legacy's error log filters them (S-01.07.02 crit. 3);
- everything else is **logged once**, by Express's last error handler, which React Router's `handleError` hands it to; the error boundary only renders.

No error e-mail is sent (S-01.07.02 crit. 3). Log lines go to standard output through `pino`; where they are kept is the host's concern, since nothing is deployed (QR-09).
````

</details>

### DC-06: `docs/system-design.md`, section 5. Data model

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 256.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the migrations folder moves to `api/`.
- **Built now:** not code: the migrations folder is web/server/core/db/migrations, not api/
- **Reviewer's class:** same. The move to api/ is withdrawn in 7666964 and nothing of it remains; the move to core/db is DR-11-a's, classed under DC-56. **Astra's class:** same. The live migration creates the approved account, event and profile tables together in web/server/core/db/migrations/20261205000001_accounts.ts:5.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 5. Data model

Three tables, owned by the new application. Legacy's tables are not copied (DR-01), and no legacy data is migrated (out of scope).

```mermaid
erDiagram
    accounts ||--o{ account_events : "has"
    accounts ||--|| profiles : "has one"
    accounts {
        int id PK
        nvarchar_128 email "trimmed, case kept, UNIQUE, collation SQL_Latin1_General_CP1_CI_AS"
        varchar_255 password_hash "argon2id PHC string"
        nvarchar_255 security_question "trimmed"
        varchar_255 security_answer_hash "argon2id of the normalised answer (Q-36)"
        bit is_active "1 at creation; not read at sign-in (S-01.02.08)"
        datetime2 created_at "from the injected clock, UTC"
    }
    account_events {
        int id PK
        int account_id FK
        varchar_16 kind "CHECK (kind IN ('create'))"
        datetime2 at "UTC"
    }
    profiles {
        int id PK
        int account_id FK "UNIQUE"
        nvarchar_50 first_name "NOT NULL, '' when blank"
        nvarchar_50 last_name "NOT NULL, ''"
        nvarchar_100 address1 "NOT NULL, ''"
        nvarchar_50 city "NOT NULL, ''"
        nvarchar_50 state "NOT NULL, ''"
    }
```

- **The e-mail** is trimmed, and its letter case is kept. It is unique by a unique constraint on a case-insensitive column collation; the collation is set in a raw-SQL migration (DR-04). Its length is at most 128, counted in UTF-16 units. That limit is checked in code before any query (A3), and the database refuses anything longer with error 2628, never truncating.
- **The profile's columns** follow legacy's `Profiles` shape for the fields the slice creates (legacy `CreateScheema.sql:298-317`; lengths as legacy declares them). The other legacy profile fields (phone, address 2, zip, country, …) are added by the feature that first uses them, not now (economy).
- **Account events** record creation only (QR-07). Sign-in and sign-out record nothing, as in legacy (S-01.01.07, criterion 4).
- **Attempt counters** are not in the database (DR-07).
- **Sessions** are not in the database (DR-03).
- **Reference data**: the slice needs none. The reference-data script `db:seed` exists because the pipeline runs it. It inserts nothing and creates no account (A16, QR-17).
- **Migrations** live in ``web/server/db/migrations/``. An applied migration is never edited (A18).
````

</details>

### DC-07: `docs/system-design.md`, section 6. Interfaces

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 298.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the API's endpoints and settings. Round-2 fixes: the order of the API's checks with the headers first (X2-08) and the test routes' status matrix (X2-22); no setting for a non-loopback API (X2-07); what `/v1` promises (C2-23); `no-store` on ticket-bearing answers (X2-21); per-process settings files (C2-18, X2-06).
- **Built now:** not code: no /v1 endpoints, service key or X-Client-Address exist in the code
- **Reviewer's class:** same. The API's endpoints, settings and status matrix are withdrawn in 7666964 and nothing of it remains; section 6 now is classed under DC-57. **Astra's class:** same. The web server mounts health, setup and page handlers directly at web/server/index.ts:118, with no intervening service protocol.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 6. Interfaces

**Pages and form posts.** All are at legacy's addresses (DR-06). Path matching ignores letter case.

| Address | GET | POST | Story |
|---|---|---|---|
| `/` and `/Default.aspx` | home page | — | S-01.04.03 |
| `/login.aspx?ReturnUrl=…` | sign-in form, also for someone signed in | sign in: success → 302 to the return path or `/Default.aspx`; failure → the form again (200) with the message; over the attempt limit → the form again with the limit message (429). The Kerberos link posts here as `kerberos=1` when the visitor is signed in, and the form comes back unchanged (S-09.01.01 crit. 4). | S-01.02.* |
| `/Login/CreateUser.aspx?ReturnURL=…` | creation form | create: success → signed in (not remembered, replacing any current sign-in), 302 to the return path or `/Default.aspx`; refusal → the form again (200) with the message; over the attempt limit → the form again with the limit message (429) | S-01.01.* |
| `/logout` | — (404) | sign out: the cookie is cleared, never renewed, then 302 to `/Default.aspx`. Posted by the "Logout" menu link's script. | S-01.03.01 |
| `/Error.aspx?reason=…` | the error page: "An Error Has Occured Of Type: …" with the type from its own table of reasons (S-01.07.01 crit. 2, "Unknown Error" otherwise), the help text and "Go to the Homepage"; no menu or breadcrumb; open to anyone | — | S-01.07.01 |
| `/Applicant/…` (any, any letter case) | not signed in, existing or not: 302 to `/login.aspx?ReturnUrl=<path and query>`; signed in: the "not available" page for a site-map page, the not-found page otherwise | — | S-01.02.06, S-01.03.01 |
| every link to an unbuilt feature (see the site map) | "Not available in this version", status 404, with a title of its own | — | DR-08 |
| any other path | not-found page, status 404 | — | S-01.07.* |
| `/health` | 200 `{"status":"healthy"}`, or 503 with the failing dependency named | — | QR-11 |
| `/__test/…` | only when `TEST_ROUTES_ENABLED=true`; otherwise the same as an unknown path, for every method | — | DR-09, QR-15 |

An unexpected error on any page gives the same page as `/Error.aspx` with no reason ("Unknown Error"), with status 500 at the address that failed (A11). Legacy shows the framework's error detail instead (B-06, D-05).

**The menu and the home page.** "Sign In (Existing Users)", "Create Account (New Applicants)" and "Logout" are legacy postback links: one component, `ScriptLink`, renders each as a link whose click is handled by a script listener (no inline handler, so the CSP holds). Without script they do nothing, as on legacy. The three home-page images are legacy image buttons with a cross-page post (`Default.aspx:7,10,13`): without script they post the home page back to itself, which shows it again; with script they post to their destination. The new home page does the same: each image is a submit button in a form posting to `/Default.aspx` (a POST there shows the home page), and the same script listener sends the post to the destination instead. Every destination of these images answers a POST as it answers a GET. Every other menu item is a plain link, as on legacy. (C-22, X-16; the behaviour of each control with script on and off is pinned in the parity specs.)

**Messages and labels** are legacy's exact texts, taken from the stories. For example:

- "Your login attempt was not successful. Please try again."
- "Your account was not created. Please try again."
- "User Name/Email:" and "Remember me next time."

The one new text is the attempt-limit refusal, "Too many attempts. Please try again later." (DR-07, an `approved-change`).

**Test-only routes** (DR-09). Each is a POST taking JSON:

- `/__test/accounts` with `{ email, password, question, answer }` creates an account through the same domain function the page uses, bypassing the attempt limits.
- `/__test/limits/reset` clears every counter.

Specs use these routes only through the driver's `given…` setup actions, never to read results. A `given…` action returns nothing a spec can assert on; if the route refuses, it throws an error whose message starts with `setup:`, so a failed setup is never mistaken for a result.

**Configuration** (environment variables, read and validated once at start-up by ``web/server/config.ts``; a missing required value stops the start with a message naming it):

| Setting | Default | Notes |
|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | required (port 1433) | `DB_TRUST_SERVER_CERT` defaults to `false` |
| `SESSION_SECRET` | required, at least 32 characters | no default; the placeholder in `.env.example` is refused at start (A8, A20). Changing it signs everyone out (DR-03). |
| `MAIL_HOST`, `MAIL_PORT` | required (port 587) | |
| `MAIL_USER`, `MAIL_PASSWORD` | unset | both or neither, or the start is refused; when set, authentication is forced (A14) |
| `MAIL_REQUIRE_TLS` | `true` | `false` only for a relay without TLS, and refused at start when credentials are set (A14) |
| `MAIL_TLS_CA_FILE` | unset | a CA to trust for the relay's certificate |
| `TEST_ROUTES_ENABLED` | `false` | A12 |
| `PORT` | 3000 | |
| `CONTACT_EMAIL` | required | the footer's "Questions or Comments?" mail link (S-01.04.04). The footer's version, `2.<year>.<month>.<day>`, is the build date, written by the build. |
| `PUBLIC_BASE_URL` | `http://localhost:3000` | the application's own origin. A5 uses it to recognise an absolute return address to this site, which legacy follows (OBS-11); future mail links will come from it (QR-16). Never taken from a request. |
````

</details>

### DC-08: `docs/system-design.md`, section 7. Security

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 363.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11. Round-2 fixes: the key named as the guard and the Origin refusal's reach stated accurately (C2-17, X2-09); loopback enforced (X2-07); the front's process holds no API secret (C2-18, X2-06); timeouts and logging (C2-06, C2-19).
- **Built now:** not code: no service key or second process exists
- **Reviewer's class:** same. The key, loopback and Origin-refusal text is withdrawn in 7666964 and nothing of it remains; section 7 now is classed under DC-58. **Astra's class:** same. The proposed trust boundary disappeared when the page handler began receiving its core directly at web/server/app.ts:43.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 7. Security

| Concern | How | Statement |
|---|---|---|
| Passwords and answers | argon2id (`argon2`), never logged. A password is never put in a response. The security answer is put back only into the creation form that refused that same post (S-01.01.04 crit. 2), and that response carries `Cache-Control: no-store`. Unknown names are verified against a dummy hash with the same cost settings, so the work done does not reveal whether an account exists. | A1 [C] |
| Sign-in cookie | sealed (`iron-session`, AES-256-CBC + HMAC); `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure`, host-only. The secret comes only from configuration; there is no default. Browsers accept a `Secure` cookie over plain HTTP only on `localhost`, so the README says the application is served over HTTPS or on `localhost` (risk in section 11). | A8 [C] |
| Cross-site form posts | `SameSite=Lax` on the sign-in cookie, plus React Router's built-in check that a form post's `Origin` matches the page's own (actions refuse cross-origin posts). Behind a proxy that rewrites `Host`, this check needs `allowedActionOrigins` (risk in section 11). Refusing a post from another site is a fix under the defects rule, `legacy-bug` D-23 (B-83): legacy has no anti-forgery protection, so another site can sign a visitor into an account of its choosing and receive what they then enter. The check also refuses `Origin: null`, which a sandboxed frame on another site sends; React Router's own check is extended for that in the server entry, if it does not already refuse it. A post with no `Origin` header is accepted. No anti-forgery token is added: the origin check suffices for these forms. | A8 |
| Return address | `safeReturnPath` only (A5). The final `Location` is checked, not only the parsed value. | A5 [C] |
| Host header | No application code takes an origin or a host from the request: not from `Host`, `X-Forwarded-Host` or `request.url`. (React Router's adapter reads `Host` to build `request.url`; the application never uses that origin.) `trust proxy` is off. | A6 [C] |
| Attempt limits | DR-07, inside the sign-in and creation actions, counted before the password check. | A9 [C] |
| Security headers | `helmet` on every response. The CSP is `default-src 'self'`; `script-src 'self'` `'nonce-<random per request>'`; `style-src 'self'`; `img-src 'self'`; `form-action 'self'`; `frame-ancestors 'none'`; `base-uri 'self'`; `object-src 'none'`. Also `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`. | A10 [C] |
| Error detail | Users see only the error page. The server logs the time, path, method, error class and a message and stack from which values are removed (database messages echo the value, so they are replaced by their error number), never form values. Tests run against the production build. | A11 [C] |
| Markup-like input | Legacy's request-validation refusal is kept (DR-05) on the page routes, after the sign-in guard, as legacy's order is: `<` followed by an ASCII letter, `!`, `/` or `?`, or `&#`, in any query value or form field, gives the error page with status 500 before the action runs. It is not logged as an error. It is not a security control: React escapes all output. It is kept because users can see it. | A17 [C] |
| Test routes | Mounted only when `TEST_ROUTES_ENABLED=true`. | A12 [C] |
| Mail | TLS required by default, certificate verified, authentication forced when credentials are set, and credentials never sent without TLS. | A14 [C] |
| Secrets in the repository | None that protects anything. `.env.example` carries placeholders, which the application refuses. CI's test containers use throwaway values that protect nothing, and the session secret is generated per job. | A20 [C] |
| Personal data in logs | No e-mail address, password or answer is logged. Request paths are logged without their query string. | A11 [C] |
| Third-party scripts | Legacy loads Google Analytics and the Google loader on every page, and UserVoice on staff pages only. The new application loads no third-party script. This is a listed regression, pending Q-03 (#5) (D-15). | A10 |
````

</details>

### DC-09: `docs/system-design.md`, section 8. Build, CI and local run

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 384.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: two processes, the contract tools. Round-2 fixes: the generator outside the workspaces (C2-14, X2-19); CI start order with a keyed API health probe (X2-23); the evidence gate and trace read the server and client reports too (X2-26); how the checks land before they become required (X2-27); versions (C2-21).
- **Built now:** not code: no openapi tooling or second process in package.json or ci/
- **Reviewer's class:** same. Astra's fact is true (ci.yml:111-114 and 127-130 publish commit-named server and client reports), but that is the X2-26 finding kept after the API was withdrawn and is classed in Part 2 under DC-59; what this Part 1 entry recorded (two processes, the contract tools, the keyed probe) is withdrawn in 7666964 with nothing left. Between same and stronger the weaker, same, stands in any case. (Settled after Astra's class; it was same. Check on a broken rule: none needed: a classing question only; I read .github/workflows/ci.yml:111,114,127,130 (junit reports of server and client uploaded per commit).) **Astra's class:** stronger. The separate-service build was withdrawn, but CI publishes commit-specific server and client test reports for the evidence gate in addition to the browser report.
- **What was done:** Standing class: **same** (the reviewers differ; the weaker stands). 

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 8. Build, CI and local run

**Tools.**

| Tool | Version | Notes |
|---|---|---|
| Node | 26 | the current release on the runners; it is set in `.nvmrc` and `engines` |
| npm workspaces | — | |
| TypeScript | 7, or the newest release the tools below accept | the scaffold type-checks both sides and runs every ESLint rule on its fixture; if `typescript-eslint`, React Router's type generation or `kysely-ctl` cannot use TypeScript 7, the scaffold pins the newest one they can, and says so in `docs/design-changes.md` (risk in section 11) |
| Vite | 8 | through React Router's build |
| Vitest | — | unit and integration tests |
| Playwright | 1.65 | |
| ESLint | — | built-in `no-restricted-imports` and `no-restricted-syntax` for A7, A19 and A23, plus two rules of the project's own: `no-request-host` (A6) and `single-process` (A13); each rule has a fixture that breaks it |
| pino | — | the server's logger (A11). The conventional structured logger for Node. |
| entities | — | decodes HTML character entities in the header name the way a browser does (A4, B-16 kept) |
| Prettier | — | |

`argon2` loads its prebuilt binary. npm 11 does not run install scripts that are not allowed, so the repository allows argon2's script explicitly in its npm configuration.

**The server build** carries the wiring the DR-02 spike needed (SPK-01): the server bundle's entry is `web/server/app.ts`, set through `environments.ssr.build.rolldownOptions.input` (Vite 8 ignores the top-level `build.rollupOptions.input`), so that the load-context keys in `app/context.ts` are one module instance on both sides of the handler. The nonce flows Express → `getLoadContext` → `entry.server.tsx` (`<ServerRouter nonce>` and `renderToPipeableStream({ nonce })`). The scaffold proves the production bundle with one integration test before any feature work: `[A10] a production page's scripts carry the response's nonce`.

**Local run.** The README gives the exact commands. From a clean checkout:

1. `cp .env.example .env`, then `npm run setup:local`. That script writes a random `SESSION_SECRET` and a random database password into `.env`, and runs `scripts/dev-certs.sh`. `dev-certs.sh` makes a throwaway certificate authority and a certificate for `localhost`, under `.local/certs/` (ignored by git).
2. `npm run services:up`. This creates the SQL Server 2022 container and the smtp4dev container (`docker create`). It copies the mail certificate into smtp4dev (`docker cp`), so it works where Docker cannot see a bind mount, as on an external drive on macOS. Then it starts both containers.
   - smtp4dev offers STARTTLS with that certificate, and the application trusts it through `MAIL_TLS_CA_FILE=.local/certs/ca.pem`.
   - SQL Server presents its own self-signed certificate. `.env` sets `DB_TRUST_SERVER_CERT=true` for this local container only; the default stays `false`.
3. `npm ci`
4. `npm run db:migrate`, then `npm run db:seed`.
5. `npm run build && npm start`. Open `http://localhost:3000/`. There is also `npm run dev`, but tests never use it (A11).

Sign in with an account you create at `/Login/CreateUser.aspx` ("Create Account" in the menu). The reference data includes none (A16).

**Tests.**

| Command | Runs | Needs |
|---|---|---|
| `npm run test:unit` | the unit tests, server and browser-side (Vitest) | nothing |
| `npm run test:integration` | the integration tests against the production server build | the SQL Server container; mail is an in-process `smtp-server` |
| `npm run e2e:new` | the Playwright suite against the new application | the containers and a running build with `TEST_ROUTES_ENABLED=true` |
| `npm run e2e:legacy` | the same suite against the legacy VM | the VM |
| `npm run lint` | ESLint (with the project's rules), the spec lint, type checks, and the repository checks | nothing |

**CI.** It follows the `ci-pipeline` skill's Node template (`ci-node.yml`), with the changes below. The template was written for one target and does not meet the run brief's CI rules. Each change is committed to `.claude/` with its reason, as a process change, and each gate change comes in a pull request of its own, reviewed by a subagent that did not write it.

1. **Cheap jobs first.** `server` runs the unit and integration tests, with SQL Server as a service container. Its database password is a throwaway value written in the workflow. `client` runs the type check and the browser-side unit tests. `lint` runs everything under `npm run lint`. Each job fails on zero tests: `--pass-with-no-tests` is removed. The template's two jobs both pointed at `web/` and both ran `test:ci`; here they are split as above.
2. **One new-target job.** `e2e-new` builds the application and starts smtp4dev with `docker create`, `docker cp` and `docker start`, after checkout. A service container cannot be used for smtp4dev, because it starts before checkout, so the certificate is not yet on disk. The job then runs the whole Playwright suite once against the new application and uploads one JUnit report, tagged with the head commit. Every later gate reads that report: the comparison, the evidence gate and the trace. The template's `e2e` and `parity-new` jobs are merged into this one. It starts only after `server`, `client` and `lint` pass.
3. **The legacy job** (`e2e-legacy`, `windows-2022`) runs:
   - on a pull request that changes `e2e/`, limited to the spec files changed or importing what changed (with one spec file, that is the whole file);
   - on a pull request labelled `parity-full`, the whole suite;
   - on a schedule every 3 hours on `main`, the whole suite, only when `main` has moved since the last scheduled run that passed.

   It never runs on a plain push to `main`. It needs `server`, `client` and `lint`. It is one shard: the slice has one spec file, and a second shard would be empty.

   Before the environment action, it uninstalls the runner's newer `nuget.commandline`. It runs the install step twice, the second time only if the first failed. If both fail, the job ends with the outcome `infrastructure` (a step output and a job summary line), not a test result.
4. **No cancelled Windows work.** Workflows that contain the legacy job use `concurrency` with `cancel-in-progress: false`. A pushed commit queues behind a running legacy job; it does not cancel it.
5. **The comparison** (`compare`, after `e2e-new` and any `e2e-legacy`) uses this run's legacy report when the legacy job ran. Otherwise it downloads the report of the last whole-suite legacy run on `main` that passed, through the Actions API (`actions: read`). It names that run's id and commit in its summary. If no such run exists yet, the comparison reports "no legacy baseline". That is only allowed before the first scheduled run has passed; after that it is a failure.

   The comparison fails when:
   - any legacy shard did not end in success;
   - a report has zero executed tests;
   - a title is duplicated;
   - an expected title is missing;
   - a difference is not excused by an exceptions entry naming that exact test.
6. **New checks in `lint`.** `test-routes-setting` (A12), `migrations-append-only` (A18), `secret-scan` (A20, gitleaks), `single-process` (A13), the ESLint rules (including `no-request-host`, A6) and the spec lint (A24). Each check has a fixture that breaks it.
7. **Gate changes the brief requires** (each a pull request of its own, reviewed by a subagent that did not write it):
   - **`design-change-check`.** It fails when a commit changes `docs/system-design.md` or `docs/decisions/` after the approving review and `docs/design-changes.md` gains no entry naming that commit and the section or statement changed. It also fails, from the end of stage 9, when an entry has no reviewer's class.
   - **The exceptions file.** It moves from the skill's format to the brief's: one entry per test, by its full title. Each entry has a target, a kind (`legacy-bug`, `unobservable-fix`, `one-side-only` or `approved-change`; the criteria of section 2 get no entry, because they are reported as not preserved), its `docs/differences.md` entry, its reason and the reviewer's approval. The comparison script rejects an entry that matches no test, more than one test, or the wrong side.
   - **The contract format.** A contract criterion names its statements (`A…`) and its quality requirements (`QR-…`). The evidence gate checks that each named test exists in the head commit's JUnit report and passed.
8. **Merge check.** `scripts/merge-check.sh <PR>` reads, for the pull request's current head commit:
   - every job's conclusion;
   - whether the legacy job was needed and passed;
   - the conclusion of the last scheduled legacy run on `main`, with infrastructure outcomes set aside.

   It prints "mergeable" or the reason not. It is run before every merge, as the merge rule asks, because branch protection is not set.

The scaffold carries one real spec, `[S-01.02.01] the sign-in page shows the Log In box`, which runs on both applications.
````

</details>

### DC-10: `docs/system-design.md`, section 9. Test strategy, and what parity cannot cover

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 465.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the driver's setup goes to the API. Round-2 fixes: the API's address and key confined to one setup module (C2-13); the host block compares origins, ports included (X2-10); settings validated per target (X2-25).
- **Built now:** e2e/fixtures.ts:38, e2e/fixtures.ts:169
- **Reviewer's class:** stronger. The API setup module is withdrawn in 7666964 and nothing of it remains, but the round-2 fix X2-10 remains: the host block compares whole origins, ports included (e2e/fixtures.ts:38), where the approved text compared hosts, so more foreign requests are stopped; also classed under DC-60. **Astra's class:** stronger. The surviving origin check includes scheme and port, and the control at e2e-controls/host-block.control.spec.ts:16 checks that a listener on another port receives no request.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 9. Test strategy, and what parity cannot cover

| Kind | Tool | Runs against | Holds |
|---|---|---|---|
| Unit | Vitest | no outside services | pure rules: `normaliseEmail`, `safeReturnPath`, the request-validation rule, password rules, configuration validation, hashing |
| Integration | Vitest + Supertest | a real SQL Server (CI service container) and an in-process SMTP server (`smtp-server`), against the production build of the server. Tests set the `Cookie` header themselves, since Supertest's cookie jar does not send a `Secure` cookie over HTTP. | QR-01..QR-19 that no user can see, plus the statements in section 15 |
| Parity | Playwright, one spec file for the slice (`e2e/specs/accounts.spec.ts`), one driver per application | legacy (VM locally, `windows-2022` in CI) and the new application | every acceptance criterion a user can observe |
| E2E, new only | Playwright, tagged `@new-only`; the legacy project skips them (`grepInvert: /@new-only/`, and the new project skips `@legacy-only`), so the comparison sees them as not run on that side, each with one exceptions entry | the new application | floor behaviour a user sees and legacy lacks: the attempt-limit messages (QR-12, QR-13) and pages loading without a CSP violation (QR-18) |

**Rules for the parity specs.** These are the parity contract plus the run brief:

- Specs talk only to drivers.
- Drivers navigate, fill and read. They never translate one application's output into the other's, never answer a request, and never read results from a test route. Where the two applications show something differently, the spec fails and the difference is listed.
- There are no retries on either target, and the suite runs with **one worker** (`workers: 1`), because `givenFreshLimits()` clears every counter. The spec lint checks both settings (A24).
- **Setup.**
  - On the new application, setup goes through the `given…` actions (DR-09).
  - On legacy, it goes through legacy's pages, with the agent's `rr-c4-` prefix, in a browser context of its own that is closed afterwards. Creating an account on legacy signs that context in, and the context under test must not start signed in.
  - Both drivers leave the actor in the same state: signed out, with no cookies.
- **The host block.** Every browser is launched with a resolver rule that maps every host except the application under test to nothing. The fixture adds a listener to every context:
  - a request to another host **that gets a response** fails the test, since the block leaked;
  - a top-level navigation to another host fails the test;
  - a request that is merely attempted and refused by the block does not fail it. Legacy's pages ask for Google's scripts on every load.

  The scaffold's spec, the first to run on legacy, shows that the fixture admits legacy's pages. Console errors and CSP violations fail only `@new-only` tests. Legacy's pages throw console errors when Google's scripts are blocked. A control test that navigates to a foreign host must fail; it is part of the spec lint's fixtures.
- **Reading exact text.** Where a story fixes the text (the header's "Welcome: " and the name as typed), the driver returns the element's text content unchanged: not trimmed, white space not collapsed.
- **No mail.** A spec that says no mail is sent first checks that the mail catcher answers and records the time. It acts, waits a fixed 10 seconds, then reads, through the driver, every message received after that time whose recipient or body carries the spec's prefix. The catcher is shared, so a message is counted only by that prefix. The check is shown to bite at stage 9.3 by a scratch-branch change that sends a mail on creation.
- **Return addresses.** A spec proves that a return address is followed by using `/Error.aspx?reason=<x>` as the return address and reading the error type shown. That page exists on both applications. Specs never compare addresses (DR-06).
- **Checks in the browser, and clicks at any moment.** Each form runs legacy's browser-side checks without posting:
  - on sign-in: the required-field "*" for both fields (a password of spaces counts as empty);
  - on creation: the required-field "*" for all five fields (spaces only count as empty), and "Confirm Password" equal to "Password", as typed, when it is not blank after trimming.

  The form is then not submitted, and the typed password stays (S-01.01.01, S-01.02.01). The checks are a classic script placed right after each form (`public/form-checks.js`), as legacy's validator script is, holding one `submit` listener on `document` in the capture phase; the "*" markers are shown by an attribute React does not render. They are not React handlers, so they work from the moment the form is drawn, before hydration, and survive a hydration that rebuilds the page. The spike `spike/dr-02-early-checks` (section 12) showed this. Any hydration error fails a test (fixture).
- **What the server repeats** is exactly legacy's server-side checks, so a post that arrives without script gets legacy's no-script result:
  - On sign-in: user name and password required. If either is missing, "*" is shown and the password emptied.
  - On creation: e-mail, password, question and answer required (a value of spaces only counts as empty); and, when "Confirm Password" is not blank after trimming, it must equal "Password" exactly, as typed, by an ordinal comparison, or legacy's mismatch message is shown. Legacy's server does not require "Confirm Password" itself (`CreateUser.aspx.cs:30`; OBS-11), so a post without script and with an empty or blank confirmation creates the account, on both applications.
- **After a submit,** a driver waits for the resulting document's `load` before its next action.
- **Before the code.** Each spec is proven on legacy three times running before the code it tests is written, and the runs are recorded (stage 7). A spec whose feature is not built yet waits in `e2e/pending/`, outside the suites, and moves in with the pull request that builds its feature.
- A lint rule enforces what can be checked mechanically: no retries, one worker, no request interception in drivers, no test-route reads in drivers, and naming. What it cannot check is audited at stage 9.3: each driver function that reads a result, each spec whose point is that something does not happen, and each exception entry, is broken once on a scratch branch to show that the spec then fails. The failing run is recorded in the trace.

**What parity cannot cover.** Each item is held by a one-side test instead and listed in `docs/differences.md` where a user could notice it.

- **Time.** Expiry after 60–120 idle minutes (QR-01, QR-02) cannot be waited for. It is an integration test (`one-side-only`). The application's clock is injected; iron-session's and the limiter's own time is moved with Vitest's fake timers, in the same test.
- **Storage.** Hashes, the transaction and the stored values (QR-05 race, QR-07, QR-08, QR-10): integration tests. Legacy's database cannot be read from its pages.
- **Database down** (QR-10) and **health** (QR-11): legacy's database cannot be stopped from here.
- **Floor items.** Attempt limits, headers, test routes and mail TLS: new-only, because legacy has none (`approved-change`).
- **The campus sign-on.** Blocked by the host rule; the criteria are S-09.01.01's, not built.
- **Inactive accounts** (S-01.02.08). No legacy page can deactivate an account, so this is an integration test on the new side only (A27, D-16).
- **The staff permission database** (S-01.01.08 criterion 3): not in the slice, because the staff part is not built. **The database down while someone is signed in:** cannot be made to happen on legacy from here (D-20).
- **A tampered or expired page state** (S-01.07.02 criterion 1): the new application keeps none (D-19).
- **Closing the browser** (QR-01, QR-02) is simulated in the parity specs by dropping every cookie without an expiry, never by cookie name, because the two applications' cookies have different names.
````

</details>

### DC-11: `docs/system-design.md`, section 11. Risks, each with what would show it early

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 521.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the forwarding, key and latency risks. Round-2 fixes: the API deadline and the lost-answer residue (C2-07, X2-01, X2-02); the allowlist of the single-process check (C2-22); the generator install risk (C2-14, X2-19).
- **Built now:** not code: risk table
- **Reviewer's class:** weaker. Both surviving facts are true: the slow-database risk now rests on one 4 s operation deadline (timing.ts:9), which DC-33 and DC-79 already class weaker, and the single-process risk row's early signal is a check that exempts the whole refusal module (scripts/checks/single-process.ts:6,18), so a `cluster.fork()` there stays green. The row's signal is weaker than the approved one; the deadline part was approved by the operator at f7b0398 (A25 text there), the allowlist's limit "reading cluster.isWorker only" was approved at f7b0398 but is not enforced, so the restore below applies. (Settled after Astra's class; it was same. Check on a broken rule: Added `cluster.fork()` to web/server/single-process.ts and ran scripts/checks/single-process.ts check(): stayed green; the same line added to web/server/clock.ts failed it (2 errors). Branch deleted. The 4 s deadline is read at web/server/core/db/timing.ts:9 (no break needed: DC-33/DC-79 already agree it).) **Astra's class:** weaker. The service-specific risks disappeared, but the surviving four-second deadline can refuse a working database sooner than approved, and scripts/checks/single-process.ts:5 exempts whole paths from the process check.
- **What was done:** Restored in code in #478: in `web/server/single-process.ts` the single-process check (A13) allows only the import, the `cluster.isWorker` test, the refusal's error and lines that are wholly comment; fixtures with a worker started there, and with code after a comment on the same line, fail. The four-second deadline half was approved at `f7b0398` (DC-33, DC-79).

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 11. Risks, each with what would show it early

Each risk has a signal that shows before harm, where one exists, and what result would reopen the decision.

| Risk | Early signal | Reopens |
|---|---|---|
| The argon2id hash blocks Node's thread pool under load, slowing every request. | The integration test `[A1] hashing under load leaves other requests answering`: 20 sign-ins in parallel on the CI runner while `/health` is polled. It fails if a `/health` answer takes over 1 s. | DR-01's cost settings |
| React Router changes its route conventions at a major version, or code takes an origin from `request.url`, which a forged `Host` reaches. | Deprecation warnings in the build output; a major-version update pull request that fails the build. The lint rule `no-request-host` or the `[A6]` forged-Host tests fail. | DR-02 |
| The TypeScript 7 native compiler is not yet usable by `typescript-eslint`, React Router's type generation or `kysely-ctl`. | The scaffold's `lint` and type-check jobs, which run every ESLint rule on its fixture. | the TypeScript version (section 8) |
| A legacy spec is flaky on the shared VM or the Windows runner (no retries allowed). | The three runs on legacy before the code is written (stage 7) disagree. A flaky result counts as unresolved and gets a ledger task. | the spec |
| The legacy environment action fails to install SQL Server Express. | The install step fails twice in one job: an infrastructure outcome, run again. | — |
| Someone who knows an applicant's e-mail keeps that account locked with failed sign-ins (for example near a deadline). | DR-07 makes the hard block per account **and** client. The per-account block alone is looser (50 in 15 minutes). The application logs one line when a per-account block starts, with the account id and never the e-mail. A count of such lines per account is the signal. | DR-07's numbers |
| Behind a proxy, every client has the proxy's address, so the per-client limits become one limit for everyone. | An integration test pins that `X-Forwarded-For` is ignored (`trust proxy` off). Before any deployment behind a proxy, `trust proxy` must be set to that proxy, and the limits re-tested. | DR-07 |
| Behind a proxy that rewrites `Host`, React Router's built-in origin check refuses genuine form posts. | The integration test `[A8] a form post through a Host-rewriting proxy is accepted with allowedActionOrigins set` (written when a deployment is planned; nothing is deployed in this run). | DR-02 |
| The application is run as more than one process, which splits the counters and clears them on restart. | The start script refuses to run as a `cluster` worker. The application logs its process id at start-up. The lint check `single-process` fails if `cluster`, `pm2` or a replica count appears in the repository. | DR-07 (a shared store) |
| The cookie is `Secure`, so over plain HTTP on any host but `localhost`, signing in silently does nothing. | The README says HTTPS or `localhost`. The parity suite runs on `localhost`. | DR-03 |
| Repeated `/health` polls make the relay lock the mail account after failed logins. | The mail check is cached and backs off after a failure (at most one attempt in flight, and at most one a minute while failing). A test counts the relay's logins under 50 parallel polls. | DR-10 |
| Kysely's pool does not recover after a database outage. | `[A15] [QR-11] health recovers when the database returns` fails (spike SPK-02). | DR-04 |
| A request-validation rule written from documentation differs from legacy's in an edge case. | The parity specs for S-01.07.03, which include the neighbouring accepted inputs, fail on one side. | A17 |
| The VM's mail catcher is intermittent (OBS-07), which would make a "no mail" spec pass by accident. | The "no mail" spec first checks that the catcher answers (section 9). | — |
````

</details>

### DC-12: `docs/system-design.md`, section 12. Spikes

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 548.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the spike `spike/dr-11-api` (record SPK-04) added; its row corrected by the third consistency review (REV-08).
- **Built now:** not code: spike row kept as history; spike/dr-11-api was never merged
- **Reviewer's class:** same. The spike row now states the spike changed nothing built; classed under DC-62. **Astra's class:** same. The spike records the cost of the discarded alternative and imposes no production or test requirement.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 12. Spikes

| Spike | Question | Limit | Result and what it changed |
|---|---|---|---|
| `spike/dr-02-shape` | React Router 8 framework mode in Express: (1) a strict CSP with a per-request nonce and no violations; (2) a forged `Host`/`X-Forwarded-Host` in no redirect or link; (3) a limiter inside the action that also counts posts to `.data`; (4) a click on "Log In" straight after loading, 50 runs with no retries, on three shapes; (5) `reloadDocument` gives a full-page post, and the values come back after a refusal. | half a day | All five pass. (4) passed 50 of 50 on all three shapes in every variant, so the race did not decide between them. A forged `Host` does reach `request.url`, so A6 forbids taking an origin from it. The same action answers at five address spellings, so A9 puts the limiter in the action. The password is not echoed (OBS-06). **DR-02 chose framework mode.** |
| `spike/dr-04-data` | Pool recovery after a database outage; over-length strings; case-insensitive unique key with trailing spaces; transactions; `kysely-ctl` with SQL Server; argon2 timing; smtp4dev with STARTTLS. | half a day | Kysely recovers after an outage with no restart. By default a query waits 30 s while the database is down, so A25 fixes the pool settings (`propagateCreateError`, a 5 s acquire timeout, a 3 s connect timeout). Over-long values raise error 2628 and are never silently cut. Trailing spaces collide in the unique key but leading spaces do not, so A3 trims both ends in one function. Transactions roll back. `kysely-ctl` holds a lock; its migrations must be `.ts` with a long request timeout. argon2id takes about 22 ms per hash. smtp4dev can offer STARTTLS with our own certificate, so `MAIL_REQUIRE_TLS` stays `true` everywhere, with a 3 s connection timeout for the health check. **DR-01, DR-04 and DR-10 stand.** |
| `spike/dr-02-early-checks` (asked by the attack, X-03) | Can the browser-side checks run before hydration, so a click at any moment after the form is drawn gives the same result as legacy's ("*", nothing posted, password kept)? A classic script after the form, outside React; the module scripts held back for 10 s; 50 runs, also with the CPU slowed. | 3 hours | **Yes.** With the module scripts held back 10 s, an early click showed "*", posted nothing and kept the password in 50 of 50 runs (also 50/50 with the CPU slowed 6-fold), and hydration then kept that state with no error; after hydration 50/50; without script, the server's "*" with the password emptied (10/10); the creation form's checks 20/20. Removing the script makes the early-click test fail. A forced hydration mismatch makes React rebuild the page and drop a per-form listener, so **the checks use one `submit` listener on `document` (capture phase)**, and the fixture fails on any hydration error. A window remains while the page is still loading, before the script runs, as on legacy. Branch head `bbda7ae`; record SPK-03. |
| DR-08 menu behind the host block (asked by the DR-08 attack) | Do legacy's script-driven menu items ("Sign In", "Create Account", "Logout") work with every other host blocked? | — | Not run as a spike. The briefing's walkthroughs used these items on legacy with every other host blocked (records OBS-07 and the walkthrough screenshots), so they work. |
| `spike/dr-01-answer-compare` (asked by the DR-01 attack, X-47) | Does trimming and invariant upper-casing an answer before hashing accept exactly the answers that legacy's comparison would? Legacy compares in SQL Server under the column's collation. The spike compares the two over a set of answers with accents, ligatures, wide forms and the Turkish dotted I. | 2 hours, run before the creation work item merges, since no answer is stored before then | If they differ, the normaliser changes before the first answer is stored, and DR-01's appendix records the result. Every stored hash carries a version prefix (`v1:`), so a later change can tell old hashes from new. A change to the normaliser is logged in `docs/design-changes.md`; Q-36 stays open until the owner answers. |

The branches are kept unmerged. Their reports are in the knowledge base (records `SPK-01`, `SPK-02` and `SPK-03` in `rr-c4-notes`) and in the appendices of the decision records they bear on.
````

</details>

### DC-13: `docs/system-design.md`, section 13. What is deferred or not built

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 561.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: TLS between the parts and a second client's identity deferred; the second client's needs spelled out (C2-12, X2-30).
- **Built now:** not code: deferred list
- **Reviewer's class:** same. The deferred TLS and second-client identity are withdrawn in 7666964 and nothing of it remains; the one remaining line defers an HTTP API over core, which builds nothing; classed under DC-63. **Astra's class:** same. The current section makes an external client the condition for revisiting HTTP, leaving the approved slice deliverable intact.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 13. What is deferred or not built

Not built in this slice; each feature stays open as backlog in the tracker:

- password reset (F-01.05) and change (F-01.06), with QR-14;
- the application itself (E-03);
- the public position pages (E-02);
- referee upload (E-04);
- the staff part (E-05 to E-07, E-09), including staff sign-in through CAS (S-09.01.*), except S-09.01.01 crit. 4 (the Kerberos link does nothing for someone signed in), which is on the applicant's sign-in page and is built;
- committee review (E-08);
- scheduled work and e-mail (E-10);
- S-01.04.06 (an applicant named like a staff login).

The owner's items, both outside the slice, are backlog with what building them would involve:

- **GH#7**, a link to the change-password page. It belongs with F-01.06: the menu item exists only when change-password is built, and that needs QR-14's limit.
- **GH#11**, upload sometimes fails if the PDF is bad. It arises in referee letter upload, E-04 / F-04.04. Building it involves a PDF check before storing, a message to the referee, and a parity spec with a broken PDF.

The other upstream items (3, 4, 8, 9, 10 and 12) are requested features, listed as backlog and not built.

Deferred from the slice's own design:

- a SQL Server store for the counters (DR-07, if more than one process is ever needed);
- an account version number to end other sign-ins (DR-03, when change or reset is built);
- the profile's other columns (section 5).
````

</details>

### DC-14: `docs/system-design.md`, section 14. Assumptions, each linked to its question item

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 588.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: question #424 added; #417 and #418 reworded for the API; the sentence on legacy bugs found during design names B-83 (REV-08).
- **Built now:** not code: assumptions table
- **Reviewer's class:** same. #424 now reads as answered (shared rules) and #417/#418 lost their API wording; nothing a commitment protects changes; classed under DC-64. **Astra's class:** same. The table records the operator's answer to #424 and retires assumptions that applied only to the proposed service.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## 14. Assumptions, each linked to its question item

| Assumption | Question | What changes under the other answer |
|---|---|---|
| Applicant identities never hold staff roles; any e-mail text is accepted, as in legacy. | Q-02 [#4](https://github.com/schraj/rr-c4-app/issues/4); operator [#2](https://github.com/schraj/rr-c4-app/issues/2) | Requiring an e-mail format adds a check to creation (a visible difference). |
| The security question and answer stay at creation. | Q-06 [#8](https://github.com/schraj/rr-c4-app/issues/8) | Two fields and a column go; the specs for S-01.01.01 change. |
| An inactive account still signs in, as in legacy. | Q-01 [#3](https://github.com/schraj/rr-c4-app/issues/3) | One condition at sign-in, and one test. |
| A hashed answer is compared after trimming and upper-casing (invariant). | Q-36 [#414](https://github.com/schraj/rr-c4-app/issues/414) | Only the normaliser changes, and only before the first answer is stored. |
| Analytics and the feedback widget are not carried over. | Q-03 [#5](https://github.com/schraj/rr-c4-app/issues/5) | Allow their hosts in the CSP and add the scripts. |
| Legacy's logos and header images may be reused. | [#415](https://github.com/schraj/rr-c4-app/issues/415) | Replace them with placeholders. |
| The sender address of system e-mails is not needed in the slice (no mail is sent). | Q-34 [#36](https://github.com/schraj/rr-c4-app/issues/36) | A `MAIL_FROM` setting is added when the first mail is built. |
| The application runs as one process. | [#417](https://github.com/schraj/rr-c4-app/issues/417) | DR-07 gets a SQL Server store. |
| "React in front" allows server-rendered React with hydration. | [#418](https://github.com/schraj/rr-c4-app/issues/418) | DR-02 becomes a single-page app with a JSON API, and the forms need script (a regression). |
| The addresses in the address bar are behaviour to keep. | [#419](https://github.com/schraj/rr-c4-app/issues/419) | New paths with redirects (DR-06-b), listed as approved differences. |
| The frame keeps its links to unbuilt features. | [#420](https://github.com/schraj/rr-c4-app/issues/420) | The links go, and each removal is listed as a difference. |

Two legacy bugs found during design are fixed under the defects rule rather than assumed: B-81 ([#416](https://github.com/schraj/rr-c4-app/issues/416), D-18) and B-82 ([#421](https://github.com/schraj/rr-c4-app/issues/421), D-21). The regressions D-15, D-20 and D-22 are put to the owner through this design review, each with its recommendation in `docs/differences.md`.
````

</details>

### DC-15: `docs/system-design.md`, section 15. Numbered statements

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 607.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the table's preamble and the QR mapping (A31, A32).
- **Built now:** not code: section 15 preamble and the A29-A32 'not used' row
- **Reviewer's class:** same. The API preamble and QR mapping for A31/A32 are withdrawn in 7666964 and nothing of it remains; the 'not used' row is classed under DC-65 and DC-81. **Astra's class:** same. The withdrawn statements have no operative checks under their former numbers at docs/system-design.md:644.

**Approved, quoted in full** (the section without its statement rows, which have entries of their own):

<details><summary>approved text</summary>

````markdown
## 15. Numbered statements

Each statement names the test or check that fails if it is broken. Tests carry the statement number in their title. **[C]** marks a commitment.

| No. | Statement | Holds | Check that fails if broken |
|---|---|---|---|

**Quality requirements to statements.**

| QR | Statements |
|---|---|
| QR-01, QR-02 | A8; parity `[S-01.02.03] [QR-01] …` and `[S-01.02.03] [QR-02] …` |
| QR-03 | A8 |
| QR-04 | A8 |
| QR-05 | A3 |
| QR-06 | A3, A26 |
| QR-07 | A2 |
| QR-08 | A1 |
| QR-09 | A11 |
| QR-10 | A2, A25 |
| QR-11 | A15 |
| QR-12 | A9 |
| QR-13 | A9 |
| QR-14 | not built |
| QR-15 | A12 |
| QR-16 | A5, A6 |
| QR-17 | A16 |
| QR-18 | A10 |
| QR-19 | A14 |
| QR-20 | no statement. The parity specs find every field by its visible label text and check that the label is tied to its field (`for`/`id`), so a missing or detached label fails them. Parity `[S-01.02.02] [QR-20] sign in with the keyboard alone` and `[S-01.01.06] [QR-20] create an account with the keyboard alone` move with Tab and submit with Enter; error texts are read as visible text. At stage 9.3, removing a label and breaking Enter submission are each shown to fail them. |
````

</details>

### DC-16: `docs/system-design.md`, section Change log

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 670.
- **Why, and who found it:** The approval and the revision recorded.
- **Built now:** not code: change log
- **Reviewer's class:** same. A record of the approval and revisions only; classed under DC-66. **Astra's class:** same. Recording the proposal and its withdrawal changes no commitment.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
## Change log

- Created with the design pull request.
- Revised in the same pull request after the consistency review and the two attacks; each change is listed against its finding in `docs/design-attack.md`.
````

</details>

### DC-17: `docs/system-design.md`, statement A4

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 616.
- **Why, and who found it:** Round-2 attack, Astra X2-15: the 2,000-byte ceiling now counts JSON's escapes, so every accepted name's cookie fits under 4,096 bytes; D-22 widened to match.
- **Built now:** web/server/core/accounts/rules.ts:45-51, web/test/integration/create-account.test.ts:257, web/test/integration/create-account.test.ts:293
- **Reviewer's class:** weaker. The round-2 fix X2-15 remains: the 2,000-byte ceiling now counts JSON escapes (rules.ts:47), so a name the approved [C] A4 promised would sign in (up to 2,000 UTF-8 bytes, e.g. padded with tabs or vertical tabs) is now refused and D-22 widened, even though this keeps A4's other clause (cookie under 4,096 bytes) that the approved text could not keep for such names; the same place is classed under DC-69. **Astra's class:** weaker. Counting JSON escapes rejects some names below the approved 2,000 raw UTF-8 bytes, and web/test/integration/create-account.test.ts:294 explicitly expects that refusal.
- **What was done:** The operator approved this text in his approving review of `f7b0398` (2026-12-04 22:59 UTC), where it was listed among the commitments changed since his first approval, so it is the approved design and stays as built.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A4 **[C]** | The header shows the sign-in name exactly as typed: not trimmed, letter case kept, white space kept. HTML character entities in it are shown decoded, as legacy shows them (B-16 kept; observed on legacy, OBS-08). It is rendered as text, never as markup. A typed name of up to 2,000 bytes in UTF-8, spaces included, signs in (this one limit is counted in bytes, not UTF-16 units, because it bounds a cookie); its sealed cookie stays under 4,096 bytes. A longer typed name is refused: at sign-in with the ordinary failure message, at creation with "not created". On legacy, a name padded past about 950 characters is redirected as if signed in but is not, at sign-in and at creation (B-82, OBS-12, OBS-13; fixed: D-21). A name padded with three-byte white space between about 667 and 950 characters signs in on legacy and is refused here (D-22). | S-01.02.08, S-01.04.02, B-16, B-82 | parity `[S-01.02.08] …` (upper-case name, read without trimming); parity `[S-01.04.02] …` (an entity in the name); unit `[A4] header name decodes entities and renders no markup`; integration `[A4] a typed name of 2,000 bytes signs in, and its cookie stays under 4096 bytes`; integration `[A4] a typed name over 2,000 bytes is refused with the ordinary message`; parity `[S-01.02.08] …` and `[S-01.01.10] …` (B-82 pins and new behaviour at sign-in and at creation, see `docs/differences.md`) |
````

</details>

### DC-18: `docs/system-design.md`, statement A6

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 618.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: both processes.
- **Built now:** not code: A6 is byte-identical to 86f92c5
- **Reviewer's class:** same. The 'both processes' change is withdrawn in 7666964 and nothing of it remains; A6 reads exactly as approved and has no part 2 entry. **Astra's class:** same. The two-process qualification disappeared, and web/test/integration/create-account.test.ts:357 still checks that forged host headers cannot determine links or redirects.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A6 **[C]** | No application code takes a host or an origin from the request: not from the `Host` or `X-Forwarded-Host` header, `req.hostname`, or the origin of `request.url`. (React Router's Express adapter builds `request.url` from `Host`; that is the adapter's own code.) Express's `trust proxy` stays off. | QR-16 (floor) | lint rule `no-request-host` (fixture-tested); integration `[A6] [QR-16] with a forged Host or X-Forwarded-Host, sign-in, creation and sign-out still answer 302 to the expected relative address, and no page or data response contains the forged host`; integration `[A6] X-Forwarded-For does not change the client's limiter key` |
````

</details>

### DC-19: `docs/system-design.md`, statement A7

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 619.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: sealing in the API, the cookie in the front. Round-2: the front holds no API secret (C2-18, X2-06); test support not importable from production, and the build checked for iron-session (X2-31).
- **Built now:** not code: A7 is byte-identical to 86f92c5
- **Reviewer's class:** same. Sealing in the API and the front's cookie split are withdrawn in 7666964 and nothing of it remains; A7 reads exactly as approved and has no part 2 entry. **Astra's class:** same. The API cookie split was withdrawn, and web/server/auth/session.ts:104 still opens the sealed cookie inside the designated session module.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A7 | Session handling lives in one module, `auth/session`, which exports `signIn`, `signOut` and `currentUser`. No other module imports `iron-session`, or names the sign-in cookie. | DR-03 | lint `no-restricted-imports` for `iron-session` and `no-restricted-syntax` for the cookie name, outside `auth/session` (each fixture-tested) |
````

</details>

### DC-20: `docs/system-design.md`, statement A8

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 620.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the ticket sealed by the API. Round-2: sign-out needs no API (C2-05, X2-04); unopenable tickets and unsendable cookies (C2-09); a key mismatch never signs anyone out (X2-05).
- **Built now:** not code: no API-sealed ticket exists; web/server/auth/session.ts seals the cookie in-process
- **Reviewer's class:** same. The ticket, invalid-ticket and key-mismatch text is withdrawn in 7666964 and nothing of it remains; A8 now differs from approved only in one test title, classed under DC-127. **Astra's class:** same. The local iron-session code retains the cookie attributes and renewal threshold, and the cross-origin refusal is exercised at web/test/integration/session.test.ts:238.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A8 **[C]** | The sign-in cookie is sealed with `SESSION_SECRET`, which has no default. It is `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` and host-only, also after renewal. A sign-in lasts 120 minutes from its last renewal. A request renews it only after more than 60 minutes. Signing out never renews it. A tampered or expired cookie counts as signed out. Changing the secret signs everyone out. Without "Remember me" the cookie has no expiry; with it, the cookie expires with the sign-in. Signing out clears only that browser's cookie. A request that was already in flight when the user signed out, or when a new account replaced the sign-in, can still renew the old cookie, as legacy's sliding ticket can (`Web.config:93`, `MasterPage.master.cs:138-144`); this is kept. It can happen only for a sign-in more than 60 minutes old, because the sign-out, sign-in and creation responses never renew, and static files never renew. A sign-in, creation or sign-out post whose `Origin` is another site, or `null` (as a sandboxed frame sends it), is refused with status 400 and changes nothing; a post with no `Origin` header is accepted (D-23). | QR-01–QR-04, S-01.02.02–03, S-01.03.01 | integration `[A8] [QR-01] …`, `[A8] [QR-02] …`, `[A8] [QR-04] sign-in cookie attributes, before and after renewal`; `[A8] a tampered or expired cookie counts as signed out`; `[A8] a new secret signs everyone out`; `[A8] the application refuses to start without SESSION_SECRET or with the example value`; `[A8] a form post from another origin or with Origin null is refused and changes nothing`; `[A8] a form post with no Origin header is accepted`; parity `[S-01.03.01] [QR-03] …` |
````

</details>

### DC-21: `docs/system-design.md`, statement A9

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 621.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the limiter in the API's handlers. Round-2: creation tests across page, .data and API (X2-12); blank check in the domain (C2-10).
- **Built now:** web/server/core/validation.ts:29-34, web/server/core/index.ts:4, web/test/integration/create-account.test.ts:592
- **Reviewer's class:** stronger. The API handlers are withdrawn in 7666964 and nothing of it remains, but the round-2 residue stays: the limiter and the blank check sit in core for every caller and the page and .data posts are tested in every spelling sharing one budget (create-account.test.ts:592), more than the approved single .data test; the rest of A9 is classed under DC-70. **Astra's class:** stronger. The surviving test at web/test/integration/create-account.test.ts:593 checks a shared budget across accepted spellings of both form endpoints beyond the approved page and data-path examples.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A9 **[C]** | Sign-in and creation attempts go through the limiter inside the server code that handles the form, not through path-matched middleware, so every way of posting the form is counted (the page address and its `.data` address, for both forms).<br><br>The sign-in buckets are DR-07's:<br>- per account and client: 10 in 15 minutes;<br>- per account: 50 in 15 minutes;<br>- per client: 100 in 15 minutes.<br><br>Each refusal lasts 15 minutes. The order of checks is: request validation (A17), the required fields, then the client bucket. Only then is the name looked up; the account buckets are keyed by the account id when the name matches an account, and by the upper-cased normalised name otherwise. A point is taken from each bucket before the password is checked. If any bucket refuses, the points already taken for this attempt are given back, and the password is not checked. A successful sign-in gives back the points of that attempt. An attempt that fails because the database cannot be reached keeps its points.<br><br>Creation takes one point per attempt from a per-client bucket of 20 an hour, and never gives it back; it is taken after request validation and the required fields, before the password rule (A26), and a refusal lasts until the hour's window ends. Client addresses are grouped by IPv6 /64, and `X-Forwarded-For` is ignored.<br><br>A refusal re-renders the form with "Too many attempts. Please try again later." and status 429. The numbers are written once, as constants in `limits/policy.ts` (not configuration), and the tests run at those numbers. | QR-12, QR-13 (floor), DR-07 | integration `[A9] [QR-12] 50 parallel wrong sign-ins let at most the per-account-and-client limit reach the password check`; `[A9] [QR-12] each sign-in bucket blocks at its number, gives points back on success and expires`; `[A9] [QR-12] case variants of an unknown name share one bucket`; `[A9] [QR-12] clients in one IPv6 /64 share one bucket`; `[A9] [QR-13] creation limit per client expires`; `[A9] [QR-12] [QR-13] posts to the .data addresses of both forms are counted with the page posts`; e2e (new) `[S-01.02.05] [QR-12] repeated failed sign-ins are refused for a while @new-only`; e2e (new) `[QR-13] repeated account creations from one client are refused for a while @new-only` |
````

</details>

### DC-22: `docs/system-design.md`, statement A10

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 622.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the API's headers. Round-2: headers set before every refusal, and their values tested on every status (X2-08).
- **Built now:** not code: no API responses exist
- **Reviewer's class:** same. The API's own headers and its every-status test (X2-08) are withdrawn in 7666964 and nothing of it remains; A10's current additions are part 2's, classed under DC-71. **Astra's class:** same. The remaining web application's responses pass through Helmet at web/server/index.ts:107, and there is no second response surface to secure.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A10 **[C]** | Every response carries the security headers set by `helmet`, with the values of section 7: the CSP, `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`. This covers pages, redirects, errors, 404s, `.data` responses, `/health` and static files. The nonce is new on every response, and every script in a page carries that response's nonce. The CSP allows no inline script without the nonce, and no third-party host. | QR-18 (floor) | integration `[A10] [QR-18] every kind of response carries the security headers with their values`; integration `[A10] a production page's scripts carry the response's nonce, and two responses have different nonces`; e2e (new) `[A10] [QR-18] pages load with no CSP violation @new-only`; e2e (new) `[A10] [QR-18] a script without the nonce is blocked @new-only` (a negative control) |
````

</details>

### DC-23: `docs/system-design.md`, statement A11

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 623.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: two processes logging. Round-2: one record per process, joined by request id (C2-19, X2-20).
- **Built now:** not code: no second process and no request id in the design or code
- **Reviewer's class:** same. Per-process logging joined by request id is withdrawn in 7666964 and nothing of it remains; A11 now is classed under DC-103. **Astra's class:** same. The separate log streams were never needed in the shipped process, whose Express hand-off logs the original request at web/server/express-errors.ts:47.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A11 **[C]** | An unexpected error shows the user only the error page (`S-01.07.01` texts, "Unknown Error"), with status 500. It is logged once, on the server, with time, method, path (without its query string), error class, and a message and stack from which values are removed. Database messages are replaced by their error number, because error 2628 echoes the value. No form value or e-mail address is logged, on standard output or standard error. A request-validation refusal and a not-found are not logged. No error e-mail is sent. Tests run against the production build, never a development server. | QR-09, B-06, S-01.07.02 | integration `[A11] [QR-09] an unexpected error is logged once with path and time, and the response shows no internals`; integration `[A11] [QR-09] values in a failing database message reach neither the log, standard error nor the response` (synthetic marker values); integration `[A11] a request-validation refusal and a 404 are not logged`; parity `[S-01.07.03] …` (B-06 pin and new behaviour) |
````

</details>

### DC-24: `docs/system-design.md`, statement A12

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 624.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: test routes on the API. Round-2: the status matrix (X2-22).
- **Built now:** not code: test routes are mounted in the one web process (web/server/testing/routes.ts)
- **Reviewer's class:** same. Test routes on the API with the key and its status matrix are withdrawn in 7666964 and nothing of it remains (the OPTIONS 405 wording now in A12 is not from part 1); A12 is classed under DC-72. **Astra's class:** same. The original off-by-default setup boundary remains in the web process at web/server/index.ts:130.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A12 **[C]** | Test-only routes are mounted only when `TEST_ROUTES_ENABLED` is exactly `true`. Otherwise every method on `/__test/…` gets the not-found page with status 404, and nothing changes. The setting is assigned only in the CI workflow's test jobs and in the local test scripts. | QR-15 (floor), DR-09 | integration `[A12] [QR-15] with the setting unset, false or malformed, posts to both test routes get 404 and change no account or counter`; integration `[A12] with the setting true, both test routes work`; check `test-routes-setting` (CI step: finds every assignment of the setting and fails on one outside the allowed files; tested on a fixture that assigns it elsewhere) |
````

</details>

### DC-25: `docs/system-design.md`, statement A13

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 625.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: binds the API. Round-2: the check's allowlist (C2-22).
- **Built now:** scripts/checks/single-process.ts:5-11, web/server/single-process.ts:9-13
- **Reviewer's class:** weaker. The residue of this Part 1 entry is the allowlist (C2-22), and the bite shows a cluster fork added to web/server/single-process.ts is not caught (scripts/checks/single-process.ts:6,18), where the approved 86f92c5 check named every occurrence of "cluster" in the repository. The operator approved an allowlist at f7b0398, but that text limits the exempt file to "reading cluster.isWorker only", which no check enforces; my earlier "same" passed over this. (Settled after Astra's class; it was same. Check on a broken rule: Added `cluster.fork()` to web/server/single-process.ts and ran scripts/checks/single-process.ts check(): stayed green; the same line added to web/server/clock.ts failed it (2 errors). Branch deleted.) **Astra's class:** weaker. The worker refusal remains, but the surviving check skips entire directories and the whole startup-guard module, so it cannot detect newly added process-launch code there.
- **What was done:** Restored in code in #478: in `web/server/single-process.ts` the single-process check allows only the import, the `cluster.isWorker` test, the refusal's error and wholly-comment lines, and under `scripts/checks/` only itself and its fixtures; the tests `[A13] check single-process refuses a worker started inside web/server/single-process.ts, beside the refusal` and `[A13] check single-process counts a guard line as comment only when it is wholly comment` fail on the earlier checks.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A13 **[C]** | The application runs as one Node process: no cluster, no second instance sharing a database. | DR-07 | integration `[A13] the application refuses to start as a cluster worker`; check `single-process` (`lint`: fails if `cluster`, `pm2`, or a replica count appears in the repository; fixture-tested). What no check can see, two copies started by hand, is audited at stage 9 by reading the start scripts, the workflows and the README. |
````

</details>

### DC-26: `docs/system-design.md`, statement A14

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 626.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the API builds the mail connection.
- **Built now:** not code: mail transport is built in web/server/mail/, not an API
- **Reviewer's class:** same. The API building the mail connection is withdrawn in 7666964 and nothing of it remains; A14's added tests are part 2's, classed under DC-125. **Astra's class:** same. The transfer of mail ownership to the API was withdrawn, and web/server/mail/transport.ts:49 still constructs the Nodemailer transport with the configured TLS and authentication options.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A14 **[C]** | The mail connection is built only by `mail/transport` from configuration. TLS is required unless `MAIL_REQUIRE_TLS=false`, and even then STARTTLS is used whenever the relay offers it. Credentials are never sent without TLS: with credentials set, `MAIL_REQUIRE_TLS=false` is refused at start, and so is only one of the pair. The relay's certificate is verified, and authentication is forced when credentials are set. Connection and greeting timeouts are 3 s. Its tests build the connection through `mail/transport` from configuration values, never by hand, and observe TLS and AUTH at the receiving server. | QR-19 (floor), DR-10 | integration `[A14] [QR-19] the relay sees TLS, then AUTH`; `[A14] [QR-19] with TLS not required, a relay offering STARTTLS is still used over TLS`; `[A14] [QR-19] refuses a relay without STARTTLS while TLS is required`; `[A14] [QR-19] refuses an untrusted certificate`; `[A14] [QR-19] refuses a relay that hides AUTH when credentials are set`; unit `[A14] the start is refused with credentials and TLS off, or with half a credential pair` |
````

</details>

### DC-27: `docs/system-design.md`, statement A15

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 627.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: health composed. Round-2: each process's bound below its promise, and the stall tests on both (C2-06, X2-24).
- **Built now:** web/server/core/db/timing.ts:11, web/server/timing.ts:10, web/test/integration/health.test.ts:198
- **Reviewer's class:** stronger. The composed API health is withdrawn in 7666964 and nothing of it remains, but the round-2 residue stays: each check has its own 4.5 s deadline under the unchanged 5 s bound and a database stall during SELECT 1 is now tested (health.test.ts:198), beyond the approved relay-stall test; classed under DC-74. **Astra's class:** stronger. The five-second response bound remains, with a database-stall, connection-release and recovery test at web/test/integration/health.test.ts:198 alongside the relay-stall test.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A15 **[C]** | `/health` answers 200 only when the database answers `SELECT 1` and the mail connection verifies; otherwise 503, naming the failing dependency. The database is checked on every call. The mail check is cached for 15 s after a success. After a failure it is tried again at most once a minute, with one attempt in flight at a time, so polls never drive repeated logins to the relay. The whole answer is bounded at 5 s; a dependency that has not answered by then counts as failing, and its connection is closed. The application starts and answers `/health` while either is down, and recovers when they return. `/health` is outside the attempt limits. | QR-11 (floor), DR-10 | integration, each on one running process with the clock moved: `[A15] [QR-11] health is unhealthy without database, and healthy again on the next call after it returns`; `[A15] [QR-11] health is unhealthy without mail relay, and healthy again within a minute after it returns`; `[A15] [QR-11] health is healthy with both`; `[A15] a relay that greets and then stalls gives 503 by the 5 s bound`; `[A15] 50 parallel polls with the relay down make one mail attempt` |
````

</details>

### DC-28: `docs/system-design.md`, statement A18

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 630.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the migrations folder moves to `api/`.
- **Built now:** not code: migrations are in web/server/core/db/migrations
- **Reviewer's class:** same. The move to api/ is withdrawn in 7666964 and nothing of it remains; the core/db path is DR-11-a's, classed under DC-75. **Astra's class:** same. The API-specific migration path was withdrawn and the append-only check follows the shipped migration directory at scripts/checks/migrations-append-only.ts:4.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A18 | The schema changes only through migrations under `web/server/db/migrations/`. An applied migration is never edited, renamed or deleted. The migrated schema matches the expected schema: columns, types, lengths, nullability, collation and keys. The hand-written table types list the same columns. Migrations run with their own connection settings: a long request timeout, which the application's pool does not have. | DR-04 | integration `[A18] the migrated schema matches schema.expected.json` (read from the database's catalogue); unit `[A18] the table types list the columns of schema.expected.json`; integration `[A18] migrations run from empty with the CLI's own configuration, and a second run changes nothing`; check `migrations-append-only` (CI step: on a pull request, no file under the migrations folder that exists on `main` has changed, moved or gone; fixture-tested) |
````

</details>

### DC-29: `docs/system-design.md`, statement A19

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 631.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the clock in the API.
- **Built now:** not code: the clock is web/server/clock.ts in the one process
- **Reviewer's class:** same. The clock in the API is withdrawn in 7666964 and nothing of it remains; A19 now is classed under DC-76. **Astra's class:** same. The proposed service clock disappeared and the single web process injects its clock at web/server/index.ts:172.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A19 | The application's own code gets the current time only from the injected clock: `Date.now()` and `new Date()` appear only in the clock module, and no query uses the database's clock. Libraries that keep their own time (iron-session's expiry, the limiter's windows) are moved in tests by Vitest's fake timers, together with the injected clock. | DR-04 | lint `no-restricted-syntax` for `Date.now` / `new Date()` outside the clock module, and for `GETDATE`, `SYSUTCDATETIME` and `CURRENT_TIMESTAMP` in SQL strings (fixture-tested) |
````

</details>

### DC-30: `docs/system-design.md`, statement A20

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 632.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the service key and per-process example files (C2-18).
- **Built now:** not code: no service key or per-process example files exist
- **Reviewer's class:** same. The service key and per-process env files are withdrawn in 7666964 and nothing of it remains; A20's gitleaks changes are classed under DC-128. **Astra's class:** same. Only the API-specific credentials were removed, and the live session secret is still required at web/server/config.ts:104.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A20 **[C]** | No secret that protects anything is committed. Configuration examples carry placeholders, which the application refuses at start. CI's test containers use throwaway values that protect nothing, written in the workflow, and the session secret is generated in each job. | floor (no unsafe default) | CI step `secret-scan` (gitleaks) on every pull request; unit `[A20] the example configuration's values are refused at start` |
````

</details>

### DC-31: `docs/system-design.md`, statement A23

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 635.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the database only in `api/src/db/`; the front imports nothing from `api/`.
- **Built now:** not code: the database is in web/server/core/db, there is no api/
- **Reviewer's class:** same. Confining the database to api/src/db is withdrawn in 7666964 and nothing of it remains; the core/db boundary is DR-11-a's, classed under DC-77. **Astra's class:** same. The proposed service placement disappeared, and the shipped route-to-database boundary is enforced through the zones at eslint.config.js:219.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A23 | Only the modules under `web/server/db/` use Kysely and the database connection. Route modules import domain modules, never `server/db/`, also not through a re-export. | DR-04 | lint `no-restricted-imports` for `kysely` and `tedious` outside `web/server/db/`, and for `server/db/` from `app/` (fixture-tested, including a route that imports a repository) |
````

</details>

### DC-32: `docs/system-design.md`, statement A24

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 636.
- **Why, and who found it:** Round-2 attack C2-13: the API's address and key confined to one setup module.
- **Built now:** not code: no API address or key exists for the drivers
- **Reviewer's class:** same. The one setup module for the API's address and key is withdrawn in 7666964 and nothing of it remains; A24 now is classed under DC-78. **Astra's class:** same. The live driver's setup operation remains a write-only action returning `Promise<void>` at e2e/drivers/new.ts:21.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A24 | Parity specs talk only to drivers. Drivers navigate, fill and read. They never assert, retry, intercept requests or read a test route, and they never return a fixed value in place of a reading. `given…` setup actions return nothing to assert on, and their failures start with `setup:`. There are no retries on either target, and one worker. The host block fails a test on a response from, or a navigation to, a foreign host (section 9). | parity contract, run brief | spec lint (`e2e/lint`, with a fixture per rule): `retries: 0` and `workers: 1` in the Playwright config, no `page.route` or `context.route` in drivers, no `/__test/` outside `given…` actions, and naming; the host-block control test; what the lint cannot see is audited at stage 9.3 by breaking each reader once (section 9) |
````

</details>

### DC-33: `docs/system-design.md`, statement A25

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 637.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the front's timeouts. Round-2: one deadline per API request, the commit never started after it, timeouts below their bounds, and the lost-answer residue listed as D-24 (C2-06, C2-07, X2-01, X2-02).
- **Built now:** web/server/core/db/timing.ts:9-20, web/server/core/db/deadline.ts, web/server/core/db/accounts.ts:35-61, web/test/integration/core-database-failures.test.ts:141,158,176
- **Reviewer's class:** weaker. The front timeouts are withdrawn in 7666964 and nothing of it remains, but the one-deadline residue (C2-06, C2-07) stays: the approved [C] A25 gave each request 5 s and promised that on any failure nothing is stored, while now the whole operation must finish in 4 s (timing.ts:9), so a slow-but-answering database the approved timeouts allowed is refused, and the text now excepts a lost commit acknowledgement from 'nothing is stored'; the 6 s fail-fast bound is better enforced, but on the rule 'when unsure, weaker' this is classed weaker; also under DC-79. **Astra's class:** weaker. The single four-second budget replaces longer approved waits, and losing acknowledgement of the commit at web/server/core/db/accounts.ts:54 can leave a stored account after creation reports failure.
- **What was done:** The operator approved this text in his approving review of `f7b0398` (2026-12-04 22:59 UTC), where it was listed among the commitments changed since his first approval, so it is the approved design and stays as built.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A25 **[C]** | The data layer tells three database outcomes apart: not found (no row), duplicate (`RequestError` 2627 or 2601), and unavailable (`ConnectionError`, a request timeout, or the pool's `TimeoutError`). The pool fails fast: `propagateCreateError` on, acquire timeout 5 s, connect timeout 3 s, request timeout 5 s. A request therefore fails within about 6 s while the database is down or hangs. A database error message is never logged raw (A11). When the database cannot be reached, sign-in shows the ordinary failure message ("Your login attempt was not successful. Please try again."). At creation, any failure of the creation transaction shows "Your account was not created. Please try again.", whether the database is unreachable or an insert is refused (legacy's provider maps every failed insert to it). Nobody is signed in and nothing is stored. A visitor already signed in keeps the frame and the header while the database is down, since no page reads it (D-20). | QR-10, S-01.02.04, S-01.01.08 | integration `[A25] [QR-10] database refused, pool exhausted, or query hanging: sign-in and creation answer within 6 s with their ordinary messages and change nothing`; integration `[A25] a refused insert that is not a duplicate shows "not created"`; integration `[A25] a signed-in visitor keeps the frame while the database is down` |
````

</details>

### DC-34: `docs/system-design.md`, statement A26

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/system-design.md` line 638.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the JSON body. Round-2: the API's body limit set to cover any re-encoded form, and the boundary tested (C2-16, X2-16); sign-in name length after trimming (REV-08).
- **Built now:** web/server/core/accounts/rules.ts:14, web/server/core/accounts/rules.ts:45-51
- **Reviewer's class:** weaker. The JSON body limit is withdrawn in 7666964 and nothing of it remains; two residues stay: the sign-in name's 255 is counted after trimming, as legacy's provider does (rules.ts:14), and the creation e-mail ceiling is counted as A4 counts it, which refuses e-mails the approved [C] A26 accepted (up to 2,000 UTF-8 bytes with JSON-escaped characters), the same narrowing as DC-17; classed under DC-80. **Astra's class:** weaker. The creation limit now charges escaped characters at their JSON size, removing inputs that A26 explicitly accepted under its raw UTF-8 limit.
- **What was done:** The operator approved this text in his approving review of `f7b0398` (2026-12-04 22:59 UTC), where it was listed among the commitments changed since his first approval, so it is the approved design and stays as built.

**Approved, quoted in full**:

<details><summary>approved text</summary>

````markdown
| A26 **[C]** | The field limits and their order are legacy's. At creation, the password rule is checked first, on the password after trimming (legacy trims it, `CAESDOMembershipProvider.cs:263`): 8 or more characters, at least one that is not a letter or digit, with letters and digits as .NET's `char.IsLetterOrDigit` classes them (any script; `:279-285`). Then the lengths: e-mail up to 128, question up to 255, answer up to 128, after trimming; then the typed e-mail, before trimming, up to 2,000 bytes in UTF-8 (A4). Anything longer gets "Your account was not created. Please try again." Only then is the address checked for a duplicate ("already in use"). The password has no upper limit at creation (S-01.01.02). At sign-in, a name longer than 255 fails as a wrong password does. Unlike legacy, a password of any length that creation accepted can be used to sign in (B-81 fixed, D-18). All lengths are counted in UTF-16 units, as legacy counts them, except the typed-name ceiling of A4, which is counted in UTF-8 bytes because it bounds the size of a cookie. A request body larger than legacy's limit (11,000 KB, `Web.config` `maxRequestLength`) gets the error page. | QR-06, S-01.01.02, S-01.01.09, S-01.02.04, B-81 | unit `[A26] [QR-06] field limits at creation and sign-in, on both sides of each boundary`; unit `[A26] the password rule: a non-Latin letter, an inner space, 7 and 8 characters`; integration `[A26] a 100,000-character password creates an account and signs in through both pages`; integration `[A26] a body over 11,000 KB gets the error page`; parity `[S-01.01.09] …`; parity `[A26] a short password with a duplicate address gets the password message`; parity `[S-01.02.04] …` (B-81 pin and new behaviour, see `docs/differences.md`) |
````

</details>

### DC-35: `docs/system-design.md`, statement A29

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** new, `docs/system-design.md` line 641.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: new. Round-2: loopback enforced and redirects refused (X2-07), the check order (X2-08), CORS, route inventory and asset checks (X2-09).
- **Built now:** not code: A29 is a 'not used' row
- **Reviewer's class:** same. The API boundary statement is withdrawn in 7666964 and nothing of it remains; the row recording the unused number is classed under DC-81. **Astra's class:** same. The API boundary has no surviving requirement numbered A29 at docs/system-design.md:644.

**Approved:** nothing; this is new.

### DC-36: `docs/system-design.md`, statement A30

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** new, `docs/system-design.md` line 642.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: new. Round-2: every answer typed through the contract, routes and contract from one declaration (C2-15, X2-17, X2-18); taken off the commitments list (REV-08).
- **Built now:** not code: no openapi-fetch, contract or reply.ts exists
- **Reviewer's class:** same. The typed contract statement is withdrawn in 7666964 and nothing of it remains; its number is unused (DC-81). **Astra's class:** same. A30 was new after approval and was retired with the service, so no approved contract protection was removed.

**Approved:** nothing; this is new.

### DC-37: `docs/system-design.md`, statement A31

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** new, `docs/system-design.md` line 643.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: new. Round-2: IPv4-mapped addresses unmapped (C2-08, X2-11); creation and malformed-address tests (X2-12).
- **Built now:** web/server/core/limits/client-key.ts:11-21, web/server/client-address.ts:15-17, web/test/unit/client-address.test.ts:9, web/test/integration/sign-in.test.ts:309
- **Reviewer's class:** stronger. X-Client-Address is withdrawn in 7666964 and nothing of it remains, but A31's grouping now sits in A9: IPv4-mapped addresses are unmapped (client-key.ts:18), so IPv4 clients of a dual-stack listener get separate buckets where the approved /64 grouping would have put them all in one, and this is tested (sign-in.test.ts:309); classed under DC-70. **Astra's class:** stronger. The surviving grouping rule gives native and mapped representations of one IPv4 peer the same key while keeping distinct IPv4 peers separate, as checked at web/test/unit/client-address.test.ts:9.

**Approved:** nothing; this is new.

### DC-38: `docs/system-design.md`, statement A32

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** new, `docs/system-design.md` line 644.
- **Why, and who found it:** Round-2 attack C2-11 and X2-13: the rules the API applies to any client, and the invariant that every account it creates can sign in through the pages; new.
- **Built now:** web/server/core/validation.ts:29-34, web/server/core/index.ts:4
- **Reviewer's class:** stronger. A32's API rules are withdrawn in 7666964 and nothing of it remains as an API, but their point survives in A33: core applies request validation and the required fields through checkFormInput for every caller, so a later caller cannot skip them, which approved text did not protect; classed under DC-82. **Astra's class:** stronger. The HTTP-specific statement was retired, but shared validation and branded operation inputs now apply the credential checks to typed callers beyond the original forms.

**Approved:** nothing; this is new.

### DC-39: `docs/decisions/DR-01-account-store.md`

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/decisions/DR-01-account-store.md`.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the status line (approved), the appendix note naming record DSN-02, and the change log.
- **Built now:** not code: status line, the appendix note naming DSN-02 and the change log
- **Reviewer's class:** same. Its decision and summary are byte-identical to 86f92c5 (checked); only the status line, the DSN-02 note in the appendix and the change log remain, and the record is classed under DC-83. **Astra's class:** same. The withdrawn service revision leaves the account-store decision and summary intact.

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-01-account-store.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-40: `docs/decisions/DR-02-application-shape.md`

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/decisions/DR-02-application-shape.md`.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the status line (approved, and replaced in part by DR-11), the appendix note naming record DSN-02, and the change log. A first edit of this record's decision and summary in `ec7ec8d` was reverted in `b5a6860` (reviewer C2-01).
- **Built now:** not code: status line, the appendix note naming DSN-02 and the change log
- **Reviewer's class:** same. Its decision and summary are byte-identical to 86f92c5 (checked) (the first edit of its decision and summary in ec7ec8d was reverted in b5a6860); only the status line, the DSN-02 note in the appendix and the change log remain, and the record is classed under DC-84. **Astra's class:** same. The temporary two-service decision was removed, leaving the approved server-rendered form architecture in the record.

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-02-application-shape.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-41: `docs/decisions/DR-03-sign-in-session.md`

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/decisions/DR-03-sign-in-session.md`.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the status line (approved, and replaced in part by DR-11), the appendix note naming record DSN-02, and the change log. A first edit of this record's decision and summary in `ec7ec8d` was reverted in `b5a6860` (reviewer C2-01).
- **Built now:** not code: status line, the appendix note naming DSN-02 and the change log
- **Reviewer's class:** same. Its decision and summary are byte-identical to 86f92c5 (checked) (the first edit of its decision and summary in ec7ec8d was reverted in b5a6860); only the status line, the DSN-02 note in the appendix and the change log remain, and the record is classed under DC-85. **Astra's class:** same. The historical amendment leaves the approved stateless sealed-cookie decision intact.

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-03-sign-in-session.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-42: `docs/decisions/DR-04-data-access.md`

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/decisions/DR-04-data-access.md`.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the status line (approved, and replaced in part by DR-11), the appendix note naming record DSN-02, and the change log. A first edit of this record's decision and summary in `ec7ec8d` was reverted in `b5a6860` (reviewer C2-01).
- **Built now:** not code: status line, the appendix note naming DSN-02 and the change log
- **Reviewer's class:** same. Its decision and summary are byte-identical to 86f92c5 (checked) (the first edit of its decision and summary in ec7ec8d was reverted in b5a6860); only the status line, the DSN-02 note in the appendix and the change log remain, and the record is classed under DC-86. **Astra's class:** same. Withdrawal of the service placement leaves the approved Kysely, tedious and migration choices intact.

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-04-data-access.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-43: `docs/decisions/DR-05-legacy-defects.md`

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/decisions/DR-05-legacy-defects.md`.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the status line (approved), the appendix note naming record DSN-02, and the change log.
- **Built now:** not code: status line, the appendix note naming DSN-02 and the change log
- **Reviewer's class:** same. Its decision and summary are byte-identical to 86f92c5 (checked); only the status line, the DSN-02 note in the appendix and the change log remain, and the record is classed under DC-87. **Astra's class:** same. The separate-API revision leaves no change to the approved defect-selection rule.

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-05-legacy-defects.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-44: `docs/decisions/DR-06-addresses.md`

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/decisions/DR-06-addresses.md`.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the status line (approved), the appendix note naming record DSN-02, and the change log.
- **Built now:** not code: status line, the appendix note naming DSN-02 and the change log
- **Reviewer's class:** same. Its decision and summary are byte-identical to 86f92c5 (checked); only the status line, the DSN-02 note in the appendix and the change log remain, and the record is classed under DC-88. **Astra's class:** same. Nothing from the withdrawn service changes the address decision, whose later replacement is reviewed under DC-114.

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-06-addresses.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-45: `docs/decisions/DR-07-attempt-limits.md`

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/decisions/DR-07-attempt-limits.md`.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the status line (approved, and replaced in part by DR-11), the appendix note naming record DSN-02, and the change log. A first edit of this record's decision and summary in `ec7ec8d` was reverted in `b5a6860` (reviewer C2-01).
- **Built now:** not code: status line, the appendix note naming DSN-02 and the change log
- **Reviewer's class:** same. Its decision and summary are byte-identical to 86f92c5 (checked) (the first edit of its decision and summary in ec7ec8d was reverted in b5a6860); only the status line, the DSN-02 note in the appendix and the change log remain, and the record is classed under DC-89. **Astra's class:** same. The record retains the approved in-memory limiter library, windows and keys.

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-07-attempt-limits.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-46: `docs/decisions/DR-08-page-frame.md`

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/decisions/DR-08-page-frame.md`.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the status line (approved), the appendix note naming record DSN-02, and the change log.
- **Built now:** not code: status line, the appendix note naming DSN-02 and the change log
- **Reviewer's class:** same. Its decision and summary are byte-identical to 86f92c5 (checked); only the status line, the DSN-02 note in the appendix and the change log remain, and the record is classed under DC-90. **Astra's class:** same. The withdrawn API revision leaves no change to the frame decision.

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-08-page-frame.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-47: `docs/decisions/DR-09-test-setup.md`

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/decisions/DR-09-test-setup.md`.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the status line (approved, and replaced in part by DR-11), the appendix note naming record DSN-02, and the change log. A first edit of this record's decision and summary in `ec7ec8d` was reverted in `b5a6860` (reviewer C2-01).
- **Built now:** not code: status line, the appendix note naming DSN-02 and the change log
- **Reviewer's class:** same. Its decision and summary are byte-identical to 86f92c5 (checked) (the first edit of its decision and summary in ec7ec8d was reverted in b5a6860); only the status line, the DSN-02 note in the appendix and the change log remain, and the record is classed under DC-91. **Astra's class:** same. The decision still requires opt-in setup routes, fresh counters and one parity worker.

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-09-test-setup.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-48: `docs/decisions/DR-10-mail-and-health.md`

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/decisions/DR-10-mail-and-health.md`.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: the status line (approved, and replaced in part by DR-11), the appendix note naming record DSN-02, and the change log. A first edit of this record's decision and summary in `ec7ec8d` was reverted in `b5a6860` (reviewer C2-01).
- **Built now:** not code: status line, the appendix note naming DSN-02 and the change log
- **Reviewer's class:** same. Its decision and summary are byte-identical to 86f92c5 (checked) (the first edit of its decision and summary in ec7ec8d was reverted in b5a6860); only the status line, the DSN-02 note in the appendix and the change log remain, and the record is classed under DC-92. **Astra's class:** same. The historical revision leaves the approved relay verification and database health obligations intact.

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/DR-10-mail-and-health.md`). Its decision and summary are as approved. The approved lines that changed, quoted in full:

````markdown
Status: proposed, for the operator's design review (pull request of `docs/system-design.md`).
Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md`; `parity-contract.md` is the parity skill's contract (`.claude/skills/parity-e2e/references/`).
````

### DC-49: `docs/decisions/DR-11-separate-api.md`

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** new, `docs/decisions/DR-11-separate-api.md`.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: new record, `not reviewed by the operator`; its summary revised after the round-2 attack (C2-02, C2-12, X2-29, X2-30).
- **Built now:** not code: the file no longer exists
- **Reviewer's class:** same. DR-11-separate-api.md was deleted when the API was withdrawn and nothing of it remains; its replacement DR-11-shared-rules.md is classed under DC-93. **Astra's class:** same. The separate-service decision postdated the baseline and was removed when the operator accepted in-process sharing.

**Approved:** nothing; this is new.

### DC-50: `docs/decisions/README.md`

- **Commit:** `ec7ec8d`, `b5a6860` and `67f48de`.
- **Withdrawn:** in `7666964`, when the operator chose shared rules (#424), as far as it served the separate API. Where the same section, statement or record still differs from the approved text, part 2 has an entry for it, naming every commit that changed it.
- **Now:** `docs/decisions/README.md`.
- **Why, and who found it:** the operator's request for a separate API (review round 1, `docs/design-review-log.md`), decided in DR-11: DR-11 added to the index.
- **Built now:** not code: index of the records
- **Reviewer's class:** same. The index line for the separate API is withdrawn in 7666964 and nothing of it remains; DR-11's line now names shared rules, classed under DC-94. **Astra's class:** same. Removing the obsolete link to the separate-service record changes no implementation or test obligation.

**Approved:** the record as it stood at the approval (`git show 86f92c5:docs/decisions/README.md`). No approved line changed; lines were only added.


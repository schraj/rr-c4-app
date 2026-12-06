# DR-05: Legacy defects in the slice

Status: approved by the operator (his review of 2026-12-04 on commit `86f92c5`, pull request #423). One line of its summary, "Not built: S-01.04.06 / B-01 (question #2)", is replaced by DR-14 (stage 9, after his answer to #2; not reviewed by him); the rest stands.

## Decision

The defects rule is the brief's. This record holds the judgments made under it: which legacy defects lose, corrupt or expose data, or block the user, and so are fixed, under which kind; every other behaviour a user can see is kept, even where it looks wrong.

## Summary

- **Fixed as `legacy-bug`, each pinned on legacy:**
  - B-02, e-mails cut at 50. The limit becomes 128, pinned at creation, at prefix sign-in and in the duplicate check (OBS-09).
  - B-03, surrounding spaces. Trimmed for look-up and storage, but not in the header name.
  - B-06, stack traces shown to all (OBS-08).
  - B-81, a password over 128 characters that never signs in (OBS-10); B-82, a padded name too long for legacy's cookie (OBS-12); B-83, forms another site can post (refused by origin).
- **Fixed as `unobservable-fix`:** B-05, an account without a profile (one transaction); B-18, answers stored in clear (hashed).
- **Kept:** entities decoded in the header (B-16), no e-mail format check, the symbol rule for non-Latin letters (B-11), legacy's refusal of markup-like input (query strings too), the name shown as typed, and creation without script when "Confirm Password" is empty (OBS-11).
- **Not built:** S-01.04.06 / B-01 (question #2). B-04, no attempt limit, is a floor item (DR-07).
- **Rejected:** keeping every defect, which breaks the rule eight times; and "fix and tidy", which adds regressions no allowed kind covers.
- **Revisit if:** the owner answers Q-02 or #2 differently, or the reviewer does not agree to an `unobservable-fix`.

## Read first in the briefing

Walkthrough 1, steps 4–5 and 8; glossary entries "Error page", "Difference kinds", "Sign-in name".

---

## Appendix A: the alternatives

Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md` (for DR-11, added after the operator's first review, `records/DSN-02-dr11-subagent-inputs.md`); `parity-contract.md` is the parity skill's contract (archived at handover in the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/.claude/skills/parity-e2e/references/`).

### DR-05-a: As legacy — keep every defect in the slice

#### The alternative

Reproduce every legacy defect that shows inside the slice: e-mail cut to 50 characters (B-02), the half-made account after a padded e-mail (B-03/B-05), detailed error pages (B-06), security answers in clear text (B-18), and the signed-in name written into the header without encoding (B-16). List none of them as fixed. The only differences from legacy are the floor items, all `approved-change`.

#### What would be built

- **Storage (with DR-01-a / DR-04-a):** `Accounts.Email nvarchar(50)`, `PasswordAnswer nvarchar(128)` in clear text, a `usp_InsertAccount` equivalent whose `@Email nvarchar(50)` parameter cuts longer values without warning. A parameter declared `NVarChar(50)` through `mssql` 12.x / `tedious` 20.x is cut in the same way. Account, tracking row and profile are written in separate statements with no shared transaction, as legacy does (B-05).
- **Create-account handler (Express 5.3):** trims e-mail and password for the insert, then looks the account up by the **untrimmed, uncut** e-mail. When that lookup misses, it redirects to `/Error.aspx?reason=auth` without signing in and without a profile, as `CreateUser.aspx.cs:46-65` does.
- **Sign-in:** looks the account up by the e-mail cut to 50 characters and trimmed, and sets the signed-in name to what was typed. So the full 60-character address signs in, as on legacy.
- **Header (React 19.3):** renders the name with `dangerouslySetInnerHTML` so that entities are interpreted (`a&amp;b@…` shows `a&b@…`). React escapes output by default, so this is deliberate extra code, and the floor CSP is the only thing that limits it.
- **Unhandled errors:** an Express error handler that renders the exception message and stack trace to every visitor, imitating `customErrors mode="Off"`. It logs to an error table first (as ELMAH does). Express's own handler hides the stack when `NODE_ENV=production`, so this too is extra code.
- No `legacy-bug` pins and no `unobservable-fix` reviews. The exceptions file holds only the floor's new-only specs.

#### How it meets the requirements

- **S-01.01.01–.06, .11; S-01.02.*; S-01.03.01; S-01.04.01–.03:** met exactly, as with any alternative. This option does not affect them.
- **S-01.01.07** (clear-text answer stored), **S-01.01.08**, **S-01.01.09** (51–128 characters accepted and cut), **S-01.01.10** (error page "Authentication Error", no profile, the first 50 characters sign in), **S-01.04.02** (name as typed), **S-01.07.02** (details shown to everyone): met to the letter. Every acceptance criterion can be a parity spec that runs on both applications, so the parity suite needs **no exception** for this decision. This alternative is the only one where that holds.
- **S-01.04.06 / B-01:** cannot arise in the new application, because it has no staff permission database. Keeping it is impossible, not a choice.
- **QR-06:** **not met.** It requires that "a value beyond a limit never leaves an account that cannot be signed in to with what the user typed". B-02 and B-03 do exactly that.
- **QR-08:** **not met.** It requires that security answers are never stored in clear.
- **QR-09:** **not met.** It requires that the user is not shown internal details.
- **QR-10:** half met. The error page appears, but "no account is half-created" fails because creation is not atomic (B-05).
- **QR-18:** met. The CSP limits B-16 to the user's own page.
- **The defects rule:** **not met.** The brief says to *fix* a defect that exposes data (B-06 stack traces, B-18 answers) or blocks the user from finishing a task (B-02, B-03). This alternative breaks that rule four times. B-16 is the only one of the five that the rule would let it keep.

#### Differences from legacy a user could observe

None from this decision. The floor differences (QR-12, QR-13, QR-18) are `approved-change` and belong to other decisions. Because QR-06, QR-08 and QR-09 are kept unmet, they would have to be reported as unmet requirements or rewritten. They are not differences.

#### Cost

- **Build:** small, but not zero. Copying the defects takes deliberate code that a conventional stack would not have: cutting the parameter, the lookup by the untrimmed address, a non-atomic insert, a stack-trace page and unescaped output. That conflicts with "Economy", which asks for the conventional choice unless the design says why not.
- **Run:** none extra.
- **Test:** the cheapest of the three options. Each acceptance criterion becomes one parity spec, with no pins, no exceptions and no independent review for an `unobservable-fix`.
- **Reverse later:** moderate and rising. Widening `nvarchar(50)` is a migration, but the rows already cut cannot be recovered. Answers already stored in clear can be hashed in a migration, but anyone who read the database meanwhile already has them. Each fix added later also needs a new `legacy-bug` pin and a change to the spec, so it costs more than fixing now.

#### Risks and unknowns

- **Highest risk: the gates reject it.** It breaks the brief's defects rule and three of the run's own quality requirements. The design review or the audit will most likely class it `departs`.
- Its value is real but narrow: perfect parity on defects that, **within the slice**, show only through the error page after an unusual e-mail. The account becomes unusable only on applicant pages, which are not built. Even so, the defect is built into the data the later application would inherit.
- Imitating the stack-trace page means showing Node's stack traces, which expose file paths and library versions. That is a new exposure and does not even look like legacy's page.
- **Spike (at most 1 hour, `spike/dr05-truncation`):** does a `tedious` parameter declared `NVarChar(50)` cut a 60-character value without warning, on SQL Server 2022, in a stored procedure and in `sp_executesql`? If yes, B-02 can be copied with one parameter declaration. If no (an error is raised), B-02 needs an explicit `substring`, which makes the deliberate defect even plainer in the code.

### DR-05-b: Fix only what the defects rule allows

#### The alternative

Test each slice defect against the rule (it loses, corrupts or exposes data, or it blocks the user). Fix the ones that pass, as `legacy-bug` with a legacy pin spec where legacy's pages can show the defect, or as `unobservable-fix` where they cannot. Keep every other observable behaviour, including the ones that look wrong. Of the five candidates named in the brief, four qualify. **B-16 (unencoded name) does not**, and is kept as the user sees it (see below).

#### What would be built

| Defect | Rule test | Built | Kind |
|---|---|---|---|
| B-02: e-mail longer than 50 characters is cut to 50 (`CreateScheema.sql:155`, `CAESDOMembershipProvider.cs:333-337`, `CreateUser.aspx.cs:46,60-65`) | Corrupts the stored e-mail and blocks the user, who has no profile and whose applicant pages bounce (OBS-01) | E-mail column `nvarchar(128)` (the provider's limit). More than 128 characters after trimming is refused with "Your account was not created. Please try again." (as legacy) | `legacy-bug` |
| B-03: e-mail with surrounding spaces (`SecUtil.cs:78` trims; `CreateUser.aspx.cs:46,60` looks up the untrimmed value) | Blocks: half-made account, "Authentication Error" (OBS-01) | Trim once at the boundary and use the trimmed value for storing, looking up and signing in. A padded *password* alone never broke legacy, so it is trimmed as legacy does | `legacy-bug` |
| B-05: creation is not atomic (`CreateUser.aspx.cs:33-86`; `usp_InsertAccount`) | Corrupts: account without profile or history | The account, the `Create` event and the profile are written in one transaction (QR-10) | `unobservable-fix`: needs a database fault |
| B-06: detailed error pages (`Web.config:89-90`) | Exposes stack traces, SQL and paths to anyone | One Express error handler logs with pino (path and time, QR-09) and renders the generic error page. It never relies on Express's default handler, which prints the stack outside production | `legacy-bug`: shown through request validation |
| B-18: security answer stored in clear (`CAESDOMembershipProvider.cs:353-372`; `Accounts.PasswordAnswer`) | Exposes the secret that alone resets a password | The answer is hashed with DR-01's password hash. It is normalized first (trimmed and upper-cased) so that the future reset keeps legacy's comparison, which ignores case under the CI collation (`usp_ResetPassword`, `CreateScheema.sql:1078-1083`) | `unobservable-fix`: needs database access (QR-08) |

**Kept as legacy:**
- **No e-mail format check** (S-01.01.05).
- **Request validation (S-01.07.03).** A small Express middleware refuses any form or query value that contains `<` followed by a letter, `!`, `/` or `?`, or contains `&#`, which is ASP.NET 4's rule (`Web.config:140`). It applies to passwords too, and the refusal is not logged. No maintained Node library reproduces this rule, so the middleware is hand-written, about 20 lines with unit tests.
- **The name in the header as typed at sign-in, with its case and spaces** (S-01.02.08, S-01.04.02).
- **The Unicode symbol rule** (B-11): `Passwörd1` is refused.

**B-16 does not qualify.** Request validation already blocks every tag-opening sequence, so the unencoded `<%= LoggedInUserName %>` (`MasterPage.master:161,192`) can only make a named entity such as `&amp;` display decoded, and only on the user's own page. Nothing is lost, exposed or blocked. To keep what the user sees without writing raw HTML, the header decodes entities in the name with `entities` (fb55, `decodeHTML`) and React then escapes the result as text. The header looks the same as legacy's and is injection-safe, so no difference is listed.

**Also outside the rule, and not differences:**
- **B-07** (shared `DataOps`): the race cannot be established from code, because `DataOps` is a binary. The new code simply has no shared state.
- **B-10** (role cookie left after sign-out): the new application issues no role cookie.

#### How it meets the requirements

- **S-01.01.09** and **S-01.01.10**: their criteria about cutting to 50 characters and the "Authentication Error" page become pins on legacy only. The new behaviour is:
  - the account is created and the user is signed in with the full address;
  - signing in with the first 50 characters fails.
- **QR-06** is met: nothing beyond a limit leaves an account the user cannot use.
- **S-01.01.08** and **QR-10** are met by the single transaction.
- **S-01.07.02** and **QR-09** are met. The pin uses markup-like input:
  - legacy shows "A potentially dangerous Request.Form value" with a stack trace;
  - the new application shows an error page with no details.
  - A shared spec, which passes on both, asserts that the user is not signed in and lands on an error page.
- **S-01.07.03**, **S-01.01.05** and **S-01.02.08** are kept and run on both applications.
- **QR-08** is met.
- **S-01.04.06 / B-01** is not met as legacy has it. The new application has no staff identities, so an applicant named like a staff login sees the typed name rather than the staff member's name and menu. That is an exposure fix, but the VM's naming-prefix rule prevents a legacy pin. It must therefore be agreed as `unobservable-fix` (the code is established at `MasterPage.master.cs:47-67`) or settled by question rr-c4-app#2.

#### Differences a user could observe

1. An e-mail of 51 to 128 characters works in full (`legacy-bug`).
2. An e-mail with surrounding spaces creates a usable account and signs the user in (`legacy-bug`).
3. Error pages show no internals (`legacy-bug`).
4. The header for a name that matches a staff login (`unobservable-fix`, pending the reviewer or question #2).

The atomic creation and the hashed answers are not observable. Each still gets an entry in `docs/differences.md`.

#### Cost

- **Build:**
  - one trimming function used everywhere;
  - one column length;
  - one transaction;
  - one error handler;
  - the answer normalization and hashing;
  - the request-validation middleware;
  - the entity decoding.
  
  All of it is small.
- **Test:**
  - three pin and new-behaviour pairs, which make six exception entries for the reviewer;
  - two `unobservable-fix` reviews with file and line citations;
  - each legacy pin uses prefixed accounts of 60 characters and padded accounts, a few rows per run;
  - no new CI jobs.
- **Run:** none.
- **Reverse:** cheap, since nothing is deployed and no data is migrated. The one exception is the answer hashing, which cannot be undone for stored rows. Clear answers coming from legacy can still be hashed on import.

#### Risks and unknowns

- **B-06's pin is inferred.** The stack trace on request-validation failure has not been seen on the VM. Spike: one Playwright run that submits `<b>` as the sign-in name, at most 15 minutes. If the VM hides the details, B-06 becomes `unobservable-fix`, cited from `Web.config:90`.
- **B-16's decoded display is inferred.** Spike: create a prefixed account `…&amp;x@example.com` and read the header, at most 10 minutes. If legacy shows the text literally, drop the decoding.
- **The answer normalization may not match the collation exactly.** JavaScript upper-casing differs from `SQL_Latin1_General_CP1_CI_AS` for rare characters. This only matters once the reset feature is built. Record it as a question then.
- **Whether B-16 qualifies is a judgement call.** A reviewer may hold that writing raw output is itself an "exposure". This alternative says no, and keeps parity.

### DR-05-c — Fix the defects and tidy the account rules

#### The alternative

Fix the five defects that lose or expose data or block the user (long e-mail truncation B-02, padded e-mail B-03, detailed error pages B-06, clear-text security answers B-18, unencoded name in the header B-16). Also tidy three account rules: an e-mail must look like an address, an account may not be named like a staff login (B-01), and markup-like text (`<` followed by a letter) is accepted rather than refused by request validation (S-01.01.03 of F-01.07).

#### What would be built

- **One input schema per form** in `server/src/accounts/rules.ts`, using **zod 4.x**. The create-account schema trims the e-mail and password (S-01.01.02, S-01.01.10), limits the e-mail to 128 characters (the provider limit, S-01.01.09), and checks the format with `z.email({ pattern: z.regexes.html5Email })`, the same rule browsers use for `type=email`. It refuses with one new message, "Please enter a valid e-mail address." The form keeps `type="text"` so that the server, not the browser, gives the message.
- **Staff-login refusal comes from the format rule.** Staff identities are login IDs with no `@` (`CAESDORoleProvider.cs:135-155`, `login.aspx.cs:140-152`). The new application has no CATBERT and no staff directory to check names against, so requiring an `@` is the only refusal it can make. The account table also gets a `kind` column fixed to `applicant`. No role is ever looked up by name.
- **The e-mail column is `nvarchar(128)`** under a case-insensitive collation and has a unique key (QR-05). The value is stored whole, so nothing is truncated. Creation trims once and runs in one transaction that writes the account, the `Create` event and the blank profile (B-05). Sign-in then follows at once.
- **Security answers** are hashed with the same library as passwords (DR-01 chooses it) and compared after trimming and lower-casing.
- **Output** is escaped by React's default rendering. No `dangerouslySetInnerHTML` is used anywhere, and an ESLint rule (`react/no-danger`) enforces that.
- **No request-validation middleware.** Input is checked only against the zod schemas. Markup-like text is stored as typed and shown escaped.
- **Errors** go to one Express error handler. It logs the error with pino, including the time and the path, and shows a generic error page with no stack trace (QR-09).

#### How it meets the requirements

- **Stories met unchanged:** S-01.01.01 to .04, .06 to .08 and .11; S-01.02.01 to .08 (S-01.02.05 is changed by the floor, QR-12); S-01.03.01; S-01.04.01 to .05; S-01.07.01.
- **S-01.01.05 is not met.** A value without `@` is refused. Legacy accepts it and creates a working account (OBS-01, `rr-c4-…-noat`).
- **S-01.01.09:** e-mails of 51 to 128 characters are stored whole instead of cut. The refusal above 128 characters keeps legacy's message.
- **S-01.01.10 is replaced** by the fixed behaviour: the account is complete and the user is signed in.
- **S-01.04.06 does not arise.** No staff identity exists in what is built, and a name like a staff login cannot be registered.
- **S-01.07.02:** no details are shown. Errors are logged, which meets QR-09.
- **S-01.07.03 is not met.** Text such as `<b` is accepted on every form.
- **Quality requirements:** QR-05 (unique key), QR-06 (no unusable account), QR-07 and QR-10 (one transaction) and QR-08 (answer hashed) are all met more strongly than in alternative b. QR-20 is unaffected. QR-18's content security policy, together with escaping, is what makes dropping request validation safe.

#### Differences from legacy a user could observe

| Change | Kind |
|---|---|
| Long e-mail stored whole (B-02) | `legacy-bug`. The legacy pin uses a 60-character address: legacy ends on "Authentication Error". |
| Padded e-mail completes creation (B-03) | `legacy-bug`, with a legacy pin as in B-03's reproduction. |
| No stack trace on errors (B-06) | `legacy-bug`. The legacy pin is sign-in with `<b>`, which shows the framework detail page. |
| Name in the header is escaped (B-16) | `legacy-bug`. The legacy pin is an account `rr-c4-…a&amp;b@example.com`, whose header shows `a&b`. |
| Security answer hashed (B-18) | `unobservable-fix`: no page shows the answer (`CAESDOMembershipProvider.cs:353-372`). Needs the reviewer's agreement. |
| Markup-like text accepted | `legacy-bug` for the password and the answer. The help text invites "anything that is not A-Z or 0-9", yet `Pass<word1` stops creation with an error page, so the user is blocked. For the e-mail and the sign-in name it is a **regression**, kept only because one rule for all fields is simpler. |
| E-mail format check and the staff-name refusal follow from it | **Regression.** No allowed kind fits: the new application builds no staff identities, so B-01's exposure cannot occur in what is built. It is listed with the recommendation to adopt it, and it waits on req:question Q-02 (rr-c4-app#4) and question rr-c4-app#2. |

#### Cost

- **Build.** Small. It is the same work as alternative b plus one zod rule and one message. Dropping request validation saves code.
- **Run.** Nothing extra.
- **Test.** The changed behaviours need 10 exception entries: two each for the four `legacy-bug` rows plus the markup row. The format check needs one more, for the S-01.01.05 spec and its new-side counterpart. The spec for S-01.07.03 becomes a pair, a legacy pin and a new-side "accepted" spec. Every spec's generated e-mail must look like an address, which the `rr-c4-<agent>-…@example.com` prefix already gives. No extra CI minutes.
- **Reversing.** Dropping the format check later is one line of code, but accounts refused meanwhile cannot be recovered. Adding it later, after accounts exist, would strand any account whose name has no `@`, so this decision is cheaper now than later. Restoring request validation later is a middleware plus a page.

#### Risks and unknowns

- **The main risk is that two of the three tidy items are regressions under the defects rule.** The reviewer will reject them unless the owner answers Q-02 with "require an e-mail format". Until then they appear in `docs/differences.md` as regressions, and the first priority (same behaviour as legacy) is not met for S-01.01.05 and S-01.07.03.
- The "staff login" refusal is only as good as the assumption that no staff login ID contains `@`. It is cited from code, not observed. Question #2 asks to observe it on legacy.
- `html5Email` refuses some valid RFC addresses, such as quoted local parts. Legacy accepts them, so this is a further narrowing.
- **Spike, optional, 30 minutes.** Question: does legacy really refuse `Pass<word1` at creation? It is only inferred, and the test is one spec against the VM on a prefixed account. If it is refused, the markup row stands as `legacy-bug` for the password. If it is not, the whole markup change is a regression and should be dropped.

## Appendix B: the attack

Written by a separate subagent that wrote none of the alternatives, testing each against the named requirements. Story criteria are cited as they stood before record REV-02 moved the criteria that need the campus sign-on to S-09.01.01; for example, S-01.02.07 criterion 2 (and S-01.04.01 crit. 3 and S-01.04.03 crit. 2, their CAS parts) are now criteria of S-09.01.01.

### Attack on DR-05: which legacy defects to fix in the slice, and how

#### Facts checked that matter to all three

- **Truncation reaches further than creation.** Every account procedure declares `@Email nvarchar(50)` (`CreateScheema.sql:355, 369, 1069, 1111, 1161`). So legacy does two things no alternative lists:
  - A sign-in name longer than 50 characters is cut before the look-up: any typed text whose first 50 characters match an account (including a 50-character account plus any suffix), with the right password, signs in. OBS-01 saw the 60-character address "succeed on /Default.aspx", which fits.
  - The duplicate check (`:1128`) also compares only the first 50 characters. A second long address that shares those 50 characters is refused as "already in use".

  These are observable. Any alternative that widens the column changes both, so each must be listed under the B-02 `legacy-bug` with its own pin and new-side spec. Otherwise each is an unlisted regression.
- **Padded password alone** does not break creation (`CreateUser.aspx.cs:46-47` re-uses only `Email.Text`). b is correct.
- **Request validation.** `requestValidationMode="2.0"` (`Web.config:140`) uses ASP.NET's dangerous-string rule: `<` followed by an ASCII letter, `!`, `/` or `?`, or `&#`. b states the rule correctly. It also covers query strings, which matters for `ReturnUrl`. With `customErrors mode="Off"` (`:90`), a rejection shows the framework page with the stack trace. That is the standard behaviour, but it has not been observed on the VM (no OBS record), as b admits.
- **B-16.** `<%= LoggedInUserName %>` writes the forms name raw into the text of an `<a>` element. Request validation removes `<`+letter and `&#`, so only named entities, including legacy ones written without a semicolon, can change what is shown. b's analysis holds. It is unverified on the VM.
- **Library claims** (Express stack outside production, zod 4 `z.regexes.html5Email`, `entities` `decodeHTML`, `react/no-danger`) are correct.

#### DR-05-a: keep every defect

| Requirement | Verdict | Why |
|---|---|---|
| Defects rule | **fails** | B-02 and B-03 block the user from finishing creation: OBS-01 shows the user ends on "Authentication Error", not signed in. B-06 exposes internals. B-18 exposes the secret that resets a password. |
| QR-06, QR-08, QR-09 | **fail** | a admits this. A requirement written by this run would be reported as not met by design. |
| QR-10 | **fails** | The creation is not atomic. |
| QR-18 | at risk | `dangerouslySetInnerHTML` is safe only if a request-validation copy exists, which a does not build. |
| Economy | **fails** | Deliberate harmful code (stack-trace page, raw HTML, non-atomic insert, untrimmed look-up) where the conventional choice is the opposite. |
| Parity / testing | holds | No exceptions are needed. It is the cheapest option to test. |

Also: the imitated stack-trace page is a **new** exposure (Node paths, versions) that buys no parity, since framework error-page text is excused anyway.

**Verdict: rejected.** It breaks the defects rule four times.

#### DR-05-b: fix only what the rule allows

| Requirement | Verdict | Why |
|---|---|---|
| Defects rule | holds | B-02, B-03 and B-05 block or corrupt. B-06 and B-18 expose. Each is fixed. B-16, the missing format check, request validation, the case of the name and B-11 are kept. Each judgement is argued from code. |
| S-01.01.05, S-01.01.06, S-01.02.08, S-01.04.02, S-01.07.03 | holds | These are kept and run on both applications. |
| S-01.01.09 crit 1 (refused over 128) | holds, coupled | Only if DR-01 fixes the limit at **128**. DR-01-b's "a limit chosen so nothing is truncated" could pick 254 or 320. That would turn a legacy refusal into an acceptance, a regression with no allowed kind. **DR-05-b binds DR-01 to 128.** |
| S-01.01.09 crit 2 and S-01.01.10 | holds, incomplete | The pins cover creation. They miss the prefix effects on sign-in and the duplicate check (see "Facts checked"). Those need pin/new pairs, so 6 exception entries become about 10. |
| QR-05 | holds | `nvarchar(128)` with a case-insensitive unique key. 256 bytes is well under the index key limit. |
| QR-06, QR-10 | holds | QR-10 is met by one transaction. The `unobservable-fix` for B-05 is properly established at `CreateUser.aspx.cs:33` against `:80-85`, where the account and the profile are separate units of work. |
| QR-08 | holds, coupled | The answer is hashed with "DR-01's password hash". **If DR-01-c (bcrypt) wins**, bcrypt ignores input past 72 bytes. A 128-character answer, or a 128-character password, would match on its first 72 bytes only. Either pre-hash, or have DR-01 pick argon2id. b does not mention this. |
| QR-09 | holds | b uses its own error handler and never Express's default one. The B-06 pin depends on a stack trace on the VM that nobody has seen; the 15-minute spike is right. |
| B-01 / S-01.04.06 as `unobservable-fix` | **at risk, wrongly classed** | Legacy *can* show it from its pages (an account named `staff01`); only the VM's naming rule stops it, so the definition is not met. Send it to question rr-c4-app#2 or "not built". |
| QR-12/13 (DR-07) | at risk | The request-validation middleware runs before the attempt limiter. A refused value is never counted. That is harmless, because the password is never checked, but the order must be written down so the limiter's integration test does not depend on it. |
| Economy | holds, with a cost | The middleware and entity decoding exist only to keep legacy behaviour; no library reproduces ASP.NET's rule. Each needs a comment pointing to S-01.07.03 / S-01.04.02. |
| Testing rules | holds | Pins read only pages and use prefixed accounts. |

Gaps in b:
- **B-03 and "the name as typed".** b says it trims "for storing, looking up and signing in". S-01.02.08 keeps the signed-in name *as typed*, with case and spaces. The text must say that trimming applies to the look-up and the stored value, **not** to the name shown in the header. Otherwise a careless build trims the name too. HTML whitespace collapsing hides the difference in a Playwright text check, so the specs would not catch it.
- **Coupling with DR-02/DR-06.** With a JSON API (DR-02-b) the middleware must walk JSON bodies, and the SPA must show the error page. Legacy also refuses `?ReturnUrl=<x`, so query strings must be covered.
- **Answer normalization** (JS upper-casing differs from `CI_AS`, e.g. `ß`) is irreversible once rows exist: raise the question now, not when reset is built.

**Verdict: survives**, with the corrections above.

#### DR-05-c: fix and tidy

| Requirement | Verdict | Why |
|---|---|---|
| S-01.01.05 | **fails** | It is observed on legacy (OBS-01, `…-noat`: accepted and usable). The format check is a regression with no allowed kind. c admits it. |
| S-01.07.03 | **fails** | Dropping request validation for the e-mail and the sign-in name is called "a regression, kept because one rule is simpler". Simplicity is not an allowed kind. |
| "Pass<word1 blocks the user", as a `legacy-bug` | **fails the rule** | The user can choose another password and finish: not blocking. Also unobserved. |
| B-16 as a `legacy-bug` | **fails the rule** | Showing `a&b` for `a&amp;b` on the user's own page loses, corrupts and exposes nothing. The rule says keep it. A `legacy-bug` entry here is a misclassified regression. |
| Staff-login refusal | **fails** | Fixes a defect that cannot occur in what is built; economy forbids it. |
| QR-05/06/08/09/10 | holds | As b, with the same prefix and bcrypt gaps. |

**Verdict: rejected.** Several rows are regressions or misclassified kinds; its sound core is b.

#### Conclusion

**DR-05-b survives the attack best.** It is the only alternative that applies the defects rule as written: fix what blocks, corrupts or exposes, and keep the rest. Its classifications of B-05 and B-18 as `unobservable-fix` are properly established from code. It must be amended:

1. Bind DR-01 to an e-mail limit of 128 and a hash without a 72-byte cut-off.
2. List and pin the prefix effects of the truncation on sign-in and on the duplicate check.
3. Make the header name the untrimmed name as typed.
4. Reclassify B-01/S-01.04.06 as a question or as not built, not as `unobservable-fix`.
5. Cover query strings and the body format chosen in DR-02 in the request-validation copy.

**What would change this:**
- If the owner answers Q-02 with "require an e-mail format", c's format check becomes an approved change.
- If the VM shows no stack trace on a request-validation refusal, B-06 becomes `unobservable-fix`.
- If the VM shows `&amp;` literally, the entity decoding is dropped.

**Spikes worth doing:**
- b's two VM probes (15 + 10 minutes, one writer, prefixed accounts).
- A 20-minute legacy-only probe: sign in with a prefixed 50-character account's address plus `x`. This confirms the suffix and prefix behaviour before the pins are written.

a's tedious truncation spike is not needed under b.

## Change log

- Created with the design pull request.
- Revised in the same pull request after the design attack (`docs/design-attack.md`).
- Approved by the operator in his review of 2026-12-04 on `86f92c5`.
- After the approval (commit `ec7ec8d`, logged in `docs/design-changes.md`): appendix A's note on the subagents' inputs names record DSN-02.
- At stage 9 (logged in `docs/design-changes.md`): the status line says DR-14 replaces the summary's line "Not built: S-01.04.06 / B-01 (question #2)"; the decision and summary are unchanged.
- At handover (logged in `docs/design-changes.md`): appendix A's note on the parity contract names where the process files were archived, in the knowledge base.

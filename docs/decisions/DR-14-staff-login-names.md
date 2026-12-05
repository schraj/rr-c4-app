# DR-14: An applicant account named like a staff login

Status: not reviewed by the operator. Created at stage 9 (part review), after his approving review of 2026-12-04, from his answer "yes" to question #2. It replaces one line of DR-05's summary: "Not built: S-01.04.06 / B-01 (question #2)."

## Decision

S-01.04.06 is built as the fix of B-01, classed `legacy-bug` (D-27): legacy's applicant whose sign-in name equals a staff login gets that login's name, roles and committee membership; in the new application such an account is an applicant like any other. Legacy's side is pinned by a legacy-only spec on the one unprefixed account question #2 allowed, `fac01`.

## Summary

- **Chosen** because the operator answered "yes" to question #2, which said that under "yes" the escalation would be pinned on legacy and classed `legacy-bug`; DR-05 named that answer as its reason to revisit. B-01 exposes applicants' data, so the defects rule requires the fix.
- **What a user sees:** an account named `fac01` is greeted by the name as typed, with the applicant menu; committee review and the staff area are "not available". On legacy it is greeted as the faculty member and opens committee review.
- **What it costs:** no application code (the new application has no staff identities); two specs, two exception entries, D-27, and S-01.04.06 taken off the comparison's not-built list.
- **Not shown on legacy:** criterion 2 (the staff menu and the staff area, which a staff *role* opens). `fac01` holds no role, so it is established from the code only, and the story is reported as not preserved until question #463 is answered.
- **Rejected:** doing as legacy does (it would build a staff directory to keep a data exposure); keeping DR-05's "not built" (two visible differences no allowed kind covers, and #2's answer ignored).
- **Revisit if** the operator allows a second unprefixed account (#463), or the staff part is built: staff identity must then never come from an applicant's typed e-mail.

## Read first in the briefing

Section 1.1, the table of seeded logins (`fac01` has no staff role; it is a faculty member of a pool); walkthrough 1, step 4 (creating an account); walkthrough 5, step 1 (committee review, `/Review/Index.aspx`); glossary entries "Sign-in name" and "Difference kinds".

## What it changes in approved text

DR-05's decision and summary stay as approved; its status line says DR-14 replaces the one line above. `docs/system-design.md` section 2 lists S-01.04.06 as built as a `legacy-bug` pair, and section 13 no longer lists it as not built.

---

## Appendix A: the alternatives

Each alternative was written by its own subagent, which saw the shared context (kept in the knowledge base `schraj/rr-c4-notes`, `records/DSN-04-dr14-subagent-inputs.md`) but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Paths in them name the run's working copies: `wt-stage9-e2e` is pull request #461's branch.

### DR-14-a: As legacy

#### The alternative (2-4 sentences)
The new application keeps legacy's rule that the signed-in name is looked up as a staff login. If an applicant's e-mail equals a staff login, the header shows that staff member's name, and the staff menu and committee review open for that account. Because the slice has no staff, this needs a copy of legacy's staff directory, its role table and its committee membership, plus the pages those lead to. No difference is listed; S-01.04.06 would be a preserved story with a two-sided spec.

#### What would be built (concrete: tables, code, specs, the difference kind if any, and where they live)
- Tables: `StaffUser` (login, first name, last name), as legacy's `User` read by `GetUserByLogin` (MasterPage.master.cs:30-39); `StaffRole` (login, role), as the CATBERT store read by `usp_getRolesInAppByLoginID` (Recruitment.Providers/CAESDORoleProvider.cs:136-155, 181-195); `DepartmentMember` and `CommitteeMember` (login, member type), as read by `IsUserMember` (Recruitment.Data/NHibernateDaoFactory.cs:424-455).
- Reference data: the seed script would load the VM's staff (admin01 ... fac01, with "Jamie Faculty (Synthetic)" etc.), or the parity specs could not match legacy's text. The floor item forbids test accounts in that script, so the staff rows would need a separate, test-only seed.
- Code: the header loader returns `first + " " + last` when a `StaffUser` row matches, else the name as typed (MasterPage.master.cs:47-67). A role check gates a staff menu for roles `User`, `Admin`, `RecruitmentManager` (MasterPage.master:153-185). `/Review/Index.aspx` (or its route) admits a user who is a committee, faculty or reviewer member (RecruitmentWeb/Review/Index.aspx.cs:26-35) and shows a "Review Candidates" page.
- Committee review: legacy's page lists positions and applications to read. With no positions or applications built, the new page could show only an empty list. Showing real applications means building the application itself, which the brief lists as not built.
- Specs: one spec in e2e/specs/accounts.spec.ts, run on both sides: create account `fac01`, expect "Jamie Faculty (Synthetic)" in the header and the review page title. No exception entries. No row in docs/differences.md.

#### How it meets the requirements (S-01.04.06 crit. 1 and 2, B-01, the defects rule, the "build only what is asked" rule, QR/statement impact, question #2's answer)
- Crit. 1: met exactly, if the staff copy matches the VM's names.
- Crit. 2: met only as far as a menu and an empty review page go; the staff pages behind the menu are not built, so links lead to 404 where legacy opens pages.
- B-01: not fixed. B-01 is a high-severity defect that exposes applicants' data (committee review reads applications). The defects rule says to fix that. Keeping it breaks the rule; it would need to be a `regression` with a recommendation, not a kept behaviour.
- Build only what is asked: fails. Staff directory, roles, committee tables and a review page are asked for by no slice story except this one, and the brief names "the staff part" and "committee review" as not built.
- Statements and QRs: conflicts with any design statement that applicant identities carry no staff rights (DR-05 "not built" and its access commitments); a new statement would be needed that applicant names are matched against staff logins, the opposite of a security commitment.
- Question #2: the operator said "yes" to pinning the escalation on legacy and classing it legacy-bug. This alternative uses the pin as a parity spec instead, against the intent of that answer.

#### Differences a user could observe (numbered, each with its kind under the brief's four kinds, or "regression")
1. Staff menu links that open pages on legacy lead to "not available" on the new application: regression (recommend not building this alternative).
2. Committee review shows no positions or applications on the new application, where legacy shows them: regression.
3. Staff names in the header come from a copied list, not from a staff system; a staff member added to legacy later is not matched: regression.
4. An applicant named like a staff login reaches committee review on the new application too: not a difference, but the kept B-01 exposure, which the defects rule does not allow to be kept.

#### Cost
- Four new tables, a migration, a test-only staff seed, a role check, a menu and a review route: several work items, all outside the slice.
- Re-opens the approved DR-05 decision; a new record and a design-change entry classed `weaker` (an access protection is removed).
- Ships a known data-exposure path in the foundation that the later staff build would inherit and must undo.
- Parity gain is one story, and only partly: crit. 2 cannot be fully matched without building the staff part.

#### Risks and unknowns
- Which roles legacy's VM really grants each seeded login is held in CATBERT, not in the repo; copying it means reading it from pages, and it may differ from production.
- A security reviewer or the adversarial review would rightly report the escalation as critical; under the fix round it would then have to be removed anyway.
- Matching legacy's header text depends on staff names that exist only on the VM; on CI's fresh instance they are the same seed, but nothing guarantees it.
- Best case honestly stated: the story reads as fully preserved for crit. 1 and the comparison has one fewer exception. That is the whole benefit.

### DR-14-b: Not built, as DR-05 has it

#### The alternative (2-4 sentences)
Keep DR-05's approved line: "Not built: S-01.04.06 / B-01 (question #2)." The story describes what an applicant sees when legacy's *staff* lookups match his name. Those lookups belong to the staff part, which is outside the slice. So the story stays in the not-built list, no spec is added on either side, and B-01 goes to the backlog with what building it would involve.

#### What would be built
- Nothing new. The new application stays as it is: the header shows the name as typed; `/Review/Index.aspx` and every staff page give the 404 page.
- Stays: S-01.04.06 in `PARITY_NOT_BUILT` in the CI workflow; DR-05, DR-08 and `system-design.md` line 98 unchanged (no design-change entry needed).
- Removed from pending work: PR #461's legacy pin, its new-side spec, their two entries in `e2e/parity-exceptions.yaml`, and D-27 as a `legacy-bug`.
- B-01 (#38) stays open as backlog: "when the staff part is built, staff identity must not come from the applicant's typed e-mail".
- Difference kind: none claimed for the story itself (not built). See "Differences" for what this leaves unclassed.

#### How it meets the requirements
- **S-01.04.06 crit. 1** (staff name in the header, `RecruitmentWeb/MasterPage.master.cs:32-36,47-67`) and **crit. 2** (staff menu by role, `Recruitment.Providers/CAESDORoleProvider.cs:135-155,181-195`): not met, reported as not built. Both need a staff directory and a role store, which the slice does not have.
- **B-01:** not fixed in code, because nothing built can show it. Committee access is looked up by the signed-in name (`Recruitment.Data/NHibernateDaoFactory.cs:424-455`, called from `RecruitmentWeb/Review/Index.aspx.cs:26-27`) against staff data the new application does not hold.
- **Defects rule:** it governs behavior that is built. The best case is that a story not built is a backlog item, like password reset, not a fix.
- **"Build only what is asked":** this adds no spec, no exception and no new kind of test (no `@new-only` 404 probe for a staff page).
- **Question #2's answer ("yes", twice):** the question asked *may* a spec create an unprefixed `fac01` account. "Yes" grants permission; read narrowly, it does not oblige a pin. But the question itself said that under "yes" we would add the pin and class it `legacy-bug`. The operator answered knowing that. Choosing not to act on it is a departure from what he was told, and DR-05's own "Revisit if: ... #2 differently" was written for exactly this answer.

#### Differences a user could observe
The new application behaves identically under this alternative and under a "built" one. Only the record differs.
1. An applicant who creates the account `fac01` sees "Welcome: fac01", not "Welcome: Jamie Faculty (Synthetic)" (observed on legacy 2026-12-05, CI run 47533348582). Kind: none of the four fits. It is not `legacy-bug` (no pin), not `unobservable-fix` (legacy shows it; DR-05's attack already rejected that), not `one-side-only`, not `approved-change`. Under the brief it is a **regression**, unless "not built" is held to cover it.
2. That applicant cannot open committee review (`/Review/Index.aspx` is a 404 page). Same: **regression**, or covered by "staff part not built".

#### Cost
- Saves: the pin run (one unprefixed `fac01` per legacy instance, already run once on the VM), two specs, two exception entries, and the reviewer's approval of them.
- Costs: an exposure defect that legacy demonstrably has goes unpinned. The new application's protective behavior is untested, so a later staff build could reintroduce B-01 with no failing test.
- Leaves two observable differences that no allowed kind covers, so `docs/differences.md` must list them as regressions with a recommendation, or not list them at all, which breaks "every difference is listed once".
- Ignores evidence already gathered: the VM pin has run and the observation is in the knowledge base.

#### Risks and unknowns
- The operator may read his "yes" as a decision, not a permission. Then this alternative reopens a settled question, against the brief's "do not reopen".
- The audit (stage 9.2) and the reviewer may hold that the header and the review URL are built (the frame and the 404 page exist), so the story is not "not built" but "built differently", which makes this a regression.
- Unknown: whether the comparison counts a not-built story with a known exposure as acceptable in `parity-final.md`. It will not count it as preserved either way.

### DR-14-c: Fix as legacy-bug, pinned on legacy

#### The alternative (2-4 sentences)
Build S-01.04.06 as the fix of B-01 and class the difference `legacy-bug`, as question #2's "yes" said. A legacy-only spec creates the one unprefixed account `fac01` and pins what legacy shows: the faculty member's name in the header and committee review open. A new-only spec shows that the same account on the new application is an ordinary applicant. S-01.04.06 leaves `PARITY_NOT_BUILT`; its two exception entries carry the comparison.

#### What would be built (concrete: specs, difference entry, exceptions entries, CI list, design text)
- Specs: the two already pending in `e2e/specs/accounts.spec.ts:1806-1830` (wt-stage9-e2e). The legacy pin checks `Welcome: Jamie Faculty (Synthetic)` and the text "Faculty Members And Reviewers: Review Candidates" on `/Review/Index.aspx`. The new spec checks `Welcome: fac01`, the not-available page and the absence of that text.
- Added for crit. 2: the new spec also asserts that no staff menu item shows (say "Administration"). The pin cannot assert crit. 2 with `fac01` (see Risks).
- Difference: D-27 (`docs/differences.md:48`), kind `legacy-bug`, with B-01 (#38) and question #2.
- Exceptions: two entries in `e2e/parity-exceptions.yaml:226-237`, one per spec by full title, approved by the reviewer (stage 9.4).
- CI: `.github/workflows/ci.yml:38` becomes `PARITY_NOT_BUILT: F-01.05,F-01.06`.
- Design: a new record DR-14 replacing DR-05's line "Not built: S-01.04.06 / B-01 (question #2)", status `not reviewed by the operator`; a `docs/design-changes.md` entry; section "what is deferred or not built" loses the line.
- No application code: the new application already has no staff identities.

#### How it meets the requirements
- Crit. 1 (header shows the staff name): pinned on legacy by the header check; the new side differs on purpose. Legacy: `MasterPage.master.cs:30-36` loads a `User` by `Identity.Name`, and `:56-63` shows `FirstName LastName` when one is found.
- Crit. 2 (staff role gives the staff menu): legacy shows the menu through `LoginView` role groups `User,Admin,RecruitmentManager` (`MasterPage.master:153-185`), roles looked up by the same name (`CAESDORoleProvider.cs:135-155,181-195`). The pin does not read the menu. The new spec can show the menu is absent; the legacy half is established from code only.
- B-01: the exposure that matters is committee access. `Review/Index.aspx.cs:26-36` opens the page when `IsUserMember` finds a membership, and `NHibernateDaoFactory.cs:443` matches `DepartmentMember.LoginID` to `Identity.Name`. The pin reads that page's heading, so it does pin the exposure, not just the name.
- Defects rule: the defect exposes every applicant's data to whoever registers a staff login as e-mail, so fixing it is required. Legacy can show it from its pages, so `legacy-bug`, not `unobservable-fix`, is the right kind.
- "Build only what is asked": nothing is built; only tests, a list entry and the CI list change.
- Question #2: the operator allowed exactly one unprefixed account, `fac01`. The alternative uses only that one.

#### Differences a user could observe
1. An account created as `fac01` is greeted by the name as typed, not as the faculty member: `legacy-bug` (D-27).
2. That account cannot open committee review or read applications: `legacy-bug` (D-27).
3. An account named as a staff login with a role sees no staff menu: `legacy-bug` (D-27), established from code, not pinned on legacy.

#### Cost
- Small: the specs and entries exist on the pending branch; work left is the crit. 2 assertion, the record, the design-change entry and one CI line.
- One gate change: the CI list edit is a workflow change, so it needs its own pull request and an outside review.
- A legacy job for the changed spec file on the next pull request, about 8 Windows minutes counted double.

#### Risks and unknowns
- Crit. 2 is not pinned. `fac01` most likely has a committee membership but no CATBERT role; the seed is in the CI action, which this run cannot read. A second unprefixed account (`staff01`) would pin it, but question #2 allowed one. So the parity summary cannot call the story preserved by its own rule unless the reviewer accepts the D-27 exceptions as covering crit. 2. Otherwise the story stays "not preserved" with one criterion unshown, which must be said in `docs/parity-final.md`.
- The pin runs once per legacy instance. On the shared VM `fac01` exists since 2026-12-05 14:44 UTC, so every later VM run fails at account creation. "Three times running" must come from three fresh CI instances, not from the VM; a local VM run of the suite needs this spec excluded, which must be written down.
- The new spec is weak as a proof of the fix: `/Review/Index.aspx` is 404 for everyone, and no staff table exists to break. Its bite check can only break the header (show another name) or serve the route; it cannot show that a role lookup was removed.
- `cacheRolesInCookie="true"` (`Web.config:95`) does not matter for the pin; it is a fresh account.


## Appendix B: the attack

Written by a subagent that wrote none of the alternatives. Its six changes were applied as follows: (1) and (4) in D-27's text; (2) in the new spec, which now reads the whole applicant menu (it fails on any staff item, "Administrative Index" included) and opens `/Authorized/AdminIndex.aspx`, each assertion shown to fail when broken; (3) as question #463, and S-01.04.06 is reported not preserved meanwhile; (5) in D-27 and the spec's comment; (6) in the gate pull request that drops S-01.04.06 from `PARITY_NOT_BUILT`, and in this record and `docs/design-changes.md`.

### Attack on DR-14: an applicant account named like a staff login

Paths: legacy = `rr-c4-legacy-workspace/build-1`; e2e = `worktrees/wt-stage9-e2e`; design = `worktrees/wt-stage9-design-text/docs`; briefing = `rr-c4-app-workspace/build-1/docs/domain-briefing.md`.

#### Facts checked that matter to all three
- The header loads a staff `User` by `Identity.Name` (legacy `RecruitmentWeb/MasterPage.master.cs:34-35`). If it finds one, it shows `FirstName LastName` (`:59-62`). Otherwise it shows the name as typed (`:55-58`).
- "Welcome: <name>" appears in **both** templates: in the staff role group (`MasterPage.master:154-184`, text at `:160-161`) and in the plain signed-in template (`:186-219`, text at `:191-192`). So the pin's header check proves crit. 1 (the name lookup). It says nothing about roles.
- The staff menu (crit. 2) is the `RoleGroup Roles="User,Admin,RecruitmentManager"` (`MasterPage.master:154`). It holds "Administrative Index", "View Open Positions", "View Pending Positions", "Create Position" and "Logout" (`:168-177`). It is links only. **The same roles open every page under `~/Authorized/`** (`RecruitmentWeb/Authorized/Web.config:15-18`, `allow roles="Admin, User, RecruitmentManager"`, deny all others). Roles come from `usp_getRolesInAppByLoginID` keyed by the typed name (`Recruitment.Providers/CAESDORoleProvider.cs:135-155,181-195`; `Web.config:95-99`). So crit. 2 marks the **larger** half of B-01. An applicant named `admin01` would get the whole staff part, not just committee review.
- `fac01` has **no staff role**. It is only a faculty member of a pool (briefing line 44; the staff-menu step at briefing line 360 lists the staff logins). So `fac01` cannot show the staff menu on legacy. Crit. 2 needs `admin01`, `rmchem`, `rmplant` or `staff01`.
- Committee access: `Review/Index.aspx.cs:26-36` shows the panels when `IsUserMember` finds a membership. Otherwise it redirects to the error page. `NHibernateDaoFactory.cs:443` matches `DepartmentMember.LoginID` to `Identity.Name`. The heading the pin reads, "Faculty Members And Reviewers:", is inside `pnlFacultyAccess` (`Review/Index.aspx:15-21`). So the pin really shows the membership was granted. The pin does not open `ApplicationChoice.aspx`. That data is read there is established from code, not shown.
- The pin runs only once per instance. The local VM result (`e2e/test-results/accounts--S-01-04-06-…-legacy/error-context.md:15-18,81`) failed with "The e-mail address that you entered is already in use", after the 14:44 UTC run.
- Pending state matches the context: specs at `e2e/specs/accounts.spec.ts:1806-1830`, exceptions at `e2e/parity-exceptions.yaml:226-237`, D-27 at `docs/differences.md:48`, and `PARITY_NOT_BUILT: F-01.05,F-01.06,S-01.04.06` at `.github/workflows/ci.yml:38`. The approved design says "not built" (design `system-design.md:98,564`; `decisions/DR-05-legacy-defects.md:18,51,118`). DR-05's attack rejected `unobservable-fix` (`DR-05…:254,286`).

#### DR-14-a
| Claim | Verdict | Evidence |
|---|---|---|
| The header shows the staff name when a `User` row matches | correct | `MasterPage.master.cs:34-35,55-62` |
| The menu is gated by roles `User, Admin, RecruitmentManager` | correct | `MasterPage.master:154` |
| Review admits committee, faculty or reviewer members | correct | `Review/Index.aspx.cs:26-36` |
| The staff seed cannot go in the reference-data script | correct | brief, floor item ("creates no test accounts") |
| Keeping B-01 breaks the defects rule | correct | B-01 exposes data. `Authorized/Web.config:15-18` makes it worse than a stops at |
| Crit. 2 "met only as far as a menu" | correct, understated | The menu leads to `~/Authorized/*`, which this alternative would have to build or show as 404s |
| "Nothing guarantees" CI names match the VM | unsupported | The context says both instances showed "Jamie Faculty (Synthetic)"; no counter-evidence |

Tested against crit. 1 and 2, B-01, the defects rule, "build only what is asked", the floor item and question #2. It fails the defects rule and "build only". To match legacy it must deliberately build a data-exposure path. Nothing survives.

#### DR-14-b
| Claim | Verdict | Evidence |
|---|---|---|
| The approved line is "Not built: S-01.04.06 / B-01 (question #2)" | correct | `DR-05…:18`; `system-design.md:98` |
| Nothing new is built; header as typed; staff pages 404 | correct | e2e new spec `accounts.spec.ts:1819-1829` asserts exactly that today |
| "The defects rule governs behavior that is built" | unsupported | The brief has no such limit. The header and the 404 are built (DR-08), so the fix is user-visible |
| Two observable differences fit no kind and become regressions | correct | No pin means no `legacy-bug`. `unobservable-fix` is excluded (`DR-05…:254`) |
| Not acting on #2's "yes" departs from what the operator was told | correct | The context says #2 named the pin and `legacy-bug` under "yes"; DR-05 has "Revisit if #2 differently" |
| The protective behavior goes untested | correct | No new-side spec |

Tested against the four kinds, "every difference listed once", question #2, the "story preserved" rule and "build only". It is cheap. But it leaves a known exposure unpinned and two differences classed as regressions, and it ignores an answered question. It does not survive.

#### DR-14-c
| Claim | Verdict | Evidence |
|---|---|---|
| File references (spec 1806-1830, yaml 226-237, diff :48, ci.yml:38) | correct | as listed above |
| The header lookup is at `MasterPage.master.cs:30-36,56-63` | correct (loose) | load `:34-35`, name `:61` |
| The menu is the role group at `MasterPage.master:153-185` | correct | `:153-185` |
| "The exposure that matters is committee access" | **wrong** | The role half opens all of `~/Authorized/` (`Authorized/Web.config:15-18`). It is the larger exposure, and the pin does not show it |
| The pin "does pin the exposure" | partly | It pins membership granted (`Review/Index.aspx:15-21`). The reading of applications is code-only |
| `fac01` likely has no CATBERT role, so the pin cannot assert crit. 2 | correct, and not just "likely" | briefing line 44 "no staff role", from pages |
| Add a new-side assertion that "Administration" is absent | **wrong text** | Legacy's item is "Administrative Index". "Administration" would pass vacuously |
| One unprefixed account only, per #2 | correct | `accounts.spec.ts:1795-1800` |
| The VM runs the pin once; three passes must come from fresh CI instances | correct | `error-context.md:81` ("already in use") |
| The CI list edit is a gate change and needs its own PR plus outside review | correct | brief, "A pull request that changes a gate…" |
| The new spec cannot show that a role lookup was removed | correct | Every path is 404 for everyone. Its bite can only break the header or serve the route |
| The story is not preserved unless crit. 2 is covered | correct | No test reads crit. 2 on either side, and the exceptions name the tests, not the criterion |

Tested against crit. 1 and 2, B-01, the defects rule, the four kinds, the legacy-pin rule, "story preserved", the VM rules, question #2 and "build only". Crit. 1 and the committee half of B-01 survive as `legacy-bug` with a pin that passes on fresh legacy. The crit. 2 half is misjudged as minor and its proposed assertion is wrong.

#### Conclusion
DR-14-c survives, with these changes:
1. Correct the B-01 reasoning. Both halves matter. Roles gate `~/Authorized/*` (`Authorized/Web.config:15-18`), so crit. 2 is the larger exposure. Cite this in DR-14 and in D-27.
2. New spec: also assert that the menu has no "Administrative Index" (the exact legacy text), and that `/Authorized/AdminIndex.aspx` shows "not available". Then the bite check can break each assertion on its own.
3. Crit. 2 on legacy: `fac01` holds no role (briefing line 44), so it cannot be pinned under #2. Open a `question` item asking leave for one more unprefixed account with a staff role (for example `staff01`) to pin the menu and an `/Authorized` page. Until he answers, `docs/parity-final.md` reports S-01.04.06 as **not preserved, crit. 2 not shown on legacy**. Do not stretch the D-27 exceptions to cover a criterion no test reads.
4. Narrow the pin's claim in D-27 to what it shows: the staff name and committee review open. State that reading applications is established from code (`Review/Index.aspx`, `NHibernateDaoFactory.cs:443`).
5. Write down that the pin is excluded from local VM runs (`fac01` exists since 14:44 UTC) and that its three passes come from three fresh CI legacy jobs. Give the run IDs.
6. Put the `PARITY_NOT_BUILT` edit in its own gate PR with an outside review. DR-14 replaces DR-05's "not built" line, carries `not reviewed by the operator`, and gets a `docs/design-changes.md` entry naming the commit, `system-design.md:98,564` and the DR-05 line.


## Change log

- Created at stage 9 from the operator's answer to #2; not reviewed by the operator.

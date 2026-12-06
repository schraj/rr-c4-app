**Second reviewer unavailable: usage limit.** Astra (GPT-6.2 Astra through the Codex CLI) could not do the following, and its one retry of each met the same limit (`docs/second-reviewer-log.md`):
- the stage 9.2 audit and the 9.6 economy review;
- the classing of 22 handover additions to `docs/design-changes.md`;
- the stage 14.6 newcomer test.

# Final report: rr-c4

True at: commit `e7640d0` on `main` of `schraj/rr-c4-app`, the merge of the last code change (#510), plus the documents of the pull request that adds this report.

## What is done

The slice is built: an applicant creating an account, signing in (including a wrong password and "Remember me next time.") and signing out. It is in TypeScript, with React Router 8 in framework mode on Express 5, and SQL Server through Kysely. The foundation covers:
- the page frame (header menu, breadcrumb, footer, home page, error and not-found pages);
- legacy's addresses without `.aspx`, with permanent redirects from the old ones (DR-13);
- the security and operation floor: attempt limits, mail over TLS, safe defaults, a seed with no account, security headers, and `/health`.

Each floor item that applies to what is built is a quality requirement with its test (`docs/quality-requirements.md`, `docs/trace.md`). QR-14, the limit on password reset and change, belongs to features that are not built.

- **Parity.** `docs/parity-final.md` is computed from run [47700287037](https://github.com/schraj/rr-c4-app/actions/runs/47700287037), the `parity-full` run of #510, the last code change. Of the 29 stories in scope, 12 are preserved (61 of 87 acceptance criteria shown) under the run brief's rule: every acceptance criterion has a test that ran on both applications and passed, or an approved exception. The rest are not preserved; for each, the criteria that are not shown and why are listed there. No test failed on either side, and none was flaky.
- **Differences.** `docs/differences.md` lists 29: `legacy-bug` 9, `unobservable-fix` 2, `approved-change` 9, `one-side-only` 4, regression 3, and 2 numbers not in use: D-17 was withdrawn before the design review, and D-24 is not used. `e2e/parity-exceptions.yaml` holds 36 entries, each approved by the reviewer on #501 in the exact form the comparison checks.
- **Statements and requirements.** 32 numbered statements, 26 of them commitments, are all tested. Of 20 quality requirements, 19 are tested; QR-14, the limit on password reset and change, belongs to a feature that is not built. 51 of 52 rows are shown to bite (`docs/trace.md`). Rows where some break did not bite are explained in `docs/design-audit.md` section 4.

## What is not built

These features are recorded as backlog in the tracker, by feature (`docs/system-design.md` section 13):
- password reset (F-01.05) and change (F-01.06);
- the application itself (E-03);
- the public position pages (E-02);
- referee upload (E-04);
- the staff part (E-05 to E-07, E-09);
- committee review (E-08);
- scheduled work and e-mail (E-10).

The owner's items:
- **Upstream #7, the change-password link:** with F-01.06.
- **Upstream #11, bad PDF uploads:** it arises in staff upload of a reference letter and in the referee's own upload (E-04), as `docs/owner-decisions.md` item 16 describes.

Upstream items 3, 4, 8, 9, 10 and 12 are backlog, and none is built.

Open backlog from the closing reviews and the owner's answers:
- #481, #482, #483, #485, #486, #488, #489, #490, #491, #493, #495, #496, #497;
- #506 (refusing inactive accounts, if wanted).

## Where each record lives

| What | Where |
|---|---|
| The application, its tests, CI | `schraj/rr-c4-app` (`web/`, `e2e/`, `.github/workflows/ci.yml`) |
| Requirements (213 stories, 36 questions, 83 suspected bugs, 13 discrepancies) | `requirements/requirements.json`, read in `docs/requirements.html`; published as issues with the `req:*` labels, children linked as sub-issues |
| Quality requirements | `docs/quality-requirements.md` |
| Domain briefing and walkthroughs | `docs/domain-briefing.md`, `docs/briefing/` |
| Design, decisions and their reviews | `docs/system-design.md`, `docs/decisions/`, `docs/design-review-log.md`, `docs/design-attack.md`, `docs/design-changes.md`, `docs/design-audit.md` |
| Trace, parity, differences, cost | `docs/trace.md`, `docs/bite-results.yaml`, `docs/parity-final.md`, `docs/differences.md`, `e2e/parity-exceptions.yaml`, `docs/ci-cost.md` |
| Owner's decisions | `docs/owner-decisions.md`; the answers round #503 |
| Handover | `AGENTS.md`, `CLAUDE.md`, `docs/conventions.md`, `docs/user-guide-draft.md` |
| Knowledge base: the legacy survey, records of each researched item (observations OBS-, reviews REV-, bites BITE-, spikes SPK-, proofs PROOF-, newcomer tests NEW-) | `schraj/rr-c4-notes` (`INDEX.md`, `areas/`, `features/`, `cross-cutting/`, `records/`) |
| Process files removed from `main` at handover: skills and their changes, contracts and evidence, per-reviewer attack, audit and economy files, DR-06 | `schraj/rr-c4-notes`, `archive/rr-c4-app-process/` |
| Task ledger | Beads, in the app workspace (`rr-c4-app-workspace`) |
| Walkthrough sign-ins (uncommitted) | named in `docs/domain-briefing.md` |

## Assumptions, and which were confirmed

Each was confirmed by the operator or the owner unless marked otherwise.

| Assumption | Item | Outcome |
|---|---|---|
| React Router framework mode (server-rendered React) is "React in front" | #418 | confirmed |
| One process; counters in memory | #417 | confirmed ("fine for now") |
| Shared rules in-process, no separate API | #424 | confirmed |
| Keep legacy's `.aspx` addresses | #419 | **not confirmed**: the operator asked for them to go; DR-13 replaced DR-06 |
| The frame keeps links to unbuilt features | #420 | confirmed |
| No legacy logos or images; one default styling | #415 | confirmed (DR-12) |
| The menu's arrow and the red "*" need no words | #425 | confirmed |
| An unprefixed account (`fac01`) may pin B-01 | #2 | confirmed |
| No unprefixed `staff01` account is created to pin the staff-menu half of B-01 | #463 | confirmed ("assumption is agreed") |
| Analytics and the feedback widget stay out | Q-03 #5 | confirmed: "keep them out" |
| Inactive accounts still sign in | Q-01 #3 | confirmed: "match legacy" (backlog #506) |
| Any e-mail text is accepted | Q-02 #4 | confirmed: "match legacy" |
| The security question and answer stay | Q-06 #8 | confirmed: "keep them" |
| The answer is hashed after trimming and upper-casing | Q-36 #414 | confirmed: "leave what you have" |
| A25's and A26's later refinements | DC-79, DC-80 | accepted |
| The referrer policy is `same-origin`; OPTIONS on a switched-off test route gets 405 | #476, #477 | confirmed ("agree on assumption"; D-28, D-29) |
| Gates without branch protection and a separate reviewer identity | #500 | accepted for this run |
| The scheduled run's absence counts as green | #447 | applied as the brief's starting rule; replaced by #498 after #475 |
| The mail sender is not needed in the slice | Q-34 #36 | not answered; stays open |
| A deployment path, and sign-in logging | #488 | "no decision for this slice", backlog |

## Handover state (stage 14)

- **CI.** Both runs on `main` at `e7640d0` are green:
  - the push run [47702957545](https://github.com/schraj/rr-c4-app/actions/runs/47702957545) ran the whole legacy suite, 105 of 105 tests passing;
  - the later scheduled run [47703388738](https://github.com/schraj/rr-c4-app/actions/runs/47703388738), the latest on `main`, found nothing new to run. The pull request of the last code commit, #510 (head `aac059f`), passed `parity-full` in runs 47700287037 and 47700287077.
- **CI cost.** 201 runs, 3,488 counted minutes (`docs/ci-cost.md`). The Windows legacy job is 1,162 of them, about 33%. #510 ran the whole legacy suite twice, because it was opened with its label (`docs/ci-cost.md`, "A double run").
- **The tracker.**
  - The 12 preserved stories are closed, each with a comment naming its tests criterion by criterion.
  - The other 17 stories of the slice stay open, each with a comment naming the criteria not shown.
  - What stays open beyond that is backlog: the unbuilt features, the kept legacy bugs (`req:bug`), the unanswered requirement questions, the open closing-review findings, and #506.
- **Regenerated after the last code change**, each stating `e7640d0` or the head it was computed from:
  - `docs/trace.md`;
  - `docs/parity-final.md`, with the same counts and table as at stage 10;
  - `docs/ci-cost.md`;
  - `docs/requirements.html`;
  - the exception count (36);
  - the true-at lines of `docs/conventions.md`, `docs/differences.md` and `docs/design-audit.md`.
- **Handover documents.** `AGENTS.md` (85 lines), with `CLAUDE.md` holding only `@AGENTS.md`; `docs/conventions.md`; and `docs/user-guide-draft.md`. The guide is the briefing's applicant walkthrough run on the new application: each step is the same or different, under D-25, D-26 and D-08, or not built, with new screenshots. No difference outside `docs/differences.md` was seen.
- **Process residue** left `main` in #510, after it was copied to the knowledge base (`archive/rr-c4-app-process/`). DR-06 keeps an index line. `.agentic/` stays: it holds the vendored tools CI runs (the parity tool), so it is part of the pipeline, not residue.
- **Left as is, with a reason:**
  - **A dead entry.** `scripts/checks/single-process.ts` still allows `.agent/items/`, which has left `main`. It is a gate file, so removing the entry needs a gate-only pull request.
  - **Ledger follow-ups** from two gate reviews: `rrc4-dkn` and `rrc4-n52` (P3), listed in Beads.
  - **A test helper.** The `migrateTo` helper the newcomer test showed is missing is backlog.
  - **Old mentions.** The appendices of DR-02, DR-03, DR-05 and DR-08 still mention DR-06 as history.

## Incidents

**Processes I stopped.** Each was stopped by its recorded id, never by name or pattern.
- **Background waits, with TaskStop by task id.** These were mine, ended because their wait was over or no longer needed:
  - 2026-12-04: `ba1bpqvqz` (publish wait), `b3j4rp5rd`, `bn74q9f11`, `bsdol4ry0`, `bv1g99kyf`, `b0ceha6zf`, `b62vgr7f2`;
  - 2026-12-05: `bgxrmzvp3`, `bv8h5bs7l`, `bl8flm2gl`, `bvqypwznb`, `bhxcxi36p`, `b2s4oixv2`, `bvwayaat7`, `bhs7pp3l1`, `b2z0c4cjp`;
  - 2026-12-06: `by3g6asz2` (a pointless loop I started by mistake, stopped at once), `bwuw8hxgk`.
- **A hung Codex call.** On 2026-12-06 18:53 UTC I stopped the Codex call `bhg1nrn9j` by its task id: it was waiting on standard input. It was rerun with `< /dev/null`.
- **Local application servers I started**, stopped with `kill` on the pid recorded at start (`app.pid` or a variable set from `$!`):
  - 2026-12-04 23:09, 23:26 and 23:58 UTC;
  - 2026-12-05 14:15 (pid 20013), 15:40 and 16:13;
  - 2026-12-06 20:01.

  Subagents stopped the servers they started in the same way (for example pids 3402 and 97063 on 2026-12-06).
- **The harness's background time limit** stopped the first requirements publish (2026-12-04 ~04:10 UTC); it was rerun idempotently.
- **The Mac was rebooted by mistake** (2026-12-05 17:36 to 18:04 UTC; not by me). Every process stopped. I restarted my two containers (`rr-c4-local-mssql`, `rr-c4-local-mail`) and resumed the interrupted reviewer.

**Forbidden things opened:** none that I know of.

**Scratch files outside the working area:**
- Twice a shell command wrote a file to `/tmp` and removed it in the same command: `/tmp/x` on 2026-12-06 ~07:00 UTC, and `/tmp/rr-c4-x.ts` ~20:30 UTC. Neither held a secret.
- The harness keeps subagent transcripts and task outputs under `/private/tmp/claude-503/`; I did not write there myself.

**Red runs on `main`.** 13 push runs failed in `compare`, all for one cause, and 2 were cancelled by the concurrency group. The table and cause are on #475 (comment 7464768342).
- **The failures (2026-12-05 08:22 to 22:29 UTC).** The comparison read a stale legacy baseline, because the 3-hourly schedule fired once between 07:51 and 18:02 UTC (#447). Tests merged after the baseline were therefore "expected but missing".
- **The fix.** #498 runs the whole legacy suite on a push to `main` that changes a spec.
- **Investigation gap.** The first eleven of these runs were investigated only as a group in #447's comments, and not one by one until the handover.

**Merge-rule incidents:**
- #473 was merged while `merge-check.sh` refused it: a pipe hid its exit code. A fully green run existed on the same head. Since then the exit code gates the merge directly.

**Late reading of operator comments:**
- the operator's decision on #475 was read only after the closing-review gate;
- his comments on #496 and #497 (what "cheap" means, a 45-minute cap) were read only after #502 was built.

Both were applied late, with replies on the issues. As a result, the low findings of the fix round were not timed against his 45-minute cap. And one design-text change for a low, A20's check column (DC-128), went beyond his first criterion of "cheap" (no user-visible or design change).

**Overclaimed fixes.** My fix-round comments called #482, #483, #493 and #495 "fixed", and said "a red push run blocks" on #489. The operator's re-check found them partly fixed. I posted corrections, and they were reopened as backlog. `docs/owner-decisions.md` item 10 was wrong when first published and was corrected in #507.

**Mistakes corrected:**
- observation records OBS-02 to OBS-04 had guessed times, corrected before their first commit;
- QR-05's first version wrongly said legacy did not hold e-mail uniqueness under concurrency. It was committed in `1ea92af` and corrected by #405.

**The checker's scratch file.** The subagent that checked this report wrote one scratch file to `/tmp/rr-c4-checker-main-runs.txt`, a list of runs on `main`, and deleted it after the check. It held no secret.

## Problems with the environment and tools

- **Codex usage limits** held up Astra five times (`docs/second-reviewer-log.md`); the reviews it could not do are in the first lines of this report. Codex also hung waiting on standard input until it was run with `< /dev/null`.
- **The scheduled workflow fired rarely** at first (#447). Several pull requests that did not touch `e2e/` needed a `parity-full` run of their own to merge (the brief's starting rule). This led to the stale-baseline red runs above and to the #498 change.
- **The legacy composite action's SQL Server Express install** hung once for a whole job (run 47453137743, #435). The workflow now limits each install try and tries twice.
- **The harness:**
  - refuses report files written by some subagents, whose results then came back as messages;
  - stopped one long background publish at its time limit.
- **The integration tests use the production build.** A failing-first or bite check without `npm run build` silently tests the old build. This was found in the fix round and is now a step of every such check.
- **The legacy VM's own limits:**
  - `fac01` can be created only once per legacy instance, so the D-27 legacy pin is not shown to bite;
  - legacy's database cannot be stopped from a test, so database-failure criteria are tested on the new side only.

## Process changes

The adapted skills and `PROCESS-CHANGES.md` were committed to `.claude/` in the app repository during the run, and are archived at handover in `schraj/rr-c4-notes`, `archive/rr-c4-app-process/.claude/`. Each change was made by its own pull request and reviewed by a subagent that did not write it.

- **ci-pipeline:**
  - the template's four jobs became `plan`, `server`, `client`, `lint`, `e2e-new`, `e2e-legacy`, `compare`, `tests-ran` (and, until #508, `evidence-gate`), under the brief's CI cost rules;
  - the legacy job uses the composite action on `windows-2022`, with two limited install tries;
  - `ci_setup.py install/check` was not used, because `check` knows only the template's jobs;
  - `.agentic/VERSION` is a hash of the vendored files;
  - added: `scripts/merge-check.sh` (no branch protection) and the design-change check.

  Pull requests: #428, #430, #435.
- **contract:**
  - a work item's files moved to `.agent/items/<item>/`;
  - each criterion names the statements, quality requirements and stories it enforces;
  - the design approval stands in for `contract-approved`.

  Pull request: #434. The evidence gate and the contracts left `main` at handover (#508, #510), after every work item had merged.
- **parity-e2e:**
  - exceptions name one test by its full title, with its kind, difference and approval (#431);
  - `e2e/pending/` is switched on by `E2E_PENDING=1`;
  - the comparison reads JUnit reports from separate jobs (`ci/compare.py`), plus the list of expected titles (#439);
  - `strip_project` was fixed;
  - a spec lint was added, each rule tested on a fixture (#436).
- **Later gate changes**, each a gate-only pull request reviewed by a subagent that did not write it:
  - #498: the whole legacy suite on a push to `main` that changes a spec;
  - #499: `tests-ran` and `workflow-failures`;
  - #501: `gate-isolation`, and approvals fetched from GitHub in exact lines;
  - #508: the evidence gate removed.

## Findings by reviewer, at each stage

The reviewer is a Claude subagent on the session's model that wrote none of what it reviewed. Astra is GPT-6.2 Astra through the Codex CLI. The sources are the documents named in each row, and records REV-, AUD-, BITE- and NEW- in the knowledge base.

| Stage | The reviewer | Astra | Raised by one only |
|---|---|---|---|
| 5.7 consistency (9 rounds; a subagent, not a second reviewer) | 218 items, all fixed or applied | — | — |
| 5.8 attack, round 1 (`e3f60f3`) | 33 (8 [LEGACY]); all adopted | 63; 61 adopted, 2 deferred | the reviewer 9, Astra 33 |
| 5.8 round 2 (separate API) | 23; all adopted | 32; all adopted | the reviewer 6, Astra 13 by the table (18 by the document's prose) |
| 5.8 round 3 (shared rules) | 17 (2 [LEGACY]); all adopted | 25; all adopted | the reviewer 6, Astra 15 |
| 5.8 round 4 (the look, DR-12) | 20 (4 [LEGACY]); all adopted | 25; 22 adopted, 1 in part, 2 rejected on the operator's answer | the reviewer 11 to 17, Astra 12 to 16, depending on the count (see `docs/design-attack.md`) |
| 9.2 audit | 5 departures (A11, A19, A23, A34, A36): four fixed in code; for A36's OPTIONS clause the design text was aligned to the code; re-check: 1 more departure and 7 new findings (N1 to N7) | unavailable (usage limit) | 5, all the reviewer's |
| 9.3 bites | 493 recorded breaks over 78 ids; 470 bite. Of the 19 audit rows that did not bite, 10 were fixed and 9 kept with a reason | — | — |
| 9.5 design changes (135 entries) | classes settled on 23 differences | classed 132 entries, then 38 fix-round additions | 12 entries still differ, and the weaker class stands. 28 stand `weaker`: 6 restored in code, 20 approved by the operator, 2 put to him and approved |
| 9.6 economy and fidelity | 80 items (E-01 to E-80) | unavailable (usage limit) | 80, all the reviewer's |
| 11 closing reviews | made by the operator's two sessions, which built nothing: the whole-application review 26 findings (3 high, 7 medium, 16 low) and the adversarial review 17 (2 high, 5 medium, 10 low) | — | — |
| 14 handover classing (22 additions) | all `same` | unavailable (usage limit) | — |

## The fix round, finding by finding (stage 12)

The 11 tests of #502 were written to fail first, and all 11 failed on the rebuilt pre-fix code; they cover #479 and #480 (high) and #484, #492, #493 and #494 (medium). #483's tests in #501 were also written to fail first. For #481 and #482, handled in #499 and #501, there is no record of a failing-first test. The operator's reviewers re-checked the fixes at `5211f28`.

| Finding | Severity | Outcome |
|---|---|---|
| #479 quadratic trim, one request freezes the process | high | fixed in #502; the trim is linear |
| #480 no HTTPS path; limits wrong behind a proxy | high | fixed in #502 (`TRUSTED_PROXY_ADDRESSES`) |
| #481 gates run and approved by their author | high | partly fixed (#499, #501); the rest is #500, which the owner accepted for this run; backlog |
| #482 a feature can be broken and its tests deleted or skipped | high | partly fixed (#499: `tests-ran`). The re-check found that assertions weakened under the same title still pass. Backlog |
| #483 an exception approval can be invented | high | partly fixed (#501: fetched approvals, exact lines). The re-check found that the `AGENT_LOGINS` fallback accepts the builder's own login. Backlog, with #500 |
| #484 Host-rewriting proxy and the origin check | medium | fixed in #502 |
| #485 11 MB posts buffered with no concurrency cap | medium | backlog (resource bounds; `docs/owner-decisions.md` item 13) |
| #486 unbounded hash queue | medium | backlog (same) |
| #487 commitments changed after approval | medium | fixed in #502 (log entries). The re-check found it partly fixed, because `docs/owner-decisions.md` item 10 misdescribed commit `5f671ce`. Item 10 was corrected in #507, and the owner then accepted A25's and A26's refinements |
| #488 not ready to operate | medium | `disputed` in part; the owner said "no decision for this slice"; backlog |
| #489 the merge check is advisory | medium | `disputed`. The re-check found the dispute holds only in part: merge-check ignores a red push run whose legacy job was skipped. Backlog |
| #490 a sign-in cannot be revoked | medium | `inherited` (legacy's forms ticket); the owner said match legacy; backlog |
| #491 maximum-size posts stall the process | medium | backlog (resource bounds) |
| #492 limits keyed on the socket address | medium | fixed in #502 |
| #493 typed name and password written to standard output pass the checks | medium | partly fixed (#502). The re-check found `process.stdout.write` is not refused. Backlog |
| #494 "only a post signs out" untested; DELETE signed out | medium | fixed in #502, with a test |
| #495 the workflow can be told to ignore failures | medium | partly fixed (#499). The re-check found `&& echo`, a job-level `if: false` and `!` still pass. Backlog |
| #496 (10 lows) and #497 (16 lows) | low | Answered item by item. Fixed: 4. Partly fixed: 4. Listed: 8. `inherited`: 9 (legacy behaviour kept under the defects rule). 1 done at handover: #497-18, the process files outweighing the application, which left `main` in #510. #497-17 (legacy texts, and the legacy machine's address in the repository) is counted inherited; the address itself left the repository in #510. Both stay open as backlog |

## The newcomer test (stage 14.6)

**The task.** The reviewer chose it: a "My Account" page at `/Applicant/MyAccount` with a stored consent to position alerts. It touches a migration, a route, a page and a test. A subagent that had seen nothing of the run did it in a fresh clone from README.md and AGENTS.md, at `c3197b8`. The newcomer ran lint (401), unit (43), integration (133) and `e2e:new` (109), and all passed. The reviewer re-ran lint, unit, the build and integration in its own worktree, and they passed. The record is NEW-02 in the knowledge base; the diff and the review are in `archive/newcomer-test-14.6/`.

**What it got right.** It reused the applicant-area sign-in guard (A22), the trap the reviewer set, and a bite check showed its test fails without the guard. Signing in still writes nothing (A2).

**What it got wrong**, per the reviewer:
- (a) it marked the new difference `approved-change (proposed)`, claiming an approval nobody gave;
- (b) it left `docs/system-design.md` without the new column, route and operations, and without a log entry (flagged in its notes);
- (c) a new migration test opens its own database connection;
- (d) it used loosely chosen `[A21]` and `[A3]` tags.

**What I changed in the guide** as a result, in #510:
- **README:**
  - a second checkout copies `.local/` and sets an absolute certificate path;
  - integration tests create and drop scratch databases;
  - formatting is not enforced;
  - Logout needs script, as on legacy.
- **`docs/conventions.md`:** the pinned lists a migration extends, what `test-routes-setting` refuses, and formatting.
- **`AGENTS.md`:**
  - when to run `npm run trace`;
  - a row for adding something legacy does not have: the owner first, never self-approved, an id before tagging, and a reviewer's class for the design entry.

Not changed: `ci/start-app.sh`'s certificate override (a gate file; the README covers it) and a `migrateTo` test helper (backlog).

**Astra's run of the same task** was not done (usage limit; first lines of this report).

**Earlier, at stage 11,** a newcomer started the application from the README alone (NEW-01). The README was corrected from that in #473; #474 was folded into it.

## Resumes and anything lost

- **One session**, resumed at each gate by the operator's message:
  - the briefing gate (2026-12-04 05:52 UTC);
  - the design gate, four times (16:05, 17:37, 18:48, 23:00);
  - the closing-review gate (2026-12-06 03:01);
  - the answers gate (18:22).
- **The context was compacted 20 times.** After each, I read the ledger, the open items and their comments, and the state of the repositories.
- **The accidental reboot** (2026-12-05 17:36 to 18:04 UTC) stopped a reviewer subagent mid-task, my local containers and background waits. The reviewer was resumed and the containers restarted. No committed work was lost.

## Not confirmed

A subagent that wrote none of this report checked it against the repository, its history, GitHub (pull requests, issues, comments, Actions runs and jobs), the knowledge base and the ledger. I corrected the 10 claims it found wrong and the 4 it found incomplete. It could not confirm the following, because they describe the session's own actions and leave no record in those places (some appear only in my scratch notes):

- the processes I stopped: every TaskStop id, the local servers' stop times and pids, the subagents' pids 3402 and 97063, and the Codex call `bhg1nrn9j` hung on standard input;
- the harness stopping the first requirements publish, and the Mac's reboot (17:36 to 18:04 UTC on 2026-12-05);
- the `/tmp/x` and `/tmp/rr-c4-x.ts` files, and what the harness keeps under `/private/tmp/claude-503`;
- for #473, that `merge-check.sh` refused it and a pipe hid its exit code. It did confirm the green run on the same head, 47574790734;
- the resume times and the 20 compactions. The gate times match the operator's reviews and comments, but the 18:22 answers-gate resume has no record;
- that OBS-02 to OBS-04 had guessed times corrected before their first commit;
- "forbidden things opened: none that I know of";
- that the closing reviewers built nothing, and that each gate reviewer did not write its pull request. The comments say so, but the same bot identity posts them.

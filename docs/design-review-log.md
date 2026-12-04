# Design review log

The operator's reviews of the design pull request, one section per round: his comments quoted in full, what was changed for each, and the comment that summarised the round on the pull request. The approving round is logged after his approval, in the same pull request, before it merges.

Reviews before the operator's (the consistency reviews and the two attacks) are recorded in `docs/design-attack.md` and the knowledge base records `REV-03`, `REV-06`, `REV-08` and `REV-09`.

## Round 1: review of 2026-12-04 (state: commented)

Reviewed at commit `86f92c5`. One comment, on `docs/decisions/DR-02-application-shape.md`, line 1, quoted in full:

> I think it will be better to have a separate API so that all of the functionality of the app(not just the applicant part) can reuse these apis.  What are your thoughts?

**Answer in the thread** ([reply](https://github.com/schraj/rr-c4-app/pull/423#discussion_r4802331175)): agreed. A separate API service is proposed, consumed server-side by the server-rendered front, so that legacy's pages, addresses and no-script behaviour are kept. It is decided through a new decision record with separately written alternatives and an attack.

**What changed:** see round 2, which records the approval that followed and the revision made for this comment.

## Round 2: approving review of 2026-12-04 (state: approved), then the revision for the separate API

Reviewed at commit `86f92c5`, at 16:25:54 UTC, about twenty minutes after the answer above. The review has no body and no comments. Quoted in full: *(empty)*.

The revision for the separate API was committed after it (`ec7ec8d`, 16:41 UTC; then `b5a6860` and the commit after it). The approval was not noticed until the reviewer's round-2 attack pointed it out (finding C2-01): the first revision commit edited the decisions and summaries of six approved records in place and marked DR-11 as proposed. The next commit, `b5a6860`, put that right:

- the decisions and summaries of DR-01 to DR-10 are as approved; their status lines say approved, and those DR-11 replaces in part say so (section 3 of `docs/system-design.md` lists the parts);
- DR-11 carries `not reviewed by the operator`;
- every change after the approval is an entry in `docs/design-changes.md`.

It is not assumed that his approval covered the revision, which came after it at his own request. Under the design gate, the approval must be newer than the last commit changing the design, so the pull request waits for his review of the revision.

**What changed in the revision:** decision record DR-11 (four alternatives written separately, an attack, and the spike `spike/dr-11-api`, record SPK-04); sections 1, 3–9 and 11–15; statements changed and added (A29–A32); differences D-22 and D-24; question #424. Before his review it went through a third consistency review (24 items, REV-08), a second attack by both reviewers (55 findings, all adopted: `docs/design-attack.md`, round 2) and a fourth consistency review of the fixes (22 items, all fixed, REV-10). D-20 gained a pointer to D-24. The summary comment on the pull request: [round 2 summary](https://github.com/schraj/rr-c4-app/pull/423#issuecomment-7418439100); the correction in the round-1 thread is [here](https://github.com/schraj/rr-c4-app/pull/423#discussion_r4803064146).

## Round 3: review of 2026-12-04 (state: commented), the answer to question #424

Submitted at 17:37:04 UTC, against commit `86f92c5` (the review was opened on the approved commit, while the head was `e7d0a5a`). There is no body. It has one comment, a reply in the round-1 thread on `docs/decisions/DR-02-application-shape.md`, line 1, quoted in full:

> shared rules are fine.

This answers question #424, which asked whether later parts need the rules over HTTP or only need to share them. **Answer in the thread** ([reply](https://github.com/schraj/rr-c4-app/pull/423#discussion_r4803458925)): DR-11 switches to alternative a, shared rules in one process, and the separate API is withdrawn.

**What changed:**
- **The design is back to the approved text of `86f92c5`**, with DR-11 as alternative a plus the amendments its attack asked for:
  - the rules sit in a directory, `web/server/core/`, entered only through `core/index.ts`, rather than in a workspace package;
  - the test route creates accounts through `core/testing.ts` (`insertAccount`, below the limiter), with no flag that skips the limiter.
- **The record:** `docs/decisions/DR-11-shared-rules.md` replaces `docs/decisions/DR-11-separate-api.md` and carries `not reviewed by the operator`. Of the approved records, only DR-02's summary is amended ("the limiter sits in the actions"; now inside `core`'s functions). DR-02's status line says so, and section 3 of the design lists it with the other changes to approved text. DR-07 and DR-09 stand as approved, and their decisions and summaries are unchanged. The decisions and summaries of DR-01 to DR-10 are byte-identical to `86f92c5`.
- **Statements:** A33 (the core boundary, enforced by lint) is new; A29 to A32 are marked not used. A2, A3, A4, A9, A10, A12, A13, A15, A18, A19, A23, A24, A25 and A26 are changed:
  - for the core layout;
  - for second-attack findings that applied to the approved text: the 2,000-byte name ceiling counts JSON escapes, IPv4-mapped addresses are unmapped before grouping, the single-process allowlist, and timeouts that fit inside their bounds (C2-06, X2-02);
  - for consistency findings: the 255-character limit after trimming.
  - for the third attack (below).
- **Withdrawn:** A29–A32 of the API proposal, D-24, and the API service. D-22 is kept, widened to the byte count. The spike `spike/dr-11-api` (SPK-04) stays, unmerged, as the record's appendix C.
- **`docs/design-changes.md`** is now in two parts:
  - part 1 (DC-01 to DC-50): the API revision, every entry withdrawn;
  - part 2 (DC-51 on): every difference from the approved `86f92c5`, quoted.
- **Question #424** is closed with his answer when this revision is pushed.
- **Reviews before asking for his review again:**
  - a fifth consistency review (22 items: 3 must-fix, 9 should-fix, 10 nits; record REV-11);
  - a third attack on the net change by both reviewers (`docs/design-attack.md`, round 3).

**Results.**
- **Fifth consistency review:** 22 items, all handled (REV-11).
- **Third attack:** the reviewer raised 17 findings and Astra 25. The reviewer settled Astra's: all real, ten lowered as overstated (REV-12). All 42 were adopted (`docs/design-attack.md`, round 3). The main changes:
  - the `core` boundary is held by a path-resolving lint rule, with no dynamic imports;
  - `core` is one instance with an opaque handle, shared by the pages and the test routes;
  - `core` applies request validation and the required fields itself;
  - the client address can only be the socket's peer;
  - the clock stays outside `core`;
  - the texts are mapped by operation;
  - the database deadline uses the time left, and cleans up;
  - the host block aborts foreign origins before they leave;
  - the lint fixtures run as named tests;
  - the change log names every commit that changed each entry, and covers the rows of `docs/differences.md` and `docs/quality-requirements.md`.
- **Sixth consistency review**, of those fixes: 25 items, all fixed (REV-13).

The summary comment on the pull request: [round 3 summary](https://github.com/schraj/rr-c4-app/pull/423#issuecomment-7420250083). The answer in the round-1 thread is [here](https://github.com/schraj/rr-c4-app/pull/423#discussion_r4803458925), and #424 is closed with the answer.

## Round 4: approving review of 2026-12-04 (state: approved), with a change asked for

Reviewed at commit `33df10d`, at 18:48:19 UTC. There are no inline comments. The review's body, quoted in full:

> fold the answer to #415 into the design and then this is approved.

His answer on question [#415](https://github.com/schraj/rr-c4-app/issues/415) (17:50:13 UTC), quoted in full:

> No. Do not reuse legacy's logos or images; use placeholders or plain text. Do not recreate legacy's look either: choose one default styling approach (a component library's default theme or one small stylesheet) and use it on every page. Wording, fields, steps and outcomes stay as legacy. Where legacy uses colour or an image to mean something, say it in text. List the new look as one difference of kind approved-change, on my instruction, and add a test that no stylesheet or image request fails.

The approval asks for a change, so under the design gate the change is made and the pull request stops again for a new approval. The approval of `33df10d` is not taken to cover the change.

**What changed** (commit `a912b43`):

- **DR-12, the page look** (new record, `not reviewed by the operator`). Every page uses Simple.css 2.3.7's default theme, unmodified. One five-rule stylesheet of our own only shows, hides and places things: the "*" markers, and the hover menu over the page. No legacy image or logo is used. What legacy said by an image is said in its words as text. DR-12 replaces in part the lines of approved DR-08 on legacy's images and look; DR-08's decision and summary are unchanged, and its status line says so. Three alternatives were written separately and attacked, and the choice was settled by a spike in two runs (records SPK-05 and SPK-06).
- **A34 [C]** holds what the answer asks for: no image, one theme on every page, the image words in text, wording kept, no failed stylesheet or image request (the requested test, with a negative control), and one `approved-change`. **A35** (not a commitment) holds how it is built, including the one Express error handler that sends Express's own errors through the same page frame. A10, A11, A21 and A24 were amended to match.
- **D-25** lists the new look as one `approved-change` on your instruction. D-24 is marked not used; D-05 names the last-resort error text.
- **Question [#425](https://github.com/schraj/rr-c4-app/issues/425):** two cues stay without words, the menu's arrow and the red of the "*". You answered "accept the assumption" (20:35:59 UTC), and the design applies it.
- **Requirements:** S-01.04.03 crit. 1 and S-09.01.01 crit. 3 now say "controls" (image buttons on legacy) instead of "image links" (record REV-15); `docs/requirements.html` was regenerated.
- **Reviews:** three consistency reviews (records REV-14, REV-16 and REV-17: 25, 18 and 24 items, all applied), and a fourth attack by both reviewers (`docs/design-attack.md`, round 4: 45 findings, 42 adopted, 1 adopted in part, 2 decided by your answer on #425). Astra's first attempt stopped on a usage limit; its one retry completed (`docs/second-reviewer-log.md`).
- Every change after your approval of `86f92c5` is an entry in part 2 of `docs/design-changes.md`; the entries of this round are those whose commits name this commit.

## Round 5: approving review of 2026-12-04 (state: approved)

Reviewed at commit `f7b0398`, at 22:59:48 UTC (review 6198055470). The review has no body and no comments. Quoted in full: *(empty)*.

The last commit on this pull request that changes `docs/system-design.md` or `docs/decisions/` is `a912b43`, so this approval is newer than the last change to the design and covers the whole of it, DR-11 and DR-12 included. This entry is the only change after it; the pull request is merged with it. The status lines of DR-11 and DR-12 still say they await the operator's review: they are brought up to date after the merge, in their own pull request, with entries in `docs/design-changes.md`, so that no commit here changes a decision record after the approval.

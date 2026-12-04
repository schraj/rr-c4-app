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

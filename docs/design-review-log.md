# Design review log

The operator's reviews of the design pull request, one section per round: his comments quoted in full, what was changed for each, and the comment that summarised the round on the pull request. The approving round is logged after his approval, in the same pull request, before it merges.

Reviews before the operator's (the consistency review and the two attacks) are recorded in `docs/design-attack.md` and the knowledge base record `REV-03`.

## Round 1: review of 2026-12-04 (state: commented)

Reviewed at commit `86f92c5`. One comment, on `docs/decisions/DR-02-application-shape.md`, line 1, quoted in full:

> I think it will be better to have a separate API so that all of the functionality of the app(not just the applicant part) can reuse these apis.  What are your thoughts?

**Answer in the thread** ([reply](https://github.com/schraj/rr-c4-app/pull/423#discussion_r4802331175)): agreed. A separate API service is proposed, consumed server-side by the server-rendered front, so that legacy's pages, addresses and no-script behaviour are kept. It is decided through a new decision record with separately written alternatives and an attack.

**What changed:** see the round's summary comment on the pull request, and the entries below it in this section.

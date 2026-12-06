# DR-13: Addresses without `.aspx`

Status: not reviewed by the operator. Created after his approving review of 2026-12-04 on `f7b0398`, from his answer to question #419. It replaces DR-06.

## Decision

The new application answers at legacy's paths with the `.aspx` removed (`/login`, `/Login/CreateUser`, `/Error`, and `/` for `/Default.aspx`), keeps the `ReturnUrl` parameter in any letter case, and answers a GET or HEAD of any legacy `.aspx` address with a permanent redirect to the same path without it. DR-06's return-address rule and its relative redirects stand.

## Summary

- **Chosen** because the operator answered question #419, "We should remove the .aspx". This is DR-06's alternative b, cut down to what he asked: the extension goes, while the rest of each path and the parameter's name stay as on legacy.
- **What a user sees:** the address bar shows `/login` where legacy shows `/login.aspx`, and so on. Old bookmarks, mail links and the `ReturnURL` links that legacy's own pages build still work: they lead to the same page after one redirect. This is one `approved-change` difference, D-26, on the operator's instruction.
- **What it costs:** one small middleware (it strips `.aspx` and turns a final `Default` into its folder), new path constants, and two integration tests (A36). Nothing changes in the parity specs. They never compare addresses, and a return address written in legacy's form, such as `/Error.aspx?reason=<x>`, reaches the same page on both applications.
- **Rejected:**
  - DR-06 as approved, which kept the `.aspx` addresses: the operator ruled it out.
  - Fully new paths and a renamed parameter (`/sign-in?returnUrl=`, as DR-06-b proposed): he asked only for the extension to go, and renaming more would add a second difference for nothing.
  - No redirects (DR-06-c): this would break the links legacy's pages and old mail carry.
- **What it does not change:** the return-address rule (A5). A relative `Default.aspx` sent from the creation page still leads to the not-found page, through `/Login/Default.aspx`, then `/Login/Default`, as on legacy. Letter case is still ignored. The applicant area keeps its `/Applicant/` prefix.
- **Revisit if** the owner wants the old addresses to stop answering: delete the middleware.

## Read first in the briefing

Walkthrough 1, step 4 (`ReturnURL` from a position page, kept through account creation) and steps 8–9 (signing in); glossary entry "Return address". Wherever the briefing names a page by its legacy address, read it here without `.aspx`.

## How the other records read now

Where an approved record names an address of the new application in legacy's form (DR-02, DR-05, DR-08, DR-09, DR-10, DR-11 and DR-12 do), read it without `.aspx`, and read `/Default.aspx` as `/`. Those records stay as approved. `docs/system-design.md` gives the addresses as they are now (section 6) and the rule as statement A36.

---

## Appendix A: what was considered

DR-06's three alternatives (appendix A of `DR-06-addresses.md`, removed as superseded at handover: `git show 86f92c5:docs/decisions/DR-06-addresses.md`, or the knowledge base's `archive/rr-c4-app-process/`) and their attack (its appendix B) were the options the operator chose between on #419. They are not repeated here. This record takes alternative b with two amendments, both from the operator's words "remove the .aspx":

1. Paths keep legacy's names and letter case with the extension removed, rather than new names (`/login`, not `/sign-in`).
2. The parameter keeps legacy's name `ReturnUrl`, read in any letter case as before, rather than becoming `returnUrl` only.

Two points of alternative b are kept as it wrote them:

- The redirect answers only GET and HEAD. Any other method on an old address gets the ordinary not-found page.
- Its `Location` is relative and is built from the path received, never from `Host` (A6).

One point is replaced: alternative b gave the redirect `Cache-Control: max-age=86400` to make a reversal cheap. Nothing is deployed, so this record uses a plain `301` with no cache header. If a deployment is ever planned, revisit it under "Revisit if".

The attack on DR-06-b said its address-bar difference fitted no allowed kind. The operator has now decided it, so it is listed as an `approved-change` on his instruction (D-26), as the new look is (D-25).

## Change log

- Created after the operator's answer to question #419 (2026-12-04), in the pull request that applies it.
- At handover (logged in `docs/design-changes.md`): appendix A says where the removed DR-06 can still be read.

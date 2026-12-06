# Decision records

One file per decision that would be costly to reverse, ranked in `docs/system-design.md`, section 3. Each record gives: the decision; a summary of at most ten lines; the briefing sections to read first; and, as appendices, the alternatives (each written by its own subagent without seeing the others), the attack on them, and any spike report.

An approved record's decision and summary are never edited. A change of decision is a new record that names the one it replaces. The appendix, file references and status line may be edited, with an entry in the record's change log and in `docs/design-changes.md`.

| Record | Title |
|---|---|
| [DR-01](DR-01-account-store.md) | Account store |
| [DR-02](DR-02-application-shape.md) | Application shape |
| [DR-03](DR-03-sign-in-session.md) | Sign-in session |
| [DR-04](DR-04-data-access.md) | Data access and migrations |
| [DR-05](DR-05-legacy-defects.md) | Legacy defects in the slice |
| DR-06 | Addresses and the return address (replaced by DR-13; removed at handover as superseded; the approved record is at `86f92c5` and in the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/docs/decisions/`) |
| [DR-07](DR-07-attempt-limits.md) | Limiting repeated attempts |
| [DR-08](DR-08-page-frame.md) | Page frame and links to features not built |
| [DR-09](DR-09-test-setup.md) | Setting up data for specs on the new application |
| [DR-10](DR-10-mail-and-health.md) | Mail connection and health check |
| [DR-11](DR-11-shared-rules.md) | Shared rules, no separate API |
| [DR-12](DR-12-page-look.md) | The look of the pages |
| [DR-13](DR-13-addresses-without-aspx.md) | Addresses without `.aspx` (replaces DR-06; not reviewed by the operator) |
| [DR-14](DR-14-staff-login-names.md) | An applicant account named like a staff login (replaces one line of DR-05's summary; not reviewed by the operator) |

DR-13 replaces DR-06 (the operator's answer to #419, "We should remove the .aspx"): DR-06 was kept as the approved record it was, with a status line saying it is replaced, until the handover removed it as superseded.

DR-14 replaces one line of DR-05's summary, "Not built: S-01.04.06 / B-01 (question #2)", after the operator's "yes" on #2; DR-05's decision and summary stay as approved, and its status line says so.

DR-12 replaces in part the three lines of DR-08's summary that speak of legacy's images, and every DR-08 appendix line that ports, copies or compares legacy's look (the operator's answer to #415); DR-08's decision and summary stay as approved, and its status line says so.

**Superseded and withdrawn versions.**

- DR-11, *A separate API* (`DR-11-separate-api.md`, from `ec7ec8d` until `7666964` renamed it; never approved). Withdrawn when the operator answered question #424, "shared rules are fine". The file was renamed to `DR-11-shared-rules.md` and its decision changed to alternative a. Its alternative b and the spike are kept in that record's appendices A and C. Its changes to the design are part 1 of `docs/design-changes.md`.

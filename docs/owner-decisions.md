# Owner decisions

True at: `5211f28` (written at `004a4b0`, item 11 completed at `c4ef012`, the owner's answers recorded at `5211f28`).

This list says what the owner should decide about the applicant-accounts slice: creating an account, signing in and signing out. It is ranked by what a wrong assumption costs and by how fast that cost grows. Each item gives the question in one sentence, what was built, and what the other answer would cost.

The ten items marked **worth your time** come first; the answers round, [#503](https://github.com/schraj/rr-c4-app/issues/503), links them. **The owner answered all ten on 2026-12-06** ([his comment](https://github.com/schraj/rr-c4-app/issues/503#issuecomment-7453490221)); each answer is under its item. Every other item keeps the assumption written here, as he said. Comment there or on the item's own issue. An item left unanswered stays open, and the application keeps the assumption written here.

The items come from:
- the open `question` and `operator-request` items;
- the requirement questions (`req:question`) that bear on the slice;
- the legacy bugs kept in the slice;
- the closing reviews' findings labelled `inherited` or `disputed`;
- the design-change items.

The two design-change items, [#476](https://github.com/schraj/rr-c4-app/issues/476) and [#477](https://github.com/schraj/rr-c4-app/issues/477), are already answered: the operator agreed with both assumptions, so D-28 and D-29 are `approved-change`. They are not repeated here.

## Worth your time

### 1. How should a security answer be compared when someone resets a password? (Q-36, [#414](https://github.com/schraj/rr-c4-app/issues/414)) — worth your time

**The owner's answer:** leave what you have (the hash of the answer trimmed and upper-cased). No change.

- **Built:** the answer is stored only as an argon2id hash of the answer trimmed and upper-cased (A1; `docs/system-design.md`, section 14). Password reset is not built.
- **Other answer:** another comparison only changes the normaliser, but only before the first real answer is stored. After that, a stored hash cannot be recomputed under a new rule. Every account created before the change would keep the old comparison, or would need its answer typed again.
- **Why now:** this is the only decision here whose cost grows with every account created.

### 2. Should `main` be protected, with the reviewer as a separate identity? ([#500](https://github.com/schraj/rr-c4-app/issues/500); findings [#481](https://github.com/schraj/rr-c4-app/issues/481), [#489](https://github.com/schraj/rr-c4-app/issues/489)) — worth your time

**The owner's answer:** accepted as it stands for this run. Neither will be set now; it is taken up in the process for the next run.

**Built:**
- The merge check (`scripts/merge-check.sh`) is run by hand before each merge.
- `gate-isolation` keeps a gate change apart from application code.
- The comparison fetches each exception's approval from GitHub and checks who wrote it and that it names the test (#501).
- `tests-ran` fails when a test was removed, skipped or did not run.

**Still open:**
- The reviewer posts as the same GitHub App as the builder.
- A pull request runs its own version of the gates.
- Nothing stops a merge that skips the merge check.

**Other answer:** if you agree, someone with admin rights sets the following, which the builder cannot set:
- branch protection on `main` with the jobs required and a person's review;
- CODEOWNERS on the gate paths;
- a second identity for the reviewer, with its login in the variable `REVIEWER_LOGINS`.

No code changes: the comparison already reads `REVIEWER_LOGINS`.

### 3. May the page say "not created" when the account was in fact created? (A25; DC-79; findings [#487](https://github.com/schraj/rr-c4-app/issues/487), [#497](https://github.com/schraj/rr-c4-app/issues/497)-23) — worth your time

**The owner's answer:** match legacy. The two later commits to A25 are accepted.

**Built:**
- Each creation runs under one 4-second deadline.
- At the deadline the visitor is told "Your account was not created", without waiting to learn whether a commit already sent went through. Legacy's provider behaves the same way.

**Approval status:**
- You approved A25 as it read at `f7b0398`.
- Two later commits refined it, and you have not reviewed them: `8ced938` (how a refusal by a database that is up is answered) and `0ad6dd2` (the order of hashing and the deadline).
- The reviewer and Astra class the change from the first approved text as `weaker`. `docs/design-changes.md`, DC-79, gives both reasons.

**Other answer:** waiting for the commit's outcome before answering would make some answers late during a database outage. The deadline exists to bound those answers.

### 4. Should the new application still ask for a security question and answer at account creation? (Q-06, [#8](https://github.com/schraj/rr-c4-app/issues/8)) — worth your time

**The owner's answer:** keep them. Match legacy.

- **Built:** both fields stay, as on legacy (S-01.01.01, S-01.01.07). The answer is hashed (item 1).
- **Other answer:** two fields and a column go, and the specs for S-01.01.01 change. Answers already stored would then serve no purpose. The cheaper time to decide is before any real account exists.

### 5. Should an account marked inactive be refused at sign-in? (Q-01, [#3](https://github.com/schraj/rr-c4-app/issues/3); finding [#497](https://github.com/schraj/rr-c4-app/issues/497)-20) — worth your time

**The owner's answer:** match legacy. List refusing them as backlog. Listed as [#506](https://github.com/schraj/rr-c4-app/issues/506).

- **Built:** `is_active` is stored at creation and never read, so an inactive account signs in, as on legacy (A27, S-01.02.08).
- **Other answer:** one condition at sign-in and one test. The parity spec for S-01.02.08 would then become a listed difference.

### 6. What must be in place before the application is run for real users? (Finding [#488](https://github.com/schraj/rr-c4-app/issues/488), labelled `disputed`) — worth your time

**The owner's answer:** no decision for this slice. Backlog.

**Built:**
- Deployment was out of scope, and nothing is deployed.
- Sign-ins and sign-outs are recorded nowhere, as on legacy (QR-07; finding [#497](https://github.com/schraj/rr-c4-app/issues/497)-24). Only account creation writes an event.
- `/health` reports unhealthy when the mail relay cannot be reached, as the security and operation floor requires, although the slice sends no mail.
- The application runs behind a TLS proxy, set by `TRUSTED_PROXY_ADDRESSES` (#480, #502).

**Other answer:**
- a deployment path (hosting, secrets, the proxy);
- a sign-in log, with a decision on what it keeps and for how long. This is related to Q-35, [#37](https://github.com/schraj/rr-c4-app/issues/37);
- possibly a health check that ignores the mail relay until mail is sent. That would change a floor item.

### 7. Must an applicant's e-mail look like an e-mail address? (Q-02, [#4](https://github.com/schraj/rr-c4-app/issues/4); finding [#497](https://github.com/schraj/rr-c4-app/issues/497)-22) — worth your time

**The owner's answer:** match legacy. No format check.

**Built:**
- Any text is accepted, as on legacy (S-01.01.05).
- Applicant accounts can never hold staff roles, which fixes legacy bug B-01 (D-27, DR-14).
- Creation answers "already in use" for an existing address, as legacy does, so an address can be tested. Creation is limited to 20 attempts an hour per client (D-09).

**Other answer:** a format check at creation, which is a visible difference to list. Existing accounts with other names would need a decision of their own.

### 8. Must an administrator be able to end someone's sign-in? ([#490](https://github.com/schraj/rr-c4-app/issues/490), labelled `inherited`; finding [#496](https://github.com/schraj/rr-c4-app/issues/496)-11) — worth your time

**The owner's answer:** match legacy. Backlog.

- **Built:** the sign-in is a sealed cookie with no server record, as legacy's forms ticket is. Signing out clears that browser's copy only. A copied cookie works until it expires, which is 120 minutes after its last renewal (A8).
- **Other answer:** a server-side session store and a look-up on every request. This matters more once the application's own pages behind the sign-in are built.

### 9. Should Google Analytics (and, for staff, the UserVoice widget) come back? (Q-03, [#5](https://github.com/schraj/rr-c4-app/issues/5); difference D-15, a regression) — worth your time

**The owner's answer:** keep them out.

- **Built:** no third-party script, and the content security policy names no other host. Nothing on the page changes for an applicant, but no visit is reported to Google.
- **Recommendation:** keep them out, as `docs/differences.md` recommends.
- **Other answer:** allow their hosts in the content security policy and add the scripts.

### 10. Do you accept A26's refinements made after your approval? (DC-80; finding [#487](https://github.com/schraj/rr-c4-app/issues/487)) — worth your time

**The owner's answer:** accepted.

- **Built:** you approved A26, the field limits and their order, as it read at `f7b0398`. Two later commits changed its text, and neither changed code:
  - `03830e3` (found in work item 6) says what a form over the size limit gets: on the home and creation pages, legacy's "Session Expiration" page; on any other page, the error page with status 500. It also lists the tests that hold this.
  - `5f671ce` (stage 9) gives a test A26 already named its full title, adding the story id `[S-01.01.02]` in A26's check column.
- **Other answer:** restore the text you approved. The application would not change; only the statement's wording and its check column would.
- **Correction:** an earlier version of this item said that `5f671ce` added database check constraints. That was wrong: the commit changes documents only. The reviewers' re-check found it ([#487](https://github.com/schraj/rr-c4-app/issues/487#issuecomment-7453863064)), and the owner's answer, accepted, stands.

## Further items

### 11. Legacy behaviours kept on purpose that a user can meet

Each is kept under the brief's defects rule, and the operator has named those from the closing reviews inherited ([#496](https://github.com/schraj/rr-c4-app/issues/496), [#497](https://github.com/schraj/rr-c4-app/issues/497)), because it neither loses, corrupts nor exposes data, nor blocks a task. Changing any one is a listed difference.
- Text that looks like markup gives a 500 error page, in any field, passwords included (A17; [#497](https://github.com/schraj/rr-c4-app/issues/497)-21).
- The password rule is weak and has no upper length (8 characters, one symbol).
- Passwords are trimmed (A26, A28), and a refused creation writes the typed security answer back into the form ([#497](https://github.com/schraj/rr-c4-app/issues/497)-25).
- The password help text and the symbol rule disagree for letters outside the Latin alphabet (B-11, [#48](https://github.com/schraj/rr-c4-app/issues/48)).
- HTML entities in a signed-in name are shown decoded in the header, as legacy shows them; never as markup (A4; B-16, [#53](https://github.com/schraj/rr-c4-app/issues/53)).
- A database outage reads as a wrong password, or as "not created" (A25; [#496](https://github.com/schraj/rr-c4-app/issues/496)-17).
- The anti-bot control on account creation is never checked (B-09, [#46](https://github.com/schraj/rr-c4-app/issues/46)). The creation limit (D-09) stands in for it.
- Legacy's texts are kept ([#497](https://github.com/schraj/rr-c4-app/issues/497)-17, inherited on the operator's instruction): the error page gives legacy's support address, and the header and footer name the university and its dean's office.

### 12. Two regressions, recommended for acceptance (D-20, D-22)

- **D-20:** a signed-in visitor keeps the page frame while the database is down, where legacy shows an error.
- **D-22:** a name padded past 2,000 bytes with multi-byte white space is refused, where legacy's ceiling is about 950 characters.

`docs/differences.md` gives the reasons for each.

### 13. Resource bounds before any public deployment ([#485](https://github.com/schraj/rr-c4-app/issues/485), [#486](https://github.com/schraj/rr-c4-app/issues/486), [#491](https://github.com/schraj/rr-c4-app/issues/491), labelled `backlog`)

Three gaps found by the closing reviews:
- form posts may buffer up to 11 MB several times, with no cap on concurrent posts;
- the password-hash queue has no bound and no timeout;
- maximum-size posts can stall the single process.

Fixing them means limits on body size and concurrency, and a bounded hash queue. Those are design decisions for a deployment, together with the one-process assumption ([#417](https://github.com/schraj/rr-c4-app/issues/417)).

### 14. Design changes that stand `weaker`

`docs/design-changes.md` has 28 entries whose standing class is `weaker`, each with what was done. Only DC-79 and DC-80 (items 3 and 10) rest on text you have not reviewed. Among the others:
- A23's lint covers production code only, where the approved text covered all code ([#497](https://github.com/schraj/rr-c4-app/issues/497)-13). That one test file opens a connection is audited, not enforced.

### 15. The CI path after a spec change ([#475](https://github.com/schraj/rr-c4-app/issues/475))

A push to `main` that changes a spec now runs the whole legacy suite (#498). The item stays open until such a push is seen to run it.

### 16. Not built, the owner's own items

- **Upstream #7, the change-password link** (Q-04, [#6](https://github.com/schraj/rr-c4-app/issues/6)): where it goes, and whether changing a password requires being signed in.
- **Upstream #11, upload of a bad PDF.** It arises where staff upload a reference letter (`Authorized/UploadFiles`, through `FileBLL.SavePDFWithWatermark`), where a corrupt PDF also loses the existing letter. It arises in the referee's own upload as well, where it leaves an orphan file row.

Both are backlog with what building them involves. They belong with password change and referee upload, which this slice does not build.

### 17. Questions for later parts

These bear on the slice only at its edges and need no answer to keep it:
- Q-14, [#16](https://github.com/schraj/rr-c4-app/issues/16): staff opening applicant pages;
- Q-34, [#36](https://github.com/schraj/rr-c4-app/issues/36): the mail sender, since no mail is sent yet;
- Q-35, [#37](https://github.com/schraj/rr-c4-app/issues/37): a mail log.

The other requirement questions (Q-05, Q-07 to Q-33) concern features outside the slice; `docs/requirements.html` lists them.

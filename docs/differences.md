# Differences from legacy

True at: the design pull request (planned differences). This file is updated in the same pull request as any change that adds, removes or changes a difference.

Every difference between the new application and legacy, within the slice, is listed here **once**, with its item and its kind. There are four kinds:

- **`approved-change`**: the owner's items and the security and operation floor.
- **`legacy-bug`**: a fix under the defects rule. It has a spec on the legacy side that passes on legacy and pins what legacy does, beside the spec for the new behaviour.
- **`unobservable-fix`**: a fix under the defects rule where legacy cannot show the defect from its pages. It must be established from the legacy code by file and line, and agreed by a reviewer who did not write the fix before it is merged.
- **`one-side-only`**: behaviour that only one application can run in a test.

Anything else is a **regression**. Each regression is listed with a recommendation.

The tests excused from the comparison are listed, one test per entry by full title, in `e2e/parity-exceptions.yaml`. The reviewer approves each entry, not its author. Spec titles are fixed when the specs are written (stage 7); until then they are named by story.

Features that are not built (section 13 of `docs/system-design.md`) are not differences: their stories are not run.

| No. | Difference | Item | Kind | Evidence | Tests |
|---|---|---|---|---|---|
| D-01 | **A 51–128-character e-mail.** Legacy stores the first 50 characters, so the account cannot be used with the address typed. The new application stores the whole address (up to 128), and it works. | B-02 ([#39](https://github.com/schraj/rr-c4-app/issues/39)) | `legacy-bug` | OBS-01; `CreateScheema.sql:155,1111` | legacy pin and new spec under S-01.01.09 |
| D-02 | **Sign-in by a 50-character prefix.** On legacy, a sign-in name longer than 50 characters is cut to 50 before the look-up, so the first 50 characters plus anything signs in. On the new application, only the exact (trimmed) address signs in. | B-02 | `legacy-bug` (same fix as D-01) | OBS-09; `CreateScheema.sql:355,369` | legacy pin and new spec under S-01.01.10 |
| D-03 | **Duplicate check by the first 50 characters.** Legacy refuses a second long address that shares its first 50 characters with an existing one ("already in use"). The new application accepts it as a different address. | B-02 | `legacy-bug` (same fix as D-01) | OBS-09; `CreateScheema.sql:1128` | legacy pin and new spec under S-01.01.10 |
| D-04 | **An e-mail with surrounding spaces at creation.** Legacy stores it trimmed but looks it up untrimmed: an error page, and an account without a profile. The new application trims it for storage and look-up, and signs the user in. The header still shows the name as typed. | B-03 | `legacy-bug` | OBS-01; `RecruitmentWeb/Login/CreateUser.aspx.cs:33,46-47` (the untrimmed `Email.Text` is used for the profile look-up and the sign-in) | legacy pin and new spec under S-01.01.05 |
| D-05 | **Detailed error pages.** Legacy shows every visitor the framework's error detail, with a stack trace (for example, for markup-like text in the sign-in name). The new application shows its error page without internals. The literal text of a framework error page is not expected to match. | B-06 | `legacy-bug` | OBS-08; `Web.config:90` | legacy pin and new spec under S-01.07.03 |
| D-06 | **Creation is one transaction.** Legacy writes the account and the profile in separate units of work, so a failure between them leaves an account without a profile. | B-05 | `unobservable-fix` | `RecruitmentWeb/Login/CreateUser.aspx.cs:33` against `:80-85` | integration `[A2] [QR-10] …`. The reviewer's agreement is recorded on the work item. |
| D-07 | **Security answers are hashed.** Legacy stores them in clear text. | B-18 | `unobservable-fix` | `CreateScheema.sql:160`; `usp_ResetPassword` (`:1066-1083`) | integration `[A1] [QR-08] …`. The reviewer's agreement is recorded on the work item. |
| D-08 | **Repeated failed sign-ins are refused for a while** (10 per account in 15 minutes, 100 per client), with "Too many attempts. Please try again later." Legacy has no limit. | QR-12 (floor), B-04 | `approved-change` | OBS-02 | legacy pin `[S-01.02.05] …` (no limit; excepted on new); new `[S-01.02.05] [QR-12] … @new-only` |
| D-09 | **Repeated account creations from one client are refused for a while** (20 an hour). | QR-13 (floor) | `approved-change` | `CreateUser.aspx:6` (NoBot never checked) | integration `[A9] [QR-13] …` |
| D-10 | **Security headers** (CSP, no framing, no sniffing). These are not visible on the page. Legacy sends none. | QR-18 (floor) | `approved-change` | OBS-01 (response headers) | `[A10] [QR-18] …` |
| D-11 | **A health endpoint** `/health`. Legacy has none. | QR-11 (floor) | `approved-change` | — | `[A15] [QR-11] …` |
| D-12 | **Test-only routes**, off by default. | QR-15 (floor) | `approved-change` | — | `[A12] [QR-15] …` |
| D-13 | **Session expiry after 60–120 idle minutes.** Too long to wait for in a parity test. | QR-01, QR-02 | `one-side-only` | `Web.config:93` | integration `[A8] [QR-01] …`, `[A8] [QR-02] …` (new only) |
| D-14 | **Database unreachable.** The VM's database cannot be stopped from here. | QR-10 | `one-side-only` | `CAESDOMembershipProvider.cs:375-381,880-886` | integration `[A25] [QR-10] …` (new only) |
| D-15 | **Third-party scripts.** Legacy loads Google Analytics, Google's loader and the UserVoice feedback widget (`MasterPage.master:24,258,271`). The new application loads none of them. A visitor no longer sees the feedback tab, and no visit is reported to Google. | Q-03 ([#5](https://github.com/schraj/rr-c4-app/issues/5)) | **regression** | `MasterPage.master` | none (the hosts are blocked in every test). **Recommendation:** keep them out. They send visitor data to third parties and the CSP floor forbids unlisted hosts. If the owner wants them back, allow their hosts in the CSP and add the scripts. |

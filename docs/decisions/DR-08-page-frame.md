# DR-08: Page frame and links to features not built

Status: approved by the operator (his review of 2026-12-04 on commit `86f92c5`, pull request #423). Replaced in part by DR-12, which the operator approved at `f7b0398`: the three lines of its summary that speak of legacy's images, and every appendix line that ports, copies or compares legacy's look (appendix A's "Assets" line and its port of `fracstyle.css`'s frame rules, appendix C's hand-ported menu CSS, and the spike's comparison of layout with legacy), no longer hold, because the operator answered #415 that legacy's logos and images are not reused (the home images are text buttons). Where the two differ, DR-12 and `docs/system-design.md` govern; the change is listed in `docs/system-design.md`, section 3.

## Decision

Every page uses legacy's frame with every link present. Links to features not built lead to one "Not available in this version" page (404), and applicant pages (`/Applicant/…`) ask for sign-in first.

## Summary

- **Chosen:** legacy's frame with one "not available" page. It is the only option that keeps every frame criterion testable on both applications. It also makes S-01.02.06 and S-01.03.01 testable: "In Progress Applications" leads to sign-in with a return address, and after sign-out applicant pages ask for sign-in again.
- **Cost:**
  - Six links, three images and the guarded route exist only to show what is not built. The criteria that open an unbuilt page are reported as not preserved (design section 2).
  - Legacy's postback links and images do nothing without script, and the new ones do the same, through one `ScriptLink` component.
  - The not-available page has its own title, so no spec can mistake it for the real page; one site map lists every path and its title.
  - Legacy's logos and images are copied. Whether the university's marks may be reused is a question for the owner (see "Assumptions").
- **Rejected:**
  - Only the slice's links. This drops menu items legacy shows, which is a regression, and the guarded route would be needed anyway.
  - Links to legacy for unbuilt parts. The applicant's new account does not exist there, so the user would be stranded.
- **Revisit if:** the operator rules that links to unbuilt features belong to those features.

## Read first in the briefing

Walkthrough 1, steps 1, 7 and 10 (home page, header, the applicant area); section 1.1 (roles).

---

## Appendix A: the alternatives

Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md` (for DR-11, added after the operator's first review, `records/DSN-02-dr11-subagent-inputs.md`); `parity-contract.md` is the parity skill's contract (archived at handover in the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/.claude/skills/parity-e2e/references/`).

### DR-08-a: As legacy — the same header, menu, home page and footer; not-built links lead to a "not available here" page

#### The alternative

Every page of the new application uses one frame that reproduces legacy's `MasterPage.master`: logos, breadcrumb, the "Welcome:" hover menu (visitor and applicant variants), and the footer; the home page shows legacy's three image links. Every link legacy shows is present at its legacy destination; where that destination is a feature not built, a single "not available here" page answers it, inside the frame.

#### What would be built

- **`web/src/frame/`**: one React 19 `Frame` component (header, `Breadcrumb`, `WelcomeMenu`, `Footer`), used by every page except the error page (S-01.07.01 has no menu or breadcrumb). Rendered however DR-02 decides; it needs no client script.
- **Menu**: legacy's markup (`ul.dropdownmenu > li.news > a#welcome` + `ul`) and the frame rules of `fracstyle.css` (`:409-430`) ported to one stylesheet. The menu opens on CSS `:hover`, as legacy; no jQuery. "Sign In (Existing Users)" and "Create Account (New Applicants)" are plain links to the sign-in and create-account pages (legacy's `LinkButton` posts back and redirects to the same places, `MasterPage.master.cs:146-156`); "Logout" is a `<form method="post">` button styled as a link (legacy's is also a postback).
- **Assets**: legacy's `logo.gif`, `logo_ucdavis.gif`, `downarrow.gif`, `ddmenusubnews.gif`, `def_viewpositions.jpg`, `def_smadmin.jpg`, `def_smcomm.jpg` copied (MIT-licensed repository).
- **Breadcrumb**: a static map `path → title` taken from `Web.sitemap` for the pages that exist (Home, Login, Create User, and the placeholder pages), separator " > ", "Home" linked.
- **Footer**: "CAESDO Recruitments Version: 2.<year>.<month>.<day>" from a build date injected at build time (`BUILD_DATE`, no leading zeros, as legacy's `GetAssemblyVersion`); "Questions or Comments?" `mailto:` built from configuration (`CONTACT_MAILTO`, `APP_NAME`) with legacy's subject `[Recruitment] <version> <your question or comment>`; the "Developed By …" line.
- **`server/src/notBuilt.ts`**: one explicit list of not-built destinations (not a catch-all, so unknown paths stay a true 404): `/viewPositions.aspx`, `/Authorized/*`, `/Review/*`, `/Login/ResetPassword.aspx`, the staff sign-on link of the sign-in page, and `/Applicant/*`. `/Applicant/*` first requires sign-in (redirect to sign-in with the return address, as `Applicant/Web.config:15-18`), then shows the placeholder. The placeholder answers HTTP 404 with the frame, the legacy breadcrumb title for that path, "This part of Recruitments is not available in this application." and a link home. Paths follow DR-06; if DR-06 chooses new paths, the list holds the new equivalents.
- **Analytics** (S-01.04.05): not loaded, on the assumption that Q-03 is answered "drop both".

#### How it meets the requirements

- **S-01.04.01**: the menu items, labels and the sign-in/create destinations match; "In Progress Applications" goes to sign-in with that page as return address, exactly as legacy. **Not met:** "Admin Functions leads to the campus sign-on" — staff sign-on is not built; the placeholder answers instead. I recommend moving that criterion to the staff sign-in feature at story review, so the story can be preserved.
- **S-01.04.02**: "Welcome: " + name as typed; menu "Logout", "View Positions", "In Progress Applications".
- **S-01.04.03**: the three image links; "View Positions" resolves to the placeholder (feature not built); "Admin Functions" and "Committee Review" likewise **not met** for the CAS criterion, same recommendation.
- **S-01.04.04**: breadcrumb and footer reproduced; the version value differs only by build date.
- **S-01.04.05**: **not met** by design pending Q-03.
- **S-01.04.06**: not built (no staff directory); depends on Q-02 / B-01.
- **S-01.02.06**: the strongest gain. Because `/Applicant/*` exists and requires sign-in, the return-address story — including "lands on that page after signing in" and off-site refusal — runs as the same spec on both applications.
- **S-01.02.07**: the "Kerberos ID" line and link are shown under legacy's rule; the link leads to the placeholder.
- **S-01.03.01**: Logout → home → "Welcome: View Login Options"; "applicant pages ask for sign-in again" is testable on both through `/Applicant/*`.
- **S-01.01.06, S-01.02.02**: "goes to home" lands on a home page equal to legacy's.
- **QR-18**: the frame needs no inline script and no outside host, so the CSP can be `default-src 'self'` with no exceptions. **QR-16**: all frame links relative; the mailto comes from configuration. **QR-20**: forms unaffected; the menu is mouse-hover only, as legacy (not a QR).

#### Differences from legacy a user could observe

1. Links to features not built show the placeholder instead of the feature or CAS — recorded under "not built", by feature, not as slice differences.
2. No Google Analytics/jQuery loader: no visible effect on the slice's pages; listed as a regression with the recommendation to drop, until Q-03 is answered.
3. Security headers (QR-18): `approved-change`.
4. Staff-name header (S-01.04.06) not shown: tied to B-01/Q-02.

#### Cost

- **Build**: about a day — one component, ~100 lines of ported CSS, a route list of about six entries, a build-date constant.
- **Run**: nothing.
- **Test**: 5–7 parity specs (visitor menu, applicant menu, home links, breadcrumb, footer, applicant-area redirect), each on both targets; a few extra legacy minutes per full run. One integration test that every `notBuilt` path answers the placeholder and an unknown path a plain 404.
- **Reverse**: low. Each later feature replaces its placeholder entry. Switching to DR-08-c is one redirect per entry; to DR-08-b, deleting links (then S-01.04.01/03 become differences).

#### Risks and unknowns

- A spec that checks only the URL after a click would pass on the placeholder; specs must assert destination content only for built features (lint can't catch this — reviewer check).
- Hover-only menu is unusable by keyboard, as in legacy; adding `:focus-within` would be a difference.
- Use of the university's logos in a rewrite is an owner question.
- **Spike (≤ 2 hours)**: port the frame CSS and markup, serve under a strict CSP, and compare hover behaviour and layout with legacy in Playwright at the same viewport. If the menu opens without script, as designed; if not, a small same-origin script is added (CSP still `'self'`).

### DR-08-b: Only what the slice needs

#### The alternative

The new application's page frame keeps legacy's header ("Welcome: View Login Options" / "Welcome: <name as typed>", opened as a hover/focus menu), breadcrumb and footer. The menu holds only the items the slice builds: "Sign In (Existing Users)" and "Create Account (New Applicants)" for a visitor, "Logout" for a signed-in applicant. Nothing links to a feature that is not built: no "View Positions", "In Progress Applications", "Admin Functions" or "Committee Review", and the home page has no image links.

#### What would be built

- One React component `PageFrame` (React 19.x) in `web/src/frame/`, used by every page except the error page (legacy's error page has no menu or breadcrumb, S-01.07.01). It renders: the two logo images; a breadcrumb "Home > <page title>" from a fixed title per route (no site-map file); the welcome menu; the footer.
- Welcome menu: a `<ul>` opened by CSS `:hover` and `:focus-within`, so it works with a mouse as in legacy and also from the keyboard (QR-20). Items: visitor, two links (to sign-in without a return address, to create-account); signed-in, one "Logout" button that POSTs to the sign-out endpoint and goes to the home page.
- The name in the header is written as React text (encoded), from the session's signed-in name.
- Footer: "CAESDO Recruitments Version: 2.<yyyy>.<m>.<d>" from the build date injected at build time (Vite `define`), the "Questions or Comments?" `mailto:` link to a configured contact address with legacy's subject, and the developer line. The mail link starts no feature, so it stays.
- Home page (`/` or legacy's path, per DR-06): the frame with an empty body.
- No "not available" page, no configured legacy base address, no route stubs.
- Parity driver: `openMenu()`, `menuItems()`, `clickMenuItem(name)`, `welcomeText()`, `footerText()`; the same calls on both targets.

#### How it meets the requirements

- **S-01.01.\*, S-01.02.\*, S-01.03.01.** Everything these stories need from the frame is here. Specs reach sign-in, create-account and "Logout" through the menu on both applications (S-01.01.06 and S-01.02.08 check the "Welcome: <as typed>" header; S-01.03.01 checks "Welcome: View Login Options" after sign-out). QR-01..QR-03 rely on the header to show whether a browser is signed in.
- **S-01.04.01: partly met.** The heading text and the sign-in and create-account items match, and AC 2 is met. AC 1 (five items) fails, and so does AC 3 ("In Progress Applications" goes to sign-in with a return address, "Admin Functions" goes to CAS).
- **S-01.04.02: partly met.** AC 1 is met. AC 2 fails, because "View Positions" and "In Progress Applications" are missing.
- **S-01.04.03: not met.** None of the three image links is shown. AC 3 (no sign-in link on the home page) holds.
- **S-01.04.04: met.** Breadcrumb and footer are as legacy.
- **S-01.04.05:** no third-party scripts, on the assumption under Q-03. **S-01.04.06:** no staff lookup, so no staff name or staff menu (B-01, Q-02).
- **S-01.07.01:** the error page has no frame, as in legacy.
- **QR-18:** with no outside links or scripts, the content security policy can be the strictest `default-src 'self'`. **QR-16:** every menu link is relative. **QR-20:** the menu opens on keyboard focus.
- **S-01.02.06** (applicant pages need sign-in): this alternative leaves no menu route into `/Applicant/`, so the return-address rule can only be tested with a typed URL. Where that URL lands after sign-in belongs to DR-06, not here.

#### Differences from legacy a user could observe

1. Visitor menu: three items fewer.
2. Applicant menu: two items fewer.
3. Home page: three image links missing.
4. The menu also opens on keyboard focus, and the name in the header is encoded (B-16, low severity).

None of 1 to 3 is an allowed kind. They are not the owner's items or floor items, so not `approved-change`; they are not defect fixes; and both applications can run the tests, so not `one-side-only`. Under the brief they are **regressions**, each listed in `docs/differences.md` with a recommendation. The recommendation would be to accept them until the linked features are built.

The honest way to avoid listing them as regressions is to move these acceptance criteria during story review. Each link would become a criterion of the feature it opens ("View Positions" to the public position pages, "In Progress Applications" to the application, "Admin Functions" and "Committee Review" to the staff and committee parts), and those features are recorded as not built. That move changes the requirements, so it needs a `question` item, ideally `answer-soon`, because the parity specs for F-01.04 are written against it. Item 4: opening on focus is an addition, and encoding B-16 is a defect fix that would need its own `legacy-bug` pin; otherwise both are regressions.

#### Cost

- **Build:** the lowest of the three. One component, about 150 lines, with no stub pages and no configuration.
- **Run:** nothing extra.
- **Test:** the frame specs are short. But the parity comparison will report the missing items as regressions, or, if their criteria are moved, as stories with untested criteria. Either way S-01.04.01, .02 and .03 are **not "preserved"** in `docs/parity-final.md` unless the operator accepts an exception. CI cost does not change.
- **Reverse later:** cheap and additive. Each feature, when it is built, adds its menu item and home-page link in `PageFrame` and the spec that checks it. No data or URL commitments are made. The one lasting cost is that the spec titles and exceptions for the missing items must be added again later.

#### Risks and unknowns

- **The main risk is governance, not code.** The first priority is that within the slice an applicant can do what they can in legacy, and the operator may count the frame inside the slice (F-01.04 is in scope). If so, this alternative is a set of unapproved regressions. Whether moving the criteria to their features is acceptable is a question for the operator, not something a spike can settle.
- **A walkthrough or user guide on the new application** cannot follow the legacy path "Menu, View Positions…". The user-guide draft (stage 14.3) will mark those steps "different".
- **Hover-menu fidelity:** specs on legacy must hover to open the menu, and the new menu must open the same way. A spike of about one hour (a Playwright `hover()` then `getByRole('link')` against a CSS `:hover` and `:focus-within` menu, run on both targets) would settle that one driver function serves both. If it fails, the driver needs a per-target open step, which is still allowed because it is a user action.

### DR-08-c: Same frame as legacy; links to features not built point to the legacy application

#### The alternative

The new application renders legacy's page frame: logo header, breadcrumb, "Welcome: …" hover menu, the three-image home page and the version footer. Every item and link is kept. A link whose destination is part of the slice (sign-in, create account, logout, home) is a relative route in the new application. A link to a feature that is not built ("View Positions", "In Progress Applications", "Admin Functions", "Committee Review") is an absolute URL built from one configured setting, `LEGACY_BASE_URL`, plus legacy's path (for example `${LEGACY_BASE_URL}/viewPositions.aspx`). This is the "strangler" pattern: the user can still get to the old features.

#### What would be built

- **Frontend (React 19, React Router 7, Vite 7):** `web/src/frame/` holds `Layout.tsx`, `HeaderMenu.tsx`, `Breadcrumb.tsx`, `Footer.tsx`, `HomePage.tsx` and one `links.ts`. `links.ts` is the single table of menu destinations. Each entry is either `{kind:"route", path}` or `{kind:"legacy", path}`. A `legacy` entry is resolved against `LEGACY_BASE_URL`, which the backend serves in `GET /api/config`. The value is not baked into the bundle, so one build serves any environment.
- Breadcrumb titles come from a small static site map, `web/src/frame/siteMap.ts`, that mirrors `Web.sitemap` for the built pages ("Home", "Login", "Create Account").
- **Images:** the legacy logo and home-page images (`logo.gif`, `logo_ucdavis.gif`, `downarrow.gif`, `def_*.jpg`) are copied into `web/public/images/`. The legacy repository is MIT-licensed.
- **CSS:** a hand-ported copy of the legacy menu CSS gives the hover menu. jQuery and Google's loader are not used.
- **Backend (Node 22 LTS, Express 5 or Fastify 5, whichever the stack decision picks):** a config module validated with zod 3/4. `LEGACY_BASE_URL` must be an absolute `https?://` URL. If it is unset, the legacy links are shown as plain text with no `href`, so a broken link is never built.
- The footer version is `2.<year>.<month>.<day>` of the build, stamped by Vite `define` at build time. The "Questions or Comments?" mailto address is built from the `APP_MAIL_TO` and `APP_NAME` settings.
- **Error page:** `ErrorPage.tsx` has no menu and no breadcrumb, and its "Go to the Homepage" link is relative.
- No database table is needed.

#### How it meets the requirements

- **S-01.04.01 (visitor menu):** all five items are present with legacy's text. "Sign In (Existing Users)" goes to `/login` with no return address, and "Create Account (New Applicants)" goes to create account. Both are met. "In Progress Applications" leads to legacy's `/Applicant/ViewApplicationsInProgress.aspx`, which redirects to **legacy's** sign-in with that return address. On the page the user reaches, that matches the criterion. But it is the other application's sign-in, and an account created in the new application does not exist there. "Admin Functions" leads to legacy's `/Authorized/AdminIndex.aspx`, which sends the user to CAS exactly as legacy does.
- **S-01.04.02 (signed-in menu):** "Welcome: <name as typed>" and the items "Logout", "View Positions" and "In Progress Applications" are met. "Logout" is relative. The other two leave the new application, and **the new sign-in does not carry over** because the cookies and account stores are separate. The user arrives at legacy signed out.
- **S-01.04.03 (home page):** the same three image links are shown and no sign-in link appears. "View Positions" opens legacy's real position list, which fully meets "opens the public position list". "Admin Functions" and "Committee Review" lead to CAS through legacy, so the criterion is met.
- **S-01.04.04 (breadcrumb and footer):** met. The version string is the new build's date.
- **S-01.04.05 (third-party scripts):** not reproduced, because the CSP floor (QR-18) forbids it. That falls under Q-03.
- **S-01.04.06 (staff name in header):** the new application has no staff directory, so the frame shows the name as typed. That is a difference, decided outside this record.
- **S-01.07.01:** the error page is met.
- **QR-16:** met. Legacy links come only from configuration, never from `Host`. In-app links are relative.
- **QR-18:** met. The legacy URLs are plain navigations, which `default-src 'self'` does not restrict, so no CSP exception is needed.
- **QR-20:** unaffected.
- **QR-15/QR-17:** unaffected.

#### Differences from legacy a user could observe

1. A link to an unbuilt feature changes host or base. After following it, a user signed in to the new application is **signed out** on legacy. To continue, they need a legacy account, which their new account is not. **None of the allowed kinds fits this.** The feature is "not built", but the user-visible effect of the link is a regression to list with a recommendation: accept it as the cost of a partial rewrite, or have the owner approve it.
2. The footer version differs (build date). This is a regression that is trivially explained. Recommend accepting it.
3. Google Analytics and jQuery are not loaded. That is an `approved-change` under the floor (QR-18).
4. When `LEGACY_BASE_URL` is unset (as in CI), the unbuilt items are shown as text without a link. This applies only in a configuration that legacy never runs in, so it is `one-side-only` for the specs that follow those links.

#### Cost

- **Build:** small, about 1–1.5 days for the frame, the link table, the config check and the images.
- **Run:** one extra setting. Legacy must stay up as long as the new application is live.
- **Test:**
  - The parity suite blocks every host other than the target, so a spec can never *follow* a legacy link on the new target. Specs can only read the link's destination path. Driver `menuDestination(name)` returns the path the user would land on: legacy's relative path on legacy, the configured absolute URL's path on new. That is a reading, not a translation, but the reviewer must agree.
  - The new-target CI sets `LEGACY_BASE_URL=https://legacy.invalid`.
  - Following the links end-to-end can never be tested anywhere.
- **Reverse later:** cheap per feature. When a feature is built, its entry in `links.ts` changes from `legacy` to `route`. That is one line plus a spec moved out of `pending/`. Dropping the whole approach costs only the link table.

#### Risks and unknowns

- **Split identity is the serious weakness.** An applicant who creates an account in the new application and clicks "View Positions" or "In Progress Applications" lands in an application where that account does not exist. They cannot apply without creating a second account. That arguably "blocks the user from finishing a task" more visibly than a dead link would, and it invites the owner to ask for a shared account store or single sign-on. Data migration is out of scope.
- Nothing is deployed, so the "live legacy" target is hypothetical. In every environment of this run the links point at the shared VM or at `legacy.invalid`.
- **Spike (½ day, optional):** does a driver that reads only the pathname of a link pass the "drivers never translate" review?
  - If yes, the frame specs run on both applications.
  - If no, the link-following criteria become `one-side-only` on legacy, and this alternative loses most of its parity advantage over linking to a "not built" page.

## Appendix B: the attack

Written by a separate subagent that wrote none of the alternatives, testing each against the named requirements. Story criteria are cited as they stood before record REV-02 moved the criteria that need the campus sign-on to S-09.01.01; for example, S-01.02.07 criterion 2 (and S-01.04.01 crit. 3 and S-01.04.03 crit. 2, their CAS parts) are now criteria of S-09.01.01.

### Attack on DR-08: page frame and links to features not built

Sources: the alternatives, E-01 requirements, QR-15..20, and legacy `MasterPage.master(.cs)`, `Default.aspx`, `login.aspx.cs`, `Review/Index.aspx.cs`, `fracstyle.css`.

#### Facts that affect all three

- **The menu is pure CSS.** It opens on `.dropdownmenu ul li:hover ul` (`fracstyle.css:454`), with no jQuery. A cites `:409-430`, but the rules actually run to about line 490.
- **"Sign In", "Create Account" and "Logout" are `LinkButton` postbacks.** Their `href` is `javascript:__doPostBack(...)` (`MasterPage.master:130-133,200`). They redirect to `~/login.aspx`, `~/Login/CreateUser.aspx` and `DefaultUrl` (`MasterPage.master.cs:138-156`, `Web.config:93`). A's claim is confirmed. A driver must *click* these items; it cannot read a destination from `href`. This breaks C's driver (below).
- **The home page image links are `ImageButton`s with `PostBackUrl`** (`Default.aspx:7,10,13`), that is, script-driven POSTs, not links. The user lands on the same page either way, so no difference entry is needed. But "exactly as legacy" overstates it.
- **"Admin Functions" and "Committee Review" reach CAS through `login.aspx`:**
  - The unauthenticated user is sent to `login.aspx?ReturnUrl=…`. For Committee Review this happens through `Review/Index.aspx.cs:20-22`.
  - `login.aspx.cs:39-42` then calls `DistAuthLogin()` → `CASLogin()`, because `GetUseKerberos()` returns false (`:25-27`).
  - Per the run brief, that CAS is the organization's real sign-on, which the parity fixture blocks and fails on.
  - So **S-01.04.01 AC3 (second half), S-01.04.03 AC2 (CAS part) and S-01.02.07 AC2 cannot be observed on legacy by any spec.** Every alternative needs a story-review move or an exception for them.
- **B-16 (header name not encoded).** React escapes text by default. Reproducing legacy's raw `<%= LoggedInUserName %>` (`:161,192`) would need `dangerouslySetInnerHTML`. B lists the encoding as a difference; A and C are silent. The decision belongs to DR-05, but every alternative inherits it and should say so.
- **Logos.** The MIT licence covers the repository's copyright, not the university's marks. Only A raises the logos as an owner question.

#### DR-08-a: as legacy, with a "not available here" page

| Requirement | Verdict | Reason |
|---|---|---|
| S-01.04.01 AC1, AC2 | holds | Same items, labels and destinations. |
| S-01.04.01 AC3 | holds / at risk | "In Progress Applications" holds: the guarded `/Applicant/*` gives the same redirect with a return address. "Admin Functions" → CAS cannot be tested on either side, so moving that criterion is *required*, not just convenient. |
| S-01.04.02 | holds | B-16 is not addressed. |
| S-01.04.03 | AC1, AC3 hold; AC2 fails | AC2 fails because of the placeholder. That is an honest "not built". |
| S-01.04.04 | holds | The version value differs in every alternative. Specs assert the format `2.\d{4}.\d{1,2}.\d{1,2}`. |
| **S-01.02.06** | holds, **and only A makes it testable as written** | AC1 needs a real applicant-area path that demands sign-in. AC2 needs "lands on that page". |
| S-01.03.01 AC2 | holds | "Applicant pages ask for sign-in again" needs the same route. |
| S-01.02.07 | at risk | The Kerberos link goes to the placeholder on new and to a blocked CAS on legacy. It needs the same move. |
| S-01.07.01, QR-15, QR-16, QR-18 | hold | No script, no outside host, relative links, mailto from configuration. |
| Economy | minor risk | No story asks for the placeholder. Record it as a design statement. |
| Testing rules | at risk | The placeholder reuses **legacy's breadcrumb title** for the unbuilt page ("Home > View Positions > View Applications In Progress"). A spec that reads the URL and the breadcrumb would pass on new with the feature missing. A names the URL-only risk, not this stronger impersonation. |

**Couplings:**
- **DR-02.** Under a SPA, `/Applicant/*` must be guarded on both the server and the client router, unless the links are full page loads. "Rendered however DR-02 decides" hides this.
- **DR-03.** The POST logout form needs DR-03's CSRF stance.
- **DR-06.** With new paths, the `ReturnUrl` values differ between the two applications. The S-01.02.06 spec must check "landed on the in-progress page" through the driver, not by literal path.
- **Placeholder status.** The placeholder answers 404 where legacy's pages answer 200. No user sees this, but pin it in the integration test.

#### DR-08-b: only what the slice needs

| Requirement | Verdict | Reason |
|---|---|---|
| S-01.04.01 AC1, AC3; S-01.04.02 AC2; S-01.04.03 AC1–2 | fail | Admitted by B. |
| S-01.04.04 | holds | |
| **S-01.02.06** | **fails, not acknowledged** | AC1 requires that opening a page under the applicant area redirects to sign-in. With no route under `/Applicant/`, the new application answers 404. B defers this to DR-06, but DR-06 chooses paths, not whether a guarded route exists. B must build the guarded route anyway, which is half of A. |
| S-01.03.01 AC2 | fails | Same reason. |
| S-01.02.07 | contradiction | B's rule "nothing links to a feature not built" removes the Kerberos link from the **sign-in page**, which is in the slice. B is silent on this. |
| QR-20 | misread | QR-20 covers form inputs, not the menu. `:focus-within` is therefore an unrequested observable addition: a regression with no allowed kind, built for no story. |
| QR-16, QR-18 | hold | |
| Defects rule and kinds; first priority | fail | Three regressions with no allowed kind. B is candid about this. |

The "lowest cost" claim does not hold. The guarded applicant route, the regression entries, their specs or exceptions, and a story-review `question` item cost more than A's extra six route entries and three images.

#### DR-08-c: unbuilt links point to legacy

| Requirement | Verdict | Reason |
|---|---|---|
| S-01.04.01 AC1, AC2 | holds | |
| S-01.04.01 AC3 | fails | The link leads to **legacy's** sign-in, where the new account does not exist. |
| S-01.04.02 AC2 | at risk | The items are present, but following them signs the user out. |
| S-01.04.03 AC2 | claimed met, **cannot be shown** | The host block prevents any spec from following the link. C concedes this. |
| S-01.02.06, S-01.03.01 AC2 | **fail** | No `/Applicant/*` on new, the same gap as B. |
| QR-16 | holds | The base address comes from configuration. |
| QR-18 | holds | The claim is correct: CSP does not govern top-level navigation (`navigate-to` was dropped). |
| Floor: no unsafe default | at risk | Only `legacy.invalid` is safe. A real host as the default would ship live links. |
| Testing rules | **fails** | On new, `menuDestination(name)` strips the host from `href`. On legacy, three items have no path in `href` (postbacks), and the other two must be followed to see where they lead. Different observations per target, normalised to look equal, is the translation the rules forbid. |
| Defects rule | fails | The split identity is a *new* defect that blocks the user from finishing a task. No allowed kind fits it. |
| Economy | fails | `GET /api/config`, zod validation, two link kinds and a text fallback all serve a deployment the brief excludes. |

**Contradiction:** difference 4 says `LEGACY_BASE_URL` is *unset* in CI and calls the result `one-side-only`. The cost section sets it to `https://legacy.invalid`. Under the first reading, `one-side-only` is misused anyway: both applications can run the test; one simply renders differently.

**Coupling:** `/api/config` presumes DR-02b (SPA). It also creates a permanent operational dependency on legacy staying up.

#### Conclusion

**DR-08-a survives best.** It is the only alternative that:
- keeps every frame criterion testable on both targets;
- makes S-01.02.06 and S-01.03.01 AC2 (stories in the slice) testable as written, through the guarded `/Applicant/*` that B and C silently need;
- uses no difference kind outside the allowed list.

Its losses:
- **The CAS criteria** (S-01.04.01 AC3, S-01.04.03 AC2, S-01.02.07 AC2). These are untestable on legacy behind the host block, so every alternative must move them to the staff sign-in feature at story review.
- **"Opens the public position list"** (S-01.04.03 AC2), an honest not-built entry.

**Conditions for adopting A:**
1. Give the placeholder a title of its own, not legacy's breadcrumb title.
2. State the B-16 choice by reference to DR-05.
3. State how `/Applicant/*` is guarded under the DR-02 choice.
4. Use one site map for both the breadcrumb and the placeholder.

**What would change the ranking:**
- **B becomes acceptable** if the operator rules that F-01.04's links to unbuilt features belong to those features. Even then, B must add the guarded applicant route, which leaves it almost no cost advantage.
- **C is viable** only if an identity shared with legacy were in scope. It is not.

**Spike (≤ 2 h, for A or B).** With google.com and google-analytics blocked, run one driver, `openMenu()` (`hover()`) then `clickMenuItem(name)`, on legacy. Confirm that:
- the CSS menu opens;
- the `__doPostBack` items still work, even though the inline `$.tablesorter` script (`MasterPage.master:39`) throws without jQuery.

Then run the same driver on a static port of the menu. If legacy's postback items fail behind the host block, every frame spec must be rethought, whichever alternative is chosen.

## Change log

- Created with the design pull request.
- Revised in the same pull request after the design attack (`docs/design-attack.md`).
- Approved by the operator in his review of 2026-12-04 on `86f92c5`.
- After the approval (commit `ec7ec8d`, logged in `docs/design-changes.md`): appendix A's note on the subagents' inputs names record DSN-02.
- After the operator's answer to #415: the status line says DR-12 replaces the three lines of this record's summary that speak of legacy's images, and every appendix line that ports, copies or compares legacy's look, as listed in section 3 of `docs/system-design.md`.
- After the operator's approval of `f7b0398`: the status line says DR-12 is approved.
- At handover (logged in `docs/design-changes.md`): appendix A's note on the parity contract names where the process files were archived, in the knowledge base.

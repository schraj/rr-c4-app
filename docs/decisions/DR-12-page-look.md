# DR-12: The look of the pages

Status: approved by the operator (his approving review of 2026-12-04 on commit `f7b0398` (review 6198055470, pull request #423)). Created after his approving review of `33df10d`, which asked to fold his answer to #415 into the design (`docs/design-review-log.md`, round 4).

## Decision

Every page is styled by Simple.css's default theme and one behaviour-only stylesheet, with no images, and what legacy said by an image or a colour is said in text. This replaces the three lines of DR-08's summary that speak of legacy's images.

## Summary

- **Chosen** on the operator's answer to #415 (no legacy logos, images or look; one default styling approach on every page; legacy's wording, fields, steps and outcomes kept): alternative b, Simple.css 2.3.7 from the application's own origin, with the attack's repairs. Five rules of our own only show, hide and place (the "*" markers, the hover menu over the page), so the look is Simple.css's alone.
- **What a user sees:** legacy's words in a new look; what legacy said by an image is text. Two cues stay without words, as the operator accepted on #425: the menu's arrow and the red of the "*". The full list is D-25, one `approved-change` on his instruction.
- **Cost:** one pinned 9 KB file, five rules, an error handler that logs Express's errors and sends them through the root, and their tests (A34, A35). The approved CSP is unchanged (spike, appendix C).
- **Rejected:** a stylesheet of our own (a: a hand-written look that could drift back to legacy's); Mantine (c: inline styles break the CSP commitment A10, 317 KB of CSS); legacy's look, which his answer excludes.
- **Replaces in part** the three lines of DR-08's summary on legacy's images and every DR-08 appendix line that ports, copies or compares legacy's look. DR-08's frame stands.
- **Revisit if** Simple.css breaks with a browser, or the owner wants a look of the organization's own: changing it is one import.

## Read first in the briefing

Walkthrough 1, steps 1, 4 and 7–9, with their screenshots (legacy's look, which the new application does not copy); the glossary entry "Difference kinds".

---

## Appendix A: the alternatives

Each alternative was written by its own subagent, which saw the shared design context but none of the other alternatives. They are reproduced as written; where the decision above amends one, the decision governs. Where they cite `context.md` (the shared design context), `decisions.md` (the ranked list) or their brief, those are kept verbatim in the knowledge base `schraj/rr-c4-notes`, `records/DSN-01-design-subagent-inputs.md` (for DR-11, added after the operator's first review, `records/DSN-02-dr11-subagent-inputs.md`); for DR-12, added after his review of `33df10d`, its alternatives' and attack's inputs are in `records/DSN-03-dr12-subagent-inputs.md`. The alternatives and the attack call the look difference D-24; it is D-25 in `docs/differences.md`, because D-24 belonged to the withdrawn API proposal; `parity-contract.md` is the parity skill's contract (archived at handover in the knowledge base, `schraj/rr-c4-notes`, `archive/rr-c4-app-process/.claude/skills/parity-e2e/references/`).

### DR-12-a: One small stylesheet of the project's own

#### The alternative

Every page links one hand-written stylesheet, `web/public/site.css` (about 150 lines, system fonts, no images). Markup is plain semantic HTML; each meaningful legacy image or colour cue becomes text. The sheet also holds the rules that are behaviour: the hover menu and the "*" markers.

#### What would be built

- **`web/public/site.css`**, served by the existing `express.static` (`Cache-Control: no-cache`, ETag) and linked once from `root.tsx`'s `links` export. Five parts:
  - base: `font-family: system-ui, sans-serif`, one text colour, browser-default underlined links;
  - the frame: header, breadcrumb, menu, footer;
  - forms: label/field grid, `fieldset`/`legend` boxes;
  - messages: an `.error` class, bold, in one dark red;
  - behaviour: the hover submenu (`fracstyle.css:442-455`, as a rule, not a look) and `.req[data-shown]` visibility, SPK-03's `form-checks.css` merged in: one problem, one solution.
- **No new dependency.** The CSP (`style-src 'self'`, `img-src 'self'`) is unchanged.
- **Markup:**
  - The header carries the text "Recruitments" at the left and "UC Davis, College of Agricultural and Environmental Sciences" at the right (I-1, I-2).
  - The home page has three `<button>`s named "View Positions", "Admin Functions" and "Committee Review", followed by the text "View all available positions here." (I-4..I-6).
  - The error page shows the text "ERROR" before legacy's sentence (I-11).
  - The box titles "Log In" and "Create Account" become `legend`s (I-9).
  - The arrow, the background images and the hidden duplicate "Log In" (C-7) are dropped.
- **Checks:**
  - ESLint `react/forbid-dom-props` forbids `style` (SSR style attributes break `style-src 'self'`); `no-restricted-syntax` forbids `<img>`, `<svg>`, `input[type=image]`.
  - A `lint` script fails if `web/public` holds another `.css`, an image or a font.
- **`/favicon.ico`** answers 204, so the browser's automatic request never fails.

#### How it meets the requirements

- **S-01.04.01–04:** wording, items, destinations and hover behaviour unchanged. Legacy's home controls are `<input type="image">`, role button named by alt, so `getByRole('button', {name})` reads both without translation. The header is read by text content, which excludes the arrow's alt.
- **S-01.01.\*, S-01.02.\*:** the "*" with its `title` hint and every refusal sentence are already text (C-1..C-6). Nothing depends on colour.
- **S-01.03.01:** unaffected.
- **S-01.07.\*:** the error page links the same sheet, has no menu or breadcrumb, and shows "ERROR" as text.
- **QR-18 / A10:** no inline style, no outside host; A10's "no CSP violation" test covers the sheet.
- **QR-20:** labels and keyboard use are unaffected. Legacy's colour-only link cue (C-8) gives way to underlines.
- **Operator's test (#415):** new statement **A34**, below.
- **Not met:** nothing required. Contrast of the chosen colours is untested; no QR asks for it.

#### Differences from legacy a user could observe

There is one entry, **D-24, "The new look"**, of kind `approved-change`, made on the operator's instruction (#415). Its sub-items:

- no logos;
- text in place of the images;
- buttons in place of image buttons;
- no arrow, so the link's accessible name no longer ends in "down arrow";
- no red or green colour cues;
- underlined links;
- no hidden second "Log In".

#### Cost

- **Build:** about half a day for the sheet and the markup changes. The lint rules take about an hour.
- **Test:**
  - one `@new-only` e2e test (about 20 s), one integration test, lint fixtures; no legacy minutes.
- **Reverse:** the cheapest: replace one file and its class names. No data, URL or spec depends on the look.

#### Risks and unknowns

- **Economy (the main weakness).** It hand-writes what a classless framework does. Defence: the behaviour rules are hand-written under any option; the look adds about 90 lines and no dependency; a framework's opinions (`required`, `aria-invalid`, `nav`, full-width buttons) would interact with legacy's structure.
- **Quality of look:** hand-picked, with no design system behind it.
- **Favicon and automatic requests.** Unknown whether headless Chromium asks for `/favicon.ico`.
- **Spike (≤ 1 hour):** under the exact helmet CSP, visit every site-map, error and not-found page in Playwright Chromium; record `requestfailed`, responses ≥ 400 and `securitypolicyviolation`.
  - If clean: proceed.
  - If the favicon is requested: keep the 204 route.
  - If a React Router element emits a style attribute: fix it or record a narrow exception under A10.

#### Changes to the design

- **New record DR-12**, "The look". Its summary names DR-08's line "Legacy's logos and images are copied" as replaced. DR-08's decision and summary are untouched; its status line and change log note that DR-12 replaces it in part. DR-12 carries the status `not reviewed by the operator`.
- **§2** S-01.04.03 row: "the 'View Positions' button is present, by its name"; **§3** new row; **§4** adds `public/site.css`; **§6** "image buttons" → "buttons"; **§10** "frame" means structure and wording; **§14** #415 answered.
- **Commitments at a glance:** "Legacy's addresses, texts and frame structure; a new look of one stylesheet (DR-12)".
- **A21:** "the home images" becomes "the home buttons".
- **New statements:**
  - **A34 [C]:** every page, the error, not-available and not-found pages included, links `/site.css`. No other stylesheet, no image, no font and no `style` attribute exists. No stylesheet or image request fails.
    - Tests: e2e (new) `[A34] every page's stylesheet and image requests succeed @new-only` over every site-map, error, not-available and not-found page, with a negative control pointing the link at a missing file; integration `[A34] /site.css is served as text/css with the security headers`; lint `no-style-attr`, `no-images`, `one-stylesheet` with fixtures.
  - **A35:** no meaning is carried by colour or image alone. There is no mechanical check. It is audited at stage 9.2 against the inventory's list, and the parity specs already assert each message as text.
- **`docs/differences.md`:** add D-24.
- **`docs/design-changes.md`:** one entry for each section and statement above, naming the commit.

### DR-12-b: A maintained classless CSS framework with its default theme

#### The alternative

Every page uses **Simple.css** (npm `simpledotcss`, 2.3.7, MIT) unmodified, with its default theme. It styles plain semantic HTML and is served from the application's own origin through the Vite build. The application has no images. Where legacy used an image or a colour to say something, the page says it in text (inventory §5). Simple.css is preferred over Pico CSS 2.1.1 and Water.css because it contains no `url()` at all. Pico's classless build draws its checkbox tick, select chevron and validity icons as `data:image/svg+xml` backgrounds (`--pico-icon-checkbox` and others, checked in `pico.classless.css` v2.1.1). The approved CSP (`img-src 'self'`, A10) blocks those images, so the tick of a checked "Remember me" box would not show.

#### What would be built

- **Dependency:** `simpledotcss` pinned exactly at `2.3.7` in `web/package.json`. Updates arrive as ordinary update pull requests.
- **Wiring:** `web/app/root.tsx` imports `simpledotcss/simple.css?url` and returns it from `links()`. Vite then emits it as a hashed file under `/assets/`, and `express.static` serves it with `Content-Type: text/css`, so `nosniff` passes it. A side-effect `import "…css"` is not used: in development Vite injects that CSS as a `<style>` tag, which `style-src 'self'` refuses.
- **One behaviour stylesheet of our own,** `web/app/behaviour.css`, linked the same way. It replaces `form-checks.css` and holds only behaviour, never look:
  - legacy's "*" visibility rule (`.req` / `[data-shown]`, SPK-03);
  - the welcome menu's submenu, hidden until `:hover` or `:focus-within` (inventory C-10);
  - a reset of Simple.css's `header nav ul` pill styling for the nested submenu only.
  It is about 20 lines and sets no colour, font or image. The ESLint configuration lets no other `.css` file be imported.
- **Markup** (in `root.tsx` and the route modules):
  - `body > header` holds the plain text "Recruitments", the text "UC Davis, College of Agricultural and Environmental Sciences" (inventory I-1 and I-2), the breadcrumb and the `nav` with the welcome menu.
  - `body > main` holds the page.
  - `body > footer` holds legacy's footer texts.
  - Forms use `<label>`/`<input>` pairs, not layout tables, because Simple.css draws borders on tables.
  - The "Log In" and "Create Account" box titles become a `fieldset` `legend` or a heading.
  - The three home controls become submit buttons named "View Positions", "Admin Functions" and "Committee Review", the same role and name as legacy's `<input type="image">`. After "View Positions" comes the text "View all available positions here.".
  - The error page shows the text "ERROR".
- **No `<img>`, no `style` prop, no inline `<style>`.** ESLint enforces this: `react/forbid-dom-props` for `style`, and `no-restricted-syntax` for `JSXOpeningElement[name.name='img']`, `style` and `svg` in `web/app/`. Each rule has a fixture.
- **`public/`** keeps only `form-checks.js`, with no images and no favicon. A browser's automatic `/favicon.ico` request gets a 404, which the test below must ignore by name. The other choice is to serve an empty `favicon.ico`. I prefer the exclusion, because it adds no asset.

#### How it meets the requirements

- **S-01.01.\*, S-01.02.\*, S-01.03.01:** wording, fields, steps and outcomes do not change. Simple.css only adds presentation to the same elements. The `.req` rule keeps the "*" and its `title` hint (S-01.01.01, S-01.02.01). Simple.css draws the checkbox and its tick with CSS (`::after` with a border), so "Remember me next time." (S-01.02.03) works under the strict CSP.
- **S-01.04.01 to S-01.04.04:** the menu texts, the hover-to-open behaviour, the breadcrumb (current page as text after " > ") and the footer stay. **S-01.04.03 criterion 1** says "image links". The new controls are buttons with the same accessible names, so one `getByRole('button', {name})` serves both applications. The criterion's word "image" no longer holds on the new application, and that falls under the look difference below.
- **S-01.07.01:** the error page uses the same stylesheet, with no menu or breadcrumb.
- **QR-18 / A10:** the CSP is unchanged. Simple.css has no `url()`, no `@import` and no web fonts, so `default-src`, `style-src` and `img-src` stay `'self'` with no `data:`. This is the main advantage over Pico and over a component library that injects CSS at run time.
- **QR-20:** labels stay tied to their fields. Simple.css shows focus outlines and underlines links, so links no longer depend on colour alone, as they do in legacy (C-8). Keyboard use does not change.
- **The operator's test** (#415): parity spec `[A34] no stylesheet or image request fails`, run on both targets. A fixture records every request of type `stylesheet`, `image` or `font` to the target's own origin and fails on a `requestfailed` event or a status of 400 or above. `/favicon.ico` is excluded by name. A second check, run on the new application only, reads `getComputedStyle(document.body).fontFamily` to prove the framework was applied: `[A34] the framework stylesheet is applied @new-only`. The existing `[A10] pages load with no CSP violation` catches any blocked `data:` image.

#### Differences from legacy a user could observe

1. **The look:** layout, colours, fonts, underlined links, no logos, no menu arrow, and the button style of the three home controls. This is one `approved-change` entry (on the operator's instruction, #415).
2. Simple.css follows the system's dark-mode setting, and legacy does not. This is part of entry 1. Playwright's default `colorScheme: 'light'` keeps screenshots stable.
3. Text no longer depends on colour: the password rule is not green, and the error messages are not red (inventory C-3 to C-6). This is part of entry 1.
4. Legacy's header link has an accessible name ending in "down arrow". Its hidden duplicate "Log In" title and the empty red cell shown for a password of one space are not reproduced. These are part of entry 1, and specs read text content, not accessible names (design §9).

#### Cost

- **Build:** about half a day: the dependency, two `links()` entries, the behaviour sheet, semantic markup, two ESLint rules with fixtures, and one fixture-based spec.
- **Run:** one static file of about 10 KB. Nothing to configure.
- **Test:** one spec on both applications, running for a few seconds within existing page loads, with no extra Windows minutes worth counting. One integration test checks that each page links exactly the two stylesheets.
- **Reverse:** low. Replacing it with another stylesheet means changing one import line. The markup is plain semantic HTML that any stylesheet can style. Moving to a component library (alternative c) would mean rewriting the markup, but nothing here makes that harder.

#### Risks and unknowns

- **Simple.css is maintained by one person.** Its last release was 2.3.7, in 2025. Because it is a single static file with no run-time code, an abandoned release keeps working, and moving to Pico later costs one line plus `img-src 'self' data:`.
- **Its rules assume a layout** (`body > header/main/footer` in a centred grid). React Router's `<Scripts/>` also renders as children of `body`, which is harmless because scripts are not displayed. I have not yet checked how Simple.css styles a checkbox followed by its label (`label {display:block}`), so "Remember me next time." may sit on its own line.
- **Spike (2 hours at most):** render the home, sign-in, creation and error pages under the production CSP with Simple.css. Run the CSP-violation check, the request check, the hover menu (Playwright `hover()`, then `getByRole('link')`) and the keyboard specs.
  - If everything passes, keep the choice.
  - If a violation shows, switch to Pico and widen `img-src` to `data:`, which changes the A10 commitment.
  - If the hover menu fights the pill styling, the reset in the behaviour sheet grows.

#### What changes in the current design

- **New record DR-12.** It amends DR-08 in part: its summary lines about copying logos and images, and Appendix A's "Assets" no longer apply. DR-08's approved summary stays as written. DR-12 is `not reviewed by the operator`.
- **§4 tree:** `app/behaviour.css` replaces `public/form-checks.css`, and the `simpledotcss` import is added to `root.tsx`.
- **§6:** "image(s)" becomes "button(s)".
- **§7:** no change.
- **§8:** a version row for `simpledotcss` 2.3.7.
- **§10:** "the frame" means its structure and wording.
- **§14:** the #415 assumption is answered and closed.
- **Statements:**
  - A21: "the home images" becomes "the home buttons".
  - New A34 [C]: "Every page links only the framework stylesheet and `behaviour.css`; no image, `style` attribute or other stylesheet." It is held by the two ESLint rules, the integration test and the two `[A34]` specs.
- **Other documents:** one `docs/differences.md` entry (`approved-change`, #415). `docs/design-changes.md` gets entries for DR-08, A21, §4, §6, §8 and §14.

### DR-12-c: A React component library with its default theme (Mantine 9)

#### The alternative

Every page (frame, forms, home, error, not-available and not-found) is built from **Mantine 9's components with its unmodified default theme**. Mantine is chosen over MUI and Chakra because it styles through static CSS modules shipped as one stylesheet. MUI and Chakra inject `<style>` tags at run time through Emotion, which needs a nonce on every style element (MUI's CSP guide, v9.6).

#### What would be built

- **Packages:** `@mantine/core` 9.x (9.9 current) and `@mantine/hooks`; dev dependencies `postcss`, `postcss-preset-mantine` and `postcss-simple-vars`, per Mantine's React Router guide. There are no images, no icons package and no web fonts: Mantine's default font stack is the system's.
- **`web/app/root.tsx`:**
  - imports `@mantine/core/styles.css` first, which Vite emits as a hashed file under `/assets/`, so it passes `style-src 'self'`;
  - puts `mantineHtmlProps` on `<html>`;
  - wraps the body in `<MantineProvider forceColorScheme="light" withCssVariables={false}>`. The default theme's variables are already in `styles.css`, so no runtime `<style>` tag is needed.
  - `ColorSchemeScript` is **not** rendered, so no inline script is added.
- **Frame:** `AppShell`-free plain layout with `Group`, `Anchor`, `Text` and `Container`.
  - The header shows the plain text "Recruitments" on the left and "UC Davis, College of Agricultural and Environmental Sciences" on the right (inventory §5).
  - Breadcrumb: Mantine `Breadcrumbs` with separator " > ".
  - Footer: `Text`.
- **"Welcome" menu:** not Mantine's `Menu`. That one opens by script into a portal, so before hydration and without script it would show nothing. Instead, a `List` of `Anchor`s inside the `Anchor` "Welcome: …", opened by `:hover`/`:focus-within` in a **CSS module** (`frame.module.css`, about 10 lines). Mantine's own documented way to add styles is a CSS module.
- **Forms:**
  - Fields: `TextInput`, with `type="password"` for passwords. `PasswordInput` is not used: its visibility toggle adds a focusable button and changes the tab order.
  - "Remember me next time.": `Checkbox`. Submit: `Button type="submit"`.
  - The `required`, `withAsterisk` and `error` props are **not used**, so A21 holds (`noValidate`, no `required` attribute).
  - Legacy's "*" with its `title` hint is a small `RequiredMark` component. Its show/hide rule is moved from `form-checks.css` into `required-mark.module.css`.
- **Home:** three `Button type="submit"` labelled "View Positions", "Admin Functions" and "Committee Review", in the existing form that posts to `/Default.aspx`. The line "View all available positions here." follows as `Text`.
- **Messages:** legacy's sentences as `Text` with the theme's red. Their meaning is in the words, never in the colour alone.

#### How it meets the requirements

- **S-01.01.\*, S-01.02.\*:** the labels, fields, order and texts are legacy's. Mantine renders `<label for=id>` with React's `useId`, which is stable under server rendering. The forms stay full-page posts that work without script (A21, DR-02), and the inputs are plain uncontrolled inputs.
- **QR-20:** the labels are visible and tied to their fields. No extra focus stops are added, because `PasswordInput` is avoided. Enter submits.
- **S-01.03.01, S-01.04.01, S-01.04.02:** the texts and destinations are unchanged. The driver reads the header link's text content, which is unaffected.
- **S-01.04.03:**
  - Criterion 1 becomes "three buttons". Their role and name are the same as legacy's `<input type=image>`, so one `getByRole('button', {name})` serves both applications.
  - Criterion 3: hidden links are not rendered, as on legacy.
- **S-01.04.04:** the breadcrumb and footer texts are kept.
- **S-01.07.01:** the error page uses the same components, with no menu or breadcrumb. "ERROR" is shown as text.
- **QR-18 / A10: does not meet the approved values.**
  - Mantine components write CSS variables into `style=""` attributes. Button's vars resolver always sets `--button-color`, and style props such as `c` work the same way.
  - Under `style-src 'self'`, the browser blocks those attributes when it parses server-rendered HTML. A nonce does not cover attributes (MDN).
  - The `[A10] pages load with no CSP violation @new-only` test would fail.
  - The CSP must gain `style-src-attr 'unsafe-inline'`, or a hash for every distinct attribute value (`'unsafe-hashes'`). The hashes are possible but brittle.
- **The operator's test:** a new `@new-only` spec, `[A34] no stylesheet, image or font request fails`. It fails on `requestfailed` or on a status of 400 or more for those resource types.

#### Differences from legacy a user could observe

- **The whole new look:** Mantine's default theme, no logos, no images, no hover colours, "Recruitments" as text, and the three home images shown as buttons. This is one `approved-change` on the operator's instruction (#415).
- **Folded into the same entry:**
  - the header link's accessible name no longer ends in "down arrow";
  - the hidden second "Log In" title is gone;
  - the green password rule and the empty red cell are gone.
- No other difference. Wording, fields, steps and outcomes are unchanged.

#### Cost

- **Build:** the frame and six page templates, with about 40 lines of CSS modules and the PostCSS configuration.
- **Run:**
  - The browser loads more JavaScript at hydration (Mantine core, about 100 KB gzipped, much of it unused on these pages).
  - `styles.css` is roughly 200 KB uncompressed. Per-component CSS imports (`@mantine/core/styles/Button.css` and the like) would cut that, at the price of an import list to maintain.
- **Test:**
  - The parity specs are unchanged in kind, because they read by role, label and text.
  - Two new-only tests: failed resources, and the CSP violation test kept with its new value.
  - CI changes only through a slightly longer build.
- **Reverse:** high, and rising with every feature built later. Every page's markup is Mantine JSX, so going to a stylesheet means rewriting each page. The specs survive a reversal unchanged. Mantine has had three major versions (7, 8 and 9) in about three years, each with migration work.

#### Risks and unknowns

- **CSP:** the commitment A10 is weakened (see above). That is a `weaker` entry in `docs/design-changes.md` and needs the operator's approval.
- Without script, `Checkbox` might not show its checked state, if Mantine draws the tick from a `data-checked` attribute that React sets instead of from `:checked`.
- `withCssVariables={false}` might leave some default variable unset.
- The pre-hydration form-check script (SPK-03) must still find its "*" elements inside Mantine's wrappers.
- **Spike** (`spike/dr-12-mantine`, at most half a day). Render sign-in, creation and home under the current helmet CSP and record:
  - (a) the CSP violations, and whether a fixed set of `'unsafe-hashes'` covers them;
  - (b) the checkbox state with script off;
  - (c) whether any `<style>` tag or inline script is emitted;
  - (d) a pass of the SPK-03 checks before hydration.
- What each result would change:
  - Hashes suffice: A10 changes only by a list of hashes, kept by a test.
  - Hashes do not suffice: A10 needs `'unsafe-inline'` for attributes, and the operator decides.
  - (b) fails: a native unstyled checkbox for that one field, against the "one approach" rule.

#### What changes in the current design

- **A new record, DR-12 (look),** replaces DR-08's summary point "Legacy's logos and images are copied". DR-08's approved summary is not edited; its appendix and status line gain a pointer.
- **System design:**
  - §2, row S-01.04.03: "the button is present by its name".
  - §4 tree: `postcss.config.cjs` and the `*.module.css` files; `form-checks.css` goes.
  - §6: "images" becomes "buttons".
  - §7 and A10: the new `style-src-attr`.
  - A21: "home images" becomes "home buttons".
  - §11: a new risk, Mantine's version churn.
  - §14: the #415 assumption is closed.
- **A new A34 [C]:** every page renders inside the one `MantineProvider` with the default theme. There is no `<img>`, no theme override and no stylesheet but Mantine's own and the CSS modules. It is held by a lint rule (no `<img>`, no `createTheme`, `.css` imports only from that list, fixture-tested) and by the failed-resource spec.

## Appendix B: the attack

Written by a separate subagent that wrote none of the alternatives, testing each against the named requirements. Story criteria are cited as they stood before record REV-02 moved the criteria that need the campus sign-on to S-09.01.01; for example, S-01.02.07 criterion 2 (and S-01.04.01 crit. 3 and S-01.04.03 crit. 2, their CAS parts) are now criteria of S-09.01.01.

### Attack on DR-12 (the look) alternatives a, b, c

The attacker wrote none of the alternatives. Sources: `context.md`; `decisions.md` (the DR-12 entry and the operator's answer to #415); `round4/legacy-look-inventory.md`; the design at `33df10d` (`docs/system-design.md` §6, §7, §9, A10, A21; `docs/decisions/DR-08-page-frame.md`; DR-02 appendix, `form-checks.css`); `docs/quality-requirements.md`; and legacy `MasterPage.master:9-10`, `RecruitmentWeb/Images/`. I checked the library claims against the published npm packages: I streamed each tarball to stdout and wrote no file. Those packages are `simpledotcss` 2.3.7, `@picocss/pico` 2.1.1, `water.css` 2.1.1 and `@mantine/core` 9.9.0.

#### Checked facts

| Claim | Verdict |
|---|---|
| b: Simple.css 2.3.7 is the latest version and has no `url()`, `@import` or web font | **True.** Its only release in 2025 was 2.3.7, on 2025-05-29, so it has had no release for 18 months. It has no `url(`. The `select` arrow is a `linear-gradient`. |
| b: Pico's classless build draws its icons as `data:image/svg+xml` (`--pico-icon-checkbox` …) | **True.** Water.css also has 7 `url(` occurrences. |
| b: Simple.css draws the checkbox tick with CSS | **True** (`input[type=checkbox]:checked::after`, borders). |
| b: "not yet checked" whether "Remember me" sits on its own line | **Settled.** `label{display:block}`, but `input[type=checkbox] + label{display:inline-block}`. Legacy's Login control renders the checkbox and then its label, so the label stays inline if the markup keeps that order. |
| b: Simple.css follows dark mode | **True** (`@media (prefers-color-scheme: dark)`). |
| c: Mantine 9.9 is current | **True.** `next` is already `10.0.0-alpha.0`. 7.0 came out 2023-09, 8.0 2025-05 and 9.0 2026-03. |
| c: the Button vars resolver always sets `--button-color`, so the `style=""` attribute is blocked under `style-src 'self'` | **True** (`Button.mjs:45`). Mantine's CSS has fallbacks (`Button.css:44`, `Checkbox.css` root defaults), so the page looks the same, but `[A10] pages load with no CSP violation` still fails. |
| c: risk that the Checkbox tick depends on `data-checked` | **False alarm.** `Checkbox.css` keys on `:checked`, so the tick works without script. |
| c: `styles.css` "roughly 200 KB" | **Understated.** It is 317 KB. |
| c: `postcss-preset-mantine` and `postcss-simple-vars` are needed | **Not needed for plain CSS modules.** They are only needed for Mantine's mixins, so they are two avoidable dev dependencies (economy). |
| c: Mantine `Anchor` | Its default is `underline: "hover"` (`Anchor.mjs:9`). Links at rest are therefore known only by colour, which is legacy's C-8 cue kept. |
| all: legacy has no favicon | **True.** No `favicon.*` under `RecruitmentWeb/`, and the master has no icon link. Every image the slice's legacy pages use exists in `Images/`. |

#### Every part of the operator's answer, per alternative

| Part of #415 | a (own sheet) | b (Simple.css) | c (Mantine) |
|---|---|---|---|
| One styling approach on every page | **holds**: one file, lint `one-stylesheet` and an e2e over every page | **at risk**: two linked sheets (Simple.css + `behaviour.css`). It stays defensible only if `behaviour.css` provably sets no look. b's lint does not check that (no colour/font/background rule in it). | **at risk**: Mantine's CSS plus N CSS modules, and the error page must render inside `MantineProvider` |
| No legacy images | holds (lint no `<img>`/`<svg>`/`input[type=image]`, public dir lint) | holds (same lint) | holds for `<img>`. Mantine's Checkbox renders an inline `<svg>` tick, which is allowed, but A34's "no image" wording must permit it. |
| No legacy look | **at risk**: a hand-chosen sheet can drift back to legacy (black band, `#0b65c1` bold links, Verdana, `#EFEFEF` boxes) and nothing checks it | **holds by construction**: an unmodified third-party default | holds by construction |
| Wording, fields, steps, outcomes unchanged | holds (hover-only menu, as legacy) | **fails as written**: the menu opens on `:hover` **or `:focus-within`**. That is new behaviour, not look. DR-08's own attack rejected it ("an unrequested observable addition: a regression with no allowed kind", DR-08:243), and the current design keeps hover only. It cannot be folded into a look entry. | **fails as written**: the same `:focus-within` |
| Meaning by colour or image said in text | **at risk** (all three): the down arrow (I-3, "this opens a menu") is dropped and no text replaces it. The answer says "say it in text", and adding words to the link changes its text, which S-01.04.01/02 read exactly (§9 :433). None of the three names this conflict. The rest (I-1, I-4..I-6, I-11, C-3..C-6) are turned into text as the inventory proposes. | same, plus the links are underlined (C-8 resolved) | same; **C-8 kept**: links are known by colour until hovered |
| One `approved-change` difference | holds: D-24, and every sub-item is look or a consequence of no images | **fails** until `:focus-within` and dark mode are separated: dark mode is look and fits D-24, the focus behaviour does not | **fails**: `:focus-within`. A10 also becomes weaker (a `design-changes` "weaker" entry and an operator decision), and that is a second change. |
| Test that no stylesheet or image request fails | **holds best**: `@new-only` over every site-map, error, not-available and not-found page, a **negative control** (a link to a missing file), integration content-type and headers, lint fixtures. Missing: its exceptions entry (§9 :416: each `@new-only` test has one, approved by the reviewer). | **at risk**: (1) it excludes `/favicon.ico` by name, which narrows "no image request fails" exactly where a request does fail. (2) Run "on both targets", it can only visit pages both applications have, so the not-available and not-found pages, which exist only on the new application, are uncovered. (3) No negative control, so stage 9.3 would find it unproven. (4) It changes `e2e/`, which triggers the Windows job, for a check that asks nothing of legacy. | **at risk**: no page list, no negative control, no exceptions entry |

#### Other named requirements

- **QR-18 / A10 [C]**: a and b hold. A10 has to check that nothing emits a `style` attribute. a and b have a lint for that, though `react/forbid-dom-props` sees only DOM elements, which is enough without a component library. **c fails**: it needs `style-src-attr 'unsafe-inline'` or a hash list kept up to date, which weakens a commitment the operator approved, for a look the operator said should be a default.
- **A21 [C] (no script)**: a and b hold, with plain semantic markup and `form-checks.js` unchanged. c holds only if it avoids `required`, `withAsterisk` and `PasswordInput`, as it says, and only if the SPK-03 pre-hydration script finds the markers inside Mantine's wrappers. That is unproven (c's spike d).
- **QR-20**: all hold for the forms. With b, Simple.css's `label{display:block}` leaves the `for`/`id` ties intact. With c, Mantine's `useId` labels are tied.
- **S-01.04.03 crit. 1** and **S-09.01.01 crit. 3** ("image links/images"): all three turn the images into `<button>`s with the same role and name as legacy's `<input type=image>`. One `getByRole('button',{name})` reads both, so no driver translation is needed. The criterion's word "image" is covered by D-24. The requirement text should be annotated, and none of the three says so.
- **Parity drivers / S-01.04.01-02**: the header is read by text content (§9 :433), so dropping the arrow's alt changes nothing in the specs. The hidden duplicate "Log In" (C-7) disappears: any spec that counts "Log In" breaks on legacy, so the spec lint or review should forbid such counts.
- **Economy**: a hand-writes about 90 lines of look. That breaks no rule, since the design names no library, but it is the "hand-written look" the conventional choice would avoid. b adds one 13.7 KB static dependency that has had no release for 18 months; static CSS cannot rot at run time. c adds about 317 KB of CSS, Mantine's JavaScript at hydration, 2 to 4 packages, a PostCSS config, and a major version roughly every 15 months (10.0 is already in alpha).
- **Every page**: in all three, a response that React Router does not render (an Express-level 404/500, the test routes' "as if absent" answer) would carry no stylesheet. The A34 page list must include those addresses, or the design must state that every HTML response goes through React Router's root.

#### Couplings

DR-08: its approved summary line "Legacy's logos and images are copied" is replaced by a new record. All three handle this correctly. DR-02/SPK-03: `form-checks.css` is merged into a's `site.css` or b's `behaviour.css`, and c turns it into a module. Section 9 (`@new-only` exceptions entries). A10 (c only). Stage 14.3 user-guide draft: every walkthrough step that mentions the arrow, red, green or the images becomes "different (D-24)".

#### Conclusion

**b survives best, but only with three repairs:**
1. Drop `:focus-within` and keep hover only, as the approved design does.
2. Take a's test plan as written: `@new-only`, every page including the not-available, not-found and Express-level pages, a negative control, and an exceptions entry. Answer `/favicon.ico` with a 204 instead of excluding it.
3. Lint `behaviour.css` so that it holds only `visibility`, `display`, `position` and `height` rules.

b meets "a default styling approach" and "do not recreate legacy's look" by construction, and its CSP-cleanliness is verified. a meets the letter of "one small stylesheet" and has the best test plan, but it relies on taste not to drift back to legacy. If a is chosen, add a lint that refuses legacy's colours and fonts (`#0b65c1`, `#a50000`, `#EFEFEF`, `#5D7B9D`, Verdana) in `site.css`. c fails A10 and the economy rule, and is the costliest to reverse.

**What would change this:**
- If the spike shows that Simple.css's `body > header` grid or its `header nav` pill rules fight the hover menu, and the reset grows past about 20 lines of look, then b is hand-writing anyway, and **a** wins.
- If the operator reads "default" as "a library's default", a drops out.

**The arrow (all alternatives).** "Say it in text" and "wording unchanged" conflict for the menu arrow. Record the choice in D-24 (`aria-haspopup`, no added words) and open a `question` item; do not decide it silently.

**Spike (at most 2 hours, branch `spike/dr-12-look`):**
- Use Simple.css under the exact helmet CSP.
- Visit every site-map, error, not-available, not-found and Express-level page in Playwright Chromium.
- Record `requestfailed`, responses of 400 or more, and `securitypolicyviolation`.
- Find out whether Chromium's favicon request is visible to Playwright at all. If it is not, the 204 route is still harmless, but it cannot be tested.
- Check that hovering opens the menu, then that `getByRole('link')` finds its items.
- Check the "Remember me" layout.

## Appendix C: spike report

The spike's report as written by its subagent (branch named inside; never merged). It is shared by the records it bears on: DR-12. Its amendments 1, 2 and 4 were changed after the round-4 attack: `behaviour.css` is five rules held by an exact-content test, the menu covers the page, and the hand-off of Express's errors logs first, is always a GET and cannot loop (A35).

### Spike DR-12: Simple.css under the strict CSP

- **Branch:** `spike/dr-12-look` in `schraj/rr-c4-app`, head commit **`0a85714`**. It is never merged. Code is under `spike/look/`, and the evidence (test output, screenshots, sizes) is under `spike/look/runs/`.
- **Base:** `bbda7ae` (the DR-02 spike).
- **Stack:** React Router 8.5.3 in framework mode, Express 5.3.0, helmet 8.3.0, Vite 8.4.1, `simpledotcss` 2.3.7 pinned exactly, and Playwright 1.65.2. Playwright ran in Chromium 1255 in two modes: `headless-shell` (Playwright's default) and `new-headless` (`channel: "chromium"`). It ran with no retries and one worker.
- **Effort:** about 1.5 hours.

#### What was built

- **Wiring:** `app/root.tsx` uses `links()` to return `simpledotcss/simple.css?url` and `./behaviour.css?url`. The stylesheet sits in no `<style>` tag and no `style` attribute.
- **Frame** (`app/frame.tsx`), in three parts:
  - `body > header`, with the plain text "Recruitments", "UC Davis, College of Agricultural and Environmental Sciences", a `nav` and a breadcrumb. The `nav` holds "Welcome: View Login Options" with a three-link submenu that opens on hover only.
  - `body > main`.
  - `body > footer`.
- **Pages:**
  - home, with three submit buttons and "View all available positions here.";
  - sign-in, with "*" markers, the checkbox followed by "Remember me next time.", and "Log In";
  - create-account;
  - `/error-demo` (the root ErrorBoundary, showing "ERROR");
  - `/not-available`;
  - a React Router 404 (`/no-such-page`).
- **Express-level pages:**
  - a 404 from a static-asset miss (`/assets/*` with `fallthrough: false`);
  - a 500 from an Express route that throws (`/__boom`);
  - `/favicon.ico`, which answers 204. A switch can turn it off.
- **Negative control:** `/broken-link`, which links `/assets/does-not-exist.css`.
- **CSP:** helmet with `useDefaults: false` and exactly the design's directives. `curl -I /` shows:
  `default-src 'self';script-src 'self' 'nonce-…';style-src 'self';img-src 'self';form-action 'self';frame-ancestors 'none';base-uri 'self';object-src 'none'`

**The check** (`tests/watch.ts`) records three things:
- every `page.on('request')` with its `resourceType()`, its response status and any `requestfailed`;
- `securitypolicyviolation` events, collected inside the page through an init script and relayed by `console`;
- whether the page has a problem. A problem is a `stylesheet`, `image` or `font` request that fails or answers ≥ 400, or any CSP violation.

#### 1. CSP violations and failed asset requests

**Answer:** none on any page, in either the production build or dev mode. This covers all four React Router pages, the error page, the React Router 404 and the Express-level 404 and 500.

**Evidence:**
- `runs/final-prod-routed.txt`: 50 passed, both Chromium modes. Each of the 8 pages has a `[Q1]` test.
- `runs/dev-routed.txt` and `runs/dev-plain.txt`: dev mode through Vite middleware in the same Express server, with the same helmet CSP. 23 passed in routed mode, and in plain mode only the two `[Q5]` Express-page failures described in §5.

**Requests per page:**

Production, sign-in:

| Type | Request | Status |
|---|---|---|
| document | `/login.aspx` | 200 |
| script | `/assets/entry.client-*.js`, `rolldown-runtime`, `components`, `jsx-runtime`, `root`, `frame`, `login` | 200 each |
| stylesheet | `/assets/simple-C98gi1L9.css` | 200 |
| stylesheet | `/assets/behaviour-*.css` | 200 |
| script | `/form-checks.js` | 200 |
| fetch | `/__manifest` | 200 |

The other pages in production:
- The other React Router pages are the same without `form-checks.js`.
- `/error-demo` is the same without `/__manifest`, and its document answers 500.
- The Express pages, in "routed" mode (see §5), request the document and the two stylesheets only, with no scripts.

Dev mode, sign-in:

| Type | Request | Status |
|---|---|---|
| stylesheet | `/@react-router/critical.css` | 200 |
| stylesheet | `/node_modules/simpledotcss/simple.css` | 200 |
| stylesheet | `/app/behaviour.css` | 200 |

All of dev mode's inline scripts carry the nonce. Dev mode also adds a `critical.css` link of React Router's own, from the same origin.

Across all runs:
- There was no `image` or `font` request, and no `data:` URL.
- Simple.css's built file contains 0 occurrences of `url(` (`runs/sizes.txt`).
- The HMR WebSocket is not a Playwright `request`. It raised no violation, because `default-src 'self'` covers it on the same port, since `hmr.server` is the Express HTTP server.

**What it changes:** nothing. The CSP is unchanged, so DR-12-b's claim stands.

#### 2. Is Chromium's automatic `/favicon.ico` request visible to Playwright?

**Answer: no, never.** Whether Chromium sends the request at all depends on the headless mode.

| Mode | 204 route | Server received `/favicon.ico` | `context.on('request')` / `page.on('request')` saw it |
|---|---|---|---|
| headless-shell (default) | on | no | no |
| headless-shell (default) | off | no | no |
| new headless (`channel: "chromium"`) | on | **yes** (answered 204) | **no** |
| new headless (`channel: "chromium"`) | off | **yes** (answered 404, HTML from React Router) | **no** |

**Evidence:** `runs/q2-favicon-prod.txt`. Each run compares the server's own request log with every request the context and the page reported.

**What it changes:**
- A `/favicon.ico` exclusion in the spec, as DR-12-b proposed, excludes something Playwright never sees. It is therefore dead code.
- The 204 route is harmless, but no browser test can see it. Hold it with an integration test (`GET /favicon.ico` → 204) or drop it.
- The attack's repair 2 ("answer with a 204 instead of excluding it") should read: answer with a 204, held by an integration test, and add no browser-side exclusion.

#### 3. Does Simple.css's `header nav` styling fight the hover submenu?

**Answer:** no. Simple.css styles the nested `ul` as `header nav ul` (flex) and its links as pills, specificity 0,0,3. A class selector in `behaviour.css` (0,1,1 / 0,2,1) overrides the display, so no reset is needed.

**Results:**
- Before hovering, `getByRole('link', {name})` finds none of the three items (count 0), and each is hidden.
- After `hover()` on "Welcome: View Login Options", all three are visible. Clicking "Create an Account" navigates.
- Keyboard focus on the trigger does **not** open the menu, so it is hover only.
- A pixel walk from the trigger to the first item stays inside `li.menu` at every point. A real pointer therefore keeps `:hover` while it moves.

**Final `behaviour.css`: 4 lines.** No colour, font or background.

```css
.req { visibility: hidden; }
.req[data-shown] { visibility: visible; }
.menu > ul { display: none; }
.menu:hover > ul { display: block; }
```

**The variant with `position: absolute`** (5 lines, `runs/behaviour-variant-a-absolute.css`, `runs/menu-open-variant-a-absolute.png`) works functionally. But without a background (forbidden here), the open submenu is transparent: it overlaps the breadcrumb ("Home" printed over "Log In") and the page. The final in-flow variant (`runs/menu-open.png`) instead pushes the breadcrumb and the page down by 53 px while the menu is open. That is a look difference from legacy's drop-down overlay, and it belongs in the look `approved-change` entry.

**A lint for repair 3 of the attack:** `scripts/check-behaviour-css.mjs` allows only `visibility`, `display`, `position` and `height`, and refuses `@import` and `url()`. It passes on the final file and fails on `tests/fixtures/behaviour-bad.css` (exit 1, "not allowed: color: red | background: white"). Output is in `runs/behaviour-lint.txt`.

**Evidence:**
- `runs/q3-q4-prod.txt`, which includes the geometry JSON;
- `runs/final-prod-routed.txt`;
- `runs/menu-closed.png` and `runs/menu-open.png`.

**What it changes:**
- DR-12-b's "reset of Simple.css's `header nav ul` pill styling" is not needed.
- `:focus-within` is dropped, as the attack required.
- The sheet is 4 lines, not "about 20", well under the attack's threshold for switching to alternative a.
- The submenu items keep Simple.css's pill look, which is acceptable as "a library's default".

#### 4. Does "Remember me next time." sit on the checkbox's line?

**Answer: yes**, provided the markup is `<input type=checkbox>` immediately followed by its `<label>`. Simple.css has the rule `input[type=checkbox] + label { display: inline-block }`.

| | x | y | width | height |
|---|---|---|---|---|
| Checkbox | 303 | 459.6 | 20.4 | 20.4 |
| Label | 326.4 | 457.1 | 204.8 | 27.6 |

The checkbox's vertical midpoint (469.8) lies inside the label's box, and the label starts after the checkbox. `getByLabel('Remember me next time.').check()` works, and Simple.css draws the tick with CSS borders (`runs/login.png`).

The "*" markers sit on their fields' line: input `y` 328–371, "*" `y` 338–360, to its right. They are hidden until an empty submit (`runs/login-stars.png`).

**Evidence:** `runs/q3-q4-prod.txt` and `runs/final-prod-routed.txt` (both Chromium modes).

**What it changes:** the open risk in DR-12-b is closed. The spec should keep the order "input, then label".

#### 5. Does an Express-level 404/500 carry the stylesheet?

**Answer: no, by default.**
- With no error handler of our own, Express's `finalhandler` answers the static-asset 404 and the thrown 500.
- Its HTML has no stylesheet, and it sets its own `Content-Security-Policy: default-src 'none'`, replacing helmet's.
- Outside `NODE_ENV=production` it also prints the stack trace into the page.
- In the `[Q5]` tests, both pages fail with "no stylesheets, body font Times" (`runs/final-prod-plain.txt`: 4 failed, 2 pages × 2 Chromium modes).

**The smallest fix found** sends every HTML response through React Router's root. It has three parts:

1. **One Express error handler** placed after the React Router handler (`server/frame.js` `after()`, 7 lines). It rewrites the request to `/__express-error/<status>` and calls the same React Router request handler. Note that `@react-router/express` builds the `Request` from `req.originalUrl`, so **both** `req.url` and `req.originalUrl` must be rewritten; rewriting only `req.url` gave a 404 for everything.
2. **One route** `__express-error/:status` whose loader throws `data(null, {status})`. The root ErrorBoundary then renders the 404 or "ERROR" page with both stylesheets and helmet's CSP.
3. **No hydration for those pages.** The browser's URL (`/__boom`) matches no client route. With scripts present, hydration replaced "ERROR" with "Page not found", which the spike observed. The root `Layout` therefore omits `<Scripts/>` and `<ScrollRestoration/>` when the matched route is `routes/express-error`. Those pages are static HTML plus the two stylesheets.

With this fix ("routed" mode), all 8 pages pass `[Q1]` and `[Q5]`. Each shows its expected text in `main` after load: "ERROR" for the 500 and "Page not found" for the asset 404. Evidence: `runs/final-prod-routed.txt` (both modes) and `runs/dev-routed.txt`.

One alternative was not built: a static HTML error page that links the hashed stylesheet names read from the Vite manifest. It is more code, and it would be a second way of rendering the frame.

**What it changes:**
- The design should state "every HTML response, including Express-level 404/500, is rendered by React Router's root", held by the `[A34]` page list including `/assets/<miss>` and an Express-thrown 500.
- An `/assets` miss now answers an HTML 404 page. For a `<link>` that is still a failed stylesheet request, as §6 shows. The plain `finalhandler` path should not be left in place in any case, because of the stack trace and the replaced CSP.

#### 6. Negative control

**Answer:** the check goes red. On `/broken-link` it reports exactly `stylesheet …/assets/does-not-exist.css status=none failure=net::ERR_ABORTED`.

The same assertion used on every page, wrapped in `test.fail()`, fails as required. It shows as "✘ … (expected)", is counted as passed, and holds in both modes, in production and in dev.

**Finding:** Chromium reports a 404 stylesheet that answers `text/html` (under `nosniff`) as `requestfailed` `ERR_ABORTED`, and **fires no `response` event**. A check that reads only response statuses would miss it, so the fixture must listen to `requestfailed` as well. This one does.

**Evidence:** the `[Q6]` tests in `runs/final-prod-*.txt` and `runs/dev-*.txt`.

#### 7. Bundle sizes

| File | Raw | Gzip -9 |
|---|---|---|
| `simple-C98gi1L9.css` (Vite-minified) | 9,477 B | 2,818 B |
| `behaviour-*.css` | 111 B | 124 B |
| `simple.css` (unminified npm source, for comparison) | 13,764 B | 4,015 B |

Vite reports 9.47 kB raw and 2.80 kB gzip. Simple.css contains no `url(`, `@import` or `@font-face`. Source: `runs/sizes.txt` and `runs/build.txt`.

#### What it changes for the decision

**Keep DR-12-b (Simple.css), with these amendments:**
1. **`behaviour.css`** is 4 lines, with hover only and no reset. Hold it with the property lint and its failing fixture.
2. **The open menu pushes content down** instead of overlaying it. List this under the look `approved-change`.
3. **No `/favicon.ico` exclusion in specs,** since Playwright never sees the request. Keep the 204 route only with an integration test, or drop it.
4. **Express-level errors go through React Router's root,** by an error handler that rewrites `url` and `originalUrl`, an `__express-error/:status` route, and no scripts on those pages. Add `/assets/<miss>` and an Express-thrown 500 to the `[A34]` page list.
5. **The request check listens to `requestfailed`,** not only to statuses, and keeps the `/broken-link`-style negative control.
6. **Keep "input, then label" for the checkbox.**

**No result triggered the fallbacks:** there was no CSP violation, so no switch to Pico and no `data:` in `img-src`, and the reset did not grow, so alternative a did not win.

#### Housekeeping

- **Servers:** I started the production server (PIDs 58406, 62486, 62921 and 63962 in turn, each restarted after a rebuild) and the dev server (PID 65741). An earlier dev start, PID 65677, failed on a module-instance error and was restarted. I stopped all of them by PID. The first attempt under `nohup` exited by itself (PID 58374).
- **Ports used:** 5310 and 5311.
- **Isolation:** no request went to the legacy VM. `spike-early` was not modified.

## Appendix D: spike report

The spike's report as written by its subagent (branch named inside; never merged). It is shared by the records it bears on: DR-12. This is the spike's second run, asked by the round-4 attack (X4-12; record SPK-06). Its result, `z-index: 1` in the submenu rule, is taken into A35.

### Spike DR-12 follow-up: the five-rule `behaviour.css` as an overlay

Branch `spike/dr-12-look`, head after this work **`31e6f95`** (`31e6f95bf7f1945cc3b08d0dfb0c798920c69358`), pushed to `schraj/rr-c4-app`. It is a spike branch and is never merged. Started from `0a85714`. Evidence is under `spike/look/runs/overlay/`, and paths below are relative to `spike/look/`.

#### Question

The design specifies `app/behaviour.css` as exactly these five rules:

```css
.req { visibility: hidden; }
.req[data-shown] { visibility: visible; }
.menu { position: relative; }
.menu > ul { display: none; position: absolute; background: var(--bg); }
.menu:hover > ul { display: block; }
```

Do they work under Simple.css 2.3.7's default theme, in light and in dark?
1. Does the page stay in place while the menu is open?
2. Is the submenu opaque?
3. Can a real pointer reach and click every item?
4. Does the submenu stack above the page content, and is `z-index` needed?
5. Are there any CSP violations or console errors?

#### Answer in short

The five rules pass 1, 2, 3 and 5. **They fail 4.** Simple.css gives every checkbox and radio `position: relative`. Those inputs come later in tree order than the submenu and have the same `z-index: auto`, so they paint over the open submenu and take clicks meant for its items. **One added declaration, `z-index: 1` in the `.menu > ul` rule, fixes this. The sheet stays five rules.**

#### Setup

- **Frame** (`app/frame.tsx`):
  - The visitor menu now has legacy's five items: "Sign In (Existing Users)", "Create Account (New Applicants)", "Forgot Password", "Admin Functions", "Questions or Comments?".
  - A signed-in applicant menu is added: trigger "Welcome: rr-c4-overlay Applicant", with items "My Applications", "Questions or Comments?" and "Logout". The links lead to spike pages.
- **New page `/applicant-demo`** (`app/routes/applicant-demo.tsx`). It uses the applicant menu and puts a row of 14 checkboxes, a row of 14 radios and a paragraph directly under the header, so they sit under the open submenu.
- **Test pages:** visitor menu on `/` and `/login.aspx`; applicant menu on `/applicant-demo`.
- **Spec:** `tests/overlay.spec.ts`, run against the production build (`node server.js`, port 5310). Settings: `retries: 0`, one worker, viewport 1280x720.
  - Both colour schemes run through `test.use({ colorScheme })`.
  - Both Playwright projects (headless-shell, new-headless) are used where stated below.
  - The spike's watcher (`tests/watch.ts`) checks for CSP violations and failed or 4xx/5xx stylesheet, image and font requests.
  - A listener added in this spec records console `error` messages and `pageerror`s.
- **Lint** (`scripts/check-behaviour-css.mjs`) now allows `z-index` and exactly `background: var(--bg)`, and nothing else new. The final file passes ("ok (5 lines)"). The bad fixture still fails ("not allowed: color: red | background: white"). Output: `runs/overlay/behaviour-lint.txt`.

#### Answers

##### 1. Does the page under the menu stay in place? Yes.

The page was measured with the pointer at (0,0) and again after `hover()` on the trigger:

| Element | Closed | Open |
|---|---|---|
| `#breadcrumb` | y = 172.41 | y = 172.41 |
| `main` | y = 233.02 | y = 233.02 |
| `footer` (on `/`) | y = 497.38 | y = 497.38 |

Every box is identical, in both schemes, on all three pages, and in both projects (`expect(during).toEqual(before)`).

- The visitor submenu is a box of 266x298 at (507,172). The applicant submenu is 294x160 at (493,172).
- Before this change, the in-flow version pushed the page down 53 px. That difference is gone.
- Side effect: the open menu now covers the breadcrumb ("Home > Log In" is centred under it) and the top of `main`, as a drop-down overlay does.
- Evidence: `runs/overlay/q1-q2-q4-q5-final.txt` (16 passed).

##### 2. Is the open submenu opaque? Yes, in light and in dark.

- The computed `background-color` of the submenu equals the body's: `rgb(255, 255, 255)` in light and `rgb(33, 33, 33)` in dark.
- In the screenshots, no page text shows through the submenu box. The breadcrumb, the login form's fields and the home page's buttons are hidden under it.
- Screenshots, open and closed for each page:
  - `runs/overlay/light-visitor_-open.png`, `light-visitor_login_aspx-open.png`, `light-applicant_applicant-demo-open.png`
  - the matching `dark-*` files.
- The background covers the whole `ul`, including the gaps between the item pills. So there is no see-through gap.
- **Opaque does not mean on top**, as answer 4 shows. Under the five rules, checkboxes are drawn *over* the opaque box (`runs/overlay/five-rules/light-applicant_applicant-demo-open.png`).

##### 3. Can a real pointer reach and click every item? Yes. 20 of 20 runs for every item, with no retries.

**Test `[Q3]`:** an ordinary `hover()` on the trigger, then `click()` on the item, then a check of the URL it leads to.

**Test `[Q3 walk]`:** the pointer moves from the trigger's centre to the item's centre in 40 steps (`mouse.move`). After each step the test asserts that the submenu is still displayed, then it presses and releases the mouse.

Items covered:
- visitor menu: 5 items, on `/` and on `/login.aspx`;
- applicant menu: 3 items, including "Logout", on `/applicant-demo`.

| Run | Tests | Result | File |
|---|---|---|---|
| headless-shell, light and dark, `[Q3]` and `[Q3 walk]`, `--repeat-each=20` | 1040 (26 x 2 schemes x 20) | **1040 passed**, 0 failed, 0 flaky, 17.8 min | `runs/overlay/q3-x20-headless-shell.txt` |
| new-headless, light, `[Q3]`, `--repeat-each=20` | 260 | **260 passed**, 3.5 min | `runs/overlay/q3-x20-new-headless-light-hoverclick.txt` |

These final runs used the `z-index: 1` sheet.

**Why the pointer does not leave the menu:**
- The submenu's static position is directly below the trigger's line box. That line box includes the trigger's 1rem bottom margin, so it sits inside `li.menu` (53 px high).
- The submenu itself is a descendant of `li.menu`.
- So every point on the path keeps `:hover`. The existing pixel walk in `tests/menu-form.spec.ts` also still gives `outsideOnPath: []`.

**The five-rule sheet without `z-index`** also passed `[Q3]` and `[Q3 walk]` once in each project (`runs/overlay/five-rules/overlay-1x.txt`). Those tests click item centres, and no checkbox lies under an item centre. The failure only shows in answer 4.

**Look note:** in the 266 px wide visitor submenu, "Create Account (New Applicants)" wraps onto two lines (69 px high). The submenu is shrink-to-fit inside `li.menu`.

**Incident:** a first attempt at the headless-shell x20 run was cut short. See "Processes". It failed only after its server had been stopped, and it is kept as `runs/overlay/q3-x20-headless-shell-ABORTED-server-stopped.txt`. The full run was then repeated from the start.

##### 4. Does the submenu stack above the content, and is `z-index` needed? Under the five rules, no; `z-index` is needed.

**Probe:**
- With the menu open, `elementFromPoint` is sampled every 4 px across the submenu box. Every hit must belong to the submenu.
- Each item's centre must hit the item itself.
- **`[Q4 bite]`:** the test finds a checkbox lying inside the "Logout" item's box, moves the pointer there in 10 steps, clicks, and expects the URL to become `/?logout`.

**Five rules (`runs/overlay/five-rules/behaviour-five-rules.css`):**
- 156 of 2960 sample points on `/applicant-demo` hit `input#cb4` to `input#cb9`, not the submenu. This held in light and dark and in both projects, so 4 failures in `runs/overlay/five-rules/overlay-1x.txt`.
- The screenshot shows the checkboxes drawn over "Logout".
- `[Q4 bite]` fails in light and dark (`runs/overlay/five-rules/q4-bite.txt`). The click lands on `cb6`, and the URL stays at `/applicant-demo`.
- **Cause:** Simple.css sets `input[type=checkbox], input[type=radio] { position: relative }`. Positioned boxes with `z-index: auto` paint in tree order. The submenu comes first in the tree, so the inputs paint over it.
- On `/` and `/login.aspx` all sample points belonged to the submenu (no foreign hits). The login form's "Remember me" checkbox lies outside the submenu's box at this width.

**Fix:** add exactly one declaration, `z-index: 1`, in the `.menu > ul` rule. **The rule count stays five.**

**With `z-index: 1`:**
- 0 foreign hits on every page, in both schemes and both projects.
- Every item's centre hits the item.
- `[Q4 bite]` passes in light and dark in both projects: 16 of 16 tests in `runs/overlay/q1-q2-q4-q5-final.txt`.
- Screenshot: `runs/overlay/light-applicant_applicant-demo-open.png`. "Logout" is drawn cleanly over the checkbox row.

**Why it works:** `z-index: 1` on the absolutely positioned `ul` gives it its own stacking context above every `z-index: auto` or `0` box in the root stacking context. Simple.css 2.3.7 sets no `z-index` anywhere.

##### 5. CSP violations or console errors? None.

Every `[Q1 Q2 Q4 Q5]` and `[Q3]` test asserts that both of these are empty:
- `w.problems()`: CSP violations, and failed or >= 400 stylesheet, image and font requests;
- the list of console errors and page errors.

All the final runs passed: 16 + 1040 + 260 tests. There was one false alarm during setup: two console 404s appeared because a rebuilt bundle was served by a server process started before the rebuild. Restarting the server fixed it. It was not a problem in the sheet.

##### Regression of the spike's earlier specs

Output: `runs/overlay/other-specs-regression.txt`, headless-shell, plain mode.
- `tests/menu-form.spec.ts` passed 5 of 5. Its item names were updated to the five legacy items.
- `look.spec.ts` and `favicon.spec.ts` show the same 2 failures, plus the expected `[Q6]` failure, as the original baseline `runs/final-prod-plain.txt`. The two failures are the Express-level 404 and 500 in "plain" mode carrying no stylesheets, which the first spike already reported. Nothing new broke.
- The regression run's screenshots overwrote the first spike's `runs/*.png`. Those were restored from git before the commit.

#### Final rules

```css
.req { visibility: hidden; }
.req[data-shown] { visibility: visible; }
.menu { position: relative; }
.menu > ul { display: none; position: absolute; z-index: 1; background: var(--bg); }
.menu:hover > ul { display: block; }
```

Five rules. Compared with the design's version, the only addition is `z-index: 1` in the fourth rule. The behaviour.css lint must allow `z-index` (as it does now on the spike branch), or the design's allowed-property list must name it.

#### Processes

All servers ran on port 5310. Port 5311 was not used. Each process was stopped only by its own PID. The log is in `runs/overlay/server-pid.txt`.

| PID | What | How it ended |
|---|---|---|
| 39592 | `node server.js` started with `nohup ... &` | Exited by itself when its shell ended. It never listened, so nothing was stopped. |
| 39689 | `node server.js` (production build) | `kill 39689`: a rebuild changed the asset hashes. |
| 40860 | `node server.js` | `kill 40860`: rebuild. |
| 41011 | `node server.js` | `kill 41011`: rebuild with `z-index: 1`. |
| 42210 | `node server.js` (final build) | **Stopped by the agent harness's 10-minute limit on background commands, not by me.** The first Q3 x20 run then failed from test 609 onward with connection errors. |
| 42475, 42476, 42495 | My aborted Q3 run: zsh, npm exec, playwright | `kill 42475 42476 42495`. |
| 47721 | `node server.js` (final build), started for the final Q3 x20 and regression runs in the same command | `kill 47721` at the end of that command. Confirmed in the log ("stopped 47721"). |

No other process was stopped. Nothing was written to `/tmp`; scratch files are under `runs/overlay/`. The legacy VM and external hosts were not contacted. The only outside contact was `git push` to GitHub.

## Change log

- Created after the operator's approving review of `33df10d`, which asked to fold his answer to #415 into the design (`docs/design-review-log.md`, round 4). Logged in `docs/design-changes.md`.
- Revised in the same pull request after the seventh consistency review (record REV-14): the decision in two sentences, the DR-08 lines named, a note on D-24 and D-25.
- Revised after the fourth attack on the design (`docs/design-attack.md`, round 4) and the eighth consistency review (record REV-16): five rules held by an exact-content test instead of a CSS lint, the menu over the page, the Express error hand-off specified (A35), the two cues pending #425, the summary shortened. Appendix C's amendments 1, 2 and 4 are superseded as section 12 of `docs/system-design.md` says. Logged in `docs/design-changes.md`.
- After the operator's answer on #425 ("accept the assumption"): the summary says the two cues stay without words as he accepted. After the second reviewer's round-4 findings (record REV-15): the overlay menu run on the spike branch, its report added as appendix D (`z-index: 1` added; still five rules). Logged in `docs/design-changes.md`.
- After the operator's approval of `f7b0398`: the status line says he approved it. Logged in `docs/design-changes.md`.
- At handover (logged in `docs/design-changes.md`): appendix A's note on the parity contract names where the process files were archived, in the knowledge base.

# The spec lint (A24)

`spec-lint.ts` checks what can be checked mechanically about the parity suite: its configuration, its specs
(`e2e/specs/`, `e2e/pending/`) and its driver code. It holds statement A24 of `docs/system-design.md`
(section 15) and the rules for the parity specs in section 9.

It runs in `npm run lint`, and so in the CI `lint` job, through `scripts/checks/run-all.ts` (the line
`spec-lint`). Each finding reads `file:line: message (A24, rule/form)`.

## How it works, and why this way

It parses each file with the TypeScript compiler API (`typescript`, already a dependency), syntax only, without
a type checker, and returns findings the way the repository checks in `scripts/checks/` do. ESLint rules were
not used because several rules are not about one file:

- titles must be unique across the spec files;
- ids must exist in `requirements/requirements.json`, `docs/system-design.md` and `docs/quality-requirements.md`;
- command lines in `package.json` files and workflows must not override the config.

ESLint lints one file at a time and does not read JSON or YAML as code.

Each finding names its **form**, `rule/variant`, which is one place in the lint that refuses one way of breaking
a rule. `FORMS` in `spec-lint.ts` lists every form. The tests hold one fixture that breaks each form, and
check that each form is reported from exactly one place (see "Its tests").

**Fails closed.** A checked TypeScript file that does not parse (`parse-error/typescript`) or a checked JSON
file that does not parse (`parse-error/json`) is a finding. The file's other rules are then not run.

## Where the rules apply

| Name | Means |
|---|---|
| specs | every `.ts` under `e2e/specs/` and `e2e/pending/` |
| driver code | every other `.ts` under `e2e/` (outside `e2e/lint/`), except the common fixture `e2e/fixtures.ts`, `e2e/host-block.ts` and `*.config.ts`. This covers `e2e/drivers/` and any helper a driver uses, wherever it is put. |
| configs | every `*.config.ts` under `e2e/` and `e2e-controls/`. `e2e/playwright.config.ts` and `e2e-controls/playwright.config.ts` must both exist. |
| command lines | the scripts in `package.json` and `e2e/package.json`, and every line of `.github/workflows/*` |

## Rules it checks

| Form | What it refuses | Where |
|---|---|---|
| `config-shape/missing` | the suite's config or the control tests' config is missing | |
| `config-shape/not-object` | a default export that is not an object literal | configs |
| `config-shape/spread` | a spread or a computed key at the top level | configs |
| `config-shape/projects-not-inline` | `projects` held in a variable, so it cannot be read | configs |
| `config-retries/not-once`, `config-retries/not-zero` | `retries` that is not set exactly once at the top level, or is not the literal `0` | configs |
| `config-workers/not-once`, `config-workers/not-one` | `workers` that is not set exactly once at the top level, or is not the literal `1` | configs |
| `config-projects/option` | a project that sets `retries`, `workers` or `fullyParallel` | configs |
| `config-projects/spread` | a spread or a computed key anywhere in `projects` | configs |
| `config-parallel/not-false` | `fullyParallel` set to anything but `false` | configs |
| `cli-flags/override` | `--retries`, `--workers` or `--fully-parallel` | command lines. A line ending in `\` is read together with the next. |
| `cli-flags/short-workers` | `-j <n>` | command lines that mention playwright |
| `cli-flags/other-config` | `-c` or `--config` naming a file other than the two configs checked | command lines that mention playwright |
| `spec-configure/configure` | `.configure`, `.serial` and `.parallel`, on any object | specs |
| `spec-configure/retry` | any `.retry` (`test.info().retry`, `testInfo.retry`) | specs |
| `spec-configure/fully-parallel` | the name `fullyParallel` | specs |
| `spec-focus/member` | `.only`, `.skip`, `.fixme` and `.fail` on any object: `test`, `test.describe`, `testInfo`, `test.info()`. A spec that is not ready waits in `e2e/pending/`. | specs |
| `spec-target/project` | `.project` and `.projects`, on any object, dotted or bracketed with a literal (`test.info().project.name`, `testInfo.config.projects`): a test that asks which application it runs on can return early on one and still count as parity | specs |
| `spec-target/process` | `process`, whose environment names the applications (`NEW_BASE_URL`, `LEGACY_BASE_URL`) | specs |
| `spec-target/test-info` | `.info` on any object (`test.info()`), the name `testInfo`, and a second parameter of a test or hook callback: the test's own record names its project, whether read by a property or whole (`JSON.stringify(test.info())`) | specs |
| `spec-target/global` | `globalThis` and `global`, through which every refused name (`process`, `fetch`) can be reached by a string | specs |
| `spec-target/constructor` | `.constructor` on any object, read or destructured (as every member rule of a spec is): a driver's class name names the application it drives | specs |
| `spec-target/dynamic` | `eval`, `Function`, `Reflect`, `Proxy`, `arguments`, `Object` (the driver's shape, its prototype's method names), and a member chosen by a computed key (`test["in" + "fo"]`): ways to reach a refused name that the lint cannot read | specs |
| `spec-retry-assert/to-pass`, `spec-retry-assert/poll` | `.toPass` and `.poll`, which retry an assertion | specs |
| `test-alias/not-called` | `test` used other than as the head of a call chain (`test(…)`, `test.describe(…)`, `test.info().x`). This refuses every alias: `const t = test`, `const d = test.describe`, `const { only } = test`. | specs |
| `no-interception/member` | `.route`, `.routeFromHAR`, `.unroute`, `.unrouteAll`, `.routeWebSocket`, `.fulfill` and `.addInitScript`, on any object, dotted or bracketed with a literal. The one exception is `.route` in `e2e/fixtures.ts` (the host block). | every `.ts` under `e2e/` |
| `page-content/member` | `.setContent`, `.addScriptTag`, `.addStyleTag`, `.exposeFunction` and `.exposeBinding`, outside the members named in `PAGE_CONTENT_ALLOWED`. Today that is only `signInFromAnotherSite`, which stands in for another site's form posted to the application (S-01.02.02, A8, D-23). Adding a member is a change to this lint, so to the gate. | driver code |
| `page-content/not-action` | one of those members inside an allowed name that is not a method declared to return `Promise<void>`. An allowed name stands in for an action, never for a reader. | driver code |
| `reader-http/request` | `.request` outside a `given…` member | driver code |
| `reader-http/request-binding` | `request` taken by destructuring outside a `given…` member (`const { request } = this.page`) | driver code |
| `reader-http/fetch` | `fetch` outside a `given…` member, unless it is called with an address that starts with the mail catcher's: a template or `+` whose first part is an identifier named in `MAIL_CATCHER` (today `MAIL_URL`). `fetch` held in a variable is refused too. | driver code |
| `reader-http/fetch-bracketed` | the same, for `fetch` reached by a bracketed name (`window["fetch"]`) | driver code |
| `reader-http/mail-shadowed` | a `fetch` to a catcher name that the file does not declare exactly once, as a top-level `const`, with no other binding of that name (no local variable, parameter, destructuring, import, function or class) | driver code |
| `reader-http/dynamic-import` | `import()` and `require`, so that every module driver code uses is a static import the lint reads | driver code |
| `reader-http/network-wait` | `waitForResponse` and `waitForRequest` | driver code |
| `reader-http/network-event` | `waitForEvent`, `on`, `once`, `addListener`, `prependListener` or `prependOnceListener` with `"request"`, `"response"`, `"requestfinished"` or `"requestfailed"`. Other events, such as `"framenavigated"`, are left alone. | driver code |
| `reader-http/event-not-literal` | any of those event methods whose event name is not a string literal, so the event can be read | driver code |
| `reader-http/import` | an import of `http`, `https`, `http2`, `net`, `tls`, `dgram`, `child_process`, `module`, `worker_threads` or `vm` (with or without `node:`), or of `undici`, `axios`, `node-fetch` or `got`: the network, and the process and module loaders that could reach it | driver code |
| `driver-types/any` | `any`, so that every member driver code reaches is spelled out | driver code |
| `driver-types/reflect` | `Reflect`, which reaches a member by a name the lint cannot read | driver code |
| `driver-types/global-this` | `globalThis`, which reaches a global (such as `fetch`) by a name the lint cannot read | driver code |
| `test-route/in-string` | `__test` in a string or a template part | every `.ts` under `e2e/`, outside a `given…` member of a class in driver code |
| `test-route/concatenated` | `__test` built by joining literals with `+` or in a template | same |
| `driver-assert/expect` | `expect` as a name (an import, a call) or as a bracketed member (`pw["expect"]`) | driver code |
| `driver-assert/import` | a default or namespace import of `@playwright/test` | driver code |
| `driver-assert/to-pass-poll` | `.toPass` and `.poll` | driver code |
| `retry-loop/try` | a `try` inside a loop (`for`, `for…of`, `for…in`, `while`, `do`) of the same function | driver code, specs |
| `retry-loop/catch` | a `.catch(…)` or a two-argument `.then(…)` inside such a loop | driver code, specs |
| `retry-loop/wait` | `waitForTimeout` or `setTimeout` inside such a loop | driver code, specs |
| `driver-fixed-reading/literal` | a reader (any method other than `given…`, a function, or an arrow held by a property) whose every `return` is a literal or a top-level `const` holding one, when the values are all the same or nothing is read (no call and no `await`). A yes/no reader written with early returns after reading passes. | driver code |
| `driver-locators/alt-text` | `getByAltText` | driver code |
| `driver-locators/role` | `getByRole("heading")` and `getByRole("img")` | driver code |
| `driver-locators/class` | `locator(…)` with a CSS class (`.x`, outside quotes and attribute brackets) | driver code |
| `driver-locators/attribute` | `locator(…)` on a `[class…]` or `[style…]` attribute | driver code |
| `spec-imports/value` | a value imported from a module other than `e2e/fixtures.ts`. Type-only imports are allowed from any module. | specs |
| `spec-imports/default-or-namespace` | a default or namespace import of the common fixture | specs |
| `spec-imports/renamed` | a renamed import of the common fixture | specs |
| `spec-imports/dynamic`, `spec-imports/require`, `spec-imports/re-export` | `import()`, `require`, and a re-export | specs |
| `spec-fixtures/name` | a test or hook taking any fixture but `driver`. This is an allow-list: a new fixture a spec needs is a change to this lint, so to the gate. | specs |
| `spec-fixtures/rest`, `spec-fixtures/not-destructured` | `...rest`, or the fixtures taken without destructuring | specs |
| `spec-fixtures/use-extend` | `.use` and `.extend` on any object | specs |
| `spec-fixtures/member` | `.page`, `.context`, `.request` or `.browser` (or `["page"]` and so on) on any object | specs |
| `spec-fixtures/binding` | `page`, `context`, `request` or `browser` destructured anywhere | specs |
| `spec-fixtures/cast` | any cast (`as`, other than `as const`, and `<T>x`) and any `any`. Without a cast, `tsc` keeps a spec to the `Driver` interface. | specs |
| `given-result-unused/not-statement` | a `given…` member that is not called as a statement of its own (`await driver.givenX(…);`). This also refuses `.bind`, assignment and passing the action along. | specs |
| `given-void/interface` | a `given…` member of an interface that does not return `Promise<void>` | driver code |
| `given-void/class` | a `given…` class member that is not a method declared to return `Promise<void>` | driver code |
| `setup-errors/message` | a `throw` in a `given…` method whose message does not start with `setup:` | driver code |
| `setup-errors/unseen` | a `throw` in a `given…` method whose message the lint cannot see | driver code |
| `naming-describe/title` | a top-level describe not titled with a literal `[S-xx.yy.zz] …` | `*.spec.ts` in specs |
| `naming-describe/unknown-story` | a describe's story id that is not in `requirements/requirements.json` | same |
| `naming-describe/test-outside` | a test outside a describe | same |
| `naming-describe/details` | a describe with a details argument | same |
| `naming-describe/nested-title` | a nested describe whose title is not a literal or a template (a variable, a `+`, a function only), since its tags count for every test in it | same |
| `naming-title/place` | a `test` or `test.describe` call reached from the top level through anything but blocks, describe callbacks and loops of the shape `naming-title/substitution` allows: for example one in a helper function, which at run time takes the describes (and tags) of wherever it is called, not those the lint reads | same |
| `naming-title/substitution` | a substitution in a test or describe title other than the `const` of an enclosing `for…of` over an array literal of numbers, not bound again in that loop. A tag could otherwise arrive through it. | same |
| `naming-test/title` | a test title that does not start with bracketed ids (`[S-…]`, `[A…]`, `[QR-…]`, any order), written out in a literal or at the literal start of a template | same |
| `naming-test/story-missing` | a test title without its top-level describe's story id | same |
| `naming-test/unknown-id` | an id that names no story, no row of section 15 of the design, and no row of `docs/quality-requirements.md` | same |
| `naming-test/both-tags` | a test whose title path (its title and those of the describes around it) is tagged both `@new-only` and `@legacy-only`: the projects' grep reads the whole path, so it would run nowhere | same |
| `naming-test/details` | a test with a details argument: tags and annotations go in the title, which is what the fixture's console rule and the comparison read | same |
| `naming-unique/duplicate` | a title used twice across all spec files, `e2e/pending/` included | same |
| `naming-status/tag` | `@document-status-` in a test or describe title anywhere but in a whole tag (white space or the title's ends on both sides) for 400, 404, 429 or 500. A template's substitution counts as a character, so a tag glued to one is refused. | same |
| `naming-status/not-new-only` | a test whose title path (its title and those of the describes around it, as the fixture reads them) holds `@document-status-` but not `@new-only` | same |
| `parse-error/typescript`, `parse-error/json` | a checked file that does not parse | everything checked |

**What `setup-errors` can see.** A message is seen when the thrown value is one of:

- an `Error` (or `…Error`) built in the `throw` with a literal or template message;
- a call to a function of the same file, declared or held by a `const`, every `return` of which is such an
  `Error`;
- the caught error, rethrown inside a `catch` under an `if` that checks `<error>.….startsWith("setup:")`.

Anything else is `setup-errors/unseen`, and is refused. That includes a helper from another file, a helper with
a conditional message, a message passed in a variable, and a thrown non-`Error`. A helper's first argument is
never taken for the message.

**Template titles.** A test made in a loop may have a template title. Its ids are read from the template's
literal start, and its tags from every literal part. Its substitutions may only be the loop's numbers
(`naming-title/substitution`), so no tag can arrive through one. Every test and describe sits where its
title path is the one written around it (`naming-title/place`), so the lint reads the tags Playwright gives it. Two templates count as the same title only when they are
written the same way.

**Declared document statuses.** A spec declares that a main document answers with an error status by a tag
`@document-status-NNN` in its title or a describe's (section 9). The common fixture then ignores Chromium's
console line for that document's status. The tag may sit on a describe: the fixture reads the whole title path,
and `naming-status/not-new-only` checks each test under that describe. A describe whose tests are all
`@new-only` may carry it, and needs no rule of its own.

**What the design names and what was added.** Beyond the rules the design names (retries, workers, interception,
test routes, assertions in drivers, imports and fixtures in specs, naming, the declared document status, and
`given…` returning `Promise<void>`), these were added from section 9 and the gate review of #436:

- `config-shape`, `config-parallel`, `cli-flags`;
- `spec-focus`, `spec-retry-assert`, `test-alias`;
- `given-result-unused`, `setup-errors`;
- `driver-fixed-reading`, `driver-locators`;
- the casts, bindings and allow-list of `spec-fixtures`;
- the `A…`/`QR-…` lookup and the tags of `naming-test`;
- `page-content`, `reader-http` and `driver-types` (the gate re-checks of #436);
- `parse-error`.

## What it does not check (audited at stage 9.3)

The lint reads syntax, one file at a time for most rules. The stage 9.3 audit covers the following:

- **Meaning.**
  - A driver never translates one application's output into the other's.
  - Each reader really reads what a user reads, and returns no computed stand-in. Each one is broken once on a
    scratch branch.
  - Locators by colour, and the role, name, label and text rule as a whole, including the box-title rule.
- **The allowed places.**
  - `signInFromAnotherSite` writes only the other site's form (`page-content/member` allows it).
  - The one top-level `MAIL_URL` holds the mail catcher's address and nothing else. `reader-http/fetch` trusts
    the name once `reader-http/mail-shadowed` has made sure it is bound only there.
- **What navigation returns.** A driver can still read the response that `goto()`, `reload()` or a click's
  navigation returns.
- **Names the lint does not resolve.**
  - A member reached with a non-literal key (`page[name]`). In specs the cast rule closes this. In driver code,
    `any`, `Reflect` and `globalThis` are refused, but a cast through `unknown` to a record type is not.
  - A test-route part held in a variable or built at run time other than with `+` or a template.
  - A thrown value built in another file. This is refused as `unseen`, so it reaches the audit only as a design
    question.
- **Retries not shaped as the lint sees them.** Recursion; a loop through `forEach`, `reduce` or a helper; a bare
  polling loop with no `try`, `catch` or wait.
  - A future "mail arrives" reader with a bounded polling loop would be refused by `retry-loop`. The design asks
    instead for one fixed 10-second wait, then one reading (section 9, "No mail").
- **A setup action's helper.** A literal test route must sit inside a `given…` member. A `given…` action that
  delegates to a private helper holding the route is refused (`test-route/in-string`). Name the helper `given…`,
  with `Promise<void>`. A `given…` method that calls a helper which throws, instead of throwing itself, is not
  seen.
- **Templated titles.** Each value a loop gives is not checked for uniqueness across files. Within one file,
  Playwright itself refuses a duplicate title.
- **Command lines.** A config object that is built but not exported is not read; it has no effect. A command
  built from variables in a script is read as written.
- **Behaviour.**
  - Legacy setup runs in its own context under the `rr-c4-` prefix.
  - Both drivers leave the actor signed out with no cookies.
  - A driver waits for `load` after a submit, and hovers before acting on a menu item.
  - Exact text is returned unchanged.
  - Specs never compare addresses.
- **Specs and exceptions.** Each spec whose point is that something does not happen, and each exceptions entry, is
  broken once.
- **The host block.** Its behaviour is held by the control tests in `e2e-controls/`. The lint checks only their
  config.

## Its tests

`web/test/lint/spec-lint.test.ts` checks the lint against fixtures in `scripts/checks/fixtures/spec-lint/`:

- `good/` is a small passing tree: the suite's config, the common fixture, a driver interface and class, a
  spec, a pending spec, a requirements file, the two documents the ids come from, a `package.json` and a
  workflow.
- `good-controls/` holds the control tests' config, as a layer of its own, so that a case can leave it out.
- Each other folder holds one file that replaces its counterpart and breaks one form. The `allow-…` folders hold
  patterns the lint must let through.

The tests check that:

- each case gives exactly the forms it names;
- the passing tree and the repository's own `e2e/` give none;
- every form has a refusing case, and every folder has a test;
- each form's name appears in `spec-lint.ts` exactly twice, in `FORMS` and at its one report site, so dropping a
  form's report disables exactly one place, and its fixture shows that.

Each test is titled `[A24] spec lint refuses …` or `[A24] spec lint allows …`.

The fixtures live in `scripts/checks/fixtures/`, not in `e2e/`, for two reasons:

- `e2e/tsconfig.json` type-checks every `.ts` under `e2e/`, and excluding them there would select every spec for
  the Windows legacy job (`ci/select-legacy-specs.ts`).
- ESLint, the root `tsconfig.json` and the `single-process` check already leave `scripts/checks/fixtures/`
  alone.

The two `parse-…` cases are listed in `.prettierignore`, since Prettier cannot format them.

# The spec lint (A24)

`spec-lint.ts` checks what can be checked mechanically about the parity suite: its configuration, its specs
(`e2e/specs/`, `e2e/pending/`) and its drivers (`e2e/drivers/`). It holds statement A24 of
`docs/system-design.md` (section 15) and the rules for the parity specs in section 9.

It runs in `npm run lint`, and so in the CI `lint` job, through `scripts/checks/run-all.ts` (the line
`spec-lint`). Each finding reads `file:line: message (A24, rule)`.

## How it works, and why this way

It parses each file with the TypeScript compiler API (`typescript`, already a dependency), syntax only, without
a type checker, and returns findings the way the repository checks in `scripts/checks/` do. ESLint rules were
not used because several rules are not about one file:

- titles must be unique across the spec files;
- ids must exist in `requirements/requirements.json`, `docs/system-design.md` and `docs/quality-requirements.md`;
- command lines in `package.json` files and workflows must not override the config.

ESLint lints one file at a time and does not read JSON or YAML as code.

## Rules it checks

| Rule | What it refuses | Where |
|---|---|---|
| `config-retries` | The config's `retries` is not set once, at the top level, to the literal `0`. Also refused: a config whose default export is not an object literal, and a spread at its top level. | `e2e/playwright.config.ts`, `e2e-controls/playwright.config.ts` |
| `config-workers` | The same check for `workers: 1`. | both configs |
| `config-projects` | A project that sets `retries`, `workers` or `fullyParallel`. | both configs |
| `config-parallel` | `fullyParallel` set to anything other than `false`. | both configs |
| `cli-flags` | `--retries`, `--workers`, `--fully-parallel`, or `-j <n>` on a Playwright command. | scripts in `package.json` and `e2e/package.json`; `.github/workflows/*` |
| `spec-configure` | `test.describe.configure`, `test.describe.serial`, `test.describe.parallel`, any `.retry` (for example `test.info().retry`), and `fullyParallel`. | specs |
| `spec-focus` | `.only`, `.skip`, `.fixme` and `.fail` on `test` or `test.describe`. A spec that is not ready waits in `e2e/pending/`. | specs |
| `spec-retry-assert` | `.toPass` and `.poll`, which retry an assertion. | specs |
| `no-interception` | `.route`, `.routeFromHAR`, `.unroute`, `.unrouteAll` and `.routeWebSocket`, on any object. The one exception is `.route` in `e2e/fixtures.ts` (the host block). | every `.ts` file under `e2e/` except `e2e/lint/` |
| `test-route` | `/__test/` in a string or template, unless it sits inside a `given…` member of a class in `e2e/drivers/`. | every `.ts` file under `e2e/` except `e2e/lint/` |
| `driver-assert` | The name `expect` (as an import, a call or a property), `.toPass` and `.poll`. | drivers |
| `retry-loop` | A `try`, a `.catch(…)`, `waitForTimeout` or `setTimeout` inside a `for`, `for…of`, `for…in`, `while` or `do` loop of the same function. A function nested in the loop, such as an `evaluate` callback, is not counted. | drivers, specs |
| `driver-fixed-reading` | A driver method or function (other than `given…`) whose every `return` returns a literal (`true`, `false`, a number, a string, `null`, `undefined`). | drivers |
| `driver-locators` | `getByAltText`; `getByRole("heading")` and `getByRole("img")`; `locator(…)` with a CSS class (`.x`, outside quotes and attribute brackets) or a `[class…]` or `[style…]` attribute. | drivers |
| `spec-imports` | Any import of a value from a module other than `e2e/fixtures.ts`. Type-only imports are allowed from any module. Also refused: a default import, a namespace import, a renamed import, `import()`, `require`, and a re-export. | specs |
| `spec-fixtures` | Taking `page`, `context`, `request` or `browser` in a test's or hook's arguments. Also refused: taking the arguments without destructuring them, `...rest`, `test.use`, `test.extend`, and reaching `.page`, `.context`, `.request` or `.browser` (or `["page"]` and so on) on any object. | specs |
| `given-result-unused` | A call to a `given…` method that is not a statement of its own (`await driver.givenX(…);`), so its result cannot be asserted on. | specs |
| `given-void` | A `given…` member of an interface that does not return `Promise<void>`; a `given…` member of a driver class that is not a method declared to return `Promise<void>`. | drivers (including `driver.ts`) |
| `setup-errors` | A `throw` in a `given…` method whose message is not a literal or template starting with `setup:`. | drivers |
| `naming-describe` | A top-level `test.describe` whose title is not a literal `[S-xx.yy.zz] …`; a story id that is not in `requirements/requirements.json`; a test outside a describe. | `*.spec.ts` in specs |
| `naming-test` | A test title that is not a literal starting with bracketed ids (`[S-…]`, `[A…]`, `[QR-…]`, in any order). Also refused: a title without its top-level describe's story id; an id that names no story, no row of section 15 of `docs/system-design.md`, or no row of `docs/quality-requirements.md`; a title tagged both `@new-only` and `@legacy-only`. | `*.spec.ts` in specs |
| `naming-unique` | A test title used twice across all spec files, `e2e/pending/` included. | `*.spec.ts` in specs |

"Specs" means `e2e/specs/` and `e2e/pending/`. "Drivers" means `e2e/drivers/`.

Beyond the rules the design names (retries, workers, interception, test routes, assertions in drivers, imports
and fixtures in specs, naming, and `given…` returning `Promise<void>`), these rules were added from section 9:

- `config-parallel`, `cli-flags` and the control tests' config, so that nothing overrides the one worker and no
  retries;
- `spec-focus`;
- `spec-retry-assert`;
- `given-result-unused` ("`given…` setup actions return nothing to assert on");
- `setup-errors` ("their failures start with `setup:`");
- `driver-fixed-reading` ("never return a fixed value in place of a reading"; only the all-literal case);
- `driver-locators` ("never by image, class or colour", and box titles "never by heading role");
- the existence of `A…` and `QR-…` ids, and the tag check in `naming-test`.

## What it cannot check (audited at stage 9.3)

The lint reads syntax. It does not follow aliases: for example, `const t = test; t.only(…)`, or a constant that
holds `"/__test/"`. It does not judge meaning either. The audit at stage 9.3 covers what remains:

- Drivers never translate one application's output into the other's, and never answer a request on an
  application's behalf by other means (`setContent`, or rewriting the page in `evaluate`).
- Each driver function that reads a result really reads what a user reads, and returns no fixed or computed
  stand-in. Each such function is broken once on a scratch branch, to show that its spec then fails.
- Retries that are not a `try`, `catch` or wait in a loop: recursion, a helper that loops, or polling a reader
  in a bare loop.
- Locators by colour; and that each control is found by role and name, by label or by text, as section 9
  describes. The box-title rule (exactly one match with a rendered size) is part of this.
- That legacy setup runs in a browser context of its own, closed afterwards, under the `rr-c4-` prefix, and that
  both drivers leave the actor signed out with no cookies.
- After a submit, a driver waits for `load`. Menu items are acted on by hovering first, and the pointer is moved
  away afterwards. Exact text is returned unchanged. The "no mail" wait and the prefix filter are kept. Specs
  never compare addresses.
- Each spec whose point is that something does not happen, and each entry of the exceptions file, is broken
  once to show that it bites.
- The host block's own behaviour. The control tests in `e2e-controls/` hold it; the lint checks only the
  controls' config.

## Its tests

`web/test/lint/spec-lint.test.ts` checks the lint against fixtures in `scripts/checks/fixtures/spec-lint/`:

- `good/` is a small passing tree: configs, the common fixture, a driver interface and class, a spec, a
  pending spec, a requirements file, the two documents the ids come from, a `package.json` and a workflow.
- Each other folder holds one file that replaces its counterpart in `good/` and breaks one rule.

The test expects each case to give exactly the rules it names. It also expects the lint to pass on `good/` and
on the repository's own `e2e/`, and checks that every rule has a case and every case folder has a test. Each
test is titled `[A24] spec lint refuses …` or `[A24] spec lint allows …`.

The fixtures live in `scripts/checks/fixtures/`, not in `e2e/`, for two reasons:

- `e2e/tsconfig.json` type-checks every `.ts` under `e2e/`, and excluding them there would select every spec
  for the Windows legacy job (`ci/select-legacy-specs.ts`).
- ESLint, the root `tsconfig.json` and the `single-process` check already leave `scripts/checks/fixtures/`
  alone.

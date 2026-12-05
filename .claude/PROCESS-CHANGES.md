# Process changes

The run's process skills (`workspace`, `doc-ingest`, `kb-bootstrap`, `reconcile`, `contract`, `parity-e2e`,
`ci-pipeline`) were installed outside this repository. Where one did not fit this application, the adapted copy
is under `.claude/skills/<skill>/`, and each change is listed here with its reason. The tools CI runs are the
vendored copies in `.agentic/` (see `.agentic/README.md`).

## ci-pipeline

| Change | Reason | Where |
|---|---|---|
| The Node template's `backend`, `frontend`, `e2e` and `parity` jobs became `plan`, `server`, `client`, `lint`, `e2e-new`, `e2e-legacy`, `compare` and `evidence-gate`. | The run brief's CI cost rules: cheap jobs first; one new-target job per commit whose report every gate reads; the Windows legacy job only for changed specs, the `parity-full` label, or the 3-hourly schedule when `main` has moved; a pushed commit never cancels a running legacy job. | `.github/workflows/ci.yml`, design section 8 |
| The legacy job uses the composite action `schraj/recruitments-legacy-env@v2` on `windows-2022`, trying its install step twice, each try limited to 15 minutes; a second failure is reported as infrastructure. | The brief's environment: the action's SQL Server Express install sometimes fails, and such a failure is not a test result. The limit came after a first try hung for the job's whole hour (run 47453137743, #435). | `ci.yml` (`e2e-legacy`) |
| `ci_setup.py install` and `check` are not used. | `check` recognises only the template's own jobs and hooks; the adapted workflow fails it by design. Its checks that still matter (JUnit from every test job, quoted `$JUNIT_OUTPUT`) are kept by the workflow itself and by `web/test/lint/pipeline-scripts.test.ts`. | — |
| `.agentic/VERSION` carries a hash of the vendored files instead of a source commit. | The skills are not a git checkout, so there is no commit to name. | `.agentic/README.md` |
| `scripts/merge-check.sh` checks the merge rule before every merge. | Branch protection is not set; the brief's merge rule is checked by hand. | design section 8, item 8 |
| The design-change check (`scripts/checks/design-change-log.ts`) runs in `lint`. | A gate the brief requires; the skills have none. | design section 8, item 7 |

## contract

| Change | Reason | Where |
|---|---|---|
| A work item's files are `.agent/items/<item>/contract.yaml` and `evidence.yaml`, not `.agent/contract.yaml`; the gate runs for each folder a pull request changes. | With one fixed file, an earlier item's contract stays on `main`, and every later pull request is gated on it again. | `ci/work-items.sh`, `.agentic/actions/evidence-gate/action.yml` |
| Each criterion names in `enforces` the statements (`A…`), quality requirements (`QR-…`) and stories (`S-…`) it enforces; the gate checks that each exists, that a cited test carries `[id]` and passed, and that `design` lists exactly the statements named. | The brief: "the contract names the numbered statements and quality requirements the item enforces, and its tests carry those numbers"; design section 8, item 7. | `.agentic/skills/contract/scripts/evidence_gate.py` (marked `rr-c4`), `web/test/lint/evidence-gate.test.ts` |
| The design approval is the operator's APPROVED review on the design pull request (`design_approval`), for every tier. | The brief's one human approval is the design gate. | skill text |

## parity-e2e

| Change | Reason | Where |
|---|---|---|
| The exceptions file names one test per entry by its full title, with target, kind (`legacy-bug`, `unobservable-fix`, `one-side-only`, `approved-change`), its `docs/differences.md` entry, reason and the reviewer's approval. | The brief's format for exceptions; the skill's format excused stories, not tests. | `e2e/parity-exceptions.yaml`, `ci/compare.py` |
| Specs proven ahead of their feature wait in `e2e/pending/`; `E2E_PENDING=1` makes the Playwright config run that folder instead of `e2e/specs/`. | The skill's template had no such switch, and including both folders would change the report names the comparison reads. | `e2e/playwright.config.ts` |
| The comparison is `ci/compare.py`, reading the JUnit reports of `e2e-new` and `e2e-legacy` (or the last passing scheduled legacy report), not `parity.py run`. | The new and legacy suites run in different jobs on different runners; the comparison must read reports, not start both targets. | `ci/compare.py`, `ci/legacy-baseline.sh` |
| `parity.py` reads titles through `strip_project`, which drops only a Playwright project prefix (`[legacy] `, `[new] `). | The skill's pattern also cut a describe block titled only by an id (`[QR-13] › `), so two tests could be read as one. | `.agentic/skills/parity-e2e/scripts/parity.py` (marked `rr-c4`) |
| The comparison also reads the list of tests Playwright would run (`playwright test --list`, same project, arguments and environment as the run) and fails when a listed test is missing from a report, when a report holds a test the list does not, or when a spec file under `e2e/specs/` has no test in any whole-suite list. | A spec file that fails to load, or a describe that throws, drops its tests from the JUnit report without a failure, so a comparison of reports alone stays green. | `ci/compare.py`, `.github/workflows/ci.yml` (#439) |
| A spec lint (`e2e/lint/spec-lint.ts`, run by `scripts/checks/run-all.ts` in `lint`) checks what can be checked mechanically of the spec and driver rules: no retries and one worker, no interception, no test-route reads in drivers, no HTTP or other network client in drivers except the mail catcher, specs that take only the `driver` fixture, and naming. Each rule has a fixture that breaks it; its README lists what it checks and what is left to stage 9.3. | The brief's stage 7 asks for it; the skill had none. | `e2e/lint/`, `scripts/checks/fixtures/spec-lint/` (#436) |

Pull requests: the pipeline #428, the design-change check #430, the exceptions format #431, the contract format
#434, the legacy start limits #435, the spec lint #436, the expected test titles #439; each was reviewed by a subagent that did not write it.

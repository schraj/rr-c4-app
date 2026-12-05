# CI cost

**True at:** the end of stage 10. It covers every workflow run of `schraj/rr-c4-app` up to and including run 47562917893: 151 runs in all, the first commit to `main` through pull request #472. It will be regenerated at the end of the run.

**How it is counted** (run brief, "CI cost" 7): each job's duration, from its start to its end as GitHub reports them, is rounded up to the minute. A job on Windows counts double. Jobs that never started (skipped) count nothing. The numbers come from the GitHub API (`actions/runs` and `actions/runs/<id>/jobs`), computed by a script kept in the knowledge base (`records/parity/stage10/ci_cost.py`).

## By job

| Job | Runner | Jobs run | Minutes | Counted minutes |
|---|---|---|---|---|
| `e2e-legacy` | windows-2022 | 41 | 471 | 942 |
| `e2e-new` | ubuntu-latest | 136 | 521 | 521 |
| `server` | ubuntu-latest | 146 | 453 | 453 |
| `lint` | ubuntu-latest | 147 | 189 | 189 |
| `plan` | ubuntu-latest | 148 | 148 | 148 |
| `client` | ubuntu-latest | 147 | 147 | 147 |
| `compare` | ubuntu-latest | 146 | 146 | 146 |
| `evidence-gate` | ubuntu-latest | 104 | 104 | 104 |
| **All** | | | | **2650** |

## By trigger

| Event | Counted minutes |
|---|---|
| pull_request | 2152 |
| push | 430 |
| schedule | 68 |

## The legacy job

The legacy job (`e2e-legacy`) is about 36% of the counted minutes. It ran 41 times: 36 success, 4 failure, 1 cancelled. It runs only when a pull request changes something under `e2e/`, when a pull request carries the `parity-full` label, or on the schedule when `main` has moved. On a pull request it is limited to the spec files changed or importing what changed. Because the slice has one spec file, any spec change runs the whole suite.

The five legacy jobs that did not succeed were all on pull requests, never on `main` or the schedule:
- runs 47485766822 (`wi-4/sign-in`, 2 minutes), 47494103977 (`wi-5/create-account`), 47529433588 and 47532112130 (`stage9/fix-app`) failed;
- run 47453137743 (`ci/exceptions-format`) was cancelled at 61 minutes.

Each counts in full above.

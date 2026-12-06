# CI cost

**True at:** commit `e7640d0` on `main`, after the last code change. It covers every workflow run of `schraj/rr-c4-app` up to and including run 47703388738, the scheduled run at `e7640d0` (21:21 UTC, which found the whole suite already run by the push run 47702957545 and started nothing): 201 runs in all, from the first commit to `main` through the merge of pull request #510. It was first computed at the end of stage 10 (151 runs, through #472, 2,650 counted minutes). The runs of the pull request that carries this file come after it and are not counted.

**How it is counted** (run brief, "CI cost" 7): each job's duration, from its start to its end as GitHub reports them, is rounded up to the minute. A job on Windows counts double. Jobs that never started (skipped) count nothing. The numbers come from the GitHub API (`actions/runs` and `actions/runs/<id>/jobs`), computed by a script kept in the knowledge base (`records/parity/stage10/ci_cost.py`).

## By job

| Job | Runner | Jobs run | Minutes | Counted minutes |
|---|---|---|---|---|
| `e2e-legacy` | windows-2022 | 53 | 581 | 1162 |
| `e2e-new` | ubuntu-latest | 177 | 728 | 728 |
| `server` | ubuntu-latest | 191 | 625 | 625 |
| `lint` | ubuntu-latest | 191 | 238 | 238 |
| `plan` | ubuntu-latest | 197 | 197 | 197 |
| `client` | ubuntu-latest | 191 | 191 | 191 |
| `compare` | ubuntu-latest | 191 | 191 | 191 |
| `evidence-gate` (removed in #508) | ubuntu-latest | 127 | 127 | 127 |
| `tests-ran` (added in #499) | ubuntu-latest | 29 | 29 | 29 |
| **All** | | | | **3488** |

## By trigger

| Event | Counted minutes |
|---|---|
| pull_request | 2666 |
| push | 626 |
| schedule | 196 |

## The legacy job

The legacy job (`e2e-legacy`) is about 33% of the counted minutes. It ran 53 times: 48 success, 4 failure, 1 cancelled. By trigger: 46 on pull requests, 6 on the schedule, and 1 on a push to `main` (the merge of #510; since #498 a push that changes a spec runs the whole suite).

It runs only:
- when a pull request changes something under `e2e/`;
- when a pull request carries the `parity-full` label;
- on the schedule, when `main` has moved;
- on a push to `main` that changes a spec.

The five legacy jobs that did not succeed were all on pull requests, never on `main` or the schedule, and all before the end of stage 10:
- runs 47485766822 (`wi-4/sign-in`, 2 minutes), 47494103977 (`wi-5/create-account`), 47529433588 and 47532112130 (`stage9/fix-app`) failed;
- run 47453137743 (`ci/exceptions-format`) was cancelled at 61 minutes.

Each counts in full above.

**A double run.** Opening a pull request with a label starts two runs on the same head. Their concurrency group queues the second rather than cancelling the first, so a running legacy job is never cancelled. So #510, opened with `parity-full`, ran the whole legacy suite twice: runs 47700287037 and 47700287077, about 9 minutes each, counted double. Cancelling the queued run would have left `scripts/merge-check.sh` reading a run that did nothing. Adding the label after the first run had finished would have avoided it.

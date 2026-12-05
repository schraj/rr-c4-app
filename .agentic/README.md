# Vendored process tools

Copied from the run's process skills (`ci-pipeline` installs them): the evidence gate and `parity.py`. CI uses
these copies only, so a run can be reproduced from the commit alone.

`VERSION` is the skills' version, `0.1.0-dev`. The skills are not a git checkout, so there is no source commit to
name. Instead, `+files.<hash>` is the first 12 characters of a SHA-256 over the sorted SHA-256 sums of every
tracked file in this folder except `VERSION` and this README. The sums are listed with their paths, so run the
command from the repository root:

    git ls-files .agentic | grep -v -e '^.agentic/VERSION$' -e '^.agentic/README.md$' | LC_ALL=C sort \
      | xargs shasum -a 256 | shasum -a 256

## Local changes

Marked in the code where they are made, and listed here, so an upgrade from the skills does not lose them. The
hash in `VERSION` is of the files as changed.

- `parity.py`: a spec in `pending/` is compared as "pending" (rr-c3); `strip_project` drops only a Playwright
  project prefix (`[legacy] ` or `[new] `), where the skill's pattern also cut a describe titled only by an id
  (rr-c4, the gate review of #431).
- `evidence_gate.py` and `actions/evidence-gate/action.yml`: a work item's files are
  `.agent/items/<item>/contract.yaml` and `evidence.yaml`, and the folder must be named for the contract's
  `item`; the action gates every folder a pull request changes (`ci/work-items.sh`). With `--ids-from`, each
  criterion names in `enforces` the statements (`A…`), quality requirements (`QR-…`) and stories (`S-…`) it
  enforces; each must exist in the design's section 15, `docs/quality-requirements.md` or
  `requirements/requirements.json`; for each, one of the criterion's cited tests must carry `[id]` in its title
  and have passed in the head commit's JUnit reports; and the contract's `design` lists exactly the statements
  its criteria name. A test cited from `e2e/pending/` carries nothing, since no suite runs it. A JUnit case is
  matched to a cited file by whole path segments, and a case that names its file is never matched by a stem
  (upstream also matched `x.spec.ts` against `other-x.spec.ts`'s path suffix, and any file by a shared stem).
  A cited path must be relative to the repository root and in normal form (no `./`, `..` or `//`). Known limit:
  JUnit class names are not full paths (Playwright reports a file's base name; Vitest a path relative to
  `web/`), so two test files whose paths end alike (`e2e/specs/x.spec.ts` and `e2e-controls/x.spec.ts`, or
  `web/test/a.test.ts` and `other/test/a.test.ts`), holding a test of the same title, cannot be told apart. Item folder names
  must be letters, digits, `.`, `_` and `-`. Tested in `web/test/lint/evidence-gate.test.ts`. Locally:
  `uv run .agentic/skills/contract/scripts/evidence_gate.py gate --contract .agent/items/<item>/contract.yaml
  --evidence .agent/items/<item>/evidence.yaml --junit 'reports/**/*.xml' --ids-from docs/system-design.md
  docs/quality-requirements.md requirements/requirements.json`.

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

Marked `rr-c4` where they are made, and listed here, so an upgrade from the skills does not lose them:

- `evidence_gate.py` and `actions/evidence-gate/action.yml`: a work item's files are
  `.agent/items/<item>/contract.yaml` and `evidence.yaml`, and the folder must be named for the contract's
  `item`; the action gates every folder a pull request changes (`ci/work-items.sh`). With `--ids-from`, each
  criterion names in `enforces` the statements (`A…`), quality requirements (`QR-…`) and stories (`S-…`) it
  enforces; each must exist in the design's section 15, `docs/quality-requirements.md` or
  `requirements/requirements.json`; for each, one of the criterion's cited tests must carry `[id]` in its title
  and have passed in the head commit's JUnit reports; and the contract's `design` lists exactly the statements
  its criteria name. Tested in `web/test/lint/evidence-gate.test.ts`.

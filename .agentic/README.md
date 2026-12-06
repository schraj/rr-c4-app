# Vendored parity library

`skills/parity-e2e/scripts/parity.py`, which `ci/compare.py` imports to read JUnit reports and class each test, is
vendored here so that CI needs nothing outside the repository and a run can be reproduced from the commit alone.

`VERSION` names the version it was copied at, `0.1.0-dev`, with `+files.<hash>`: the first 12 characters of a SHA-256
over the sorted SHA-256 sums of every tracked file in this folder except `VERSION` and this README. Run from the
repository root:

    git ls-files .agentic | grep -v -e '^.agentic/VERSION$' -e '^.agentic/README.md$' | LC_ALL=C sort \
      | xargs shasum -a 256 | shasum -a 256

## Local changes

Marked in the code where they are made, and listed here, so that a later copy does not lose them. The hash in
`VERSION` is of the file as changed.

- A spec in `pending/` is compared as "pending".
- `strip_project` drops only a Playwright project prefix (`[legacy] ` or `[new] `), where the original pattern also
  cut a describe titled only by an id.

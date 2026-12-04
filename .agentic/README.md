# Vendored process tools

Copied from the run's process skills (`ci-pipeline` installs them): the evidence gate and `parity.py`. CI uses
these copies only, so a run can be reproduced from the commit alone.

`VERSION` is the skills' version, `0.1.0-dev`. The skills are not a git checkout, so there is no source commit to
name. Instead, `+files.<hash>` is the first 12 characters of a SHA-256 over the sorted SHA-256 sums of every
tracked file in this folder except `VERSION` and this README. The sums are listed with their paths, so run the
command from the repository root:

    git ls-files .agentic | grep -v -e '^.agentic/VERSION$' -e '^.agentic/README.md$' | LC_ALL=C sort \
      | xargs shasum -a 256 | shasum -a 256

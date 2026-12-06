#!/usr/bin/env bash
# Whether an event runs the pipeline, and the legacy job with which spec files (docs/system-design.md, section 8).
# Writes run=, legacy= and specs= (empty: the whole suite) to $GITHUB_OUTPUT.
#   - pull request: the spec files it changed or that import what it changed (ci/select-legacy-specs.ts); the whole
#     suite with the parity-full label;
#   - push to main: the whole suite when a spec, or anything one imports, changed since the commit of the legacy
#     baseline (ci/legacy-baseline.sh, the last whole-suite legacy run on main that passed), or when there is no
#     baseline yet; otherwise no legacy job, and the comparison uses the baseline (rr-c4-app#475);
#   - manual trigger (workflow_dispatch): the whole suite;
#   - schedule: the whole suite, unless the baseline is already this commit; then nothing runs.
# Environment: EVENT, GITHUB_SHA, BASE (a pull request's base), FULL ("true" with parity-full), GH_TOKEN,
# GITHUB_REPOSITORY, GITHUB_OUTPUT. Any failing call fails the plan; it never reads as "no legacy job".
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
run=true; legacy=false; specs=""
case "$EVENT" in
  schedule)
    last=$("$here/legacy-baseline.sh" --sha)
    if [ "$last" = "$GITHUB_SHA" ]; then run=false; echo "the legacy baseline is already this commit"; else legacy=true; fi ;;
  workflow_dispatch)
    legacy=true ;;
  push)
    last=$("$here/legacy-baseline.sh" --sha)
    if [ -z "$last" ]; then
      legacy=true; echo "no legacy baseline yet"
    else
      changed=$(node "$here/select-legacy-specs.ts" "$last")
      if [ -n "$changed" ]; then legacy=true; echo "specs changed since the legacy baseline at ${last:0:7}: $(echo "$changed" | tr '\n' ' ')"; fi
    fi ;;
  pull_request)
    if [ "$FULL" = true ]; then
      legacy=true
    else
      selected=$(node "$here/select-legacy-specs.ts" "$BASE")
      specs=$(printf '%s' "$selected" | tr '\n' ' ' | sed 's/ $//')
      [ -n "$specs" ] && legacy=true
    fi ;;
  *)
    echo "unknown event $EVENT" >&2; exit 1 ;;
esac
echo "run=$run legacy=$legacy specs=${specs:-(whole suite)}"
{ echo "run=$run"; echo "legacy=$legacy"; echo "specs=$specs"; } >> "$GITHUB_OUTPUT"

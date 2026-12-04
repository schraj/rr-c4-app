#!/usr/bin/env bash
# Finds the last scheduled (whole-suite) run on main whose legacy job passed, downloads its legacy report into
# the directory given, and writes "run <id> at <commit>" to <dir>/note.txt. Needs GH_TOKEN with actions: read,
# and GITHUB_REPOSITORY.
#
# It fails closed. Every scheduled run on main is searched, newest first, through every page. Any failing gh call
# ends the script with an error, so the comparison step fails rather than compare nothing. The directory is
# left empty, with exit 0, only when the whole history has been read and no scheduled run's legacy job
# ("e2e-legacy") has ever passed: the time before the first scheduled whole-suite run.
set -euo pipefail
dir="$1"
mkdir -p "$dir"
# Captured into a variable first: a failure inside $(…) in a for list would not stop the script.
runs=$(gh api --paginate "repos/$GITHUB_REPOSITORY/actions/workflows/ci.yml/runs?branch=main&event=schedule&per_page=100" \
         --jq '.workflow_runs[] | select(.status == "completed") | "\(.id) \(.head_sha)"')
searched=0
while read -r run sha; do
  [ -z "$run" ] && continue
  searched=$((searched + 1))
  jobs=$(gh api --paginate "repos/$GITHUB_REPOSITORY/actions/runs/$run/jobs?per_page=100" \
           --jq '.jobs[] | select(.name == "e2e-legacy") | .conclusion')
  if [ "$jobs" = "success" ]; then
    gh run download "$run" -R "$GITHUB_REPOSITORY" -n legacy-report -D "$dir"
    echo "run $run at ${sha:0:7}" > "$dir/note.txt"
    echo "legacy baseline: run $run at ${sha:0:7}"
    exit 0
  fi
done <<< "$runs"
echo "no scheduled whole-suite legacy run on main has passed yet ($searched completed scheduled runs searched)"

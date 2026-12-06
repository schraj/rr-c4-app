#!/usr/bin/env bash
# Finds the legacy baseline: the last run on main whose legacy job ("e2e-legacy") passed, whatever started it (the
# schedule, a push, or the manual trigger). On main the legacy job always runs the whole suite (ci/plan.sh selects
# spec files only for a pull request), and the report's selection.txt is checked to say so. A pull request's run
# never counts, even with parity-full: its head is not main. Needs GH_TOKEN with actions: read, and
# GITHUB_REPOSITORY.
#
# Usage: ci/legacy-baseline.sh <dir>   downloads the run's legacy report into <dir>, writes "run <id> at <commit>"
#                                      to <dir>/note.txt
#        ci/legacy-baseline.sh --sha   prints the run's commit only, or nothing when there is none
#
# It fails closed. Every completed run on main is searched, newest first, through every page. Any failing gh call
# ends the script with an error, so the step using it fails rather than compare nothing. Nothing is found, with
# exit 0, only when the whole history has been read and no such run has ever passed.
set -euo pipefail
mode="$1"
# Captured into a variable first: a failure inside $(…) in a for list would not stop the script.
runs=$(gh api --paginate "repos/$GITHUB_REPOSITORY/actions/workflows/ci.yml/runs?branch=main&status=completed&per_page=100" \
         --jq '.workflow_runs[] | select(.event == "schedule" or .event == "push" or .event == "workflow_dispatch")
               | "\(.id) \(.head_sha)"')
searched=0
while read -r run sha; do
  [ -z "$run" ] && continue
  searched=$((searched + 1))
  jobs=$(gh api --paginate "repos/$GITHUB_REPOSITORY/actions/runs/$run/jobs?per_page=100" \
           --jq '.jobs[] | select(.name == "e2e-legacy") | .conclusion')
  if [ "$jobs" = "success" ]; then
    if [ "$mode" = --sha ]; then echo "$sha"; exit 0; fi
    mkdir -p "$mode"
    gh run download "$run" -R "$GITHUB_REPOSITORY" -n legacy-report -D "$mode"
    if [ "$(cat "$mode/selection.txt" 2>/dev/null)" != "(whole suite)" ]; then
      echo "run $run's legacy report is not the whole suite; it cannot be the baseline" >&2
      exit 1
    fi
    echo "run $run at ${sha:0:7}" > "$mode/note.txt"
    echo "legacy baseline: run $run at ${sha:0:7}"
    exit 0
  fi
done <<< "$runs"
[ "$mode" = --sha ] || { mkdir -p "$mode"; echo "no whole-suite legacy run on main has passed yet ($searched completed runs searched)"; }

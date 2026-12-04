#!/usr/bin/env bash
# Finds the last scheduled (whole-suite) run on main whose legacy job passed, downloads its legacy report into
# the directory given, and writes "run <id> at <commit>" to <dir>/note.txt. Leaves the directory empty when no
# such run exists yet. Needs GH_TOKEN with actions: read, and GITHUB_REPOSITORY.
set -euo pipefail
dir="$1"
mkdir -p "$dir"
for run in $(gh run list -R "$GITHUB_REPOSITORY" --workflow ci.yml --branch main --event schedule --limit 100 \
              --json databaseId --jq '.[].databaseId'); do
  legacy=$(gh run view "$run" -R "$GITHUB_REPOSITORY" --json jobs --jq '.jobs[] | select(.name == "e2e-legacy") | .conclusion')
  if [ "$legacy" = "success" ]; then
    gh run download "$run" -R "$GITHUB_REPOSITORY" -n legacy-report -D "$dir"
    sha=$(gh run view "$run" -R "$GITHUB_REPOSITORY" --json headSha --jq .headSha)
    echo "run $run at ${sha:0:7}" > "$dir/note.txt"
    echo "legacy baseline: run $run at ${sha:0:7}"
    exit 0
  fi
done
echo "no scheduled whole-suite legacy run on main has passed yet"

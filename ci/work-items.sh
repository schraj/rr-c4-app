#!/usr/bin/env bash
# The work items a pull request carries: each folder .agent/items/<item>/ in which the pull request changes a
# file, and which still exists at its head. One folder per line. Usage: ci/work-items.sh <base commit>
set -euo pipefail
base="$1"
git rev-parse --verify --quiet "$base^{commit}" > /dev/null || { echo "unknown base commit: $base" >&2; exit 1; }
changed=$(git -c core.quotePath=false diff --name-only "$base"...HEAD -- .agent/items/)
printf '%s\n' "$changed" | awk -F/ 'NF >= 4 { print $1 "/" $2 "/" $3 }' | sort -u | while read -r dir; do
  # An item is a Beads id: a name the workflow and the action can pass as one word.
  [[ "${dir#.agent/items/}" =~ ^[A-Za-z0-9._-]+$ ]] || { echo "work item folder with an unusable name: $dir" >&2; exit 1; }
  [ -d "$dir" ] && echo "$dir"
done
exit 0

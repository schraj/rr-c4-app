#!/usr/bin/env bash
# The merge rule, checked for a pull request's current head commit (branch protection is not set, so this is run
# before every merge). Prints "mergeable" and exits 0, or prints each reason not and exits 1.
#   - every job of the head commit's latest CI run has finished, and none failed or was cancelled;
#   - server, client, lint, e2e-new and compare passed;
#   - the legacy job passed when it was needed (the pull request changes a parity spec, or what one imports,
#     or carries the parity-full label);
#   - main's last scheduled legacy run is green, infrastructure failures set aside (none yet counts as green).
# Usage: scripts/merge-check.sh <pull request number>
set -euo pipefail
pr="$1"
repo="${GITHUB_REPOSITORY:-schraj/rr-c4-app}"
reasons=()
head=$(gh pr view "$pr" -R "$repo" --json headRefOid --jq .headRefOid)
labels=$(gh pr view "$pr" -R "$repo" --json labels --jq '[.labels[].name] | join(",")')
run=$(gh run list -R "$repo" --workflow ci.yml --commit "$head" --event pull_request --limit 20 \
        --json databaseId,createdAt --jq 'sort_by(.createdAt) | last | .databaseId // empty')
if [ -z "$run" ]; then
  reasons+=("no CI run for the head commit ${head:0:7}")
else
  jobs=$(gh run view "$run" -R "$repo" --json jobs --jq '.jobs[] | "\(.name)=\(.status)/\(.conclusion)"')
  conclusion_of() { printf '%s\n' "$jobs" | sed -n "s/^$1=//p" | head -n1; }
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    name="${line%%=*}"; state="${line#*=}"
    case "$state" in
      completed/success|completed/skipped) ;;
      completed/*) reasons+=("job $name: ${state#completed/}") ;;
      *) reasons+=("job $name: still ${state%%/*}") ;;
    esac
  done <<< "$jobs"
  for required in server client lint e2e-new compare; do
    [ "$(conclusion_of "$required")" = "completed/success" ] || reasons+=("job $required has not passed on ${head:0:7}")
  done
  # The workflow's own selection decides whether the legacy job was needed: it starts the job when the pull
  # request changes a parity spec or what one imports (ci/select-legacy-specs.ts), or carries parity-full.
  needed=no
  case ",$labels," in *",parity-full,"*) needed=yes ;; esac
  [ "$(conclusion_of e2e-legacy)" != "completed/skipped" ] && [ -n "$(conclusion_of e2e-legacy)" ] && needed=yes
  if [ "$needed" = yes ] && [ "$(conclusion_of e2e-legacy)" != "completed/success" ]; then
    reasons+=("the legacy job was needed and has not passed on ${head:0:7}")
  fi
fi
last=$(gh run list -R "$repo" --workflow ci.yml --branch main --event schedule --status completed --limit 1 \
         --json databaseId --jq '.[0].databaseId // empty')
if [ -n "$last" ]; then
  legacy=$(gh run view "$last" -R "$repo" --json jobs --jq '.jobs[] | select(.name == "e2e-legacy") | .conclusion')
  infra=$(gh run view "$last" -R "$repo" --json jobs --jq '.jobs[] | select(.name == "e2e-legacy") | .steps[] | select(.name == "Legacy environment (second try)") | .conclusion')
  if [ "$legacy" = "failure" ] && [ "$infra" != "failure" ]; then
    reasons+=("main's last scheduled legacy run ($last) is red: only its fix may merge, on a parity-full pass of its own head")
  fi
fi
if [ ${#reasons[@]} -eq 0 ]; then echo "mergeable"; exit 0; fi
printf 'not mergeable: %s\n' "${reasons[@]}"
exit 1

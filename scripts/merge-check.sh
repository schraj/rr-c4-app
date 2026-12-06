#!/usr/bin/env bash
# The merge rule, checked for a pull request's current head commit (branch protection is not set, so this is run
# before every merge). Prints "mergeable" and exits 0, or prints each reason not and exits 1.
#   - the head commit's latest CI run that did work (a label other than parity-full starts a run in which
#     every job is skipped; such runs are passed over) has finished, and no job failed or was cancelled;
#   - server, client, lint, e2e-new, tests-ran and compare passed;
#   - the legacy job passed when it was needed (the pull request changes a parity spec, or what one imports,
#     or carries the parity-full label);
#   - main's last decisive whole-suite run is green. The whole legacy suite runs on main on the schedule, on a
#     push that changed a spec since the legacy baseline, and on the manual trigger (ci/plan.sh, rr-c4-app#475).
#     A scheduled run is decisive when it did work (main had moved) and gave a result; a push or manual run, when
#     its legacy job ran. Runs cancelled before their plan completed, and runs whose legacy environment failed to
#     start twice (an infrastructure failure) while every job of the new side passed, are passed over, so the run
#     before them decides. A pull request's run is never read.
#     None yet counts as green. When it is red, only its fix may merge: a pull request carrying parity-full
#     whose own legacy job and comparison passed on its head.
# Usage: scripts/merge-check.sh <pull request number>
set -euo pipefail
pr="$1"
repo="${GITHUB_REPOSITORY:-schraj/rr-c4-app}"
reasons=()

# "name=status/conclusion" per job of a run.
jobs_of() { gh api --paginate "repos/$repo/actions/runs/$1/jobs?per_page=100" --jq '.jobs[] | "\(.name)=\(.status)/\(.conclusion)"'; }
state_in() { printf '%s\n' "$1" | sed -n "s/^$2=//p" | head -n1; }

head=$(gh pr view "$pr" -R "$repo" --json headRefOid --jq .headRefOid)
labels=$(gh pr view "$pr" -R "$repo" --json labels --jq '[.labels[].name] | join(",")')
full=no
case ",$labels," in *",parity-full,"*) full=yes ;; esac

candidates=$(gh run list -R "$repo" --workflow ci.yml --commit "$head" --event pull_request --limit 50 \
               --json databaseId,createdAt --jq 'sort_by(.createdAt) | reverse | .[].databaseId')
run=""; jobs=""
for id in $candidates; do
  j=$(jobs_of "$id")
  # A run whose plan job was skipped did no work (a label other than parity-full).
  if [ "$(state_in "$j" plan)" != "completed/skipped" ]; then run="$id"; jobs="$j"; break; fi
done
pr_legacy_passed=no
if [ -z "$run" ]; then
  reasons+=("no CI run that did work for the head commit ${head:0:7}")
else
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    name="${line%%=*}"; state="${line#*=}"
    case "$state" in
      completed/success|completed/skipped) ;;
      completed/*) reasons+=("job $name: ${state#completed/}") ;;
      *) reasons+=("job $name: still ${state%%/*}") ;;
    esac
  done <<< "$jobs"
  for required in server client lint e2e-new tests-ran compare; do
    [ "$(state_in "$jobs" "$required")" = "completed/success" ] || reasons+=("job $required has not passed on ${head:0:7} (run $run)")
  done
  # The workflow's own selection decides whether the legacy job was needed: it starts the job when the pull
  # request changes a parity spec or what one imports (ci/select-legacy-specs.ts), or carries parity-full.
  legacy_state="$(state_in "$jobs" e2e-legacy)"
  needed=$full
  [ -n "$legacy_state" ] && [ "$legacy_state" != "completed/skipped" ] && needed=yes
  if [ "$needed" = yes ] && [ "$legacy_state" != "completed/success" ]; then
    reasons+=("the legacy job was needed and has not passed on ${head:0:7} (run $run)")
  fi
  [ "$legacy_state" = "completed/success" ] && [ "$(state_in "$jobs" compare)" = "completed/success" ] && pr_legacy_passed=yes
fi

# main's last decisive whole-suite run.
mainruns=$(gh api --paginate "repos/$repo/actions/workflows/ci.yml/runs?branch=main&status=completed&per_page=100" \
             --jq '.workflow_runs[] | select(.event == "schedule" or .event == "push" or .event == "workflow_dispatch")
                   | "\(.id) \(.conclusion) \(.event)"')
decisive=""; decisive_conclusion=""; decisive_kind=""
while read -r id conclusion event; do
  [ -z "$id" ] && continue
  j=$(jobs_of "$id")
  # A cancelled run that never got past its plan (a pending run a newer one replaced) carries no result. One
  # cancelled after its work started (by hand, or a job past its time limit) is a result: red.
  if [ "$conclusion" = cancelled ] && { [ -z "$j" ] || [ "$(state_in "$j" plan)" != "completed/success" ]; }; then continue; fi
  # main had not moved: the plan passed and started nothing. A plan that failed is a red run.
  [ "$(state_in "$j" plan)" = "completed/success" ] && [ "$(state_in "$j" server)" = "completed/skipped" ] && continue
  # A push or manual run whose plan started no legacy job ran no whole suite: it decides nothing here.
  if [ "$event" != schedule ] && [ "$(state_in "$j" plan)" = "completed/success" ]; then
    case "$(state_in "$j" e2e-legacy)" in ""|completed/skipped) continue ;; esac
  fi
  infra=$(gh api "repos/$repo/actions/runs/$id/jobs?per_page=100" \
            --jq '.jobs[] | select(.name == "e2e-legacy") | .steps[] | select(.name == "Legacy environment (second try)") | .conclusion')
  # Infrastructure: the second try failed, or was killed at its limit (the run then ends as failure, since the
  # outcome step fails). A run cancelled by hand while the second try ran is a result, as above: red. It is passed
  # over only when every job but the legacy side (e2e-legacy, and compare and evidence-gate, which need its report)
  # passed or was skipped: a red job of the new side is a result, and the run is red.
  case "$infra/$conclusion" in
    failure/*|cancelled/failure)
      new_side_ok=yes
      while IFS= read -r line; do
        [ -z "$line" ] && continue
        case "${line%%=*}" in e2e-legacy|compare|evidence-gate) continue ;; esac
        case "${line#*=}" in completed/success|completed/skipped) ;; *) new_side_ok=no ;; esac
      done <<< "$j"
      [ "$new_side_ok" = yes ] && continue ;;
  esac
  decisive="$id"; decisive_conclusion="$conclusion"
  case "$event" in schedule) decisive_kind=scheduled ;; push) decisive_kind=push ;; *) decisive_kind=manual ;; esac
  break
done <<< "$mainruns"
if [ -n "$decisive" ] && [ "$decisive_conclusion" != success ]; then
  if [ "$full" = yes ] && [ "$pr_legacy_passed" = yes ]; then
    echo "main's last $decisive_kind run ($decisive) is red ($decisive_conclusion): merging only as its fix, on the parity-full pass of run $run"
  else
    reasons+=("main's last $decisive_kind run ($decisive) is red ($decisive_conclusion): only its fix may merge, on a parity-full pass of its own head")
  fi
fi

if [ ${#reasons[@]} -eq 0 ]; then echo "mergeable (run $run on ${head:0:7})"; exit 0; fi
printf 'not mergeable: %s\n' "${reasons[@]}"
exit 1

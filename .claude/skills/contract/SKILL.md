---
name: contract
description: Write a risk-tiered contract (the Definition of Done) for a work item before implementing it, and after implementing, fill the evidence manifest and run the evidence gate locally. Use when a work item is ready to be worked, and again before marking its PR ready for review.
argument-hint: "write <work item or story id> | evidence | gate"
allowed-tools: Bash(uv run ${CLAUDE_SKILL_DIR}/scripts/evidence_gate.py *)
---

# Contracts and the evidence gate

The contract makes "done" checkable: acceptance criteria, a test plan, and the evidence each criterion needs. The evidence manifest maps each criterion to proof. A CI gate fails the PR when any criterion has no acceptable proof, so reviewers judge the approach and the diff, not whether testing happened.

Read first: `${CLAUDE_SKILL_DIR}/references/contract-format.md` (file formats, tiers, evidence kinds). Tool: `uv run .agentic/skills/contract/scripts/evidence_gate.py` (`-h` for all commands; `uv` fetches its one dependency), the copy CI runs.

**rr-c4 adaptation** (`.claude/PROCESS-CHANGES.md`): a work item's files are `.agent/items/<item>/contract.yaml` and `evidence.yaml`, in a folder named for the item (a Beads id); every criterion names in `enforces` what it enforces. Below, `<dir>` is that folder.

## `write` — before implementation

1. **Gather.** Read the work item and its comments. If it names requirements stories (or a requirements set exists at `<workspace>/knowledge/requirements/requirements.json`), read the stories it changes and the stories that touch the same code. Read the code the change will touch. When rewriting a legacy system, use its code for the business rules, not for the UI: design screens and flows from the stories, and don't port legacy markup, page structure or navigation.
2. **Criteria.** Write observable outcomes, one per criterion. Seed from the stories' acceptance criteria; add what the change introduces; add regression criteria for existing behavior the change could break. Each criterion gets a test plan (`unit`, `integration`, `e2e`, or `manual` only when nothing else is possible) and the evidence kinds it needs.
3. **Tier.** Propose `light`, `standard` or `full` with a one-paragraph `tier_reason` naming the scope and the code areas touched. Check `.agent/risk.yaml` if it exists: `evidence_gate.py tier --base <base branch>` prints the minimum tier for the files changed so far; you can't go below it. When unsure, propose the higher tier. Full tier also needs `rollback` and `data_checks`.
4. **Check.** `evidence_gate.py check-contract --contract <dir>/contract.yaml` validates the contract. Fix every error.
5. **Review by tier.**
   - light: commit the contract with the work; no wait.
   - standard: post the contract (rendered as a list) on the work item and ask for a quick review. Start once it's acknowledged, or as the workflow says.
   - full: post it and **stop until a human signs off**. In the PR, sign-off is the `contract-approved` label added by a human. Never add that label yourself.
   - **Design-gated builds (rr-c2):** the one human approval is the design gate: an approving pull-request review by the operator (`schraj`) on the design PR. Every criterion, at every tier, names in `enforces: [A…, QR-…, S-…]` the statements of `docs/system-design.md` section 15, the quality requirements of `docs/quality-requirements.md` and the stories it enforces; for each, one of the criterion's cited tests carries `[id]` in its title. The contract's `design: [A1, …]` lists exactly the statements its criteria name (the gate checks both). Post it on the work item and proceed without waiting. For full tier, `design_approval: "#<PR>"` names the design PR; the CI gate looks up that PR's reviews and accepts an APPROVED review by a login in `design-approvers` in place of `contract-approved`. A contract that needs a decision the design does not cover still stops for a human.
6. Commit `<dir>/contract.yaml` as the first commit of the branch, so the PR diff shows it.

## `evidence` — after implementation

1. Run the tests locally with JUnit output (e.g. `pytest --junitxml=reports/junit.xml`, Playwright's `junit` reporter, `dotnet test --logger junit`).
2. `evidence_gate.py scaffold --contract <dir>/contract.yaml --evidence <dir>/evidence.yaml` writes the evidence file with one entry per criterion (it refuses to overwrite). Fill each entry with the tests, artifacts or notes that prove it. Reference real tests by `path::name`; never cite a test that doesn't exercise the criterion.
3. `evidence_gate.py gate --contract <dir>/contract.yaml --evidence <dir>/evidence.yaml --junit 'reports/**/*.xml' --base <base branch> --ids-from docs/system-design.md docs/quality-requirements.md requirements/requirements.json` runs the same checks as CI (in CI, on the head commit's JUnit reports of `server`, `client`, `lint` and `e2e-new`). A cited path is relative to the repository root, in normal form; a test under `e2e/pending/` is not evidence. Fix every failure by adding the missing test or proof, not by weakening the contract. If the contract was wrong, change it openly, say why in the PR, and for full tier ask for sign-off again.
4. Commit the manifest (and any artifacts) with the PR.

## `gate` — in CI

The `evidence-gate` GitHub Action (in this plugin's repo under `actions/evidence-gate/`) runs after the test jobs, on their JUnit reports, and writes a per-criterion table to the job summary. See `actions/evidence-gate/README.md`.

## Quality bar

- A criterion without a test plan is a wish, not a criterion.
- Evidence must exercise the criterion. A passing test that doesn't touch it is worse than a missing one: it hides the gap.
- Keep secrets and personal data out of contracts, notes and artifacts.

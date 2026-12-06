// workflow-failures (docs/system-design.md, section 8, item 6): no workflow lets a failing step pass. It reads each
// file under .github/workflows/ as YAML, as GitHub does, so a key is seen however it is written (quoted, on one
// line, as a flow mapping, as an explicit key), and checks an allow-list:
//   - `continue-on-error` only on the steps ALLOWED names, never on a job;
//   - `shell`, wherever it is set (a step, a job's or the workflow's `defaults.run`), only plain `bash`, which GitHub
//     runs as `bash -eo pipefail`;
//   - no `if` on a step that runs a gate (the comparison, the tests, the lint, the checks, the secret scan, the
//     evidence gate), except a condition that only widens it (`!cancelled()`, `always()`) or a step ALLOWED names;
//   - in a step's script: no `${{ … }}` (values reach a script through `env:`, so an expression cannot write shell);
//     `||` or a pipe only on a line ALLOWED lists exactly; no `set +` and no `shopt`; `exit` only with 1; and no
//     interpreter given code to run (`bash -c`, `sh -xc`, `node -e`, `python -c`, however its options are written).
// What it does not see is named in section 8: a failing command hidden by `&&` followed by another line, by `!`, by
// `if cmd; then`, or inside `$(cmd)`; the gate pull request's review reads for those.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isMap, isScalar, isSeq, LineCounter, parseDocument, type Node as YamlNode, type YAMLMap } from "yaml";
import { isUnder, listFiles } from "./files.ts";

const SET_PLUS = /(^|[\s;&|(])set\s+\+/;
const SHOPT = /(^|[\s;&|(])shopt\b/;
const EXIT = /(?<![\w$-])exit(?![\w-])\s*([^\s;)&|]*)/g;
/** An interpreter given code on its command line: a shell's -c (alone or among other short options, after any
 * long ones), node's -e, -p, --eval or --print, python's -c. */
const INTERPRETER_CODE =
  /(?<![\w./-])(?:(?:ba|da|z|k)?sh|node|python3?|perl|ruby|pwsh|powershell)\b(?:\s+--?[\w-]+)*\s+(?:-[a-zA-Z]*[cep][a-zA-Z]*|--eval|--print|--command|-Command)\b/;
const WIDENING = new Set(["${{ !cancelled() }}", "${{ always() }}", "!cancelled()", "always()"]);
/** What makes a step a gate: the command it runs or the action it uses. */
const GATE =
  /ci\/compare\.py|ci\/tests-ran\.ts|ci\/fetch-approvals\.py|scripts\/checks\/run-all\.ts|scripts\/merge-check\.sh|\bvitest\b|playwright test|\beslint\b|npm run typecheck|gitleaks|evidence-gate|npm run test:ci/;

/** Each allowance, with the reason the workflow needs it. Script lines are matched exactly, trimmed. */
export const ALLOWED = {
  continueOnError: new Map<string, string>([
    [
      "Legacy environment (first try)",
      "the environment action fails now and then while installing SQL Server Express; the second try runs if the first fails, and two failures end the job as infrastructure",
    ],
    [
      "download-artifact legacy-report",
      "the legacy job may have failed before uploading its report; the comparison then fails closed on the missing report",
    ],
    [
      "Expected legacy titles at the head (for the spec files taken from the baseline)",
      "a failure leaves the list missing or holding the load error, and the comparison fails closed on either, with its summary",
    ],
  ]),
  operatorLines: new Map<string, string>([
    [
      "choco uninstall nuget.commandline -y --no-progress || true",
      "the runner may not have the package; its absence is what the step wants",
    ],
    [
      'note="$(cat reports/baseline/note.txt 2>/dev/null || true)"',
      "there is no baseline note when the legacy job ran in this run",
    ],
    [
      'cat parity-summary.md >> "$GITHUB_STEP_SUMMARY" || true',
      "the summary is a copy for the run page; the Compare step before it has already decided",
    ],
    [
      'echo "$GITLEAKS_LINUX_X64_SHA256  $archive" | sha256sum -c -',
      "sha256sum is the last command of the pipe, so its status is the step's",
    ],
    [
      '--report-format json --report-path "$RUNNER_TEMP/planted.json" || status=$?',
      "the status is kept and must be 3 (a finding) on the next line, which exits 1 otherwise",
    ],
    [
      "items=$(printf '%s' \"$list\" | tr '\\n' ' ')",
      "a list's newlines become spaces; the step runs under bash -eo pipefail, and work-items.sh's failure fails it on the line before",
    ],
  ]),
  conditionalSteps: new Map<string, string>([
    [
      "Expected legacy titles at the head (for the spec files taken from the baseline)",
      "it is needed only when legacy tests come from the baseline; when it does not run, the legacy job ran the whole suite in this run",
    ],
    [
      "evidence-gate",
      "the evidence gate is a record for work items (the run brief); it runs when the pull request changes a work item's folder",
    ],
  ]),
};

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** A step's name, or "<action> <artifact>" for an unnamed step (the artifact named under `with`). */
function nameOf(step: Record<string, Json>): string | undefined {
  if (typeof step["name"] === "string") return step["name"];
  if (typeof step["uses"] !== "string") return undefined;
  const action = step["uses"].split("@")[0]?.split("/").at(-1) ?? "";
  const withs = step["with"];
  const artifact = withs && typeof withs === "object" && !Array.isArray(withs) ? withs["name"] : undefined;
  return typeof artifact === "string" ? `${action} ${artifact}` : action;
}

const isTrue = (value: Json | undefined) => value !== undefined && value !== false && value !== "false";

export function check(root: string): string[] {
  const errors: string[] = [];
  for (const file of listFiles(root).filter((f) => isUnder(f, ".github/workflows") && /\.ya?ml$/.test(f))) {
    const lineCounter = new LineCounter();
    const doc = parseDocument(readFileSync(join(root, file), "utf8"), { lineCounter, uniqueKeys: false });
    const lineOf = (node: YamlNode | null | undefined) =>
      node?.range ? lineCounter.linePos(node.range[0]).line : 0;
    const at = (node: YamlNode | null | undefined) => `${file}:${lineOf(node)}`;
    if (doc.errors.length > 0) {
      errors.push(`${file}: not readable as YAML (${doc.errors[0]?.message ?? "?"})`);
      continue;
    }
    const shellOf = (map: unknown, where: string) => {
      const shell = (map as Record<string, Json> | undefined)?.["shell"];
      if (shell !== undefined && shell !== "bash")
        errors.push(`${where}: shell "${String(shell)}"; only bash, run as bash -eo pipefail, stops on a failure`);
    };
    const workflow = doc.toJS() as Record<string, Json>;
    shellOf((workflow["defaults"] as Record<string, Json> | undefined)?.["run"], `${file}: defaults`);
    const jobs = doc.get("jobs", true);
    if (!isMap(jobs)) continue;
    for (const jobPair of jobs.items) {
      const jobNode = jobPair.value;
      if (!isMap(jobNode)) continue;
      const job = jobNode.toJSON() as Record<string, Json>;
      const jobName = isScalar(jobPair.key) ? String(jobPair.key.value) : "?";
      if (isTrue(job["continue-on-error"]))
        errors.push(`${at(jobNode)}: continue-on-error on job ${jobName} lets a whole job fail unseen`);
      shellOf((job["defaults"] as Record<string, Json> | undefined)?.["run"], `${at(jobNode)}: job ${jobName}'s defaults`);
      const steps = (jobNode as YAMLMap).get("steps", true);
      if (!isSeq(steps)) continue;
      for (const stepNode of steps.items) {
        if (!isMap(stepNode)) continue;
        const step = stepNode.toJSON() as Record<string, Json>;
        const name = nameOf(step);
        const where = at(stepNode);
        const label = `step "${name ?? "?"}"`;
        if (isTrue(step["continue-on-error"]) && !ALLOWED.continueOnError.has(name ?? ""))
          errors.push(`${where}: continue-on-error in ${label}, which is not one allowed to continue`);
        shellOf(step, `${where}: ${label}`);
        const run = typeof step["run"] === "string" ? step["run"] : "";
        const condition = step["if"];
        if (
          condition !== undefined &&
          !WIDENING.has(String(condition).trim()) &&
          GATE.test(`${run}\n${String(step["uses"] ?? "")}`) &&
          !ALLOWED.conditionalSteps.has(name ?? "")
        )
          errors.push(`${where}: an if: on ${label}, which runs a gate; a gate step always runs`);
        if (run.includes("${{"))
          errors.push(`${where}: an expression in the script of ${label}; pass the value through env: instead`);
        for (const raw of run.split("\n")) {
          const line = raw.replace(/(^|\s)#.*$/, "").trim();
          if (line === "") continue;
          const quoted = `${label}: ${line.length > 80 ? `${line.slice(0, 80)}…` : line}`;
          if (line.includes("|") && !ALLOWED.operatorLines.has(line))
            errors.push(`${where}: a shell operator that can hide a failure (|| or a pipe), not allowed by name, in ${quoted}`);
          if (SET_PLUS.test(line)) errors.push(`${where}: set + switches off the shell's failure on error, in ${quoted}`);
          if (SHOPT.test(line)) errors.push(`${where}: shopt can switch off the shell's failure on error, in ${quoted}`);
          for (const exit of line.matchAll(EXIT))
            if (exit[1] !== "1") errors.push(`${where}: exit ${exit[1] || "(last status)"}; a step exits only with 1, in ${quoted}`);
          if (INTERPRETER_CODE.test(line))
            errors.push(`${where}: an interpreter given code to run (-c, -e), whose failures this check cannot read, in ${quoted}`);
        }
      }
    }
  }
  return errors;
}

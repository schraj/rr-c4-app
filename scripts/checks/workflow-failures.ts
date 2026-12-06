// workflow-failures (docs/system-design.md, section 8, item 6): no workflow lets a failing step pass. It is an
// allow-list. In every file under .github/workflows/:
//   - `continue-on-error` is refused except on the steps ALLOWED names, and never at a job's level;
//   - a line that uses a shell operator able to hide a status (`||`, or a pipe `|`, whose status is the last
//     command's) is refused unless ALLOWED lists it exactly; `${{ … }}` expressions and YAML block indicators
//     (`run: |`) are not shell;
//   - `set +` (any option: `+e`, `+o errexit`, `+o pipefail`) is refused, and so is `exit` with any status but 1;
//   - a `shell:` other than plain `bash` (which GitHub runs as `bash -eo pipefail`) is refused;
//   - an `if:` on a step that runs a gate (the comparison, the tests, the lint, the checks, the secret scan, the
//     evidence gate) is refused unless ALLOWED names the step, so a gate cannot be switched off by a condition;
//     `!cancelled()` and `always()`, which only make a step run after an earlier failure too, are allowed;
//   - what would hide one of these from a line-by-line reading is refused: a string literal inside `${{ … }}`
//     holding a shell character (Actions writes it into the script), a quoted key (`"if": false`), a step written
//     on one line as a flow mapping (`- { … }`), `shopt -u` and `bash -c` or `sh -c`.
// What it does not see is named in section 8: a failing command hidden by `&&`, `!`, `if cmd`, or `$(cmd)`.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isUnder, listFiles } from "./files.ts";

const CONTINUE = /^\s*-?\s*continue-on-error\s*:/;
/** The first line of a step: "- name:", "- uses:", "- run:", "- id:", "- if:", "- shell:" or "- env:". */
const STEP_START = /^(\s*)- (name|uses|run|id|if|shell|env|with|working-directory|timeout-minutes)\s*:/;
/** A YAML key whose value is a block scalar: `run: |`, `script: >-`. */
const BLOCK_INDICATOR = /^\s*(- )?[\w-]+\s*:\s*[|>][-+]?\s*$/;
const SET_PLUS = /(^|[\s;&|(])set\s+\+/;
const EXIT = /(?<![\w$-])exit(?![\w-])\s*([^\s;)&|]*)/g;
const SHELL = /(?:^|[\s{,])shell\s*:\s*([^,}]+)/;
const SHELL_IN_LITERAL = /[|;&$`<>\n]/;
const QUOTED_KEY = /^\s*-?\s*["'][\w-]+["']\s*:/;
const FLOW_STEP = /^\s*-\s*\{/;
const SHELL_ESCAPES = /\bshopt\s+-u|\b(ba)?sh\s+-c\b/;
const IF = /^\s*-?\s*if\s*:\s*(.*?)\s*$/;
/** Conditions that only widen when a step runs: after an earlier failure too. */
const WIDENING = new Set(["${{ !cancelled() }}", "${{ always() }}", "!cancelled()", "always()"]);
/** What makes a step a gate: the command it runs or the action it uses. */
const GATE =
  /ci\/compare\.py|ci\/tests-ran\.ts|ci\/fetch-approvals\.py|scripts\/checks\/run-all\.ts|scripts\/merge-check\.sh|\bvitest\b|playwright test|\beslint\b|npm run typecheck|gitleaks|evidence-gate|npm run test:ci/;

/** Each allowance, with the reason the workflow needs it. Lines are matched exactly, trimmed, without a leading "- ". */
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
      "run: choco uninstall nuget.commandline -y --no-progress || true",
      "the runner may not have the package; its absence is what the step wants",
    ],
    [
      'note="$(cat reports/baseline/note.txt 2>/dev/null || true)"',
      "there is no baseline note when the legacy job ran in this run",
    ],
    [
      'run: cat parity-summary.md >> "$GITHUB_STEP_SUMMARY" || true',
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

interface Step {
  start: number;
  end: number;
  name: string | undefined;
}

/** A step's name, or "<action> <artifact>" for an unnamed step (the artifact named under `with:`). */
function nameOf(text: string): string | undefined {
  const name = /^\s*-?\s*name\s*:\s*(.+?)\s*$/m.exec(text)?.[1];
  if (name) return name.replace(/^["']|["']$/g, "");
  const uses = /uses\s*:\s*([^@\s]+)/.exec(text)?.[1]?.split("/").at(-1);
  const withAt = text.indexOf("with");
  const artifact = withAt < 0 ? undefined : /name\s*:\s*([\w.-]+)/.exec(text.slice(withAt))?.[1];
  return uses ? `${uses}${artifact ? ` ${artifact}` : ""}` : undefined;
}

function stepsOf(lines: string[]): Step[] {
  const steps: Step[] = [];
  lines.forEach((line, start) => {
    const match = STEP_START.exec(line);
    if (!match) return;
    const dash = match[1]?.length ?? 0;
    let end = start + 1;
    while (end < lines.length && ((lines[end] ?? "").trim() === "" || (lines[end] ?? "").search(/\S/) > dash)) end += 1;
    steps.push({ start, end, name: nameOf(lines.slice(start, end).join("\n")) });
  });
  return steps;
}

/** The line as shell or YAML sees it: comments and `${{ … }}` expressions removed. */
function codeOf(line: string): string {
  return line.replace(/\$\{\{[\s\S]*?\}\}/g, "X").replace(/(^|\s)#.*$/, "");
}

export function check(root: string): string[] {
  const errors: string[] = [];
  for (const file of listFiles(root).filter((f) => isUnder(f, ".github/workflows") && /\.ya?ml$/.test(f))) {
    const lines = readFileSync(join(root, file), "utf8").split("\n");
    const steps = stepsOf(lines);
    const stepAt = (index: number) => steps.find((s) => index >= s.start && index < s.end);
    lines.forEach((line, index) => {
      const where = `${file}:${index + 1}`;
      const code = codeOf(line);
      const listed = code.trim().replace(/^-\s+/, "");
      for (const expression of line.matchAll(/\$\{\{([\s\S]*?)\}\}/g))
        for (const literal of (expression[1] ?? "").matchAll(/'((?:[^']|'')*)'/g))
          if (SHELL_IN_LITERAL.test(literal[1] ?? ""))
            errors.push(`${where}: a string in an expression holds a shell character, which Actions writes into the script`);
      if (QUOTED_KEY.test(code)) errors.push(`${where}: a quoted key, which a line-by-line reading would not see`);
      if (FLOW_STEP.test(code)) errors.push(`${where}: a step written on one line; write its keys one per line`);
      if (SHELL_ESCAPES.test(code)) errors.push(`${where}: shopt -u, or a command run by bash -c or sh -c`);
      if (CONTINUE.test(code) && !/:\s*false\s*$/.test(code)) {
        const step = stepAt(index);
        if (step === undefined) errors.push(`${where}: continue-on-error outside a step lets a whole job fail unseen`);
        else if (!ALLOWED.continueOnError.has(step.name ?? ""))
          errors.push(`${where}: continue-on-error in step "${step.name ?? "?"}", which is not one allowed to continue`);
      }
      if (code.includes("|") && !BLOCK_INDICATOR.test(code) && !ALLOWED.operatorLines.has(listed))
        errors.push(`${where}: a shell operator that can hide a failure (|| or a pipe) on a line not allowed by name`);
      if (SET_PLUS.test(code)) errors.push(`${where}: set + switches off the shell's failure on error`);
      for (const exit of code.matchAll(EXIT))
        if (exit[1] !== "1") errors.push(`${where}: exit ${exit[1] || "(last status)"}; a step exits only with 1`);
      const shell = SHELL.exec(code)?.[1]?.trim();
      if (shell !== undefined && shell !== "bash")
        errors.push(`${where}: shell "${shell}"; only bash, run as bash -eo pipefail, stops on a failure`);
    });
    for (const step of steps) {
      const block = lines.slice(step.start, step.end);
      const dash = (lines[step.start] ?? "").search(/\S/);
      const ifAt = block.findIndex((line, i) => {
        const condition = IF.exec(line.replace(/(^|\s)#.*$/, ""))?.[1];
        return condition !== undefined && !WIDENING.has(condition) && (i === 0 || line.search(/\S/) === dash + 2);
      });
      if (ifAt < 0 || !GATE.test(block.map(codeOf).join("\n"))) continue;
      if (!ALLOWED.conditionalSteps.has(step.name ?? ""))
        errors.push(
          `${file}:${step.start + ifAt + 1}: an if: on step "${step.name ?? "?"}", which runs a gate; a gate step always runs`,
        );
    }
  }
  return errors;
}

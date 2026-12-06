// workflow-failures (docs/system-design.md, section 8, item 6): no workflow lets a failing step pass. In every file
// under .github/workflows/, `continue-on-error` and the shell forms that swallow a command's failure (`|| true`,
// `|| :`, `set +e`, `exit 0`) are refused, except where ALLOWED names them with the reason the workflow needs them.
// A job-level `continue-on-error` is never allowed.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isUnder, listFiles } from "./files.ts";

const SWALLOWS = /\|\|\s*\(?\s*(true|:)\s*\)?(\s|;|$)|\bset\s+\+e\b|\bexit\s+0\b/;
const CONTINUE = /^\s*continue-on-error\s*:/;
/** The first line of a step: "- name:", "- uses:", "- run:", "- id:" or "- if:". */
const STEP_START = /^(\s*)- (name|uses|run|id|if)\s*:/;

/**
 * The steps that may continue on error, by name (or, for a step with no name, by the artifact it downloads), and
 * the lines that may swallow a failure, exactly as written (trimmed).
 */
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
  swallowingLines: new Map<string, string>([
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
  ]),
};

/** The step a line belongs to: its name, or "<action> <artifact>" for an unnamed step; undefined outside a step. */
function stepOf(lines: string[], index: number): string | undefined {
  const indent = (lines[index] ?? "").search(/\S/);
  let at = -1;
  // The line's parent: the nearest line above it indented less (a step's keys sit two columns right of its "-").
  for (let i = index; i >= 0; i -= 1) {
    const line = lines[i] ?? "";
    if (line.trim() === "") continue;
    if (i === index && STEP_START.test(line)) {
      at = i;
      break;
    }
    if (line.search(/\S/) < indent) {
      if (STEP_START.test(line)) at = i;
      break;
    }
  }
  if (at < 0) return undefined;
  const dash = (lines[at] ?? "").search(/\S/);
  const block = [lines[at] ?? ""];
  for (let j = at + 1; j < lines.length && ((lines[j] ?? "").trim() === "" || (lines[j] ?? "").search(/\S/) > dash); j += 1)
    block.push(lines[j] ?? "");
  const text = block.join("\n");
  const name = /^\s*-?\s*name\s*:\s*(.+?)\s*$/m.exec(text)?.[1];
  if (name) return name.replace(/^["']|["']$/g, "");
  const uses = /uses\s*:\s*([^@\s]+)/.exec(text)?.[1]?.split("/").at(-1);
  const withAt = text.indexOf("with");
  const artifact = withAt < 0 ? undefined : /name\s*:\s*([\w.-]+)/.exec(text.slice(withAt))?.[1];
  return uses ? `${uses}${artifact ? ` ${artifact}` : ""}` : undefined;
}

export function check(root: string): string[] {
  const errors: string[] = [];
  for (const file of listFiles(root).filter((f) => isUnder(f, ".github/workflows") && /\.ya?ml$/.test(f))) {
    const lines = readFileSync(join(root, file), "utf8").split("\n");
    lines.forEach((line, index) => {
      const where = `${file}:${index + 1}`;
      const code = line.replace(/(^|\s)#.*$/, "");
      if (CONTINUE.test(code) && !/:\s*false\s*$/.test(code)) {
        const step = stepOf(lines, index);
        if (step === undefined) errors.push(`${where}: continue-on-error outside a step lets a whole job fail unseen`);
        else if (!ALLOWED.continueOnError.has(step))
          errors.push(`${where}: continue-on-error in step "${step}", which is not one allowed to continue`);
      }
      if (SWALLOWS.test(code) && !ALLOWED.swallowingLines.has(code.trim().replace(/^-\s+/, "")))
        errors.push(`${where}: a command's failure is swallowed (|| true, || :, set +e or exit 0)`);
    });
  }
  return errors;
}

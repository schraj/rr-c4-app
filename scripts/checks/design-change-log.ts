// design-change-log: the design-change check (docs/system-design.md, section 8, item 7).
//
// Every commit after the operator's approval that changes docs/system-design.md or a file in docs/decisions/ must,
// in its own diff, add or update an entry of docs/design-changes.md for each section, statement and record it
// changed. An update to an entry that already existed must change that entry's commits or its reasons. A commit
// cannot hold its own hash, so entries are matched by the commit's diff; the hash in an entry may be filled in
// by a later commit. From the end of stage 9 (requireClasses), every entry must also carry the reviewer's class.
//
// What counts as a section, a statement and a record is what docs/design-changes.md is written by: a "## "
// heading of the design is a section (the text before the first one is "the opening"); a row "| A<n> " of
// section 15 is a statement, and section 15 is compared without its statement rows; a file in docs/decisions/
// is a record. Merge commits are not checked: their changes are the merged commits', which are.
import { execFileSync } from "node:child_process";
import { basename } from "node:path";

export const DESIGN = "docs/system-design.md";
export const RECORDS = "docs/decisions";
export const LOG = "docs/design-changes.md";

export interface Options {
  /** The commit the operator approved; every later commit is checked. */
  approval: string;
  /** Commits known to break the rule, by abbreviated hash, with the reason; each is reported by name. */
  known: Record<string, string>;
  /** From the end of stage 9: every entry needs the reviewer's class. */
  requireClasses: boolean;
}

export const OPTIONS: Options = {
  approval: "86f92c5",
  known: { ec7ec8d: "the first revision commit; its entries came in the next commit, b5a6860" },
  requireClasses: false,
};

const OPENING = "the opening";

function git(root: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function show(root: string, rev: string, path: string): string {
  try {
    return execFileSync("git", ["show", `${rev}:${path}`], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch {
    return "";
  }
}

/** The design's sections and statements, by name ("the opening", "6. Interfaces", "A5"), with their text. */
export function designUnits(text: string): Map<string, string> {
  const units = new Map<string, string>();
  const parts = text.split(/^(?=## )/m);
  for (const part of parts) {
    const heading = /^## (.*)$/m.exec(part);
    if (!part.startsWith("## ") || !heading?.[1]) {
      units.set(OPENING, part);
      continue;
    }
    const name = heading[1].trim();
    if (/^15\./.test(name)) {
      const rows = [...part.matchAll(/^\| (A\d+)\b.*$/gm)];
      for (const row of rows) units.set(row[1] ?? "", row[0]);
      units.set(name, part.replace(/^\| A\d+\b.*\n?/gm, ""));
    } else {
      units.set(name, part);
    }
  }
  return units;
}

/** What an entry's title names: a section or statement of the design, or a record (by file name). */
export function unitOfTitle(title: string): string | undefined {
  if (title.startsWith(`\`${DESIGN}\`, the opening`)) return OPENING;
  const statement = new RegExp(`^\`${DESIGN}\`, statement (A\\d+)$`).exec(title);
  if (statement?.[1]) return statement[1];
  const section = new RegExp(`^\`${DESIGN}\`, section (.+)$`).exec(title);
  if (section?.[1]) return section[1].trim();
  const record = new RegExp(`^\`${RECORDS}/([^\`]+)\``).exec(title);
  if (record?.[1]) return `record ${record[1]}`;
  return undefined;
}

interface Entry {
  unit: string | undefined;
  text: string;
  /** The lines that say which commits changed it and why. */
  provenance: string;
}

/** The log's entries, keyed by their heading line ("### DC-112: …"). */
export function logEntries(text: string): Map<string, Entry> {
  const entries = new Map<string, Entry>();
  for (const block of text.split(/^(?=#{2,3} DC-\d+: )/m)) {
    const heading = /^#{2,3} DC-\d+: (.*)$/m.exec(block);
    if (!block.startsWith("#") || !heading?.[1]) continue;
    const provenance = block
      .split("\n")
      .filter((line) => /^- \*\*(Commits?|Why)\b/.test(line))
      .join("\n");
    entries.set(heading[0], { unit: unitOfTitle(heading[1].trim()), text: block, provenance });
  }
  return entries;
}

function changedUnits(root: string, commit: string): string[] {
  const before = designUnits(show(root, `${commit}^`, DESIGN));
  const after = designUnits(show(root, commit, DESIGN));
  const changed = [...after].filter(([name, text]) => before.get(name) !== text).map(([name]) => name);
  const records = git(root, "diff", "--name-only", "--diff-filter=AMR", `${commit}^`, commit, "--", RECORDS)
    .split("\n")
    .filter((file) => file.endsWith(".md"))
    .map((file) => `record ${basename(file)}`);
  return [...changed, ...records];
}

/** The units whose entries this commit added, or updated in their commits or reasons. */
function loggedUnits(root: string, commit: string): Set<string> {
  const before = logEntries(show(root, `${commit}^`, LOG));
  const after = logEntries(show(root, commit, LOG));
  const logged = new Set<string>();
  for (const [heading, entry] of after) {
    if (!entry.unit) continue;
    const old = before.get(heading);
    if (!old || (old.text !== entry.text && old.provenance !== entry.provenance)) logged.add(entry.unit);
  }
  return logged;
}

function describe(unit: string): string {
  if (unit.startsWith("record ")) return `the record ${unit.slice(7)}`;
  if (/^A\d+$/.test(unit)) return `statement ${unit}`;
  return unit === OPENING ? "the opening" : `section "${unit}"`;
}

export interface Result {
  errors: string[];
  notes: string[];
}

export function check(root: string, options: Options = OPTIONS): Result {
  const errors: string[] = [];
  const notes: string[] = [];
  const commits = git(root, "rev-list", "--no-merges", "--reverse", `${options.approval}..HEAD`, "--", DESIGN, RECORDS)
    .split("\n")
    .filter(Boolean);
  for (const full of commits) {
    const short = full.slice(0, 7);
    const known = Object.entries(options.known).find(([hash]) => full.startsWith(hash));
    if (known) {
      notes.push(`${short}: known exception: ${known[1]}`);
      continue;
    }
    const logged = loggedUnits(root, full);
    for (const unit of changedUnits(root, full)) {
      if (!logged.has(unit))
        errors.push(`${short} changes ${describe(unit)} but adds or updates no entry for it in ${LOG}`);
    }
  }
  if (options.requireClasses) {
    for (const [heading, entry] of logEntries(show(root, "HEAD", LOG))) {
      if (!/\*\*Reviewer's class:\*\* (same|stronger|weaker)\b/.test(entry.text))
        errors.push(`${LOG}: ${heading.replace(/^#+ /, "")} has no reviewer's class`);
    }
  }
  notes.push(`${commits.length} commit(s) after ${options.approval} checked`);
  return { errors, notes };
}

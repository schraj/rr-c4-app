// design-change-log: the design-change check (docs/system-design.md, section 8, item 7).
//
// Every commit after the operator's approval that changes docs/system-design.md or a file in docs/decisions/ must,
// in its own diff, add or update an entry of docs/design-changes.md for each section, statement and record it
// changed, deleted or renamed (both names). An update to an entry that already existed must change both its
// commits and its reasons. A commit cannot hold its own hash, so entries are matched by the commit's diff; the
// hash in an entry may be filled in by a later commit. A merge is checked for what its resolution wrote that
// no parent had. Only Part 2's entries count (Part 1 keeps the withdrawn changes as a record), and an entry
// counts only with its commits and its reasons. At HEAD, every unit that differs from the approved design must
// have an entry. From the end of stage 9 (requireClasses), every entry must also carry the reviewer's class.
//
// What counts as a section, a statement and a record is what docs/design-changes.md is written by: a "## "
// heading of the design is a section (the text before the first one is "the opening"); a row "| A<n> " of
// section 15 is a statement, and section 15 is compared without its statement rows; a file in docs/decisions/
// is a record.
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
  known: {
    ec7ec8d: "the first revision commit; its entries came in the next commit, b5a6860",
    "67f48de": "updated its entries' commits but not their reasons (the separate-API revision, withdrawn)",
    e771a9f: "gave section 8's entry its commit but not its reason; the reason was added in 4ffe077",
  },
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
  /** The "Commits that changed it" line and the "Why, and who found it" line. */
  commits: string;
  why: string;
  text: string;
}

function lineStarting(block: string, pattern: RegExp): string {
  return block.split("\n").find((line) => pattern.test(line)) ?? "";
}

/**
 * The log's current entries, keyed by their heading line ("### DC-112: …"). When the log has parts, Part 1 (the
 * withdrawn changes, kept as a record) is left out: a change is logged only in Part 2. An entry counts only with
 * a Commits line and a Why line.
 */
export function logEntries(text: string): Map<string, Entry> {
  const current = text
    .split(/^(?=## (?!#))/m)
    .filter((part) => !/^## Part 1\b/.test(part))
    .join("");
  const entries = new Map<string, Entry>();
  for (const block of current.split(/^(?=#{2,3} DC-\d+: )/m)) {
    const heading = /^#{2,3} DC-\d+: (.*)$/m.exec(block);
    if (!block.startsWith("#") || !heading?.[1]) continue;
    const commits = lineStarting(block, /^- \*\*Commits?\b.*\*\*\s*\S/);
    const why = lineStarting(block, /^- \*\*Why\b.*\*\*\s*\S/);
    if (!commits || !why) continue;
    entries.set(heading[0], { unit: unitOfTitle(heading[1].trim()), commits, why, text: block });
  }
  return entries;
}

/** Each record's file name and blob at a revision. */
function records(root: string, rev: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of git(root, "ls-tree", "-r", rev, "--", `${RECORDS}/`).split("\n").filter(Boolean)) {
    const [meta = "", path = ""] = line.split("\t");
    if (path.endsWith(".md")) out.set(`record ${basename(path)}`, meta.split(" ")[2] ?? "");
  }
  return out;
}

/** What a revision holds of each unit: the design's sections and statements, and each record's blob. */
function unitsAt(root: string, rev: string): Map<string, string> {
  return new Map([...designUnits(show(root, rev, DESIGN)), ...records(root, rev)]);
}

/**
 * The units a commit changed: those it holds differently from every one of its parents, including units it
 * deleted (a renamed section or record is both its old and its new name). For a merge, that is what its
 * resolution wrote that neither side had.
 */
function changedUnits(root: string, commit: string, parents: string[]): string[] {
  const after = unitsAt(root, commit);
  const befores = parents.map((parent) => unitsAt(root, parent));
  const names = new Set([...after.keys(), ...befores.flatMap((before) => [...before.keys()])]);
  return [...names].filter((name) => befores.every((before) => before.get(name) !== after.get(name)));
}

/** The units whose entries a commit added, or updated in both their commits and their reasons, against every parent. */
function loggedUnits(root: string, commit: string, parents: string[]): Set<string> {
  const after = logEntries(show(root, commit, LOG));
  const befores = parents.map((parent) => logEntries(show(root, parent, LOG)));
  const logged = new Set<string>();
  for (const [heading, entry] of after) {
    if (!entry.unit) continue;
    const updated = befores.every((before) => {
      const old = before.get(heading);
      return !old || (old.commits !== entry.commits && old.why !== entry.why);
    });
    if (updated) logged.add(entry.unit);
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
  // Every commit, merges included, with no history simplification: which commits are checked must not depend on
  // how a merge was resolved.
  const commits = git(
    root,
    "rev-list",
    "--full-history",
    "--reverse",
    `${options.approval}..HEAD`,
    "--",
    DESIGN,
    RECORDS,
  )
    .split("\n")
    .filter(Boolean);
  const usedKnown = new Set<string>();
  for (const full of commits) {
    const short = full.slice(0, 7);
    const known = Object.entries(options.known).find(([hash]) => full.startsWith(hash));
    if (known) {
      usedKnown.add(known[0]);
      notes.push(`${short}: known exception: ${known[1]}`);
      continue;
    }
    const parents = git(root, "rev-list", "--parents", "-n", "1", full).trim().split(" ").slice(1);
    const logged = loggedUnits(root, full, parents);
    for (const unit of changedUnits(root, full, parents)) {
      if (!logged.has(unit))
        errors.push(
          `${short}${parents.length > 1 ? " (a merge)" : ""} changes ${describe(unit)} but adds or updates no entry for it in ${LOG}`,
        );
    }
  }
  for (const hash of Object.keys(options.known))
    if (!usedKnown.has(hash)) errors.push(`known exception ${hash} matches no commit after ${options.approval}`);

  // At HEAD: every unit that differs from the approved design has its entry, whatever later commits did to the log.
  const approved = unitsAt(root, options.approval);
  const head = unitsAt(root, "HEAD");
  const entries = logEntries(show(root, "HEAD", LOG));
  const logged = new Set([...entries.values()].map((entry) => entry.unit));
  for (const name of new Set([...approved.keys(), ...head.keys()])) {
    if (approved.get(name) !== head.get(name) && !logged.has(name))
      errors.push(`HEAD: ${describe(name)} differs from the approved design but ${LOG} has no entry for it`);
  }

  // From the end of stage 9 (the reviewer has classed every entry), set in OPTIONS by a gate pull request.
  if (options.requireClasses) {
    for (const [heading, entry] of entries) {
      if (!/\*\*Reviewer's class:\*\* (same|stronger|weaker)\b/.test(entry.text))
        errors.push(`${LOG}: ${heading.replace(/^#+ /, "")} has no reviewer's class`);
    }
  }
  notes.push(`${commits.length} commit(s) after ${options.approval} checked`);
  return { errors, notes };
}

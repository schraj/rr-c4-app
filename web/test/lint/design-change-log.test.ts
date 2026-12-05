// The design-change check (scripts/checks/design-change-log.ts) on small repositories: an approved design, a
// first change logged properly, then one or more commits per case.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { check, type Options } from "../../../scripts/checks/design-change-log.ts";

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const DESIGN = [
  "# Design",
  "",
  "Opening text.",
  "",
  "## 1. Context",
  "",
  "Approved context.",
  "",
  "A middle paragraph.",
  "",
  "Another paragraph.",
  "",
  "Approved closing paragraph.",
  "",
  "## 7. Security",
  "",
  "Approved security.",
  "",
  "## 15. Numbered statements",
  "",
  "| No. | Statement |",
  "|---|---|",
  "| A1 | Approved rule one. |",
  "| A2 | Approved rule two. |",
  "",
].join("\n");

function entry(n: number, title: string, why: string, klass = "pending (stage 9.5)"): string {
  return [
    `### DC-${n}: ${title}`,
    "",
    "- **Commits that changed it since the approval:** `abc1234`.",
    `- **Why, and who found it:** ${why}`,
    `- **Reviewer's class:** ${klass}. **Astra's class:** pending.`,
    "",
    "",
  ].join("\n");
}

const SECTION_1 = "`docs/system-design.md`, section 1. Context";
const SECTION_7 = "`docs/system-design.md`, section 7. Security";
// Part 2 holds the current entries; Part 1 a withdrawn one with section 7's title, which must never count.
const LOG =
  "# Design changes\n\n## Part 2: now\n\n" +
  entry(51, SECTION_1, "a reason.") +
  "## Part 1: withdrawn\n\n" +
  entry(1, SECTION_1, "an earlier withdrawn reason.") +
  "````markdown\n## 1. Context\n\nApproved context.\n````\n\n" +
  entry(2, SECTION_7, "a withdrawn reason.");

class Repo {
  readonly dir = mkdtempSync(join(tmpdir(), "rr-c4-design-log-"));
  approval = "";
  constructor() {
    made.push(this.dir);
    this.git("init", "-q", "-b", "main");
    this.write({ "docs/system-design.md": DESIGN, "docs/decisions/DR-01.md": "# DR-01\n\nDecision.\n" });
    this.approval = this.commit("the approved design");
    this.edit("docs/system-design.md", (t) => t.replace("Approved context.", "Context, revised."));
    this.write({ "docs/design-changes.md": LOG });
    this.commit("revise section 1, with its entry");
  }
  git(...args: string[]): string {
    return execFileSync("git", ["-c", "user.name=fixture", "-c", "user.email=fixture@example.com", ...args], {
      cwd: this.dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  }
  write(files: Record<string, string>) {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(this.dir, path)), { recursive: true });
      writeFileSync(join(this.dir, path), text);
    }
  }
  edit(path: string, change: (text: string) => string) {
    writeFileSync(join(this.dir, path), change(readFileSync(join(this.dir, path), "utf8")));
  }
  /** Adds an entry to the end of Part 2. */
  log(text: string) {
    this.edit("docs/design-changes.md", (t) => t.replace("## Part 1", `${text}## Part 1`));
  }
  commit(message: string): string {
    this.git("add", "-A");
    this.git("commit", "-q", "-m", message);
    return this.git("rev-parse", "--short=7", "HEAD");
  }
  errors(extra: Partial<Options> = {}): string[] {
    return check(this.dir, { approval: this.approval, known: {}, requireClasses: false, ...extra }).errors;
  }
}

const missing = (hash: string, unit: string) =>
  `${hash} changes ${unit} but adds or updates no entry for it in docs/design-changes.md`;

describe("design-change-log", () => {
  test("a properly logged history passes", () => {
    expect(new Repo().errors()).toEqual([]);
  });

  test("a commit that changes a section and updates that section's entry, its commits and its reasons, passes", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("Context, revised.", "Context, revised twice."));
    repo.edit("docs/design-changes.md", (t) =>
      t.replace("`abc1234`.", "`abc1234`, `def5678`.").replace("a reason.", "a reason. Then a second reason."),
    );
    repo.commit("revise section 1 again");
    expect(repo.errors()).toEqual([]);
  });

  test("an unrelated edit to the log does not excuse a changed section left without an entry", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("Opening text.", "Opening text, changed."));
    repo.edit("docs/design-changes.md", (t) => t.replace("# Design changes", "# Design changes (retitled)"));
    const hash = repo.commit("change the opening, touch the log");
    expect(repo.errors()).toContain(missing(hash, "the opening"));
  });

  test("a new section without an entry fails", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("## 15.", "## 2. New section\n\nNew.\n\n## 15."));
    const hash = repo.commit("add a section");
    expect(repo.errors()).toContain(missing(hash, 'section "2. New section"'));
  });

  test("an entry updated in its commits only, or in another line only, does not count", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("Context, revised.", "Context, revised twice."));
    repo.edit("docs/design-changes.md", (t) => t.replace("`abc1234`.", "`abc1234`, `def5678`."));
    const commitsOnly = repo.commit("revise section 1, fill in a hash only");
    repo.edit("docs/system-design.md", (t) => t.replace("revised twice.", "revised thrice."));
    repo.edit("docs/design-changes.md", (t) =>
      t.replace("**Astra's class:** pending.", "**Astra's class:** pending ."),
    );
    const otherLine = repo.commit("revise section 1, touch only the class line");
    const errors = repo.errors();
    expect(errors).toContain(missing(commitsOnly, 'section "1. Context"'));
    expect(errors).toContain(missing(otherLine, 'section "1. Context"'));
  });

  test("a deleted statement, a deleted section and a renamed section need entries", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("| A2 | Approved rule two. |\n", ""));
    const deletedStatement = repo.commit("delete A2");
    repo.edit("docs/system-design.md", (t) => t.replace("## 7. Security\n\nApproved security.\n\n", ""));
    const deletedSection = repo.commit("delete section 7");
    repo.edit("docs/system-design.md", (t) => t.replace("## 1. Context", "## 1. Background"));
    repo.edit("docs/design-changes.md", (t) =>
      t.replace("## Part 1", entry(52, "`docs/system-design.md`, section 1. Background", "renamed.") + "## Part 1"),
    );
    const renamed = repo.commit("rename section 1, logging only its new name");
    const errors = repo.errors();
    expect(errors).toContain(missing(deletedStatement, "statement A2"));
    expect(errors).toContain(missing(deletedSection, 'section "7. Security"'));
    expect(errors).toContain(missing(renamed, 'section "1. Context"'));
    expect(errors).not.toContain(missing(renamed, 'section "1. Background"'));
  });

  test("a deleted record and both names of a renamed record need entries", () => {
    const repo = new Repo();
    repo.write({ "docs/decisions/DR-02.md": "# DR-02\n\nAnother.\n" });
    repo.log(entry(52, "`docs/decisions/DR-02.md`", "added."));
    repo.commit("add DR-02, logged");
    rmSync(join(repo.dir, "docs/decisions/DR-01.md"));
    const deleted = repo.commit("delete DR-01");
    renameSync(join(repo.dir, "docs/decisions/DR-02.md"), join(repo.dir, "docs/decisions/DR-03.md"));
    const renamed = repo.commit("rename DR-02 to DR-03");
    const errors = repo.errors();
    expect(errors).toContain(missing(deleted, "the record DR-01.md"));
    expect(errors).toContain(missing(renamed, "the record DR-02.md"));
    expect(errors).toContain(missing(renamed, "the record DR-03.md"));
  });

  test("a merge is checked for what its resolution wrote that no parent had; a clean merge passes", () => {
    const repo = new Repo();
    repo.git("checkout", "-q", "-b", "side");
    repo.edit("docs/system-design.md", (t) => t.replace("Approved rule one.", "Rule one, from the side."));
    repo.log(entry(52, "`docs/system-design.md`, statement A1", "from the side."));
    repo.commit("side: change A1, logged");
    repo.git("checkout", "-q", "main");
    repo.git("merge", "-q", "--no-ff", "--no-edit", "side");
    expect(repo.errors()).toEqual([]);

    repo.git("checkout", "-q", "-b", "side2");
    repo.edit("docs/system-design.md", (t) => t.replace("Approved security.", "Security, from side2."));
    repo.log(entry(53, SECTION_7, "from side2."));
    repo.commit("side2: change section 7, logged");
    repo.git("checkout", "-q", "main");
    repo.git("merge", "-q", "--no-ff", "--no-commit", "side2");
    repo.edit("docs/system-design.md", (t) =>
      t.replace("Context, revised.", "Context, changed silently in the merge."),
    );
    const merge = repo.commit("merge side2, changing section 1 in the resolution");
    expect(repo.errors()).toContain(
      `${merge} (a merge) changes section "1. Context" but adds or updates no entry for it in docs/design-changes.md`,
    );
  });

  test("updating a withdrawn Part 1 entry does not log a change", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("Approved security.", "Security, changed."));
    repo.edit("docs/design-changes.md", (t) =>
      t
        .replace("a withdrawn reason.", "a withdrawn reason, extended.")
        .replace(
          "`abc1234`.\n- **Why, and who found it:** a withdrawn",
          "`abc1234`, `fff0000`.\n- **Why, and who found it:** a withdrawn",
        ),
    );
    const hash = repo.commit("change section 7, update only Part 1's entry");
    expect(repo.errors()).toContain(missing(hash, 'section "7. Security"'));
  });

  test("a heading with no commits and reasons is not an entry", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("Approved security.", "Security, changed."));
    repo.log(`### DC-52: ${SECTION_7}\n\n`);
    const hash = repo.commit("change section 7, add a bare heading");
    expect(repo.errors()).toContain(missing(hash, 'section "7. Security"'));
  });

  test("at the head commit, an entry a later commit removed is missed", () => {
    const repo = new Repo();
    repo.edit("docs/design-changes.md", (t) => t.replace(/### DC-51:[\s\S]*?(?=## Part 1)/, ""));
    repo.commit("drop DC-51 from the log only");
    expect(repo.errors()).toEqual([
      'HEAD: section "1. Context" differs from the approved design but docs/design-changes.md has no entry for it',
    ]);
  });

  test("a known exception is reported by name and not counted; one that matches no commit is an error", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("Approved security.", "Security, changed."));
    const hash = repo.commit("change section 7 without an entry");
    repo.edit("docs/design-changes.md", (t) =>
      t.replace("## Part 1", entry(52, SECTION_7, "logged later.") + "## Part 1"),
    );
    repo.commit("log section 7 afterwards");
    const result = check(repo.dir, {
      approval: repo.approval,
      known: { [hash]: "its entry came later", "0000000": "a mistyped hash" },
      requireClasses: false,
    });
    expect(result.errors).toEqual(["known exception 0000000 matches no commit after " + repo.approval]);
    expect(result.notes).toContain(`${hash}: known exception: its entry came later`);
  });

  test("from the end of stage 9, an entry without the reviewer's class fails, in Part 1 too", () => {
    const repo = new Repo();
    expect(repo.errors({ requireClasses: true })).toEqual([
      `docs/design-changes.md: DC-51: ${SECTION_1} has no reviewer's class`,
      `docs/design-changes.md: DC-1: ${SECTION_1} has no reviewer's class`,
      `docs/design-changes.md: DC-2: ${SECTION_7} has no reviewer's class`,
    ]);
    repo.edit("docs/design-changes.md", (t) => t.replaceAll("pending (stage 9.5)", "same"));
    repo.commit("class the entries");
    expect(repo.errors({ requireClasses: true })).toEqual([]);
  });

  test("a reviewer's class that appears only in an entry's quoted text does not count", () => {
    const repo = new Repo();
    repo.edit("docs/design-changes.md", (t) =>
      t
        .replaceAll("pending (stage 9.5)", "same")
        .replace(
          "- **Reviewer's class:** same. **Astra's class:** pending.\n\n## Part 1",
          "````markdown\n- **Reviewer's class:** same.\n````\n\n## Part 1",
        ),
    );
    repo.commit("the class only quoted");
    expect(repo.errors({ requireClasses: true })).toEqual([
      `docs/design-changes.md: DC-51: ${SECTION_1} has no reviewer's class`,
    ]);
  });

  test("an entry in Part 1 after a quoted heading still does not count", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("Approved security.", "Security, changed."));
    repo.edit("docs/design-changes.md", (t) =>
      t.replace(
        "`abc1234`.\n- **Why, and who found it:** a withdrawn reason.",
        "`abc1234`, `fff0000`.\n- **Why, and who found it:** a withdrawn reason, extended.",
      ),
    );
    const hash = repo.commit("change section 7, update only Part 1's entry (after a quoted heading)");
    const errors = repo.errors();
    expect(errors).toContain(missing(hash, 'section "7. Security"'));
    expect(errors).toContain(
      'HEAD: section "7. Security" differs from the approved design but docs/design-changes.md has no entry for it',
    );
  });

  test("a clean merge of two sides that each changed and logged the same section passes", () => {
    const repo = new Repo();
    repo.git("checkout", "-q", "-b", "side");
    repo.edit("docs/system-design.md", (t) => t.replace("Approved closing paragraph.", "Closing, from the side."));
    repo.log(entry(52, SECTION_1, "from the side."));
    repo.commit("side: change section 1's closing paragraph, logged");
    repo.git("checkout", "-q", "main");
    repo.edit("docs/system-design.md", (t) => t.replace("Context, revised.", "Context, revised on main."));
    repo.edit("docs/design-changes.md", (t) =>
      t.replace(
        "`abc1234`.\n- **Why, and who found it:** a reason.",
        "`abc1234`, `def5678`.\n- **Why, and who found it:** a reason. Then main's.",
      ),
    );
    repo.commit("main: change section 1's first paragraph, logged");
    repo.git("merge", "-q", "--no-ff", "--no-edit", "side");
    expect(repo.errors()).toEqual([]);
  });

  test("deleting a statement added after the approval, with a one-space edit to its own entry, fails", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) =>
      t.replace("| A2 | Approved rule two. |", "| A2 | Approved rule two. |\n| A3 | A later rule. |"),
    );
    repo.log(entry(52, "`docs/system-design.md`, statement A3", "added later."));
    repo.commit("add A3, logged");
    repo.edit("docs/system-design.md", (t) => t.replace("| A3 | A later rule. |\n", ""));
    repo.edit("docs/design-changes.md", (t) => t.replace("added later.", "added later. "));
    const hash = repo.commit("delete A3, with a one-space edit to its own entry");
    expect(repo.errors()).toContain(missing(hash, "statement A3"));
  });
});

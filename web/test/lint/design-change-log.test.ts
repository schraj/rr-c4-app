// The design-change check (scripts/checks/design-change-log.ts) on small repositories: an approved design, then
// one commit per case.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

const LOG_HEADER = "# Design changes\n\n## Part 2\n\n";

class Repo {
  readonly dir = mkdtempSync(join(tmpdir(), "rr-c4-design-log-"));
  approval = "";
  constructor() {
    made.push(this.dir);
    this.git("init", "-q", "-b", "main");
    this.write({ "docs/system-design.md": DESIGN, "docs/decisions/DR-01.md": "# DR-01\n\nDecision.\n" });
    this.approval = this.commit("the approved design");
    // A first change after the approval, logged properly.
    this.edit("docs/system-design.md", (t) => t.replace("Approved context.", "Context, revised."));
    this.write({
      "docs/design-changes.md": LOG_HEADER + entry(51, "`docs/system-design.md`, section 1. Context", "a reason."),
    });
    this.commit("revise section 1, with its entry");
  }
  git(...args: string[]): string {
    return execFileSync("git", ["-c", "user.name=fixture", "-c", "user.email=fixture@example.com", ...args], {
      cwd: this.dir,
      encoding: "utf8",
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
  commit(message: string): string {
    this.git("add", "-A");
    this.git("commit", "-q", "-m", message);
    return this.git("rev-parse", "--short=7", "HEAD");
  }
  options(extra: Partial<Options> = {}): Options {
    return { approval: this.approval, known: {}, requireClasses: false, ...extra };
  }
}

describe("design-change-log", () => {
  test("a commit that changes a section and updates that section's existing entry passes", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("Context, revised.", "Context, revised twice."));
    repo.edit("docs/design-changes.md", (t) => t.replace("a reason.", "a reason. Then a second reason."));
    repo.commit("revise section 1 again");
    expect(check(repo.dir, repo.options()).errors).toEqual([]);
  });

  test("an unrelated edit to the log does not excuse a changed section left without an entry", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("Opening text.", "Opening text, changed."));
    repo.edit("docs/design-changes.md", (t) => t.replace("# Design changes", "# Design changes (retitled)"));
    const hash = repo.commit("change the opening, touch the log");
    expect(check(repo.dir, repo.options()).errors).toEqual([
      `${hash} changes the opening but adds or updates no entry for it in docs/design-changes.md`,
    ]);
  });

  test("a new section without an entry fails", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("## 15.", "## 2. New section\n\nNew.\n\n## 15."));
    const hash = repo.commit("add a section");
    expect(check(repo.dir, repo.options()).errors).toEqual([
      `${hash} changes section "2. New section" but adds or updates no entry for it in docs/design-changes.md`,
    ]);
  });

  test("an existing entry updated without changing its commits or reasons does not count", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("Context, revised.", "Context, revised twice."));
    repo.edit("docs/design-changes.md", (t) =>
      t.replace("**Astra's class:** pending.", "**Astra's class:** pending ."),
    );
    const hash = repo.commit("revise section 1, touch only the entry's class line");
    expect(check(repo.dir, repo.options()).errors).toEqual([
      `${hash} changes section "1. Context" but adds or updates no entry for it in docs/design-changes.md`,
    ]);
  });

  test("statements and records need entries of their own, and a new entry for each passes", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("Approved rule two.", "Rule two, changed."));
    repo.write({ "docs/decisions/DR-02.md": "# DR-02\n\nNew.\n" });
    const failing = repo.commit("change A2 and add DR-02, without entries");
    expect(check(repo.dir, repo.options()).errors).toEqual([
      `${failing} changes statement A2 but adds or updates no entry for it in docs/design-changes.md`,
      `${failing} changes the record DR-02.md but adds or updates no entry for it in docs/design-changes.md`,
    ]);
    repo.edit("docs/system-design.md", (t) => t.replace("Approved rule one.", "Rule one, changed."));
    repo.edit("docs/decisions/DR-01.md", (t) => t + "\nStatus: replaced.\n");
    repo.edit(
      "docs/design-changes.md",
      (t) =>
        t +
        entry(52, "`docs/system-design.md`, statement A1", "why A1.") +
        entry(53, "`docs/decisions/DR-01.md`", "why DR-01."),
    );
    repo.commit("change A1 and DR-01, with entries");
    expect(check(repo.dir, repo.options()).errors).toHaveLength(2); // only the earlier commit's two
  });

  test("a known exception is reported by name and not counted", () => {
    const repo = new Repo();
    repo.edit("docs/system-design.md", (t) => t.replace("Opening text.", "Opening text, changed."));
    const hash = repo.commit("change the opening without an entry");
    const result = check(repo.dir, repo.options({ known: { [hash]: "its entries came later" } }));
    expect(result.errors).toEqual([]);
    expect(result.notes).toContain(`${hash}: known exception: its entries came later`);
  });

  test("from the end of stage 9, an entry without the reviewer's class fails", () => {
    const repo = new Repo();
    expect(check(repo.dir, repo.options({ requireClasses: true })).errors).toEqual([
      "docs/design-changes.md: DC-51: `docs/system-design.md`, section 1. Context has no reviewer's class",
    ]);
    repo.edit("docs/design-changes.md", (t) => t.replace("pending (stage 9.5)", "same"));
    repo.commit("class the entry");
    expect(check(repo.dir, repo.options({ requireClasses: true })).errors).toEqual([]);
  });
});

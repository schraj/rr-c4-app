// Each repository check (scripts/checks/) on the fixture that breaks it, in a new git repository of its own.
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";
import * as migrations from "../../../scripts/checks/migrations-append-only.ts";
import * as noPublicImages from "../../../scripts/checks/no-public-images.ts";
import * as simpledotcss from "../../../scripts/checks/simpledotcss-unmodified.ts";
import * as singleProcess from "../../../scripts/checks/single-process.ts";
import * as testRoutes from "../../../scripts/checks/test-routes-setting.ts";

const fixtures = fileURLToPath(new URL("../../../scripts/checks/fixtures/", import.meta.url));
const made: string[] = [];

function git(dir: string, ...args: string[]) {
  execFileSync("git", ["-c", "user.name=fixture", "-c", "user.email=fixture@example.com", ...args], {
    cwd: dir,
    stdio: "pipe",
  });
}

/** A new git repository holding the given fixture folders, laid over each other in order, committed. */
function repository(...layers: string[]): string {
  const dir = mkdtempSync(join(tmpdir(), "rr-c4-check-"));
  made.push(dir);
  for (const layer of layers) cpSync(join(fixtures, layer), dir, { recursive: true });
  git(dir, "init", "-q", "-b", "main");
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "fixture");
  return dir;
}

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("test-routes-setting", () => {
  test("[A12] check test-routes-setting refuses an assignment of TEST_ROUTES_ENABLED outside the allowed files", () => {
    expect(testRoutes.check(repository("test-routes-setting/refused"))).toEqual([
      "web/server/start.ts:1: TEST_ROUTES_ENABLED is assigned outside the allowed files (A12)",
    ]);
  });
  test("[A12] check test-routes-setting refuses a bracketed assignment, and one in the workflow", () => {
    expect(testRoutes.check(repository("test-routes-setting/bracketed"))).toEqual([
      "web/server/start.ts:1: TEST_ROUTES_ENABLED is assigned outside the allowed files (A12)",
    ]);
    expect(testRoutes.check(repository("test-routes-setting/workflow"))).toEqual([
      ".github/workflows/ci.yml:4: TEST_ROUTES_ENABLED is assigned outside the allowed files (A12)",
    ]);
  });
  test("[A12] check test-routes-setting allows the assignment in ci/start-app.sh", () => {
    expect(testRoutes.check(repository("test-routes-setting/allowed"))).toEqual([]);
  });
});

describe("migrations-append-only", () => {
  const MIGRATION = "web/server/core/db/migrations/20260101000001_first.ts";
  function branchFromBase(change: (dir: string) => void): string {
    const dir = repository("migrations-append-only/base");
    git(dir, "checkout", "-q", "-b", "change");
    change(dir);
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "change");
    return dir;
  }
  test("[A18] check migrations-append-only refuses a changed migration", () => {
    const dir = branchFromBase((d) =>
      writeFileSync(join(d, MIGRATION), "export async function up() { /* edited */ }\n"),
    );
    expect(migrations.check(dir, "main")).toEqual([
      `${MIGRATION}: an applied migration was changed (A18); add a new migration instead`,
    ]);
  });
  test("[A18] check migrations-append-only refuses a renamed migration", () => {
    const dir = branchFromBase((d) => renameSync(join(d, MIGRATION), join(d, MIGRATION.replace("first", "renamed"))));
    expect(migrations.check(dir, "main")[0]).toContain("an applied migration was renamed");
  });
  test("[A18] check migrations-append-only refuses a deleted migration", () => {
    const dir = branchFromBase((d) => rmSync(join(d, MIGRATION)));
    expect(migrations.check(dir, "main")).toEqual([
      `${MIGRATION}: an applied migration was deleted (A18); add a new migration instead`,
    ]);
  });
  test("[A18] check migrations-append-only refuses an uncommitted edit of a migration", () => {
    const dir = repository("migrations-append-only/base");
    writeFileSync(join(dir, MIGRATION), "export async function up() { /* edited */ }\n");
    expect(migrations.check(dir, "main")).toEqual([`${MIGRATION}: a migration has uncommitted changes (A18)`]);
  });
  test("[A18] check migrations-append-only allows a new migration", () => {
    const dir = branchFromBase((d) => cpSync(join(fixtures, "migrations-append-only/new"), d, { recursive: true }));
    expect(migrations.check(dir, "main")).toEqual([]);
  });
});

describe("single-process", () => {
  test("[A13] check single-process refuses a forked worker started in web/server/index.ts", () => {
    const errors = singleProcess.check(repository("single-process/refused"));
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.every((e) => e.startsWith("web/server/index.ts:"))).toBe(true);
  });
  test("[A13] check single-process allows the refusal in web/server/single-process.ts", () => {
    expect(singleProcess.check(repository("single-process/allowed"))).toEqual([]);
  });
  test("[A13] check single-process refuses a worker started inside web/server/single-process.ts, beside the refusal", () => {
    const errors = singleProcess.check(repository("single-process/guard-fork"));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^web\/server\/single-process\.ts:7: /);
  });
  test("[A13] check single-process counts a guard line as comment only when it is wholly comment", () => {
    const errors = singleProcess.check(repository("single-process/guard-comment-code"));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^web\/server\/single-process\.ts:9: /);
  });
  test("[A13] check single-process allows a work item's contract quoting the A13 test, and nothing else under .agent/", () => {
    const errors = singleProcess.check(repository("single-process/agent-items"));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^\.agent\/start\.sh:1: /);
  });
});

describe("no-public-images", () => {
  test("[A34] web/public/ holds no image file: check no-public-images refuses an image there", () => {
    expect(noPublicImages.check(repository("no-public-images/refused"))).toEqual([
      "web/public/logo.gif: web/public/ holds no image (A34)",
    ]);
  });
});

describe("simpledotcss-unmodified", () => {
  test("[A35] check simpledotcss-unmodified passes Simple.css pinned to 2.3.7 and imported once as simple.css?url", () => {
    expect(simpledotcss.check(repository("simpledotcss-unmodified/good"))).toEqual([]);
  });
  const breaking: Array<[string, string]> = [
    ["another import", "another-import"],
    ["a patch", "patched"],
    ["a version range", "range"],
    ["another declared version", "other-version"],
    ["a lockfile that resolves another version", "lockfile-other-version"],
  ];
  for (const [what, layer] of breaking) {
    test(`[A35] check simpledotcss-unmodified refuses ${what}`, () => {
      const errors = simpledotcss.check(repository("simpledotcss-unmodified/good", `simpledotcss-unmodified/${layer}`));
      expect(errors.length).toBeGreaterThan(0);
    });
  }
});

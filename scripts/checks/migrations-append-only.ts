// migrations-append-only (A18): no migration that exists on the base branch has changed, moved or gone.
import { execFileSync } from "node:child_process";

export const MIGRATIONS = "web/server/core/db/migrations";

export function check(root: string, base: string): string[] {
  const diff = execFileSync("git", ["diff", "--name-status", "-M", `${base}...HEAD`, "--", MIGRATIONS], {
    cwd: root,
  }).toString("utf8");
  const uncommitted = execFileSync("git", ["status", "--porcelain", "--", MIGRATIONS], { cwd: root }).toString("utf8");
  const errors: string[] = [];
  for (const line of diff.split("\n").filter(Boolean)) {
    const [status = "", ...paths] = line.split("\t");
    if (status !== "A")
      errors.push(
        `${paths.join(" -> ")}: an applied migration was ${describe(status)} (A18); add a new migration instead`,
      );
  }
  for (const line of uncommitted.split("\n").filter(Boolean)) {
    const status = line.slice(0, 2).trim();
    if (status !== "??" && status !== "A") errors.push(`${line.slice(3)}: a migration has uncommitted changes (A18)`);
  }
  return errors;
}

function describe(status: string): string {
  if (status.startsWith("R")) return "renamed";
  if (status === "D") return "deleted";
  return "changed";
}

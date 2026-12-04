// simpledotcss-unmodified (A35): Simple.css is declared as exactly 2.3.7, the lockfile resolves it so, it is
// imported once, as simpledotcss/simple.css?url, and nothing patches it.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isUnder, listFiles, readText } from "./files.ts";

export const VERSION = "2.3.7";
const IMPORT = /from\s+["'](simpledotcss[^"']*)["']|import\s*\(?\s*["'](simpledotcss[^"']*)["']/g;

export function check(root: string): string[] {
  const errors: string[] = [];
  const manifest = JSON.parse(readFileSync(join(root, "web/package.json"), "utf8")) as Record<
    string,
    Record<string, string> | undefined
  >;
  const declared = manifest["dependencies"]?.["simpledotcss"];
  if (declared !== VERSION)
    errors.push(`web/package.json declares simpledotcss as ${declared ?? "nothing"}, not exactly ${VERSION} (A35)`);
  const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8")) as {
    packages?: Record<string, { version?: string }>;
  };
  const resolved = Object.entries(lock.packages ?? {}).filter(([path]) => path.endsWith("node_modules/simpledotcss"));
  if (resolved.length === 0) errors.push("package-lock.json does not resolve simpledotcss (A35)");
  for (const [path, entry] of resolved) {
    if (entry.version !== VERSION)
      errors.push(`package-lock.json resolves ${path} to ${entry.version ?? "no version"}, not ${VERSION} (A35)`);
  }
  const imports: string[] = [];
  for (const file of listFiles(root)) {
    if (isUnder(file, "scripts/checks") || isUnder(file, "docs")) continue;
    if (/(^|\/)patches\/.*simpledotcss/i.test(file) || /simpledotcss.*\.(patch|diff)$/i.test(file)) {
      errors.push(`${file}: Simple.css is patched (A35)`);
      continue;
    }
    const text = readText(root, file);
    if (text === undefined) continue;
    if (
      /^package(-lock)?\.json$|\/package\.json$/.test(file) &&
      /"(overrides|resolutions|patchedDependencies)"[^}]*simpledotcss/s.test(text)
    ) {
      errors.push(`${file}: overrides or patches simpledotcss (A35)`);
    }
    if (!/\.(ts|tsx|js|jsx|css|mjs|cjs)$/.test(file)) continue;
    for (const match of text.matchAll(IMPORT)) imports.push(`${file}: ${match[1] ?? match[2]}`);
  }
  const expected = "web/app/root.tsx: simpledotcss/simple.css?url";
  if (imports.length !== 1 || imports[0] !== expected) {
    errors.push(
      `Simple.css must be imported exactly once, as ${expected}; found: ${imports.join("; ") || "none"} (A35)`,
    );
  }
  return errors;
}

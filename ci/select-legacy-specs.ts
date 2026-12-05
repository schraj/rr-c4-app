// Which parity spec files a pull request needs run on legacy: the spec files under e2e/specs/ that changed, or
// that import (directly or through other files) something that changed under e2e/ (docs/system-design.md,
// section 8). Changes only under e2e/lint/ or e2e/pending/ select nothing. Prints one path per line, relative
// to e2e/. Usage: node ci/select-legacy-specs.ts <base sha>
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, normalize, relative } from "node:path";

const base = process.argv[2];
if (!base) throw new Error("usage: select-legacy-specs.ts <base sha>");

const changed = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`, "--", "e2e"], { encoding: "utf8" })
  .split("\n")
  .filter(Boolean)
  .map((file) => normalize(file));

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : entry.name.endsWith(".spec.ts") ? [join(dir, entry.name)] : [],
  );
}

/** Every file a module imports, transitively, as repository paths (relative imports only; packages are not files here). */
function dependencies(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file) || !existsSync(file)) return seen;
  seen.add(file);
  // The plan job runs this before any package is installed, so imports are read with a pattern, not with TypeScript:
  // `import … from`, `export … from`, a side-effect `import "…"` and a dynamic `import("…")`, over any number of lines.
  // Not followed: `require(…)`, `import x = require(…)`, `import()` of a template literal, and a path without its
  // extension. The spec lint refuses require and import() in spec and driver code (spec-imports/require,
  // spec-imports/dynamic, reader-http/dynamic-import); every relative import under e2e/ names its `.ts` file, which
  // nothing enforces.
  const text = readFileSync(file, "utf8");
  const IMPORTS = /(?:import|export)[^"']*?\bfrom\s*["'](\.[^"']+)["']|\bimport\s*\(?\s*["'](\.[^"']+)["']/g;
  for (const match of text.matchAll(IMPORTS)) {
    dependencies(normalize(join(dirname(file), match[1] ?? match[2] ?? "")), seen);
  }
  return seen;
}

// The configuration, what it imports (the host block's launch arguments) and the targets shape every run, so a
// change to any of them selects every spec.
const everything = [
  ...dependencies(normalize("e2e/playwright.config.ts")),
  ...["e2e/targets.json", "e2e/package.json", "e2e/tsconfig.json"].map(normalize),
];
const specs = walk("e2e/specs");
const selected = changed.some((file) => everything.includes(file))
  ? specs
  : specs.filter((spec) => [...dependencies(spec)].some((file) => changed.includes(file)));
for (const spec of selected) console.log(relative("e2e", spec));

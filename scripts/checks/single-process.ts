// single-process (A13): nothing in the repository runs the application as more than one process. The words
// that would do it (`cluster`, `pm2`, a replica count) appear only in the allowlist.
import { isUnder, listFiles, readText } from "./files.ts";

const ALLOWLIST = [
  "web/test/integration/single-process.test.ts",
  "scripts/checks/single-process.ts",
  "scripts/checks/fixtures/single-process",
  "docs",
  // Work items' contracts and evidence quote the A13 test's title.
  ".agent/items",
];
// The guard itself may import cluster, ask whether it is a worker, and say so in its comments and its error; any other use
// of the words there, such as starting a worker, is refused like anywhere else. A comment line counts only when it is
// wholly comment: a line comment, or a line inside a block comment with nothing after the block's end.
const GUARD = "web/server/single-process.ts";
const GUARD_CODE = [
  /^import cluster from "node:cluster";$/,
  /^\s*if \(cluster\.isWorker\) \{$/,
  /^\s*throw new SecondProcessError\("[^"`$]*"\);$/,
];

/** The indexes of the guard's lines that may hold the words: its allowed code lines, and its wholly-comment lines. */
function guardAllowed(lines: string[]): Set<number> {
  const allowed = new Set<number>();
  let inBlock = false;
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (inBlock || trimmed.startsWith("/*")) {
      const end = line.indexOf("*/", inBlock ? 0 : line.indexOf("/*") + 2);
      inBlock = end === -1;
      if (inBlock || line.slice(end + 2).trim() === "") allowed.add(index);
      return;
    }
    if (trimmed.startsWith("//") || GUARD_CODE.some((code) => code.test(line))) allowed.add(index);
  });
  return allowed;
}
const WORDS = /\b(cluster|pm2|replicas?)\b|\binstances\s*:/i;

export function check(root: string): string[] {
  const errors: string[] = [];
  for (const file of listFiles(root)) {
    if (ALLOWLIST.some((entry) => isUnder(file, entry))) continue;
    const text = readText(root, file);
    if (text === undefined) continue;
    const lines = text.split("\n");
    const allowed = isUnder(file, GUARD) ? guardAllowed(lines) : new Set<number>();
    lines.forEach((line, index) => {
      if (allowed.has(index)) return;
      const match = WORDS.exec(line);
      if (match) errors.push(`${file}:${index + 1}: "${match[0]}" outside the single-process allowlist (A13)`);
    });
  }
  return errors;
}

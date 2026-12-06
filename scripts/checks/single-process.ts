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
// of the words there, such as starting a worker, is refused like anywhere else.
const GUARD = "web/server/single-process.ts";
const GUARD_LINES = [
  /^import cluster from "node:cluster";$/,
  /^\s*if \(cluster\.isWorker\) \{$/,
  /^\s*throw new SecondProcessError\("[^"`$]*"\);$/,
  /^\s*(\/\/|\*|\/\*\*)/,
];
const WORDS = /\b(cluster|pm2|replicas?)\b|\binstances\s*:/i;

export function check(root: string): string[] {
  const errors: string[] = [];
  for (const file of listFiles(root)) {
    if (ALLOWLIST.some((entry) => isUnder(file, entry))) continue;
    const text = readText(root, file);
    if (text === undefined) continue;
    text.split("\n").forEach((line, index) => {
      if (isUnder(file, GUARD) && GUARD_LINES.some((allowed) => allowed.test(line))) return;
      const match = WORDS.exec(line);
      if (match) errors.push(`${file}:${index + 1}: "${match[0]}" outside the single-process allowlist (A13)`);
    });
  }
  return errors;
}

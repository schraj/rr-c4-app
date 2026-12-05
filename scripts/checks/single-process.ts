// single-process (A13): nothing in the repository runs the application as more than one process. The words
// that would do it (`cluster`, `pm2`, a replica count) appear only in the allowlist.
import { isUnder, listFiles, readText } from "./files.ts";

export const ALLOWLIST = [
  "web/server/single-process.ts",
  "web/test/integration/single-process.test.ts",
  "scripts/checks",
  "docs",
  // Work items' contracts and evidence quote the A13 test's title.
  ".agent/items",
];
const WORDS = /\b(cluster|pm2|replicas?)\b|\binstances\s*:/i;

export function check(root: string): string[] {
  const errors: string[] = [];
  for (const file of listFiles(root)) {
    if (ALLOWLIST.some((entry) => isUnder(file, entry))) continue;
    const text = readText(root, file);
    if (text === undefined) continue;
    text.split("\n").forEach((line, index) => {
      const match = WORDS.exec(line);
      if (match) errors.push(`${file}:${index + 1}: "${match[0]}" outside the single-process allowlist (A13)`);
    });
  }
  return errors;
}

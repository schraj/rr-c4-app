// The secret scan's configuration (.gitleaks.toml, statement A20). CI runs gitleaks itself; these tests keep its one
// exception narrow: the default rules stay on, and only listed made-up passwords are allowed, for one rule, in the
// parity spec files alone. gitleaks's behaviour on this file was checked with gitleaks 8.24.3 when it was written.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));

/** The problems found in a .gitleaks.toml text; empty when the exception is as narrow as intended. */
function secretScanConfigProblems(text: string): string[] {
  const problems: string[] = [];
  const lines = text
    .split("\n")
    .map((l) => l.replace(/#.*$/, "").trim())
    .filter((l) => l !== "");
  const tables = lines.filter((l) => l.startsWith("["));
  const expectedTables = ["[extend]", "[[rules]]", "[[rules.allowlists]]"];
  if (JSON.stringify(tables) !== JSON.stringify(expectedTables))
    problems.push(`tables must be exactly ${expectedTables.join(", ")}; found ${tables.join(", ") || "none"}`);
  const body = (table: string) => {
    const start = lines.indexOf(table);
    if (start < 0) return [];
    const end = lines.findIndex((l, i) => i > start && l.startsWith("["));
    return lines.slice(start + 1, end < 0 ? undefined : end);
  };
  const keys = (table: string) => body(table).map((l) => (l.split("=")[0] ?? "").trim());
  if (JSON.stringify(body("[extend]")) !== JSON.stringify(["useDefault = true"]))
    problems.push("[extend] must hold only useDefault = true");
  if (JSON.stringify(body("[[rules]]")) !== JSON.stringify(['id = "generic-api-key"']))
    problems.push('the one [[rules]] must hold only id = "generic-api-key" (an exception to that rule, not a new rule)');
  const allow = body("[[rules.allowlists]]");
  const allowed = new Set(["description", "condition", "paths", "regexes"]);
  for (const k of keys("[[rules.allowlists]]"))
    if (!allowed.has(k)) problems.push(`the exception may not set ${k}`);
  if (!allow.includes('condition = "AND"')) problems.push('the exception must say condition = "AND"');
  const paths = allow.find((l) => l.startsWith("paths"));
  if (paths !== "paths = ['''^e2e/(specs|pending)/[^/]+\\.spec\\.ts$''']")
    problems.push("the exception's paths must be exactly the parity spec files");
  const regexes = allow.find((l) => l.startsWith("regexes")) ?? "";
  const values = [...regexes.matchAll(/'''(.*?)'''/g)].map((m) => m[1] ?? "");
  if (values.length === 0) problems.push("the exception must list its values");
  for (const v of values)
    if (!/^\^[A-Za-z0-9|()!-]+\$$/.test(v) || /[.*+?\\[\]{}]/.test(v))
      problems.push(`the value ${v} must be anchored and literal (letters, digits, -, ! and alternatives only)`);
  return problems;
}

describe("[A20] the secret scan's configuration", () => {
  test("[A20] the repository's .gitleaks.toml keeps the default rules and allows only listed test passwords in spec files", () => {
    expect(secretScanConfigProblems(readFileSync(`${root}.gitleaks.toml`, "utf8"))).toEqual([]);
  });

  const good = readFileSync(`${root}.gitleaks.toml`, "utf8");
  const broken: Array<[string, string]> = [
    ["default rules turned off", good.replace("useDefault = true", "useDefault = false")],
    ["a top-level allowlist", `${good}\n[allowlist]\npaths = ['''^e2e/''']\n`],
    ["the condition dropped", good.replace('condition = "AND"\n', "")],
    ["the paths widened", good.replace("^e2e/(specs|pending)/[^/]+\\.spec\\.ts$", "^e2e/")],
    ["a value with a wildcard", good.replace("^(Wrong|Other)-passw0rd$", "^.*-passw0rd$")],
    ["a value not anchored", good.replace("^(Wrong|Other)-passw0rd$", "(Wrong|Other)-passw0rd")],
    ["the exception on another rule", good.replace('id = "generic-api-key"', 'id = "aws-access-token"')],
    ["a stopword list added", good.replace('condition = "AND"', 'condition = "AND"\nstopwords = ["key"]')],
  ];
  test.each(broken)("[A20] a .gitleaks.toml with %s is refused", (_name, text) => {
    expect(secretScanConfigProblems(text)).not.toEqual([]);
  });
});

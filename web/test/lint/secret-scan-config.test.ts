// The secret scan's configuration (.gitleaks.toml, statement A20). CI runs gitleaks itself; these tests keep its one
// exception narrow: the default rules stay on, and only listed made-up passwords are allowed, for one rule, in the
// parity spec files and the integration tests alone. The file's content, apart from whole-line comments and blank
// lines, must be exactly the shape below; only the list of values may vary, one plain anchored value per entry.
// gitleaks's behaviour on this shape was checked with gitleaks 8.24.3 (the version gitleaks-action@v2 installs).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));

/** One value: a plain password, anchored, with no regular-expression syntax. */
const VALUE = String.raw`'''\^[A-Za-z0-9!-]+\$'''`;

const SHAPE = new RegExp(
  "^" +
    [
      "\\[extend\\]",
      "useDefault = true",
      "\\[\\[rules\\]\\]",
      'id = "generic-api-key"',
      "\\[\\[rules\\.allowlists\\]\\]",
      'description = "[^"\\n]*"',
      'condition = "AND"',
      String.raw`paths = \['''\^\(e2e/\(specs\|pending\)/\[\^/\]\+\\\.spec\\\.ts\|web/test/integration/\[\^/\]\+\\\.test\\\.ts\)\$'''\]`,
      `regexes = \\[${VALUE}(?:, ${VALUE})*\\]`,
    ].join("\\n") +
    "$",
);

/** The problems found in a .gitleaks.toml text; empty when it has exactly the narrow shape. */
function secretScanConfigProblems(text: string): string[] {
  const content = text
    .split("\n")
    .filter((line) => !/^\s*(#.*)?$/.test(line))
    .join("\n");
  return SHAPE.test(content)
    ? []
    : [
        "outside its comments, .gitleaks.toml must be exactly: [extend] useDefault = true; one [[rules]] for " +
          "generic-api-key; one [[rules.allowlists]] with a description, condition AND, the parity spec files as " +
          "paths and plain anchored values as regexes",
      ];
}

// A fixed copy of the intended shape, so the broken cases below do not depend on the live file's values.
const GOOD = `# a comment
[extend]
useDefault = true

[[rules]]
id = "generic-api-key"

[[rules.allowlists]]
description = "Made-up passwords typed by the parity specs"
condition = "AND"
paths = ['''^(e2e/(specs|pending)/[^/]+\\.spec\\.ts|web/test/integration/[^/]+\\.test\\.ts)$''']
regexes = ['''^Wrong-passw0rd$''', '''^Other-passw0rd$''']
`;

function broken(name: string, change: (good: string) => string): [string, string] {
  const text = change(GOOD);
  if (text === GOOD) throw new Error(`the broken case "${name}" does not change the config`);
  return [name, text];
}

describe("[A20] the secret scan's configuration", () => {
  test("[A20] the repository's .gitleaks.toml keeps the default rules and allows only listed test passwords in spec files", () => {
    expect(secretScanConfigProblems(readFileSync(`${root}.gitleaks.toml`, "utf8"))).toEqual([]);
  });

  test("[A20] the fixed copy used by the broken cases has the accepted shape", () => {
    expect(secretScanConfigProblems(GOOD)).toEqual([]);
  });

  test.each([
    broken("default rules turned off", (g) => g.replace("useDefault = true", "useDefault = false")),
    broken("a root-level allowlist before the first table", (g) => `allowlist = { paths = ['''.*'''] }\n${g}`),
    broken("a top-level allowlist table", (g) => `${g}\n[allowlist]\npaths = ['''^e2e/''']\n`),
    broken("the condition dropped", (g) => g.replace('condition = "AND"\n', "")),
    broken("the paths widened", (g) => g.replace(String.raw`e2e/(specs|pending)/[^/]+\.spec\.ts|`, "e2e/|")),
    broken("the test paths widened to all of web/", (g) => g.replace("web/test/integration/", "web/")),
    broken("the test paths widened to any directory below", (g) =>
      g.replace(String.raw`integration/[^/]+\.test`, "integration/.+\\.test"),
    ),
    broken("a value with a wildcard", (g) => g.replace("^Other-passw0rd$", "^.*-passw0rd$")),
    broken("a value not anchored", (g) => g.replace("^Other-passw0rd$", "Other-passw0rd")),
    broken("an extra value '.'", (g) => g.replace("'''^Other-passw0rd$''']", "'''^Other-passw0rd$''', '.']")),
    broken("an extra value '''#|.'''", (g) =>
      g.replace("'''^Other-passw0rd$''']", "'''^Other-passw0rd$''', '''#|.''']"),
    ),
    broken("a top-level alternation", (g) => g.replace("^Wrong-passw0rd$", "^Wrong-passw0rd|0$")),
    broken("the exception on another rule", (g) => g.replace('id = "generic-api-key"', 'id = "aws-access-token"')),
    broken("a stopword list added", (g) => g.replace('condition = "AND"', 'condition = "AND"\nstopwords = ["key"]')),
    broken("a second rule added", (g) => `${g}\n[[rules]]\nid = "x"\nregex = '''x'''\n`),
  ])("[A20] a .gitleaks.toml with %s is refused", (_name, text) => {
    expect(secretScanConfigProblems(text)).not.toEqual([]);
  });
});

// trace: writes docs/trace.md, the trace of stage 9.1. Each numbered statement (docs/system-design.md, section
// 15) and each quality requirement (docs/quality-requirements.md) against the tests whose titles carry its
// number, the titles its check column names that no test carries, and the result of its bite check (stage 9.3,
// read from docs/bite-results.yaml); then each story (requirements/requirements.json) against its tests.
//
// Titles are read from the test sources with the TypeScript compiler API (syntax only); no suite is run. A title
// made in a `for…of` loop is expanded for each value when the loop runs over a list of literals (written in place
// or held by a `const` of the same file); a part that cannot be read statically is written `…`.
//
//   node scripts/trace.ts [--root DIR] [--out FILE] [--commit HASH] [--date YYYY-MM-DD]
//
// --out is relative to the root (default docs/trace.md); --commit defaults to the root's `git rev-parse --short
// HEAD`, --date to today (UTC).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

export const DESIGN = "docs/system-design.md";
export const QUALITY = "docs/quality-requirements.md";
export const REQUIREMENTS = "requirements/requirements.json";
export const BITES = "docs/bite-results.yaml";
export const EXCEPTIONS = "e2e/parity-exceptions.yaml";
export const RUN_ALL = "scripts/checks/run-all.ts";
/** The epic of the slice: its stories without a tagged test are listed. */
export const SLICE_EPIC = "E-01";

/** Where tests are, and the kind each folder's tests are. Playwright specs get their kind from their tags. */
const SOURCES: Array<{ folder: string; suffix: string; kind: string }> = [
  { folder: "web/test/unit", suffix: ".test.ts", kind: "unit" },
  { folder: "web/test/client", suffix: ".test.ts", kind: "client" },
  { folder: "web/test/integration", suffix: ".test.ts", kind: "integration" },
  { folder: "web/test/lint", suffix: ".test.ts", kind: "lint" },
  { folder: "e2e/specs", suffix: ".spec.ts", kind: "parity" },
  { folder: "e2e/pending", suffix: ".spec.ts", kind: "pending" },
  { folder: "e2e-controls", suffix: ".spec.ts", kind: "control" },
];
/** Folders under a source that hold fixtures, not tests. */
const NOT_TESTS = ["web/test/lint/fixtures"];

const ID = String.raw`A\d+|QR-\d+|S-\d{2}\.\d{2}\.\d{2}`;
/** The run of bracketed tags a title starts with, as the spec lint reads a test's ids (`[S-…] [A…] [QR-…] …`). */
const LEADING_TAGS = /^((?:\[[^\]\s]+\]\s*)+)/;
const NAMED_TITLE = new RegExp(String.raw`^\[(?:${ID})\]`);
/** The mark of a part of a title that is not read: an elision in the docs, an unread substitution in a test. */
export const ELISION = "…";

// ---------------------------------------------------------------------------------------------------------------
// Tests: titles read from the sources.

export interface FoundTest {
  kind: string;
  file: string;
  line: number;
  /** The test's own title. */
  title: string;
  /** The describe titles and the test's own, joined by " › ", as Playwright's report and the exceptions file name it. */
  fullTitle: string;
  /** Whether every part of the title was read (false when it holds an `…` for a substitution). */
  read: boolean;
  ids: string[];
}

function listSourceFiles(root: string, folder: string, suffix: string): string[] {
  const base = join(root, folder);
  if (!existsSync(base)) return [];
  return (readdirSync(base, { recursive: true, encoding: "utf8" }) as string[])
    .map((entry) => relative(root, join(base, entry)).split("\\").join("/"))
    .filter((file) => file.endsWith(suffix) && !NOT_TESTS.some((f) => file.startsWith(`${f}/`)))
    .sort();
}

/** `test.describe.only` for a chain of names; "" when the expression is not one. */
function chain(node: ts.Expression): string {
  if (ts.isIdentifier(node)) return node.text;
  if (ts.isPropertyAccessExpression(node)) {
    const left = chain(node.expression);
    return left === "" ? "" : `${left}.${node.name.text}`;
  }
  return "";
}

const DESCRIBE = /^(describe|test\.describe)(\.(only|skip|fixme|serial|parallel|concurrent|sequential|shuffle|todo))?$/;
const TEST = /^(test|it)(\.(only|skip|fixme|fail|fails|concurrent|sequential|todo))?$/;

/** The callee's chain, seeing through `x.each(table)(title, fn)` and `x.for(table)(title, fn)`. */
function calleeOf(call: ts.CallExpression): { name: string; each: boolean } {
  const callee = call.expression;
  if (ts.isCallExpression(callee) && ts.isPropertyAccessExpression(callee.expression)) {
    const method = callee.expression.name.text;
    if (method === "each" || method === "for") return { name: chain(callee.expression.expression), each: true };
  }
  return { name: chain(callee), each: false };
}

const unwrap = (node: ts.Expression): ts.Expression => {
  let n = node;
  while (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isSatisfiesExpression(n)) n = n.expression;
  return n;
};

type Value = string | number | boolean | Value[] | undefined;

type Scalar = string | number | boolean;
const COMPARISONS = new Map<ts.SyntaxKind, (a: Scalar, b: Scalar) => boolean>([
  [ts.SyntaxKind.EqualsEqualsEqualsToken, (a, b) => a === b],
  [ts.SyntaxKind.ExclamationEqualsEqualsToken, (a, b) => a !== b],
  [ts.SyntaxKind.LessThanToken, (a, b) => a < b],
  [ts.SyntaxKind.GreaterThanToken, (a, b) => a > b],
]);

/** Reads constant values in one file: literals, and `const` names whose one declaration holds one. */
class Reader {
  private readonly consts = new Map<string, ts.Expression[]>();
  constructor(source: ts.SourceFile) {
    const look = (n: ts.Node): void => {
      if (
        ts.isVariableDeclaration(n) &&
        ts.isIdentifier(n.name) &&
        n.initializer &&
        ts.isVariableDeclarationList(n.parent) &&
        (n.parent.flags & ts.NodeFlags.Const) !== 0
      ) {
        const list = this.consts.get(n.name.text) ?? [];
        list.push(n.initializer);
        this.consts.set(n.name.text, list);
      }
      n.forEachChild(look);
    };
    look(source);
  }
  value(node: ts.Expression, bound: Map<string, Value>, depth = 0): Value {
    const n = unwrap(node);
    if (depth > 20) return undefined;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text;
    if (ts.isNumericLiteral(n)) return Number(n.text);
    if (ts.isIdentifier(n)) {
      if (bound.has(n.text)) return bound.get(n.text);
      const declared = this.consts.get(n.text);
      return declared?.length === 1 && declared[0] ? this.value(declared[0], new Map(), depth + 1) : undefined;
    }
    if (ts.isArrayLiteralExpression(n)) {
      if (n.elements.some((e) => ts.isSpreadElement(e))) return undefined;
      return n.elements.map((e) => this.value(e, bound, depth + 1));
    }
    if (ts.isTemplateExpression(n)) {
      let text = n.head.text;
      for (const span of n.templateSpans) {
        const v = this.value(span.expression, bound, depth + 1);
        if (typeof v !== "string" && typeof v !== "number") return undefined;
        text += String(v) + span.literal.text;
      }
      return text;
    }
    // `list.length`, comparisons and `cond ? a : b`, as a title's wording may depend on a loop's value.
    if (ts.isPropertyAccessExpression(n) && n.name.text === "length") {
      const of = this.value(n.expression, bound, depth + 1);
      return Array.isArray(of) || typeof of === "string" ? of.length : undefined;
    }
    if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.ExclamationToken) {
      const v = this.value(n.operand, bound, depth + 1);
      return v === undefined || Array.isArray(v) ? undefined : !v;
    }
    if (ts.isConditionalExpression(n)) {
      const test = this.value(n.condition, bound, depth + 1);
      if (typeof test !== "boolean") return undefined;
      return this.value(test ? n.whenTrue : n.whenFalse, bound, depth + 1);
    }
    if (ts.isBinaryExpression(n) && COMPARISONS.has(n.operatorToken.kind)) {
      const left = this.value(n.left, bound, depth + 1);
      const right = this.value(n.right, bound, depth + 1);
      if (left === undefined || right === undefined || Array.isArray(left) || Array.isArray(right)) return undefined;
      return COMPARISONS.get(n.operatorToken.kind)?.(left, right);
    }
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const left = this.value(n.left, bound, depth + 1);
      const right = this.value(n.right, bound, depth + 1);
      if (
        (typeof left === "string" || typeof left === "number") &&
        (typeof right === "string" || typeof right === "number")
      )
        return typeof left === "number" && typeof right === "number" ? left + right : String(left) + String(right);
    }
    return undefined;
  }
  /** A title's text, with `…` for each part that cannot be read. */
  title(node: ts.Expression | undefined, bound: Map<string, Value>, each: boolean): { text: string; read: boolean } {
    if (!node) return { text: ELISION, read: false };
    const whole = this.value(node, bound);
    let text: string;
    let read = true;
    if (typeof whole === "string" || typeof whole === "number") text = String(whole);
    else {
      const n = unwrap(node);
      read = false;
      if (ts.isTemplateExpression(n)) {
        text = n.head.text;
        for (const span of n.templateSpans) {
          const v = this.value(span.expression, bound);
          text += (typeof v === "string" || typeof v === "number" ? String(v) : ELISION) + span.literal.text;
        }
      } else text = ELISION;
    }
    // A table test's title is formatted per row (%s, $name); those parts are not read.
    if (each && /%[sdifjo#]|\$\w/.test(text)) {
      text = text.replace(/%[sdifjo#]|\$\w+(\.\w+)*/g, ELISION);
      read = false;
    }
    return { text, read };
  }
}

/** The bindings a `for…of` gives for each value of its list, or undefined when the list cannot be read. */
function loopBindings(
  loop: ts.ForOfStatement,
  reader: Reader,
  bound: Map<string, Value>,
): Map<string, Value>[] | undefined {
  const list = reader.value(loop.expression, bound);
  if (!Array.isArray(list) || !ts.isVariableDeclarationList(loop.initializer)) return undefined;
  const declaration = loop.initializer.declarations[0];
  if (!declaration) return undefined;
  return list.map((item) => {
    const out = new Map<string, Value>();
    bind(declaration.name, item, out);
    return out;
  });
}

function bind(name: ts.BindingName, value: Value, into: Map<string, Value>): void {
  if (ts.isIdentifier(name)) into.set(name.text, value);
  else if (ts.isArrayBindingPattern(name))
    name.elements.forEach((element, i) => {
      if (ts.isBindingElement(element)) bind(element.name, Array.isArray(value) ? value[i] : undefined, into);
    });
  else
    for (const element of name.elements) {
      // An object pattern: its names are not read (no object values are).
      bind(element.name, undefined, into);
    }
}

/** Each combination of the bindings the enclosing loops give, outermost first; unreadable loops bind nothing. */
function bindingsAt(node: ts.Node, reader: Reader): Map<string, Value>[] {
  const loops: ts.ForOfStatement[] = [];
  for (let n = node.parent; n !== undefined; n = n.parent)
    if (ts.isForOfStatement(n) && n.statement !== undefined) loops.unshift(n);
  let combos: Map<string, Value>[] = [new Map()];
  for (const loop of loops) {
    if (!isInside(node, loop.statement)) continue;
    const next: Map<string, Value>[] = [];
    for (const combo of combos) {
      const each = loopBindings(loop, reader, combo);
      if (each === undefined) {
        // Shadow the loop's names so that an outer const of the same name is not read in their place.
        const shadow = new Map(combo);
        if (ts.isVariableDeclarationList(loop.initializer))
          for (const d of loop.initializer.declarations) bind(d.name, undefined, shadow);
        next.push(shadow);
      } else for (const b of each) next.push(new Map([...combo, ...b]));
    }
    combos = next;
  }
  return combos;
}

function isInside(node: ts.Node, container: ts.Node): boolean {
  return node.pos >= container.pos && node.end <= container.end;
}

const hasCallback = (call: ts.CallExpression) =>
  call.arguments.some((a) => ts.isArrowFunction(a) || ts.isFunctionExpression(a));

function specKind(fullTitle: string, kind: string): string {
  if (kind !== "parity") return kind;
  if (/(?<!\S)@new-only(?!\S)/.test(fullTitle)) return "e2e (new)";
  if (/(?<!\S)@legacy-only(?!\S)/.test(fullTitle)) return "e2e (legacy)";
  return "parity";
}

/**
 * The numbers a test carries: the bracketed tags each of its titles (describes and its own) starts with. A number
 * written later in a title (a title about another number) is not carried.
 */
export function idsIn(titles: string[]): string[] {
  const tags = titles.flatMap((title) => [...(LEADING_TAGS.exec(title)?.[1] ?? "").matchAll(/\[([^\]]+)\]/g)]);
  return [...new Set(tags.map((m) => m[1] ?? ""))];
}

/** Every test in one file, its loops expanded. */
export function testsInSource(file: string, text: string, kind: string): FoundTest[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const reader = new Reader(source);
  const found: FoundTest[] = [];
  const seen = new Set<string>();
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n)) {
      const { name, each } = calleeOf(n);
      const todo = name.endsWith(".todo");
      if (TEST.test(name) && (hasCallback(n) || (todo && n.arguments.length >= 1))) {
        const describes: ts.CallExpression[] = [];
        for (let p = n.parent; p !== undefined; p = p.parent)
          if (ts.isCallExpression(p) && DESCRIBE.test(calleeOf(p).name)) describes.unshift(p);
        for (const bound of bindingsAt(n, reader)) {
          const own = reader.title(n.arguments[0], bound, each);
          const outer = describes.map((d) => reader.title(d.arguments[0], bound, calleeOf(d).each));
          const fullTitle = [...outer.map((o) => o.text), own.text].join(" › ");
          const line = source.getLineAndCharacterOfPosition(n.getStart(source)).line + 1;
          const key = `${line}\0${fullTitle}`;
          if (seen.has(key)) continue;
          seen.add(key);
          found.push({
            kind: specKind(fullTitle, kind),
            file,
            line,
            title: own.text,
            fullTitle,
            read: own.read && outer.every((o) => o.read),
            ids: idsIn([...outer.map((o) => o.text), own.text]),
          });
        }
      }
    }
    n.forEachChild(visit);
  };
  visit(source);
  return found;
}

export function collectTests(root: string): FoundTest[] {
  const all: FoundTest[] = [];
  for (const { folder, suffix, kind } of SOURCES)
    for (const file of listSourceFiles(root, folder, suffix))
      all.push(...testsInSource(file, readFileSync(join(root, file), "utf8"), kind));
  return all;
}

// ---------------------------------------------------------------------------------------------------------------
// The documents: statements, quality requirements, stories, bite results, exceptions.

export interface Requirement {
  id: string;
  /** "statement" or "quality requirement". */
  type: "statement" | "quality";
  /** A statement's [C]; a quality requirement's floor mark. */
  commitment: boolean;
  floor: boolean;
  /** The check column (statements) or the test column (quality requirements), as written. */
  check: string;
  /** A row that holds no rule: numbers not used, or a quality requirement whose feature is not built. */
  notUsed: boolean;
  notBuilt: boolean;
  /** Test titles the check column names, as written (backticked, starting with an id tag). */
  named: string[];
  /** Repository checks the column names ("check `name`"). */
  namedChecks: string[];
  /** Sentences of the column saying it is audited rather than tested. */
  audited: string[];
}

/** A Markdown table row's cells, splitting on `|` outside code spans and not escaped. */
export function cells(row: string): string[] {
  const out: string[] = [];
  let cell = "";
  let code = false;
  for (let i = 0; i < row.length; i++) {
    const c = row[i];
    if (c === "`") code = !code;
    if (c === "\\" && row[i + 1] === "|") {
      cell += "\\|";
      i++;
      continue;
    }
    if (c === "|" && !code) {
      out.push(cell.trim());
      cell = "";
    } else cell += c;
  }
  out.push(cell.trim());
  return out.slice(1, -1);
}

function namedIn(column: string): { named: string[]; namedChecks: string[]; audited: string[] } {
  const spans = [...column.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? "");
  const named = [...new Set(spans.filter((s) => NAMED_TITLE.test(s)))];
  const namedChecks = [...new Set([...column.matchAll(/\bcheck `([a-z0-9-]+)`/g)].map((m) => m[1] ?? ""))];
  const audited = column
    .split(/(?<=[.;])\s+(?=[A-Z])/)
    .filter((sentence) => /\baudit/i.test(sentence))
    .map((s) => s.trim());
  return { named, namedChecks, audited };
}

export function readStatements(designText: string): Requirement[] {
  const start = designText.search(/^## 15\./m);
  if (start < 0) throw new Error(`${DESIGN}: no section 15`);
  const rest = designText.slice(start);
  const end = rest.slice(3).search(/^## /m);
  const section = end < 0 ? rest : rest.slice(0, end + 3);
  const rows: Requirement[] = [];
  for (const line of section.split("\n")) {
    const head = /^\|\s*(A\d+(?:[–-]A\d+)?)(\s+\*\*\[C\]\*\*)?\s*\|/.exec(line);
    if (!head?.[1]) continue;
    const row = cells(line);
    if (row.length !== 4) throw new Error(`${DESIGN}: the row of ${head[1]} has ${row.length} cells, not 4`);
    const check = row[3] ?? "";
    const range = head[1].includes("–") || head[1].includes("-");
    rows.push({
      id: head[1],
      type: "statement",
      commitment: head[2] !== undefined,
      floor: false,
      check,
      notUsed: range || /^not used\b/i.test(row[1] ?? ""),
      notBuilt: false,
      ...namedIn(check),
    });
  }
  return rows;
}

export function readQualities(text: string): Requirement[] {
  const rows: Requirement[] = [];
  for (const line of text.split("\n")) {
    const head = /^\|\s*(QR-\d+)\s*\|/.exec(line);
    if (!head?.[1]) continue;
    const row = cells(line);
    if (row.length !== 4) throw new Error(`${QUALITY}: the row of ${head[1]} has ${row.length} cells, not 4`);
    const check = row[3] ?? "";
    rows.push({
      id: head[1],
      type: "quality",
      commitment: false,
      floor: /\*\*floor\*\*/.test(row[1] ?? ""),
      check,
      notUsed: false,
      notBuilt: /\bnot built\b/i.test(check),
      ...namedIn(check),
    });
  }
  return rows;
}

export interface Story {
  id: string;
  title: string;
  epic: string;
  feature: string;
  featureTitle: string;
}

export function readStories(text: string): Story[] {
  const data = JSON.parse(text) as {
    epics?: Array<{
      id: string;
      features?: Array<{ id: string; title: string; stories?: Array<{ id: string; title: string }> }>;
    }>;
  };
  const out: Story[] = [];
  for (const epic of data.epics ?? [])
    for (const feature of epic.features ?? [])
      for (const story of feature.stories ?? [])
        out.push({ id: story.id, title: story.title, epic: epic.id, feature: feature.id, featureTitle: feature.title });
  return out;
}

/** The feature and story ids the design's section 13 lists as not built. */
export function notBuiltIds(designText: string): Set<string> {
  const start = designText.search(/^## 13\./m);
  if (start < 0) return new Set();
  const rest = designText.slice(start + 3);
  const end = rest.search(/^## /m);
  const section = end < 0 ? rest : rest.slice(0, end);
  return new Set([...section.matchAll(/\b([EF]-\d{2}(?:\.\d{2})?|S-\d{2}\.\d{2}\.\d{2})\b/g)].map((m) => m[1] ?? ""));
}

export interface Bite {
  break: string;
  check: string;
  result: "bites" | "does-not-bite";
  commit: string;
  evidence: string;
}

const BITE_FIELDS = ["break", "check", "result", "commit", "evidence"] as const;

/**
 * docs/bite-results.yaml: a map from an id (A…, QR-…, S-…) to a list of bite checks. A small, fixed subset of
 * YAML, read here without a library; anything else in the file is an error:
 *
 *   A12:
 *     - break: "TEST_ROUTES_ENABLED read as true when unset (web/server/config.ts)"
 *       check: "[A12] [QR-15] with the setting unset, false or malformed, …"
 *       result: bites            # bites | does-not-bite
 *       commit: 1a2b3c4          # the scratch commit that held the break
 *       evidence: "https://github.com/schraj/rr-c4-app/actions/runs/…"
 *
 * Values are bare text, or double-quoted (JSON string escapes). Comments start a line with `#` or follow a value
 * after ` #`.
 */
export function readBites(text: string): Map<string, Bite[]> {
  const out = new Map<string, Bite[]>();
  let id: string | undefined;
  let current: Record<string, string> | undefined;
  const finish = (line: number) => {
    if (!current || !id) return;
    for (const field of BITE_FIELDS)
      if (!current[field]) throw new Error(`${BITES}:${line}: an entry of ${id} has no ${field}`);
    if (current["result"] !== "bites" && current["result"] !== "does-not-bite")
      throw new Error(`${BITES}:${line}: result is bites or does-not-bite, not ${current["result"]}`);
    out.get(id)?.push(current as unknown as Bite);
    current = undefined;
  };
  const scalar = (raw: string, line: number): string => {
    const value = raw.trim();
    if (value.startsWith('"')) {
      const end = /^"(?:[^"\\]|\\.)*"/.exec(value);
      if (!end) throw new Error(`${BITES}:${line}: an unclosed quoted value`);
      const after = value.slice(end[0].length).trim();
      if (after !== "" && !after.startsWith("#")) throw new Error(`${BITES}:${line}: text after a quoted value`);
      return JSON.parse(end[0]) as string;
    }
    return value.replace(/\s+#.*$/, "").trim();
  };
  const lines = text.split("\n");
  lines.forEach((raw, index) => {
    const line = index + 1;
    if (/^\s*(#.*)?$/.test(raw)) return;
    const key = /^(\S[^:]*):\s*(#.*)?$/.exec(raw);
    if (key?.[1]) {
      finish(line);
      id = key[1].trim().replace(/^"(.*)"$/, "$1");
      if (out.has(id)) throw new Error(`${BITES}:${line}: ${id} is listed twice`);
      out.set(id, []);
      return;
    }
    const item = /^ {2}- (\w+):(.*)$/.exec(raw);
    const field = /^ {4}(\w+):(.*)$/.exec(raw);
    const match = item ?? field;
    if (!match?.[1] || id === undefined || (field && !current))
      throw new Error(`${BITES}:${line}: not an id, an entry ("  - field: value") or a field ("    field: value")`);
    if (item) {
      finish(line);
      current = {};
    }
    if (!(BITE_FIELDS as readonly string[]).includes(match[1]))
      throw new Error(`${BITES}:${line}: unknown field ${match[1]}`);
    if (current) current[match[1]] = scalar(match[2] ?? "", line);
  });
  finish(lines.length);
  return out;
}

/** The exceptions file's entries, title → difference (the file's own format: `- title: "…"` then fields). */
export function readExceptions(text: string): Map<string, string> {
  const out = new Map<string, string>();
  let title: string | undefined;
  for (const line of text.split("\n")) {
    const t = /^\s*- title:\s*(".*")\s*$/.exec(line);
    if (t?.[1]) {
      title = JSON.parse(t[1]) as string;
      out.set(title, "");
      continue;
    }
    const d = /^\s+difference:\s*(\S+)/.exec(line);
    if (d?.[1] && title !== undefined) out.set(title, d[1]);
  }
  return out;
}

/** The repository checks `npm run lint` runs, by the names run-all.ts prints. */
export function readCheckNames(text: string): Set<string> {
  return new Set([...text.matchAll(/\["([a-z0-9-]+)",/g)].map((m) => m[1] ?? ""));
}

// ---------------------------------------------------------------------------------------------------------------
// Matching a named title with a test's title.

export const normalise = (text: string) => text.replace(/\s+/g, " ").trim();

/** Whether `text` holds the parts in order, the first at its start. */
function holdsInOrder(text: string, parts: string[]): boolean {
  if (!text.startsWith(parts[0] ?? "")) return false;
  let at = (parts[0] ?? "").length;
  for (const part of parts.slice(1)) {
    const found = text.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  return true;
}

/** A pattern from a title whose `…` stands for any text. */
const wildcard = (title: string) =>
  new RegExp(
    `^${title
      .split(ELISION)
      .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*")}$`,
    "s",
  );

/**
 * Whether a title the docs name is this test's title. Only white space is normalised. An `…` in the named title
 * matches any text: its parts must appear in order, the first at the start (so `[A8] [QR-01] …` matches by
 * prefix). An `…` in the test's title (a part not read) matches any text too.
 */
export function namesTest(named: string, test: FoundTest): boolean {
  const n = normalise(named);
  return [test.title, test.fullTitle].some((candidate) => {
    const t = normalise(candidate);
    const nElided = n.includes(ELISION);
    const tElided = !test.read && t.includes(ELISION);
    if (!nElided && !tElided) return n === t;
    if (nElided && !tElided) return holdsInOrder(t, n.split(ELISION));
    if (!nElided) return wildcard(t).test(n);
    const nHead = n.split(ELISION)[0] ?? "";
    const tHead = t.split(ELISION)[0] ?? "";
    return nHead.startsWith(tHead) || tHead.startsWith(nHead);
  });
}

const withoutTags = (title: string) => normalise(title).replace(LEADING_TAGS, "");

/**
 * Tests whose own title has a named title's words under other leading tags (a story number added, say). Shown
 * beside a title named but not found, as a hint; they do not count as found.
 */
export function sameWords(named: string, tests: FoundTest[]): FoundTest[] {
  const words = withoutTags(named);
  if (words === "" || words === ELISION) return [];
  return tests.filter((t) => {
    const own = withoutTags(t.title);
    return words.includes(ELISION) ? holdsInOrder(own, words.split(ELISION)) : own === words;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// The trace.

export interface Row {
  requirement: Requirement;
  tests: FoundTest[];
  checks: string[];
  missing: string[];
  /** For each title named but not found, the tests with its words under other tags. */
  near: Map<string, FoundTest[]>;
  missingChecks: string[];
  bites: Bite[];
  status: "tested" | "not tested" | "not met" | "not built" | "not used";
}

export interface Trace {
  statements: Row[];
  qualities: Row[];
  tests: FoundTest[];
  unknown: Array<{ id: string; where: string }>;
  stories: Array<{ story: Story; tests: FoundTest[]; bites: Bite[] }>;
  storiesWithoutTests: Array<{ story: Story; notBuilt: boolean }>;
  bites: Map<string, Bite[]>;
  exceptions: Map<string, string>;
}

function read(root: string, file: string): string {
  const path = join(root, file);
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

export function buildTrace(root: string): Trace {
  const design = read(root, DESIGN);
  const statements = readStatements(design);
  const qualities = readQualities(read(root, QUALITY));
  const requirementsText = read(root, REQUIREMENTS);
  const stories = requirementsText ? readStories(requirementsText) : [];
  const bites = existsSync(join(root, BITES)) ? readBites(read(root, BITES)) : new Map<string, Bite[]>();
  const exceptions = readExceptions(read(root, EXCEPTIONS));
  const checkNames = readCheckNames(read(root, RUN_ALL));
  const tests = collectTests(root);

  const known = new Set([...statements.map((s) => s.id), ...qualities.map((q) => q.id), ...stories.map((s) => s.id)]);
  const unusedNumbers = new Set<string>();
  for (const s of statements.filter((r) => r.notUsed)) {
    const range = /^A(\d+)[–-]A(\d+)$/.exec(s.id);
    if (range) for (let i = Number(range[1]); i <= Number(range[2]); i++) unusedNumbers.add(`A${i}`);
    else unusedNumbers.add(s.id);
  }

  const row = (requirement: Requirement): Row => {
    const tagged = tests.filter((t) => t.ids.includes(requirement.id));
    const missing = requirement.named.filter((named) => !tests.some((t) => namesTest(named, t)));
    const checks = requirement.namedChecks.filter((c) => checkNames.has(c));
    const missingChecks = requirement.namedChecks.filter((c) => !checkNames.has(c));
    let status: Row["status"];
    if (requirement.notUsed) status = "not used";
    else if (requirement.notBuilt && tagged.length === 0) status = "not built";
    else if (tagged.length > 0 || checks.length > 0) status = "tested";
    else status = requirement.type === "quality" ? "not met" : "not tested";
    const near = new Map(missing.map((m) => [m, sameWords(m, tests)] as const));
    return {
      requirement,
      tests: tagged,
      checks,
      missing,
      near,
      missingChecks,
      bites: bites.get(requirement.id) ?? [],
      status,
    };
  };

  const unknown: Trace["unknown"] = [];
  for (const t of tests)
    for (const id of t.ids)
      if (!known.has(id) || unusedNumbers.has(id))
        unknown.push({ id, where: `${t.kind}: ${t.file}:${t.line} :: ${t.fullTitle}` });
  for (const id of bites.keys()) if (!known.has(id)) unknown.push({ id, where: `${BITES}` });

  const storyRows = stories
    .map((story) => ({ story, tests: tests.filter((t) => t.ids.includes(story.id)), bites: bites.get(story.id) ?? [] }))
    .filter((s) => s.tests.length > 0);
  const notBuilt = notBuiltIds(design);
  const storiesWithoutTests = stories
    .filter((s) => s.epic === SLICE_EPIC && !tests.some((t) => t.ids.includes(s.id)))
    .map((story) => ({ story, notBuilt: notBuilt.has(story.id) || notBuilt.has(story.feature) }));

  return {
    statements: statements.map(row),
    qualities: qualities.map(row),
    tests,
    unknown,
    stories: storyRows,
    storiesWithoutTests,
    bites,
    exceptions,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The document.

const KINDS = ["unit", "client", "integration", "lint", "parity", "e2e (new)", "e2e (legacy)", "control", "pending"];

const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\n/g, " ");
const code = (text: string) => {
  const ticks = text.includes("`") ? "``" : "`";
  return `${ticks}${text.includes("`") ? ` ${text} ` : text}${ticks}`;
};

function byKind(tests: FoundTest[]): string {
  if (tests.length === 0) return "0";
  const counts = KINDS.map((k) => [k, tests.filter((t) => t.kind === k).length] as const).filter(([, n]) => n > 0);
  return `${tests.length} (${counts.map(([k, n]) => `${k} ${n}`).join(", ")})`;
}

function biteSummary(bites: Bite[]): string {
  if (bites.length === 0) return "not shown to bite";
  const failing = bites.filter((b) => b.result === "does-not-bite").length;
  return failing === 0 ? `bites (${bites.length} of ${bites.length})` : `does not bite (${failing} of ${bites.length})`;
}

function testLine(t: FoundTest, exceptions: Map<string, string>): string {
  const notes: string[] = [];
  if (!t.read) notes.push("a part not read statically is written …");
  if (exceptions.has(t.fullTitle))
    notes.push(`excused in ${EXCEPTIONS}${exceptions.get(t.fullTitle) ? `, ${exceptions.get(t.fullTitle)}` : ""}`);
  return `- ${t.kind}: ${code(`${t.file} :: ${t.fullTitle}`)}${notes.length ? ` (${notes.join("; ")})` : ""}`;
}

function rowDetails(r: Row, exceptions: Map<string, string>): string[] {
  const q = r.requirement;
  const out = [`### ${q.id}`, ""];
  const mark =
    q.type === "statement"
      ? q.commitment
        ? "a commitment **[C]**"
        : "not a commitment"
      : q.floor
        ? "a floor item"
        : "not a floor item";
  out.push(`Status: **${r.status}**; ${mark}; bite: ${biteSummary(r.bites)}.`, "");
  if (r.tests.length > 0) {
    out.push(`Tests carrying \`[${q.id}]\`: ${byKind(r.tests)}.`, "");
    for (const t of r.tests) out.push(testLine(t, exceptions));
    out.push("");
  } else if (!q.notUsed) out.push(`No test carries \`[${q.id}]\`.`, "");
  if (r.checks.length > 0)
    out.push(`Repository checks named and run by \`npm run lint\`: ${r.checks.map(code).join(", ")}.`, "");
  if (r.missing.length > 0 || r.missingChecks.length > 0) {
    out.push("Named but not found:", "");
    for (const m of r.missing) {
      const near = r.near.get(m) ?? [];
      const hint = near.length
        ? `; the same words under other tags: ${near
            .slice(0, 3)
            .map((t) => code(`${t.file} :: ${t.title}`))
            .join(", ")}${near.length > 3 ? ` and ${near.length - 3} more` : ""}`
        : "";
      out.push(`- ${code(m)}${hint}`);
    }
    for (const c of r.missingChecks) out.push(`- check ${code(c)} (not run by \`${RUN_ALL}\`)`);
    out.push("");
  }
  if (r.bites.length > 0) {
    out.push("Bite checks:", "");
    for (const b of r.bites)
      out.push(
        `- **${b.result}**: broke ${b.break}; ran ${code(b.check)}; commit \`${b.commit}\`; evidence: ${b.evidence}`,
      );
    out.push("");
  }
  return out;
}

function summaryTable(rows: Row[], type: Requirement["type"]): string[] {
  const head =
    type === "statement"
      ? ["| No. | [C] | Status | Tests carrying the number | Named but not found | Bite |", "|---|---|---|---|---|---|"]
      : [
          "| No. | Floor | Status | Tests carrying the number | Named but not found | Bite |",
          "|---|---|---|---|---|---|",
        ];
  return [
    ...head,
    ...rows.map((r) => {
      const q = r.requirement;
      const mark = type === "statement" ? (q.commitment ? "[C]" : "") : q.floor ? "floor" : "";
      const tests = byKind(r.tests) + (r.checks.length ? `; checks ${r.checks.length}` : "");
      const missing = r.missing.length + r.missingChecks.length;
      const name = q.notUsed ? q.id : `[${q.id}](#${q.id.toLowerCase()})`;
      return `| ${name} | ${mark} | ${r.status} | ${tests} | ${missing} | ${q.notUsed ? "—" : biteSummary(r.bites)} |`;
    }),
  ];
}

export interface Meta {
  commit: string;
  date: string;
}

export function render(trace: Trace, meta: Meta): string {
  const live = (rows: Row[]) => rows.filter((r) => !r.requirement.notUsed);
  const statements = live(trace.statements);
  const count = (rows: Row[], status: Row["status"]) => rows.filter((r) => r.status === status).length;
  const missing = [...trace.statements, ...trace.qualities].reduce(
    (n, r) => n + r.missing.length + r.missingChecks.length,
    0,
  );
  const shown = [...trace.statements, ...trace.qualities].filter((r) => r.bites.length > 0).length;
  const untagged = trace.tests.filter((t) => t.ids.length === 0);
  const out: string[] = [
    "# Trace: numbered statements and quality requirements against their tests",
    "",
    `True at: commit \`${meta.commit}\` (${meta.date}). Generated by \`npm run trace\` (\`scripts/trace.ts\`); do not edit by hand.`,
    "",
    "## How it is made",
    "",
    `- **Rules** are the numbered statements of \`${DESIGN}\`, section 15, and the quality requirements of \`${QUALITY}\`. A row's **check column** is the statement's "Check that fails if broken" or the requirement's "Test that will hold it".`,
    `- **Tests** are read from their sources with the TypeScript compiler API, without running any suite: Vitest's \`web/test/unit\`, \`client\`, \`integration\` and \`lint\` (\`*.test.ts\`), Playwright's \`e2e/specs\` and \`e2e/pending\` and the control tests in \`e2e-controls\` (\`*.spec.ts\`). A test's **full title** is its describe titles and its own title joined by \` › \`, as \`${EXCEPTIONS}\` names tests. A Playwright test tagged \`@new-only\` is counted as e2e (new), one tagged \`@legacy-only\` as e2e (legacy); the rest of \`e2e/specs\` is parity.`,
    "- **Loops.** A title made in a `for…of` loop is expanded once per value when the loop runs over a list of literals, in place or held by a `const` of the same file. A part that cannot be read statically (another expression, a table test's `%s`) is written `…`, and the test is marked so.",
    "- **A test carries a number** when one of its titles (a describe's or its own) starts with the number in brackets, in the run of tags a title begins with, as the spec lint reads ids: `[S-01.02.04] [A26] [QR-06] …`. A number written later in a title is not carried.",
    "- **Named but not found** lists each backticked title in the check column that starts with a bracketed number and that no test has, as its own title or its full title. Only white space is normalised (runs of white space become one space, ends trimmed). An `…` in a named title is an elision: its parts must appear in order, the first at the start, so `[A8] [QR-01] …` matches any title starting `[A8] [QR-01] `. Tags such as `@new-only` and `@document-status-500` are part of the title. A repository check named as ``check `name` `` must be one `scripts/checks/run-all.ts` runs.",
    `- **Status.** \`tested\`: at least one test carries the number, or the column names a repository check that \`npm run lint\` runs. Otherwise a statement is \`not tested\` and a quality requirement \`not met\`; a quality requirement whose column says its feature is not built is \`not built\`. Numbers marked as not used are listed as \`not used\`.`,
    `- **Bite** is read from \`${BITES}\` (stage 9.3; format in \`scripts/trace.ts\`, \`readBites\`): \`bites (n of n)\` when every recorded break made its check fail, \`does not bite (k of n)\` when k did not, and \`not shown to bite\` when nothing is recorded.`,
    "",
    "## Summary",
    "",
    `- Statements: ${statements.length} (${statements.filter((r) => r.requirement.commitment).length} commitments); tested ${count(statements, "tested")}, not tested ${count(statements, "not tested")}. Not used: ${
      trace.statements
        .filter((r) => r.requirement.notUsed)
        .map((r) => r.requirement.id)
        .join(", ") || "none"
    }.`,
    `- Quality requirements: ${trace.qualities.length}; tested ${count(trace.qualities, "tested")}, not met ${count(trace.qualities, "not met")}, not built ${count(trace.qualities, "not built")}.`,
    `- Named but not found: ${missing}.`,
    `- Tests read: ${trace.tests.length} ${byKind(trace.tests).replace(/^\d+ /, "")}; ${untagged.length} carry no number; with a part not read statically: ${trace.tests.filter((t) => !t.read).length}.`,
    `- Numbers that match no statement, quality requirement or story: ${trace.unknown.length}.`,
    `- Rows shown to bite: ${shown} of ${statements.length + trace.qualities.length}${existsSyncNote(trace)}.`,
    "",
    "## Statements",
    "",
    ...summaryTable(trace.statements, "statement"),
    "",
    "## Quality requirements",
    "",
    ...summaryTable(trace.qualities, "quality"),
    "",
    "## Numbers that match nothing",
    "",
  ];
  if (trace.unknown.length === 0) out.push("None.", "");
  else {
    out.push(
      "Each is a number in a test title (or a bite result) that names no statement, quality requirement or story, or a number marked as not used.",
      "",
    );
    for (const u of trace.unknown) out.push(`- \`${u.id}\`: ${code(u.where)}`);
    out.push("");
  }
  out.push("## Rules held by audit, not by a test", "");
  const audited = [...trace.statements, ...trace.qualities].filter((r) => r.requirement.audited.length > 0);
  if (audited.length === 0) out.push("None.", "");
  for (const r of audited) out.push(`- **${r.requirement.id}**: ${r.requirement.audited.map(cell).join(" ")}`);
  if (audited.length > 0) out.push("");
  out.push("## Each statement", "");
  for (const r of statements) out.push(...rowDetails(r, trace.exceptions));
  out.push("## Each quality requirement", "");
  for (const r of trace.qualities) out.push(...rowDetails(r, trace.exceptions));

  out.push(
    "## Stories",
    "",
    `Each story of \`${REQUIREMENTS}\` that a test carries, with its tests. A story is preserved only when every acceptance criterion has a test that ran on both applications and passed, or an approved exception; this table says which tests carry the story, not whether they ran or passed.`,
    "",
    "| Story | Title | Tests carrying it | Bite |",
    "|---|---|---|---|",
    ...trace.stories.map(
      (s) =>
        `| [${s.story.id}](#${s.story.id.toLowerCase().replace(/\./g, "")}) | ${cell(s.story.title)} | ${byKind(s.tests)} | ${biteSummary(s.bites)} |`,
    ),
    "",
    `### Stories of the slice's epic ${SLICE_EPIC} that no test carries`,
    "",
  );
  if (trace.storiesWithoutTests.length === 0) out.push("None.", "");
  else {
    out.push("| Story | Title | Feature | Why |", "|---|---|---|---|");
    for (const s of trace.storiesWithoutTests)
      out.push(
        `| ${s.story.id} | ${cell(s.story.title)} | ${s.story.feature} ${cell(s.story.featureTitle)} | ${s.notBuilt ? `not built (\`${DESIGN}\`, section 13)` : "no tagged test"} |`,
      );
    out.push("");
  }
  out.push("### Each story", "");
  for (const s of trace.stories) {
    out.push(`#### ${s.story.id}`, "", `${cell(s.story.title)}. Tests: ${byKind(s.tests)}.`, "");
    for (const t of s.tests) out.push(testLine(t, trace.exceptions));
    out.push("");
  }
  return `${out.join("\n").replace(/\n+$/, "")}\n`;
}

function existsSyncNote(trace: Trace): string {
  return trace.bites.size === 0 ? `; \`${BITES}\` has no entries or does not exist yet` : "";
}

// ---------------------------------------------------------------------------------------------------------------

function argument(args: string[], name: string): string | undefined {
  const at = args.indexOf(name);
  if (at < 0) return undefined;
  const value = args[at + 1];
  if (value === undefined || value.startsWith("--")) throw new Error(`${name} needs a value`);
  return value;
}

function main(args: string[]): void {
  const root = argument(args, "--root") ?? fileURLToPath(new URL("..", import.meta.url));
  const out = argument(args, "--out") ?? "docs/trace.md";
  const commit =
    argument(args, "--commit") ??
    execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  const date = argument(args, "--date") ?? new Date().toISOString().slice(0, 10);
  const trace = buildTrace(root);
  writeFileSync(resolve(root, out), render(trace, { commit, date }));
  const statements = trace.statements.filter((r) => !r.requirement.notUsed);
  console.log(
    `${out}: statements tested ${statements.filter((r) => r.status === "tested").length} of ${statements.length}; ` +
      `quality requirements tested ${trace.qualities.filter((r) => r.status === "tested").length} of ${trace.qualities.length}; ` +
      `named but not found ${[...trace.statements, ...trace.qualities].reduce((n, r) => n + r.missing.length + r.missingChecks.length, 0)}; ` +
      `unknown numbers ${trace.unknown.length}`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2));

// The spec lint (A24): what can be checked mechanically about the parity suite's configuration, specs and
// drivers. The rules, and what is left to the stage 9.3 audit, are listed in README.md. It parses each file with
// the TypeScript compiler (syntax only, no type checker) and reports findings as `file:line: message (A24, rule)`.
//
// `findings(layers)` reads a tree made by laying the given folders over each other, in order, so that a fixture
// can replace one file of a passing tree; the repository is the one-layer case.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import ts from "typescript";

export interface Finding {
  file: string;
  line: number;
  rule: string;
  message: string;
}

/** Every rule the lint enforces, by id (README.md describes each). */
export const RULES = [
  "config-retries",
  "config-workers",
  "config-projects",
  "config-parallel",
  "cli-flags",
  "spec-configure",
  "spec-focus",
  "spec-retry-assert",
  "no-interception",
  "test-route",
  "driver-assert",
  "retry-loop",
  "driver-fixed-reading",
  "driver-locators",
  "spec-imports",
  "spec-fixtures",
  "given-result-unused",
  "given-void",
  "setup-errors",
  "naming-describe",
  "naming-test",
  "naming-unique",
] as const;
export type Rule = (typeof RULES)[number];

const CONFIGS = ["e2e/playwright.config.ts", "e2e-controls/playwright.config.ts"];
const SUITE_CONFIG = "e2e/playwright.config.ts";
const COMMON_FIXTURE = "e2e/fixtures.ts";
const SKIPPED_FOLDERS = new Set(["node_modules", "test-results", "playwright-report"]);

// ---------------------------------------------------------------------------------------------------------------
// The tree

type Tree = Map<string, string>; // repository path -> absolute path

function walk(base: string, rel: string, tree: Tree): void {
  const abs = join(base, rel);
  if (!existsSync(abs)) return;
  if (statSync(abs).isFile()) {
    tree.set(rel, abs);
    return;
  }
  for (const entry of readdirSync(abs, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIPPED_FOLDERS.has(entry.name)) continue;
    // The lint and its own code are not suite code.
    if (rel === "e2e" && entry.name === "lint") continue;
    walk(base, posix.join(rel, entry.name), tree);
  }
}

function readTree(layers: string[]): Tree {
  const tree: Tree = new Map();
  const paths = [
    "e2e",
    ...CONFIGS,
    "package.json",
    ".github/workflows",
    "requirements/requirements.json",
    "docs/system-design.md",
    "docs/quality-requirements.md",
  ];
  for (const layer of layers) for (const path of paths) walk(layer, path, tree);
  return tree;
}

const under = (file: string, folder: string) => file.startsWith(`${folder}/`);
const isDriverFile = (file: string) => under(file, "e2e/drivers") && file.endsWith(".ts");
const isSpecCode = (file: string) => (under(file, "e2e/specs") || under(file, "e2e/pending")) && file.endsWith(".ts");
const isSpecFile = (file: string) => isSpecCode(file) && file.endsWith(".spec.ts");

// ---------------------------------------------------------------------------------------------------------------
// Syntax helpers

class Reporter {
  readonly found: Finding[] = [];
  readonly file: string;
  readonly source: ts.SourceFile | undefined;
  constructor(file: string, source: ts.SourceFile | undefined) {
    this.file = file;
    this.source = source;
  }
  at(node: ts.Node | undefined, rule: Rule, message: string): void {
    const line =
      node && this.source ? this.source.getLineAndCharacterOfPosition(node.getStart(this.source)).line + 1 : 1;
    this.found.push({ file: this.file, line, rule, message });
  }
}

function parse(file: string, text: string): ts.SourceFile {
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
}

function visit(node: ts.Node, fn: (node: ts.Node) => void): void {
  fn(node);
  node.forEachChild((child) => visit(child, fn));
}

/** `test.describe.configure` for a call or a property access; "" when the chain is not plain names. */
function chain(node: ts.Expression): string {
  if (ts.isIdentifier(node)) return node.text;
  if (ts.isPropertyAccessExpression(node)) {
    const left = chain(node.expression);
    return left === "" ? "" : `${left}.${node.name.text}`;
  }
  return "";
}

function literalText(node: ts.Node | undefined): string | undefined {
  if (node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))) return node.text;
  return undefined;
}

function memberName(node: ts.Node): string | undefined {
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  if (ts.isElementAccessExpression(node)) return literalText(node.argumentExpression);
  return undefined;
}

function propertyName(name: ts.PropertyName | ts.BindingName | undefined): string | undefined {
  if (!name) return undefined;
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text;
  return undefined;
}

const isLoop = (node: ts.Node) =>
  ts.isForStatement(node) ||
  ts.isForOfStatement(node) ||
  ts.isForInStatement(node) ||
  ts.isWhileStatement(node) ||
  ts.isDoStatement(node);

/** The closest enclosing loop of the node within its own function, if any. */
function enclosingLoop(node: ts.Node): ts.Node | undefined {
  for (let n = node.parent; n !== undefined; n = n.parent) {
    if (ts.isFunctionLike(n)) return undefined;
    if (isLoop(n)) return n;
  }
  return undefined;
}

/** The class member (a method, or a property holding a function) the node sits in, if any. */
function enclosingMember(node: ts.Node): ts.MethodDeclaration | ts.PropertyDeclaration | undefined {
  for (let n = node.parent; n !== undefined; n = n.parent)
    if (ts.isMethodDeclaration(n) || ts.isPropertyDeclaration(n)) return n;
  return undefined;
}

const isGivenName = (name: string | undefined) => name !== undefined && /^given[A-Z]/.test(name);

function isGivenMethodOfDriver(file: string, node: ts.Node): boolean {
  // A given… property is still a setup action; given-void asks for it to be a method.
  const member = enclosingMember(node);
  return (
    isDriverFile(file) &&
    member !== undefined &&
    ts.isClassLike(member.parent) &&
    isGivenName(propertyName(member.name))
  );
}

function compact(text: string): string {
  return text.replace(/\s+/g, "");
}

// ---------------------------------------------------------------------------------------------------------------
// (a) The configuration: retries 0, workers 1, nothing overrides them, nothing runs in parallel.

function configObject(source: ts.SourceFile): ts.ObjectLiteralExpression | undefined {
  for (const statement of source.statements) {
    if (!ts.isExportAssignment(statement)) continue;
    let expression = statement.expression;
    if (ts.isCallExpression(expression)) expression = expression.arguments[0] ?? expression;
    if (ts.isObjectLiteralExpression(expression)) return expression;
  }
  return undefined;
}

function checkConfig(r: Reporter, source: ts.SourceFile): void {
  const config = configObject(source);
  if (!config) {
    r.at(source, "config-retries", "the config's default export is not an object literal, so retries cannot be read");
    r.at(source, "config-workers", "the config's default export is not an object literal, so workers cannot be read");
    return;
  }
  const top = new Map<string, ts.ObjectLiteralElementLike[]>();
  for (const property of config.properties) {
    if (ts.isSpreadAssignment(property)) {
      r.at(property, "config-retries", "the config spreads another object, which could set retries");
      r.at(property, "config-workers", "the config spreads another object, which could set workers");
      continue;
    }
    const name = propertyName(property.name);
    if (name !== undefined) top.set(name, [...(top.get(name) ?? []), property]);
  }
  const requireLiteral = (name: string, value: string, rule: Rule) => {
    const found = top.get(name) ?? [];
    if (found.length !== 1) {
      r.at(config, rule, `the config must set \`${name}: ${value}\` once at its top level`);
      return;
    }
    const [property] = found;
    const initializer = property && ts.isPropertyAssignment(property) ? property.initializer : undefined;
    if (!initializer || !ts.isNumericLiteral(initializer) || initializer.text !== value)
      r.at(property, rule, `\`${name}\` must be the literal ${value}`);
  };
  requireLiteral("retries", "0", "config-retries");
  requireLiteral("workers", "1", "config-workers");

  for (const project of top.get("projects") ?? []) {
    visit(project, (n) => {
      if (n === project) return;
      if (ts.isPropertyAssignment(n) || ts.isShorthandPropertyAssignment(n)) {
        const name = propertyName(n.name);
        if (name === "retries" || name === "workers" || name === "fullyParallel")
          r.at(
            n,
            "config-projects",
            `a project sets \`${name}\`; only the top level may, with retries 0 and workers 1`,
          );
      }
    });
  }
  visit(source, (n) => {
    if (
      (ts.isPropertyAssignment(n) || ts.isShorthandPropertyAssignment(n)) &&
      propertyName(n.name) === "fullyParallel"
    ) {
      const value = ts.isPropertyAssignment(n) ? n.initializer : undefined;
      if (!value || value.kind !== ts.SyntaxKind.FalseKeyword)
        r.at(n, "config-parallel", "`fullyParallel` may only be false: the suite runs one test at a time");
    }
  });
}

// (a, g) Command lines that would override the configuration.
const PLAYWRIGHT_OVERRIDE = /--retries\b|--workers\b|--fully-parallel\b/;
const SHORT_WORKERS = /(^|\s)-j\s*\d/;

function checkCommandLines(file: string, text: string): Finding[] {
  const r = new Reporter(file, undefined);
  const lines: Array<[number, string]> = [];
  if (file.endsWith("package.json")) {
    const scripts = (JSON.parse(text) as { scripts?: Record<string, string> }).scripts ?? {};
    const all = text.split("\n");
    for (const command of Object.values(scripts)) {
      const index = all.findIndex((l) => l.includes(JSON.stringify(command).slice(1, -1)));
      lines.push([index + 1, command]);
    }
  } else {
    text.split("\n").forEach((line, index) => lines.push([index + 1, line]));
  }
  for (const [line, command] of lines) {
    if (PLAYWRIGHT_OVERRIDE.test(command) || (/playwright/.test(command) && SHORT_WORKERS.test(command)))
      r.found.push({
        file,
        line,
        rule: "cli-flags",
        message: "a command line overrides retries, workers or parallelism; the config's values hold",
      });
  }
  return r.found;
}

// ---------------------------------------------------------------------------------------------------------------
// Every TypeScript file of the suite: (b) interception, (c) test routes, (d) drivers, (e) specs.

const INTERCEPTION = new Set(["route", "routeFromHAR", "unroute", "unrouteAll", "routeWebSocket"]);
const TEST_FIXTURES = new Set(["page", "context", "request", "browser"]);
const HOOKS = new Set(["test", "test.only", "test.skip", "test.fixme", "test.fail"]);
const HOOK_CALLS = new Set(["test.beforeEach", "test.afterEach", "test.beforeAll", "test.afterAll"]);
const LITERAL_KINDS = new Set([
  ts.SyntaxKind.TrueKeyword,
  ts.SyntaxKind.FalseKeyword,
  ts.SyntaxKind.NullKeyword,
  ts.SyntaxKind.NumericLiteral,
  ts.SyntaxKind.StringLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
]);

function checkCode(r: Reporter, file: string, source: ts.SourceFile): void {
  const driver = isDriverFile(file);
  const spec = isSpecCode(file);

  visit(source, (n) => {
    // (b) Only the common fixture's host block may route, and only with `route`.
    const member = memberName(n);
    if (member !== undefined && INTERCEPTION.has(member) && !(file === COMMON_FIXTURE && member === "route"))
      r.at(n, "no-interception", `\`.${member}\` intercepts requests; only the common fixture's host block may route`);

    // (c) Test routes only inside a driver's given… method.
    if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
      if (n.text.includes("/__test/") && !isGivenMethodOfDriver(file, n))
        r.at(n, "test-route", "a test route is used outside a driver's given… setup method");
    }

    if (driver || spec) {
      // (d) No retry loops: a try, a catch or a wait inside a loop of the same function.
      const retryish =
        ts.isTryStatement(n) ||
        (ts.isCallExpression(n) && ["waitForTimeout", "setTimeout", "catch"].includes(memberOrName(n.expression)));
      if (retryish && enclosingLoop(n))
        r.at(n, "retry-loop", "a try, catch or wait inside a loop retries a reading; read once");
    }

    if (driver) {
      // (d) Drivers do not assert.
      if (ts.isIdentifier(n) && n.text === "expect")
        r.at(n, "driver-assert", "a driver never asserts or imports expect");
      if (member === "toPass" || member === "poll") r.at(n, "driver-assert", `a driver never uses \`.${member}\``);
      // (g) Readers find controls by role, name, label or text, never by heading role, image or class.
      if (ts.isCallExpression(n)) checkLocator(r, n);
    }

    if (spec) checkSpecNode(r, n, member);
  });

  if (driver) checkDriverDeclarations(r, source);
  if (spec) checkSpecImports(r, file, source);
}

function memberOrName(expression: ts.Expression): string {
  if (ts.isIdentifier(expression)) return expression.text;
  return memberName(expression) ?? "";
}

function checkLocator(r: Reporter, call: ts.CallExpression): void {
  const name = memberOrName(call.expression);
  const first = literalText(call.arguments[0]);
  if (name === "getByAltText") r.at(call, "driver-locators", "a driver never finds a control by its image");
  if (name === "getByRole" && (first === "heading" || first === "img"))
    r.at(call, "driver-locators", `a driver never finds by the \`${first}\` role: box titles are read as text`);
  if (name === "locator" && first !== undefined && isClassOrStyleSelector(first))
    r.at(call, "driver-locators", "a driver never finds a control by class or style");
}

/** A CSS class (`.x`) outside quotes and attribute brackets, or an attribute selector on class or style. */
function isClassOrStyleSelector(selector: string): boolean {
  if (/\[\s*(class|style)\b/.test(selector)) return true;
  const bare = selector.replace(/"[^"]*"|'[^']*'/g, "").replace(/\[[^\]]*\]/g, "");
  return /\.[A-Za-z_-]/.test(bare);
}

/** (d, f, g) Methods of the driver classes and members of the driver interface. */
function checkDriverDeclarations(r: Reporter, source: ts.SourceFile): void {
  visit(source, (n) => {
    if (ts.isInterfaceDeclaration(n)) {
      for (const member of n.members) {
        const name = propertyName(member.name);
        if (!isGivenName(name)) continue;
        let returned: ts.TypeNode | undefined;
        if (ts.isMethodSignature(member)) returned = member.type;
        else if (ts.isPropertySignature(member) && member.type && ts.isFunctionTypeNode(member.type))
          returned = member.type.type;
        if (!returned || compact(returned.getText(source)) !== "Promise<void>")
          r.at(member, "given-void", `the setup action \`${name}\` must return Promise<void>`);
      }
    }
    if (ts.isClassLike(n)) {
      for (const member of n.members) {
        const name = propertyName(member.name);
        if (isGivenName(name)) {
          if (
            !ts.isMethodDeclaration(member) ||
            !member.type ||
            compact(member.type.getText(source)) !== "Promise<void>"
          )
            r.at(
              member,
              "given-void",
              `the setup action \`${name}\` must be a method declared to return Promise<void>`,
            );
          if (ts.isMethodDeclaration(member) && member.body) checkSetupErrors(r, member.body);
        } else if (ts.isMethodDeclaration(member) && member.body) {
          checkFixedReading(r, member, member.body);
        }
      }
    }
    if (ts.isFunctionDeclaration(n) && n.body) checkFixedReading(r, n, n.body);
  });
}

/** (g) A failure of a setup action starts with `setup:`, so it is never mistaken for a result. */
function checkSetupErrors(r: Reporter, body: ts.Block): void {
  visit(body, (n) => {
    if (!ts.isThrowStatement(n)) return;
    const thrown = n.expression;
    const argument = ts.isNewExpression(thrown) || ts.isCallExpression(thrown) ? thrown.arguments?.[0] : undefined;
    const text =
      argument && (literalText(argument) ?? (ts.isTemplateExpression(argument) ? argument.head.text : undefined));
    if (text === undefined || !text.startsWith("setup:"))
      r.at(n, "setup-errors", "a setup action throws an error whose message starts with `setup:`");
  });
}

/** (g) A reader that only ever returns a literal returns a fixed value in place of a reading. */
function checkFixedReading(r: Reporter, declaration: ts.Node, body: ts.Block): void {
  const returned: ts.Expression[] = [];
  visit(body, (n) => {
    if (ts.isReturnStatement(n) && n.expression && !insideNestedFunction(n, body)) returned.push(n.expression);
  });
  const isLiteral = (e: ts.Expression) => LITERAL_KINDS.has(e.kind) || (ts.isIdentifier(e) && e.text === "undefined");
  if (returned.length > 0 && returned.every(isLiteral))
    r.at(declaration, "driver-fixed-reading", "a driver function returns only fixed values, not a reading");
}

function insideNestedFunction(node: ts.Node, body: ts.Node): boolean {
  for (let n = node.parent; n !== undefined && n !== body; n = n.parent) if (ts.isFunctionLike(n)) return true;
  return false;
}

/** (a, e, g) What a spec may not do, node by node. */
function checkSpecNode(r: Reporter, n: ts.Node, member: string | undefined): void {
  if (member !== undefined && TEST_FIXTURES.has(member))
    r.at(n, "spec-fixtures", `a spec never reaches \`${member}\`: it talks only to the driver`);
  if (member === "retry") r.at(n, "spec-configure", "a spec never reads or sets the retry count");
  if (ts.isIdentifier(n) && n.text === "fullyParallel") r.at(n, "spec-configure", "a spec never sets fullyParallel");
  if (member === "toPass" || member === "poll")
    r.at(n, "spec-retry-assert", `\`.${member}\` retries an assertion; read once and assert once`);
  if (ts.isCallExpression(n)) {
    if (ts.isIdentifier(n.expression) && n.expression.text === "require")
      r.at(n, "spec-imports", "a spec imports only the common fixture");
    if (n.expression.kind === ts.SyntaxKind.ImportKeyword)
      r.at(n, "spec-imports", "a spec imports only the common fixture");
    const callee = chain(n.expression);
    if (
      ["test.describe.configure", "test.describe.serial", "test.describe.parallel", "test.configure"].includes(callee)
    )
      r.at(n, "spec-configure", `\`${callee}\` changes how the suite runs; the config alone decides`);
    if (/^test(\.describe)?\.(only|skip|fixme|fail)$/.test(callee))
      r.at(n, "spec-focus", `\`${callee}\` changes which tests run; a spec not ready waits in e2e/pending/`);
    if (callee === "test.use" || callee === "test.extend")
      r.at(n, "spec-fixtures", `\`${callee}\` changes the fixtures; only the common fixture does`);
    if (HOOKS.has(callee) || HOOK_CALLS.has(callee)) checkTestCallback(r, n);
    // (g) A setup action's result is never used.
    if (isGivenName(memberName(n.expression))) {
      let parent = n.parent;
      if (ts.isAwaitExpression(parent)) parent = parent.parent;
      if (!ts.isExpressionStatement(parent))
        r.at(n, "given-result-unused", "a spec uses a setup action's result; setup returns nothing to assert on");
    }
  }
}

function checkTestCallback(r: Reporter, call: ts.CallExpression): void {
  const callback = [...call.arguments].reverse().find((a) => ts.isArrowFunction(a) || ts.isFunctionExpression(a));
  if (!callback || !(ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))) return;
  const first = callback.parameters[0];
  if (!first) return;
  if (!ts.isObjectBindingPattern(first.name)) {
    r.at(first, "spec-fixtures", "a test's fixtures are destructured, so only the driver can be taken");
    return;
  }
  for (const element of first.name.elements) {
    const name = propertyName(element.propertyName ?? element.name);
    if (element.dotDotDotToken) r.at(element, "spec-fixtures", "a test does not take the rest of the fixtures");
    else if (name !== undefined && TEST_FIXTURES.has(name))
      r.at(element, "spec-fixtures", `a test never takes the \`${name}\` fixture: it talks only to the driver`);
  }
}

/** (e) A spec imports values only from the common fixture, under their own names; types from anywhere. */
function checkSpecImports(r: Reporter, file: string, source: ts.SourceFile): void {
  for (const statement of source.statements) {
    if (ts.isExportDeclaration(statement) && statement.moduleSpecifier && !statement.isTypeOnly)
      r.at(statement, "spec-imports", "a spec re-exports nothing");
    if (!ts.isImportDeclaration(statement)) continue;
    const clause = statement.importClause;
    if (clause?.isTypeOnly) continue;
    const named = clause?.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings : undefined;
    const valueSpecifiers = named ? named.elements.filter((e) => !e.isTypeOnly) : [];
    const takesValues =
      !clause ||
      clause.name !== undefined ||
      (clause.namedBindings !== undefined && !named) ||
      valueSpecifiers.length > 0;
    if (!takesValues) continue;
    const from = literalText(statement.moduleSpecifier) ?? "";
    const target = from.startsWith(".") ? posix.normalize(posix.join(posix.dirname(file), from)) : from;
    if (target !== COMMON_FIXTURE) {
      r.at(statement, "spec-imports", `a spec imports values only from the common fixture, not from "${from}"`);
      continue;
    }
    if (clause?.name || (clause?.namedBindings && !named))
      r.at(statement, "spec-imports", "a spec imports the common fixture's names, not a default or namespace");
    for (const specifier of valueSpecifiers)
      if (specifier.propertyName)
        r.at(specifier, "spec-imports", "a spec imports the common fixture's names unchanged");
  }
}

// ---------------------------------------------------------------------------------------------------------------
// (f) Naming

const ID = String.raw`S-\d{2}\.\d{2}\.\d{2}|A\d+|QR-\d+`;
const TEST_TITLE = new RegExp(String.raw`^((?:\[(?:${ID})\] )+)\S`);
const DESCRIBE_TITLE = /^\[(S-\d{2}\.\d{2}\.\d{2})\] \S/;

interface Known {
  stories: Set<string>;
  statements: Set<string>;
  qualities: Set<string>;
}

function collectStories(value: unknown, into: Set<string>): void {
  if (Array.isArray(value)) value.forEach((v) => collectStories(v, into));
  else if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (Array.isArray(record["stories"]))
      for (const story of record["stories"] as Array<{ id?: unknown }>)
        if (typeof story.id === "string") into.add(story.id);
    Object.values(record).forEach((v) => collectStories(v, into));
  }
}

function known(tree: Tree): Known {
  const read = (file: string) => {
    const abs = tree.get(file);
    return abs ? readFileSync(abs, "utf8") : "";
  };
  const stories = new Set<string>();
  const requirements = read("requirements/requirements.json");
  if (requirements) collectStories(JSON.parse(requirements), stories);
  const design = read("docs/system-design.md");
  const section15 = design.slice(Math.max(0, design.search(/^## 15\./m)));
  const statements = new Set([...section15.matchAll(/^\| (A\d+)(?: \*\*\[C\]\*\*)? \|/gm)].map((m) => m[1] ?? ""));
  const qualities = new Set(
    [...read("docs/quality-requirements.md").matchAll(/^\| (QR-\d+) \|/gm)].map((m) => m[1] ?? ""),
  );
  return { stories, statements, qualities };
}

function checkNaming(r: Reporter, source: ts.SourceFile, ids: Known, titles: Map<string, string>): void {
  visit(source, (n) => {
    if (!ts.isCallExpression(n)) return;
    const callee = chain(n.expression);
    const isDescribe = /^test\.describe(\.(only|skip|fixme|serial|parallel))?$/.test(callee);
    const isTest = HOOKS.has(callee);
    if (!isDescribe && !isTest) return;
    const title = literalText(n.arguments[0]);
    const describes = enclosingDescribes(n);
    if (isDescribe) {
      if (describes.length > 0) return; // a nested group belongs to its story's describe
      const match = title === undefined ? null : DESCRIBE_TITLE.exec(title);
      if (!match) r.at(n, "naming-describe", "a top-level describe is titled `[S-xx.yy.zz] …` with a literal title");
      else if (!ids.stories.has(match[1] ?? ""))
        r.at(n, "naming-describe", `the describe's story ${match[1]} is not in requirements/requirements.json`);
      return;
    }
    // test(title, callback) or test(title, details, callback); test.skip() with a condition is spec-focus's.
    if (n.arguments.length < 2) return;
    const outer = describes.at(-1);
    if (!outer) {
      r.at(n, "naming-describe", "a test sits in its story's describe");
      return;
    }
    const match = title === undefined ? null : TEST_TITLE.exec(title);
    if (title === undefined || !match) {
      r.at(n, "naming-test", "a test's title is a literal starting with its ids: `[S-…] [A…] [QR-…] …`");
      return;
    }
    const testIds = [...(match[1] ?? "").matchAll(/\[([^\]]+)\]/g)].map((m) => m[1] ?? "");
    const story = DESCRIBE_TITLE.exec(literalText(outer.arguments[0]) ?? "")?.[1];
    if (story !== undefined && !testIds.includes(story))
      r.at(n, "naming-test", `a test carries its describe's story id ${story}`);
    for (const id of testIds) {
      const set = id.startsWith("S-") ? ids.stories : id.startsWith("QR-") ? ids.qualities : ids.statements;
      if (!set.has(id)) r.at(n, "naming-test", `the id ${id} names no story, statement or quality requirement`);
    }
    if (title.includes("@new-only") && title.includes("@legacy-only"))
      r.at(n, "naming-test", "a test is @new-only or @legacy-only, not both");
    const seen = titles.get(title);
    if (seen !== undefined) r.at(n, "naming-unique", `the title is already used at ${seen}`);
    else titles.set(title, `${r.file}:${source.getLineAndCharacterOfPosition(n.getStart(source)).line + 1}`);
  });
}

function enclosingDescribes(node: ts.Node): ts.CallExpression[] {
  const found: ts.CallExpression[] = [];
  for (let n = node.parent; n !== undefined; n = n.parent)
    if (ts.isCallExpression(n) && /^test\.describe(\.\w+)?$/.test(chain(n.expression))) found.push(n);
  return found;
}

// ---------------------------------------------------------------------------------------------------------------

export function findings(layers: string[]): Finding[] {
  const tree = readTree(layers);
  const all: Finding[] = [];
  const ids = known(tree);
  const titles = new Map<string, string>();

  if (!tree.has(SUITE_CONFIG))
    all.push({ file: SUITE_CONFIG, line: 1, rule: "config-retries", message: "the suite's config is missing" });

  for (const [file, abs] of [...tree].sort(([a], [b]) => a.localeCompare(b))) {
    const text = readFileSync(abs, "utf8");
    if (file.endsWith("package.json") || under(file, ".github/workflows")) {
      all.push(...checkCommandLines(file, text));
      continue;
    }
    if (!file.endsWith(".ts")) continue;
    const source = parse(file, text);
    const r = new Reporter(file, source);
    if (CONFIGS.includes(file)) checkConfig(r, source);
    if (under(file, "e2e")) checkCode(r, file, source);
    if (isSpecFile(file)) checkNaming(r, source, ids, titles);
    all.push(...r.found);
  }
  return all;
}

/** The findings as lines, for scripts/checks/run-all.ts. */
export function check(root: string): string[] {
  return findings([root]).map((f) => `${f.file}:${f.line}: ${f.message} (A24, ${f.rule})`);
}

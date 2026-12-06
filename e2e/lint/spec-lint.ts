// The spec lint (A24): what can be checked mechanically about the parity suite's configuration, specs and
// drivers. The rules, and what is left to the stage 9.3 audit, are listed in README.md. It parses each file with
// the TypeScript compiler (syntax only, no type checker) and reports findings as `file:line: message (A24, form)`.
//
// Each finding names its form, `rule/variant`: one place in this file that refuses one way of breaking a rule.
// FORMS lists them all, and the lint's tests hold a fixture that breaks each form.
//
// `findings(layers)` reads a tree made by laying the given folders over each other, in order, so that a fixture
// can replace one file of a passing tree; the repository is the one-layer case.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import ts from "typescript";

/** Every form the lint refuses, by `rule/variant`, with what it refuses (README.md lists them by rule). */
export const FORMS = {
  "parse-error/typescript": "a checked TypeScript file that does not parse",
  "parse-error/json": "a checked JSON file that does not parse",
  "config-shape/missing": "the suite's config or the control tests' config is missing",
  "config-shape/not-object": "a config whose default export is not an object literal",
  "config-shape/spread": "a spread or a computed key at a config's top level",
  "config-shape/projects-not-inline": "a config's projects held in a variable",
  "config-retries/not-once": "a config that does not set retries exactly once at its top level",
  "config-retries/not-zero": "retries other than the literal 0",
  "config-workers/not-once": "a config that does not set workers exactly once at its top level",
  "config-workers/not-one": "workers other than the literal 1",
  "config-projects/option": "a project that sets retries, workers or fullyParallel",
  "config-projects/spread": "a spread or a computed key in a project",
  "config-parallel/not-false": "fullyParallel other than false",
  "cli-flags/override": "--retries, --workers or --fully-parallel on a command line",
  "cli-flags/short-workers": "-j <n> on a playwright command",
  "cli-flags/other-config": "a playwright command naming a config other than the two checked",
  "spec-configure/configure": "configure, serial or parallel in a spec",
  "spec-configure/retry": "reading or setting .retry in a spec",
  "spec-configure/fully-parallel": "fullyParallel in a spec",
  "spec-focus/member": "only, skip, fixme or fail, on test, test.describe or testInfo, in a spec",
  "spec-target/project": "project or projects, on any object, in a spec: what tells a test which application it runs on",
  "spec-target/process": "process in a spec: its environment names the applications",
  "spec-target/test-info":
    "test.info, testInfo, or a test or hook callback's second parameter, in a spec: the test's own record names its project",
  "spec-target/global": "globalThis or global in a spec: a way round every name the lint refuses",
  "spec-target/constructor": "constructor in a spec: a driver's class names the application it drives",
  "spec-target/dynamic":
    "eval, Function, Reflect, Proxy, arguments, Object, or a member chosen by a computed key, in a spec: ways to reach a refused name the lint cannot read",
  "spec-retry-assert/to-pass": "toPass in a spec",
  "spec-retry-assert/poll": "poll in a spec",
  "test-alias/not-called": "test used other than as the head of a call (an alias, a destructuring, a value)",
  "no-interception/member": "route, routeFromHAR, unroute, unrouteAll, routeWebSocket, fulfill or addInitScript",
  "page-content/member":
    "setContent, addScriptTag, addStyleTag, exposeFunction or exposeBinding outside the allowed driver members",
  "reader-http/request": "`.request` in driver code outside a given… member",
  "reader-http/fetch": "fetch in driver code outside a given… member, to anything but the mail catcher",
  "reader-http/import": "an HTTP, socket, process or module-loading module imported in driver code",
  "reader-http/fetch-bracketed":
    'fetch reached by a bracketed name (globalThis["fetch"]) outside given…, not to the catcher',
  "reader-http/request-binding": "request taken by destructuring in driver code outside a given… member",
  "reader-http/dynamic-import": "import() or require in driver code",
  "reader-http/mail-shadowed": "a fetch to a catcher name that is not one top-level const of the file",
  "reader-http/network-wait": "waitForResponse or waitForRequest in driver code",
  "reader-http/network-event": "a request or response event waited for or listened to in driver code",
  "page-content/not-action": "an allowed page-writing member that is not a method declared to return Promise<void>",
  "driver-types/any": "any in driver code",
  "driver-types/reflect": "Reflect in driver code",
  "driver-types/global-this": "globalThis in driver code",
  "reader-http/event-not-literal": "an event method whose event name is not a string literal, in driver code",
  "test-route/in-string": "__test in a string or template outside a driver's given… member",
  "test-route/concatenated": "__test built by concatenation outside a driver's given… member",
  "driver-assert/expect": "expect in driver code, by name or by member",
  "driver-assert/import": "a default or namespace import of @playwright/test in driver code",
  "driver-assert/to-pass-poll": "toPass or poll in driver code",
  "retry-loop/try": "a try inside a loop",
  "retry-loop/catch": "a .catch(…) or a two-argument .then(…) inside a loop",
  "retry-loop/wait": "waitForTimeout or setTimeout inside a loop",
  "driver-fixed-reading/literal": "a driver reader whose every return is a fixed value",
  "driver-locators/alt-text": "getByAltText in driver code",
  "driver-locators/role": "getByRole heading or img in driver code",
  "driver-locators/class": "a locator with a CSS class in driver code",
  "driver-locators/attribute": "a locator on the class or style attribute in driver code",
  "spec-imports/value": "a spec importing a value from a module other than the common fixture",
  "spec-imports/default-or-namespace": "a default or namespace import of the common fixture",
  "spec-imports/renamed": "a renamed import of the common fixture",
  "spec-imports/dynamic": "import() in a spec",
  "spec-imports/require": "require in a spec",
  "spec-imports/re-export": "a re-export in a spec",
  "spec-fixtures/name": "a test or hook taking a fixture other than driver",
  "spec-fixtures/rest": "a test or hook taking the rest of the fixtures",
  "spec-fixtures/not-destructured": "a test or hook taking its fixtures without destructuring them",
  "spec-fixtures/use-extend": "use or extend in a spec",
  "spec-fixtures/member": "page, context, request or browser reached on any object in a spec",
  "spec-fixtures/binding": "page, context, request or browser destructured anywhere in a spec",
  "spec-fixtures/cast": "a cast (other than as const) or any in a spec",
  "given-result-unused/not-statement": "a given… action that is not called as a statement of its own",
  "given-void/interface": "a given… member of an interface not returning Promise<void>",
  "given-void/class": "a given… member of a class that is not a method declared to return Promise<void>",
  "setup-errors/message": "a setup action throwing an error whose message does not start with setup:",
  "setup-errors/unseen": "a setup action throwing something whose message the lint cannot see",
  "naming-describe/title": "a top-level describe not titled with a literal [S-xx.yy.zz] …",
  "naming-describe/unknown-story": "a describe's story id not in requirements/requirements.json",
  "naming-describe/test-outside": "a test outside a describe",
  "naming-describe/details": "a describe with a details argument",
  "naming-test/title": "a test title that does not start with its ids",
  "naming-test/story-missing": "a test title without its describe's story id",
  "naming-test/unknown-id": "an id that names no story, statement or quality requirement",
  "naming-test/both-tags": "a test whose title path is tagged both @new-only and @legacy-only",
  "naming-test/details": "a test with a details argument (tags belong in the title)",
  "naming-unique/duplicate": "a test title used twice across the spec files",
  "naming-status/tag": "@document-status- in a test or describe title, not as a whole tag for 400, 404, 429 or 500",
  "naming-status/not-new-only": "a test whose title path declares a document status but is not @new-only",
  "naming-describe/nested-title": "a nested describe whose title is not a literal or a template",
  "naming-title/place":
    "a test or describe call other than at the top level, in a describe's callback or in a for…of over numbers",
  "naming-title/substitution":
    "a substitution in a test or describe title other than the const of an enclosing for…of over numbers",
} as const;
export type Form = keyof typeof FORMS;

export interface Finding {
  file: string;
  line: number;
  /** The rule: the part of `form` before the slash. */
  rule: string;
  form: Form;
  message: string;
}

const SUITE_CONFIG = "e2e/playwright.config.ts";
const CONTROLS_CONFIG = "e2e-controls/playwright.config.ts";
const COMMON_FIXTURE = "e2e/fixtures.ts";
const HOST_BLOCK = "e2e/host-block.ts";
const SKIPPED_FOLDERS = new Set(["node_modules", "test-results", "playwright-report"]);
/** The fixtures a test or hook may take. */
const SPEC_FIXTURES = new Set(["driver"]);
/** Playwright's own fixtures, which give the browser to whoever holds them. */
const BROWSER_FIXTURES = new Set(["page", "context", "request", "browser"]);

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
    "e2e-controls",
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
const isConfig = (file: string) => (under(file, "e2e") || under(file, "e2e-controls")) && file.endsWith(".config.ts");
const isSpecCode = (file: string) => (under(file, "e2e/specs") || under(file, "e2e/pending")) && file.endsWith(".ts");
const isSpecFile = (file: string) => isSpecCode(file) && file.endsWith(".spec.ts");
/** Everything under e2e/ that a spec reaches through the driver: drivers and any helper they use. */
const isDriverCode = (file: string) =>
  under(file, "e2e") &&
  file.endsWith(".ts") &&
  !isSpecCode(file) &&
  !isConfig(file) &&
  file !== COMMON_FIXTURE &&
  file !== HOST_BLOCK;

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
  at(node: ts.Node | undefined, form: Form, message: string): void {
    const line =
      node && this.source ? this.source.getLineAndCharacterOfPosition(node.getStart(this.source)).line + 1 : 1;
    this.line(line, form, message);
  }
  line(line: number, form: Form, message: string): void {
    this.found.push({ file: this.file, line, rule: form.split("/")[0] ?? form, form, message });
  }
}

function visit(node: ts.Node, fn: (node: ts.Node) => void): void {
  fn(node);
  node.forEachChild((child) => visit(child, fn));
}

function literalText(node: ts.Node | undefined): string | undefined {
  if (node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))) return node.text;
  return undefined;
}

/** The member's name for `a.b` and `a["b"]`. */
/**
 * The member a destructuring takes (`const { constructor: c } = driver` takes `constructor`), so that a spec's member
 * rules hold however the member is read. The browser fixtures have their own rule for a destructuring.
 */
function destructuredMember(node: ts.Node): string | undefined {
  let key: ts.PropertyName | ts.BindingName | undefined;
  if (ts.isBindingElement(node) && ts.isObjectBindingPattern(node.parent)) key = node.propertyName ?? node.name;
  // An assignment that destructures: `({ constructor: c } = driver)`.
  else if ((ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node)) && isAssignmentPattern(node.parent))
    key = node.name;
  if (key === undefined) return undefined;
  const name =
    ts.isComputedPropertyName(key) && (ts.isStringLiteral(key.expression) || ts.isNoSubstitutionTemplateLiteral(key.expression))
      ? key.expression.text
      : propertyName(key);
  return name !== undefined && !BROWSER_FIXTURES.has(name) ? name : undefined;
}

/** Whether an object literal is the target of an assignment, so its keys read the value assigned. */
function isAssignmentPattern(node: ts.Node): boolean {
  let child: ts.Node = node;
  let parent = node.parent;
  while (ts.isParenthesizedExpression(parent) || ts.isPropertyAssignment(parent) || ts.isObjectLiteralExpression(parent)) {
    child = parent;
    parent = parent.parent;
  }
  return (
    ts.isObjectLiteralExpression(node) &&
    ts.isBinaryExpression(parent) &&
    parent.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
    parent.left === child
  );
}

function memberName(node: ts.Node): string | undefined {
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  if (ts.isElementAccessExpression(node)) return literalText(node.argumentExpression);
  return undefined;
}

/** `test.describe.configure` for a chain of names, dotted or bracketed; "" when it is not one. */
function chain(node: ts.Expression): string {
  if (ts.isIdentifier(node)) return node.text;
  if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
    const left = chain(node.expression);
    const name = memberName(node);
    return left === "" || name === undefined ? "" : `${left}.${name}`;
  }
  return "";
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

function isInGivenMember(file: string, node: ts.Node): boolean {
  // A given… property is still a setup action; given-void asks for it to be a method.
  const member = enclosingMember(node);
  return (
    isDriverCode(file) &&
    member !== undefined &&
    ts.isClassLike(member.parent) &&
    isGivenName(propertyName(member.name))
  );
}

const compact = (text: string) => text.replace(/\s+/g, "");

/** The text a string expression gives, with unknown parts left out; undefined when it is not one. */
function folded(node: ts.Expression): string | undefined {
  if (ts.isParenthesizedExpression(node)) return folded(node.expression);
  const literal = literalText(node);
  if (literal !== undefined) return literal;
  if (ts.isTemplateExpression(node))
    return node.head.text + node.templateSpans.map((s) => (folded(s.expression) ?? "") + s.literal.text).join("");
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = folded(node.left);
    const right = folded(node.right);
    return left === undefined && right === undefined ? undefined : (left ?? "") + (right ?? "");
  }
  return undefined;
}

/** A string expression that is not itself part of a larger one. */
function isOutermostString(node: ts.Node): node is ts.Expression {
  if (!(ts.isStringLiteralLike(node) || ts.isTemplateExpression(node) || ts.isBinaryExpression(node))) return false;
  if (ts.isBinaryExpression(node) && node.operatorToken.kind !== ts.SyntaxKind.PlusToken) return false;
  let parent = node.parent;
  while (ts.isParenthesizedExpression(parent)) parent = parent.parent;
  const inPlus = ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.PlusToken;
  return !inPlus && !ts.isTemplateSpan(parent);
}

// ---------------------------------------------------------------------------------------------------------------
// (d) Parse errors fail closed.

function parseErrors(r: Reporter, file: string, text: string): boolean {
  const { diagnostics = [] } = ts.transpileModule(text, { fileName: file, reportDiagnostics: true });
  for (const diagnostic of diagnostics) {
    const at =
      diagnostic.file && diagnostic.start !== undefined
        ? diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line + 1
        : 1;
    r.line(
      at,
      "parse-error/typescript",
      `the file does not parse: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, " ")}`,
    );
  }
  return diagnostics.length > 0;
}

function parseJson(r: Reporter, text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    r.line(1, "parse-error/json", `the file does not parse: ${String(error)}`);
    return undefined;
  }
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

const isSpreadOrComputed = (n: ts.Node) =>
  ts.isSpreadAssignment(n) ||
  ((ts.isPropertyAssignment(n) || ts.isMethodDeclaration(n)) && ts.isComputedPropertyName(n.name));

function checkConfig(r: Reporter, source: ts.SourceFile): void {
  const config = configObject(source);
  if (!config) {
    r.at(source, "config-shape/not-object", "the config's default export is not an object literal");
    return;
  }
  const top = new Map<string, ts.ObjectLiteralElementLike[]>();
  for (const property of config.properties) {
    if (isSpreadOrComputed(property)) {
      r.at(property, "config-shape/spread", "the config spreads an object or computes a key, which could set retries");
      continue;
    }
    const name = propertyName(property.name);
    if (name !== undefined) top.set(name, [...(top.get(name) ?? []), property]);
  }
  const requireLiteral = (name: string, value: string, once: Form, wrong: Form) => {
    const found = top.get(name) ?? [];
    if (found.length !== 1) {
      r.at(config, once, `the config must set \`${name}: ${value}\` once at its top level`);
      return;
    }
    const [property] = found;
    const initializer = property && ts.isPropertyAssignment(property) ? property.initializer : undefined;
    if (!initializer || !ts.isNumericLiteral(initializer) || initializer.text !== value)
      r.at(property, wrong, `\`${name}\` must be the literal ${value}`);
  };
  requireLiteral("retries", "0", "config-retries/not-once", "config-retries/not-zero");
  requireLiteral("workers", "1", "config-workers/not-once", "config-workers/not-one");

  for (const project of top.get("projects") ?? []) {
    const value = ts.isPropertyAssignment(project) ? project.initializer : undefined;
    if (!value || ts.isIdentifier(value))
      r.at(project, "config-shape/projects-not-inline", "the projects are written in the config, so they can be read");
    visit(project, (n) => {
      if (n === project) return;
      if (isSpreadOrComputed(n))
        r.at(n, "config-projects/spread", "a project spreads an object or computes a key, which could set retries");
      else if (ts.isPropertyAssignment(n) || ts.isShorthandPropertyAssignment(n)) {
        const name = propertyName(n.name);
        if (name === "retries" || name === "workers" || name === "fullyParallel")
          r.at(n, "config-projects/option", `a project sets \`${name}\`; only the top level may`);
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
        r.at(n, "config-parallel/not-false", "`fullyParallel` may only be false: the suite runs one test at a time");
    }
  });
}

// (a, g) Command lines that would override the configuration or use another one.
const OVERRIDE = /--retries\b|--workers\b|--fully-parallel\b/;
const SHORT_WORKERS = /(^|\s)-j\s*\d/;
const CONFIG_ARGUMENT = /(?:^|\s)(?:-c|--config)(?:=|\s+)(\S+)/g;
const CHECKED_CONFIG = /(^|\/)(e2e\/|e2e-controls\/)?playwright\.config\.ts$/;

function checkCommandLines(r: Reporter, file: string, text: string): void {
  const lines: Array<[number, string]> = [];
  if (file.endsWith("package.json")) {
    const json = parseJson(r, text);
    if (json === undefined) return;
    const scripts = (json as { scripts?: Record<string, string> }).scripts ?? {};
    const all = text.split("\n");
    for (const command of Object.values(scripts)) {
      const index = all.findIndex((l) => l.includes(JSON.stringify(command).slice(1, -1)));
      lines.push([index + 1, command]);
    }
  } else {
    // A command continued with a trailing backslash is read as one line, numbered by its first.
    let start = 0;
    let joined = "";
    text.split("\n").forEach((line, index) => {
      if (joined === "") start = index + 1;
      joined += line;
      if (line.endsWith("\\")) joined = `${joined.slice(0, -1)} `;
      else {
        lines.push([start, joined]);
        joined = "";
      }
    });
    if (joined !== "") lines.push([start, joined]);
  }
  for (const [line, command] of lines) {
    if (OVERRIDE.test(command))
      r.line(line, "cli-flags/override", "a command line overrides retries, workers or parallelism");
    if (!/playwright/.test(command)) continue;
    if (SHORT_WORKERS.test(command)) r.line(line, "cli-flags/short-workers", "a command line sets the workers");
    for (const match of command.matchAll(CONFIG_ARGUMENT))
      if (!CHECKED_CONFIG.test(match[1] ?? ""))
        r.line(
          line,
          "cli-flags/other-config",
          `a command line runs another config, ${match[1]}, which the lint does not check`,
        );
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Every TypeScript file of the suite: (b) interception, (c) test routes, (d) drivers, (e) specs.

/**
 * Members that write the page rather than read it. Each driver member allowed to use them is named here, with its
 * reason; adding one is a change to this lint, so to the gate.
 */
const PAGE_CONTENT = new Set(["setContent", "addScriptTag", "addStyleTag", "exposeFunction", "exposeBinding"]);
const PAGE_CONTENT_ALLOWED = new Set([
  // Stands in for another site's form, posted to the application (S-01.02.02, A8, D-23).
  "signInFromAnotherSite",
]);
/** The mail catcher's address, the one place driver code outside setup may fetch from ("No mail", section 9). */
const MAIL_CATCHER = new Set(["MAIL_URL"]);
const NETWORK_EVENTS = new Set(["request", "response", "requestfinished", "requestfailed"]);
const EVENT_METHODS = new Set(["waitForEvent", "on", "once", "addListener", "prependListener", "prependOnceListener"]);
/** Modules that reach the network, or start a process or a loader that could. */
const NETWORK_MODULES =
  /^(node:)?(http|https|http2|net|tls|dgram|child_process|module|worker_threads|vm)$|^(undici|axios|node-fetch|got)$/;

const INTERCEPTION = new Set([
  "route",
  "routeFromHAR",
  "unroute",
  "unrouteAll",
  "routeWebSocket",
  "fulfill",
  "addInitScript",
]);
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
  const driver = isDriverCode(file);
  const spec = isSpecCode(file);
  const trusted = driver ? trustedCatchers(source) : new Set<string>();

  visit(source, (n) => {
    // (b) Only the common fixture's host block may route, and only with `route`.
    const member = memberName(n);
    if (member !== undefined && INTERCEPTION.has(member) && !(file === COMMON_FIXTURE && member === "route"))
      r.at(n, "no-interception/member", `\`.${member}\` intercepts or answers requests; only the host block routes`);

    // (c) Test routes only inside a driver's given… member.
    if (isOutermostString(n) && !isInGivenMember(file, n)) {
      const inPart = ts.isTemplateExpression(n)
        ? [n.head.text, ...n.templateSpans.map((s) => s.literal.text)].some((t) => t.includes("__test"))
        : (literalText(n) ?? "").includes("__test");
      if (inPart) r.at(n, "test-route/in-string", "a test route is used outside a driver's given… setup method");
      else if ((folded(n) ?? "").includes("__test"))
        r.at(n, "test-route/concatenated", "a test route is built outside a driver's given… setup method");
    }

    if (driver || spec) {
      // (d) No retry loops: a try, a catch or a wait inside a loop of the same function.
      if (enclosingLoop(n)) {
        if (ts.isTryStatement(n)) r.at(n, "retry-loop/try", "a try inside a loop retries a reading; read once");
        if (ts.isCallExpression(n)) {
          const called = ts.isIdentifier(n.expression) ? n.expression.text : (memberName(n.expression) ?? "");
          if (called === "catch" || (called === "then" && n.arguments.length >= 2))
            r.at(n, "retry-loop/catch", "a catch inside a loop retries a reading; read once");
          if (called === "waitForTimeout" || called === "setTimeout")
            r.at(n, "retry-loop/wait", "a wait inside a loop polls a reading; read once");
        }
      }
    }

    if (driver) {
      // (b) Drivers do not write the page, nor read the application over HTTP, outside their allowed places.
      const owner = enclosingMember(n);
      const ownerName = owner ? propertyName(owner.name) : undefined;
      if (member !== undefined && PAGE_CONTENT.has(member)) {
        if (!(ownerName && PAGE_CONTENT_ALLOWED.has(ownerName)))
          r.at(n, "page-content/member", `\`.${member}\` writes the page; only the allowed members may`);
        else if (!owner || !isAction(owner))
          r.at(n, "page-content/not-action", "an allowed page-writing member is an action returning Promise<void>");
      }
      if (!isInGivenMember(file, n)) {
        if (member === "request") r.at(n, "reader-http/request", "driver code reads over HTTP only in given… setup");
        if (ts.isBindingElement(n) && propertyName(n.propertyName ?? n.name) === "request")
          r.at(n, "reader-http/request-binding", "driver code reads over HTTP only in given… setup");
        const bracketed = ts.isElementAccessExpression(n) && member === "fetch";
        if ((ts.isIdentifier(n) && n.text === "fetch") || bracketed) {
          const verdict = mailFetch(n as ts.Expression, trusted);
          if (verdict === "shadowed")
            r.at(n, "reader-http/mail-shadowed", "the catcher's name is one top-level const, bound nowhere else");
          else if (verdict === "not-mail")
            r.at(
              n,
              bracketed ? "reader-http/fetch-bracketed" : "reader-http/fetch",
              "driver code fetches only from the mail catcher outside given… setup",
            );
        }
      }
      if (
        ts.isCallExpression(n) &&
        (n.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(n.expression) && n.expression.text === "require"))
      )
        r.at(n, "reader-http/dynamic-import", "driver code imports statically, so every module it uses can be read");
      if (ts.isCallExpression(n)) {
        const called = memberName(n.expression);
        if (called === "waitForResponse" || called === "waitForRequest")
          r.at(n, "reader-http/network-wait", `\`.${called}\` reads the network, not the page`);
        if (called !== undefined && EVENT_METHODS.has(called) && literalText(n.arguments[0]) === undefined)
          r.at(n, "reader-http/event-not-literal", "driver code names the event it waits for, as a literal");
        if (called !== undefined && EVENT_METHODS.has(called) && NETWORK_EVENTS.has(literalText(n.arguments[0]) ?? ""))
          r.at(n, "reader-http/network-event", "driver code reads the page, not the requests and responses behind it");
      }
      if (
        (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) &&
        n.moduleSpecifier &&
        NETWORK_MODULES.test(literalText(n.moduleSpecifier) ?? "")
      )
        r.at(n, "reader-http/import", "driver code reads the applications as a user, not over its own sockets");
      if (ts.isIdentifier(n) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) {
        if (n.text === "Reflect")
          r.at(n, "driver-types/reflect", "driver code reaches members by name, never through Reflect");
        if (n.text === "globalThis")
          r.at(n, "driver-types/global-this", "driver code reaches no global by name through globalThis");
      }
      if (n.kind === ts.SyntaxKind.AnyKeyword)
        r.at(n, "driver-types/any", "driver code has no `any`, so every member it reaches can be read");
      // (d) Drivers do not assert.
      if ((ts.isIdentifier(n) && n.text === "expect") || (member === "expect" && ts.isElementAccessExpression(n)))
        r.at(n, "driver-assert/expect", "driver code never asserts or imports expect");
      if (member === "toPass" || member === "poll")
        r.at(n, "driver-assert/to-pass-poll", `driver code never uses \`.${member}\``);
      if (ts.isImportDeclaration(n) && literalText(n.moduleSpecifier) === "@playwright/test") {
        const clause = n.importClause;
        if (
          clause &&
          !clause.isTypeOnly &&
          (clause.name || (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)))
        )
          r.at(n, "driver-assert/import", "driver code imports @playwright/test's names one by one, never all of it");
      }
      // (g) Readers find controls by role, name, label or text, never by heading role, image or class.
      if (ts.isCallExpression(n)) checkLocator(r, n);
    }

    if (spec) checkSpecNode(r, n, member ?? destructuredMember(n));
  });

  if (driver) checkDriverDeclarations(r, source);
  if (spec) checkSpecImports(r, file, source);
}

/** A method declared to return `Promise<void>`: an action, not a reader. */
function isAction(member: ts.Node): boolean {
  return (
    ts.isMethodDeclaration(member) && member.type !== undefined && compact(member.type.getText()) === "Promise<void>"
  );
}

/**
 * The catcher names a file may fetch from: each declared once, as a top-level const, and bound nowhere else in the
 * file (no local variable, parameter, destructuring, import, function or class of the same name).
 */
function trustedCatchers(source: ts.SourceFile): Set<string> {
  const trusted = new Set<string>();
  for (const name of MAIL_CATCHER) {
    const bindings: ts.Node[] = [];
    visit(source, (n) => {
      if (!ts.isIdentifier(n) || n.text !== name) return;
      const parent = n.parent;
      const binds =
        ((ts.isVariableDeclaration(parent) ||
          ts.isParameter(parent) ||
          ts.isBindingElement(parent) ||
          ts.isFunctionDeclaration(parent) ||
          ts.isClassDeclaration(parent) ||
          ts.isImportClause(parent) ||
          ts.isNamespaceImport(parent) ||
          ts.isImportEqualsDeclaration(parent)) &&
          parent.name === n) ||
        (ts.isImportSpecifier(parent) && parent.name === n);
      if (binds) bindings.push(parent);
    });
    const [only] = bindings;
    const topLevelConst =
      only !== undefined &&
      ts.isVariableDeclaration(only) &&
      ts.isVariableDeclarationList(only.parent) &&
      (only.parent.flags & ts.NodeFlags.Const) !== 0 &&
      ts.isVariableStatement(only.parent.parent) &&
      only.parent.parent.parent === source;
    if (bindings.length === 1 && topLevelConst) trusted.add(name);
  }
  return trusted;
}

/**
 * `fetch(\`${MAIL_URL}/…\`)` or `fetch(MAIL_URL + "/…")`: a call whose address starts with a catcher name.
 * "shadowed" when that name is not one the file may trust.
 */
function mailFetch(reference: ts.Expression, trusted: Set<string>): "mail" | "not-mail" | "shadowed" {
  const call = reference.parent;
  if (!ts.isCallExpression(call) || call.expression !== reference) return "not-mail";
  let address = call.arguments[0];
  if (address === undefined) return "not-mail";
  while (ts.isBinaryExpression(address) && address.operatorToken.kind === ts.SyntaxKind.PlusToken)
    address = address.left;
  if (ts.isTemplateExpression(address)) {
    const first = address.templateSpans[0];
    if (address.head.text !== "" || !first) return "not-mail";
    address = first.expression;
  }
  if (!ts.isIdentifier(address) || !MAIL_CATCHER.has(address.text)) return "not-mail";
  return trusted.has(address.text) ? "mail" : "shadowed";
}

function checkLocator(r: Reporter, call: ts.CallExpression): void {
  const name = memberName(call.expression);
  const first = literalText(call.arguments[0]);
  if (name === "getByAltText") r.at(call, "driver-locators/alt-text", "driver code never finds a control by its image");
  if (name === "getByRole" && (first === "heading" || first === "img"))
    r.at(call, "driver-locators/role", `driver code never finds by the \`${first}\` role: box titles are read as text`);
  if (name === "locator" && first !== undefined) {
    if (/\[\s*(class|style)\b/.test(first))
      r.at(call, "driver-locators/attribute", "driver code never finds a control by its class or style attribute");
    const bare = first.replace(/"[^"]*"|'[^']*'/g, "").replace(/\[[^\]]*\]/g, "");
    if (/\.[A-Za-z_-]/.test(bare)) r.at(call, "driver-locators/class", "driver code never finds a control by class");
  }
}

/** (d, f, g) Members of the driver interface, driver classes and functions in driver code. */
function checkDriverDeclarations(r: Reporter, source: ts.SourceFile): void {
  const constants = literalConstants(source);
  const functions = localFunctions(source);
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
          r.at(member, "given-void/interface", `the setup action \`${name}\` must return Promise<void>`);
      }
    }
    if (ts.isClassLike(n)) {
      for (const member of n.members) {
        const name = propertyName(member.name);
        const body = functionBody(member);
        if (isGivenName(name)) {
          if (
            !ts.isMethodDeclaration(member) ||
            !member.type ||
            compact(member.type.getText(source)) !== "Promise<void>"
          )
            r.at(
              member,
              "given-void/class",
              `the setup action \`${name}\` must be a method declared to return Promise<void>`,
            );
          if (body) checkSetupErrors(r, body, functions);
        } else if (body && !ts.isConstructorDeclaration(member)) {
          checkFixedReading(r, member, body, constants);
        }
      }
    }
    if (ts.isFunctionDeclaration(n) && n.body) checkFixedReading(r, n, n.body, constants);
  });
}

/** The body of a method, or of a function held by a property; an arrow's expression body counts as one return. */
function functionBody(member: ts.Node): ts.Node | undefined {
  if (ts.isMethodDeclaration(member) || ts.isConstructorDeclaration(member)) return member.body;
  if (ts.isPropertyDeclaration(member) && member.initializer) {
    const value = member.initializer;
    if (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) return value.body;
  }
  return undefined;
}

/** Top-level `const NAME = <literal>` of a file. */
function literalConstants(source: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Const)) continue;
    for (const declaration of statement.declarationList.declarations)
      if (
        ts.isIdentifier(declaration.name) &&
        declaration.initializer &&
        LITERAL_KINDS.has(declaration.initializer.kind)
      )
        names.add(declaration.name.text);
  }
  return names;
}

/** Top-level functions of a file, by name: declarations and `const f = (…) => …`. */
function localFunctions(source: ts.SourceFile): Map<string, ts.Node> {
  const found = new Map<string, ts.Node>();
  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name && statement.body)
      found.set(statement.name.text, statement.body);
    if (ts.isVariableStatement(statement))
      for (const declaration of statement.declarationList.declarations) {
        const value = declaration.initializer;
        if (ts.isIdentifier(declaration.name) && value && (ts.isArrowFunction(value) || ts.isFunctionExpression(value)))
          found.set(declaration.name.text, value.body);
      }
  }
  return found;
}

/** What a function body returns, directly (not from functions nested in it). */
function returnsOf(body: ts.Node): ts.Expression[] {
  if (!ts.isBlock(body)) return [body as ts.Expression];
  const returned: ts.Expression[] = [];
  visit(body, (n) => {
    if (ts.isReturnStatement(n) && n.expression && !insideNestedFunction(n, body)) returned.push(n.expression);
  });
  return returned;
}

function insideNestedFunction(node: ts.Node, body: ts.Node): boolean {
  for (let n = node.parent; n !== undefined && n !== body; n = n.parent) if (ts.isFunctionLike(n)) return true;
  return false;
}

/**
 * (g) A failure of a setup action starts with `setup:`, so it is never mistaken for a result. The message must be
 * seen: an `Error` built here or by a function of this file whose every return builds one, or the caught error
 * thrown again only when its message already starts with `setup:`.
 */
function checkSetupErrors(r: Reporter, body: ts.Node, functions: Map<string, ts.Node>): void {
  visit(body, (n) => {
    if (!ts.isThrowStatement(n)) return;
    const verdict = setupMessage(n.expression, functions);
    if (verdict === "seen-other")
      r.at(n, "setup-errors/message", "a setup action's error message starts with `setup:`");
    if (verdict === "unseen")
      r.at(n, "setup-errors/unseen", "a setup action throws an error whose message the lint cannot see; build it here");
  });
}

type Verdict = "setup" | "seen-other" | "unseen";

function setupMessage(thrown: ts.Expression, functions: Map<string, ts.Node>, depth = 0): Verdict {
  if ((ts.isNewExpression(thrown) || ts.isCallExpression(thrown)) && ts.isIdentifier(thrown.expression)) {
    const callee = thrown.expression.text;
    if (/^(?:[A-Z]\w*)?Error$/.test(callee)) {
      const argument = thrown.arguments?.[0];
      const text =
        argument && (literalText(argument) ?? (ts.isTemplateExpression(argument) ? argument.head.text : undefined));
      if (text === undefined) return "unseen";
      return text.startsWith("setup:") ? "setup" : "seen-other";
    }
    const helper = functions.get(callee);
    if (helper && ts.isCallExpression(thrown) && depth < 3) {
      const verdicts = returnsOf(helper).map((e) => setupMessage(e, functions, depth + 1));
      if (verdicts.length === 0) return "unseen";
      if (verdicts.includes("seen-other")) return "seen-other";
      return verdicts.every((v) => v === "setup") ? "setup" : "unseen";
    }
    return "unseen";
  }
  if (ts.isIdentifier(thrown) && isGuardedRethrow(thrown)) return "setup";
  return "unseen";
}

/** `catch (error) { if (… error.message.startsWith("setup:")) throw error; … }` */
function isGuardedRethrow(thrown: ts.Identifier): boolean {
  let guarded = false;
  for (let n: ts.Node = thrown; n.parent !== undefined; n = n.parent) {
    const parent = n.parent;
    if (ts.isIfStatement(parent) && parent.thenStatement === n) {
      visit(parent.expression, (c) => {
        if (
          ts.isCallExpression(c) &&
          memberName(c.expression) === "startsWith" &&
          literalText(c.arguments[0]) === "setup:" &&
          c.expression.getText().startsWith(`${thrown.text}.`)
        )
          guarded = true;
      });
    }
    if (ts.isCatchClause(parent))
      return (
        guarded && parent.variableDeclaration !== undefined && parent.variableDeclaration.name.getText() === thrown.text
      );
    if (ts.isFunctionLike(parent)) return false;
  }
  return false;
}

/**
 * (g) A reader that returns only fixed values returns them in place of a reading: refused when every return is a
 * literal (or a top-level constant holding one) and either they are all the same, or nothing is read at all (no
 * call and no await). A yes/no reader written with early returns reads, and passes.
 */
function checkFixedReading(r: Reporter, declaration: ts.Node, body: ts.Node, constants: Set<string>): void {
  const returned = returnsOf(body);
  const fixed = (e: ts.Expression): string | undefined => {
    if (LITERAL_KINDS.has(e.kind)) return e.getText();
    if (ts.isIdentifier(e) && (e.text === "undefined" || constants.has(e.text))) return e.text;
    return undefined;
  };
  const values = returned.map(fixed);
  if (values.length === 0 || values.some((v) => v === undefined)) return;
  let reads = false;
  visit(body, (n) => {
    if (ts.isCallExpression(n) || ts.isAwaitExpression(n)) reads = true;
  });
  if (new Set(values).size === 1 || !reads)
    r.at(declaration, "driver-fixed-reading/literal", "a driver reader returns only fixed values, not a reading");
}

/** (a, e, g) What a spec may not do, node by node. */
function checkSpecNode(r: Reporter, n: ts.Node, member: string | undefined): void {
  if (member !== undefined) {
    if (BROWSER_FIXTURES.has(member))
      r.at(n, "spec-fixtures/member", `a spec never reaches \`${member}\`: it talks only to the driver`);
    if (member === "retry") r.at(n, "spec-configure/retry", "a spec never reads or sets the retry count");
    if (["configure", "serial", "parallel"].includes(member))
      r.at(n, "spec-configure/configure", `\`.${member}\` changes how the suite runs; the config alone decides`);
    if (["only", "skip", "fixme", "fail"].includes(member))
      r.at(n, "spec-focus/member", `\`.${member}\` changes which tests run; a spec not ready waits in e2e/pending/`);
    if (member === "use" || member === "extend")
      r.at(n, "spec-fixtures/use-extend", `\`.${member}\` changes the fixtures; only the common fixture does`);
    if (member === "project" || member === "projects")
      r.at(n, "spec-target/project", "a spec never asks which application it runs on: each runs the same steps on both");
    if (member === "constructor")
      r.at(n, "spec-target/constructor", "a spec never reads a driver's class, which names the application it drives");
    if (member === "toPass") r.at(n, "spec-retry-assert/to-pass", "`.toPass` retries an assertion; assert once");
    if (member === "poll") r.at(n, "spec-retry-assert/poll", "`.poll` retries an assertion; assert once");
    if (isGivenName(member)) {
      const call = n.parent;
      let statement: ts.Node | undefined = ts.isCallExpression(call) && call.expression === n ? call.parent : undefined;
      if (statement && ts.isAwaitExpression(statement)) statement = statement.parent;
      if (!statement || !ts.isExpressionStatement(statement))
        r.at(
          n,
          "given-result-unused/not-statement",
          "a setup action is called as a statement; it returns nothing to use",
        );
    }
  }
  if (
    ts.isIdentifier(n) &&
    n.text === "process" &&
    !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) &&
    !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)
  )
    r.at(n, "spec-target/process", "a spec never reads the process or its environment, which names the applications");
  if (readsDynamically(n))
    r.at(n, "spec-target/dynamic", "a spec names everything it reads, so the lint can read it: no eval, Reflect or computed key");
  if (readsTestRecord(n, member))
    r.at(n, "spec-target/test-info", "a spec never reads the test's own record, which names its project");
  if (
    ts.isIdentifier(n) &&
    (n.text === "globalThis" || n.text === "global") &&
    !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) &&
    !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)
  )
    r.at(n, "spec-target/global", `a spec never reaches \`${n.text}\`: it is a way round every refused name`);
  if (ts.isIdentifier(n) && n.text === "fullyParallel")
    r.at(n, "spec-configure/fully-parallel", "a spec never sets fullyParallel");
  if (ts.isIdentifier(n) && n.text === "test" && !isTestCallHead(n))
    r.at(n, "test-alias/not-called", "`test` is used only as the head of a call, so every use of it can be read");
  if (ts.isBindingElement(n)) {
    const name = propertyName(n.propertyName ?? n.name);
    if (name !== undefined && BROWSER_FIXTURES.has(name))
      r.at(n, "spec-fixtures/binding", `a spec never takes \`${name}\`: it talks only to the driver`);
  }
  if (
    (ts.isAsExpression(n) && !ts.isConstTypeReference(n.type)) ||
    ts.isTypeAssertionExpression(n) ||
    n.kind === ts.SyntaxKind.AnyKeyword
  )
    r.at(n, "spec-fixtures/cast", "a spec casts nothing: the driver's type is all it can reach");
  if (ts.isCallExpression(n)) {
    if (ts.isIdentifier(n.expression) && n.expression.text === "require")
      r.at(n, "spec-imports/require", "a spec imports only the common fixture");
    if (n.expression.kind === ts.SyntaxKind.ImportKeyword)
      r.at(n, "spec-imports/dynamic", "a spec imports only the common fixture");
    const callee = chain(n.expression);
    if (HOOKS.has(callee) || HOOK_CALLS.has(callee)) checkTestCallback(r, n);
  }
}

/** `test` heads a chain of names that is called: `test(…)`, `test.describe(…)`, `test.info().x`. */
/**
 * Whether a node reads the test's own record: `.info` on any object (`test.info()`), the name `testInfo`, or a
 * second parameter of a callback given to a `test…` call, which Playwright fills with that record.
 */
function readsTestRecord(n: ts.Node, member: string | undefined): boolean {
  if (member === "info") return true;
  if (
    ts.isIdentifier(n) &&
    n.text === "testInfo" &&
    !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) &&
    !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)
  )
    return true;
  if (!ts.isParameter(n) || !(ts.isArrowFunction(n.parent) || ts.isFunctionExpression(n.parent))) return false;
  const call = n.parent.parent;
  if (n.parent.parameters.indexOf(n) < 1 || !ts.isCallExpression(call) || !call.arguments.includes(n.parent)) return false;
  let head: ts.Expression = call.expression;
  while (ts.isPropertyAccessExpression(head) || ts.isElementAccessExpression(head)) head = head.expression;
  return ts.isIdentifier(head) && head.text === "test";
}

const DYNAMIC_NAMES = new Set(["eval", "Function", "Reflect", "Proxy", "arguments", "Object"]);

/** Whether a node reaches a value by a name the lint cannot read: a dynamic-code name, or a computed member key. */
function readsDynamically(n: ts.Node): boolean {
  if (
    ts.isIdentifier(n) &&
    DYNAMIC_NAMES.has(n.text) &&
    !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) &&
    !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)
  )
    return true;
  const key = ts.isElementAccessExpression(n)
    ? n.argumentExpression
    : // a computed key that reads: in a destructuring, not in an object literal that builds a value
      ts.isComputedPropertyName(n) &&
        (ts.isBindingElement(n.parent) || (ts.isPropertyAssignment(n.parent) && isAssignmentPattern(n.parent.parent)))
      ? n.expression
      : undefined;
  return (
    key !== undefined &&
    !ts.isStringLiteral(key) &&
    !ts.isNumericLiteral(key) &&
    !ts.isNoSubstitutionTemplateLiteral(key)
  );
}

function isTestCallHead(identifier: ts.Identifier): boolean {
  const parent = identifier.parent;
  if (ts.isImportSpecifier(parent) || ts.isExportSpecifier(parent)) return true;
  if (ts.isPropertyAccessExpression(parent) && parent.name === identifier) return true; // `x.test`
  if ((ts.isPropertyAssignment(parent) || ts.isMethodDeclaration(parent)) && parent.name === identifier) return true;
  let top: ts.Node = identifier;
  while (
    (ts.isPropertyAccessExpression(top.parent) || ts.isElementAccessExpression(top.parent)) &&
    top.parent.expression === top
  )
    top = top.parent;
  return ts.isCallExpression(top.parent) && top.parent.expression === top;
}

function checkTestCallback(r: Reporter, call: ts.CallExpression): void {
  const callback = [...call.arguments].reverse().find((a) => ts.isArrowFunction(a) || ts.isFunctionExpression(a));
  if (!callback || !(ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))) return;
  const first = callback.parameters[0];
  if (!first) return;
  if (!ts.isObjectBindingPattern(first.name)) {
    r.at(first, "spec-fixtures/not-destructured", "a test's fixtures are destructured, so only the driver is taken");
    return;
  }
  for (const element of first.name.elements) {
    const name = propertyName(element.propertyName ?? element.name);
    if (element.dotDotDotToken) r.at(element, "spec-fixtures/rest", "a test does not take the rest of the fixtures");
    else if (name === undefined || !SPEC_FIXTURES.has(name))
      r.at(element, "spec-fixtures/name", `a test takes only the driver, not \`${name ?? "?"}\``);
  }
}

/** (e) A spec imports values only from the common fixture, under their own names; types from anywhere. */
function checkSpecImports(r: Reporter, file: string, source: ts.SourceFile): void {
  for (const statement of source.statements) {
    if (ts.isExportDeclaration(statement) && statement.moduleSpecifier && !statement.isTypeOnly)
      r.at(statement, "spec-imports/re-export", "a spec re-exports nothing");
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
      r.at(statement, "spec-imports/value", `a spec imports values only from the common fixture, not from "${from}"`);
      continue;
    }
    if (clause?.name || (clause?.namedBindings && !named))
      r.at(statement, "spec-imports/default-or-namespace", "a spec imports the common fixture's names one by one");
    for (const specifier of valueSpecifiers)
      if (specifier.propertyName)
        r.at(specifier, "spec-imports/renamed", "a spec imports the common fixture's names unchanged");
  }
}

// ---------------------------------------------------------------------------------------------------------------
// (f) Naming

const ID = String.raw`S-\d{2}\.\d{2}\.\d{2}|A\d+|QR-\d+`;
const TEST_TITLE = new RegExp(String.raw`^((?:\[(?:${ID})\] )+)\S`);
const DESCRIBE_TITLE = /^\[(S-\d{2}\.\d{2}\.\d{2})\] \S/;
/** A declared document status (section 9): a whole tag, for one of the statuses a spec may declare. */
const STATUS_TAG = /(?<!\S)@document-status-(?:400|404|429|500)(?!\S)/g;

/**
 * A title's substitution the lint can read the values of: the `const` of an enclosing `for…of` over an array
 * literal of numbers (a test made in a loop), not bound again anywhere in that loop. Nothing else may give a
 * title text, since a tag could arrive through it.
 */
function isLoopNumber(expression: ts.Expression): boolean {
  if (!ts.isIdentifier(expression)) return false;
  const name = expression.text;
  for (let n: ts.Node | undefined = expression.parent; n !== undefined; n = n.parent) {
    if (!ts.isForOfStatement(n) || !ts.isVariableDeclarationList(n.initializer)) continue;
    const [declaration, ...more] = n.initializer.declarations;
    if (!declaration || more.length > 0 || !ts.isIdentifier(declaration.name) || declaration.name.text !== name)
      continue;
    return numberLoopName(n) === name && !bindsName(n.statement, name);
  }
  return false;
}

/** The name a loop of the shape `for (const x of [1000, 3000])` binds: one const, over numbers only. */
function numberLoopName(loop: ts.ForOfStatement): string | undefined {
  const list = loop.initializer;
  if (!ts.isVariableDeclarationList(list) || (list.flags & ts.NodeFlags.Const) === 0) return undefined;
  const [declaration, ...more] = list.declarations;
  if (!declaration || more.length > 0 || !ts.isIdentifier(declaration.name)) return undefined;
  const values = loop.expression;
  const numbers =
    ts.isArrayLiteralExpression(values) &&
    values.elements.length > 0 &&
    values.elements.every((e) => ts.isNumericLiteral(e));
  return numbers ? declaration.name.text : undefined;
}

const isDescribeCall = (n: ts.Node): n is ts.CallExpression =>
  ts.isCallExpression(n) && /^test\.describe(\.\w+)?$/.test(chain(n.expression));

/**
 * Whether a test or describe call sits where the lint reads the same title path as Playwright: reached from the
 * top level only through blocks, describe callbacks and loops over numbers. A call in a helper function would
 * take, at run time, the describes of wherever the helper is called.
 */
function isReadablePlace(call: ts.CallExpression): boolean {
  for (let n: ts.Node = call; n.parent !== undefined && !ts.isSourceFile(n.parent); n = n.parent) {
    const p = n.parent;
    if (ts.isExpressionStatement(p) || ts.isBlock(p)) continue;
    if (ts.isForOfStatement(p) && p.statement === n && numberLoopName(p) !== undefined) continue;
    if ((ts.isArrowFunction(p) || ts.isFunctionExpression(p)) && p.body === n && isDescribeCall(p.parent)) continue;
    if (isDescribeCall(p) && p.arguments.some((a) => a === n) && ts.isFunctionLike(n)) continue;
    return false;
  }
  return true;
}

/** Whether any declaration, parameter or binding inside `node` binds `name`. */
function bindsName(node: ts.Node, name: string): boolean {
  let found = false;
  const look = (n: ts.Node): void => {
    if (
      (ts.isVariableDeclaration(n) ||
        ts.isParameter(n) ||
        ts.isBindingElement(n) ||
        ts.isFunctionDeclaration(n) ||
        ts.isClassDeclaration(n)) &&
      n.name !== undefined &&
      ts.isIdentifier(n.name) &&
      n.name.text === name
    )
      found = true;
    ts.forEachChild(n, look);
  };
  look(node);
  return found;
}

/** Text holding `@document-status-` anywhere other than in a whole tag for an allowed status. */
function hasMalformedStatusTag(text: string): boolean {
  return text.split("@document-status-").length - 1 !== [...text.matchAll(STATUS_TAG)].length;
}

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

function known(tree: Tree, all: Finding[]): Known {
  const read = (file: string) => {
    const abs = tree.get(file);
    return abs ? readFileSync(abs, "utf8") : "";
  };
  const stories = new Set<string>();
  const requirements = read("requirements/requirements.json");
  if (requirements) {
    const r = new Reporter("requirements/requirements.json", undefined);
    collectStories(parseJson(r, requirements), stories);
    all.push(...r.found);
  }
  const design = read("docs/system-design.md");
  const section15 = design.slice(Math.max(0, design.search(/^## 15\./m)));
  const statements = new Set(
    [...section15.matchAll(/^\|\s*(A\d+)(?:\s+\*\*\[C\]\*\*)?\s*\|/gm)].map((m) => m[1] ?? ""),
  );
  const qualities = new Set(
    [...read("docs/quality-requirements.md").matchAll(/^\|\s*(QR-\d+)\s*\|/gm)].map((m) => m[1] ?? ""),
  );
  return { stories, statements, qualities };
}

/**
 * A title as written: a literal, or a template whose literal start carries the ids (a test made in a loop). The
 * key stands for every title a template can give; templates are compared by their written form only.
 */
function titleOf(node: ts.Expression | undefined): { head: string; parts: string[]; key: string } | undefined {
  const literal = literalText(node);
  if (literal !== undefined) return { head: literal, parts: [literal], key: literal };
  if (node && ts.isTemplateExpression(node)) {
    const parts = [node.head.text, ...node.templateSpans.map((s) => s.literal.text)];
    return { head: node.head.text, parts, key: node.getText() };
  }
  return undefined;
}

function checkNaming(r: Reporter, source: ts.SourceFile, ids: Known, titles: Map<string, string>): void {
  visit(source, (n) => {
    if (!ts.isCallExpression(n)) return;
    const callee = chain(n.expression);
    const isDescribe = /^test\.describe(\.(only|skip|fixme|serial|parallel))?$/.test(callee);
    const isTest = HOOKS.has(callee);
    if (!isDescribe && !isTest) return;
    const describes = enclosingDescribes(n);
    const own = titleOf(n.arguments[0]);
    const written = n.arguments[0];
    if (written && ts.isTemplateExpression(written) && !written.templateSpans.every((t) => isLoopNumber(t.expression)))
      r.at(n, "naming-title/substitution", "a title's substitution is only a for…of's const over a list of numbers");
    if ((isDescribe || n.arguments.length >= 2) && !isReadablePlace(n))
      r.at(
        n,
        "naming-title/place",
        "a test or describe sits at the top level, in a describe or in a loop over numbers",
      );
    // A substitution's place counts as a character, so a tag glued to it is not a whole tag.
    if (own !== undefined && hasMalformedStatusTag(own.parts.join("${}")))
      r.at(
        n,
        "naming-status/tag",
        "a document status is declared as a whole tag: @document-status-400, -404, -429 or -500",
      );
    if (isDescribe) {
      if (n.arguments.length > 2) r.at(n, "naming-describe/details", "a describe has a title and a body, no details");
      if (describes.length > 0) {
        // A nested group belongs to its story's describe; its title must be readable, since its tags count.
        if (own === undefined)
          r.at(n, "naming-describe/nested-title", "a nested describe's title is a literal or a template");
        return;
      }
      const title = literalText(n.arguments[0]);
      const match = title === undefined ? null : DESCRIBE_TITLE.exec(title);
      if (!match) r.at(n, "naming-describe/title", "a top-level describe is titled `[S-xx.yy.zz] …` with a literal");
      else if (!ids.stories.has(match[1] ?? ""))
        r.at(n, "naming-describe/unknown-story", `the story ${match[1]} is not in requirements/requirements.json`);
      return;
    }
    // test(title, callback); test.skip() with a condition only is spec-focus's.
    if (n.arguments.length < 2) return;
    if (n.arguments.length > 2)
      r.at(n, "naming-test/details", "a test has a title and a body; tags and annotations go in the title");
    const outer = describes.at(-1);
    if (!outer) {
      r.at(n, "naming-describe/test-outside", "a test sits in its story's describe");
      return;
    }
    const title = titleOf(n.arguments[0]);
    const match = title === undefined ? null : TEST_TITLE.exec(title.head);
    if (title === undefined || !match) {
      r.at(n, "naming-test/title", "a test's title starts with its ids, written out: `[S-…] [A…] [QR-…] …`");
      return;
    }
    const testIds = [...(match[1] ?? "").matchAll(/\[([^\]]+)\]/g)].map((m) => m[1] ?? "");
    const story = DESCRIBE_TITLE.exec(literalText(outer.arguments[0]) ?? "")?.[1];
    if (story !== undefined && !testIds.includes(story))
      r.at(n, "naming-test/story-missing", `a test carries its describe's story id ${story}`);
    for (const id of testIds) {
      const set = id.startsWith("S-") ? ids.stories : id.startsWith("QR-") ? ids.qualities : ids.statements;
      if (!set.has(id))
        r.at(n, "naming-test/unknown-id", `the id ${id} names no story, statement or quality requirement`);
    }
    // The fixture and the projects' grep read the whole title path, so a describe's title counts as the test's.
    const text = title.parts.join(" ");
    const path = [...describes.map((d) => titleOf(d.arguments[0])?.parts.join(" ") ?? ""), text].join(" ");
    if (path.includes("@new-only") && path.includes("@legacy-only"))
      r.at(n, "naming-test/both-tags", "a test is @new-only or @legacy-only, not both");
    if (path.includes("@document-status-") && !path.includes("@new-only"))
      r.at(n, "naming-status/not-new-only", "only an @new-only test may declare a document status");
    const seen = titles.get(title.key);
    if (seen !== undefined) r.at(n, "naming-unique/duplicate", `the title is already used at ${seen}`);
    else titles.set(title.key, `${r.file}:${source.getLineAndCharacterOfPosition(n.getStart(source)).line + 1}`);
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
  const ids = known(tree, all);
  const titles = new Map<string, string>();

  for (const config of [SUITE_CONFIG, CONTROLS_CONFIG]) {
    if (tree.has(config)) continue;
    const r = new Reporter(config, undefined);
    r.line(1, "config-shape/missing", "the config is missing");
    all.push(...r.found);
  }

  for (const [file, abs] of [...tree].sort(([a], [b]) => a.localeCompare(b))) {
    const text = readFileSync(abs, "utf8");
    const r = new Reporter(file, undefined);
    if (file.endsWith("package.json") || under(file, ".github/workflows")) {
      checkCommandLines(r, file, text);
      all.push(...r.found);
      continue;
    }
    if (!file.endsWith(".ts") || (under(file, "e2e-controls") && !isConfig(file))) continue;
    if (parseErrors(r, file, text)) {
      all.push(...r.found);
      continue;
    }
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const checker = new Reporter(file, source);
    if (isConfig(file)) checkConfig(checker, source);
    if (under(file, "e2e")) checkCode(checker, file, source);
    if (isSpecFile(file)) checkNaming(checker, source, ids, titles);
    all.push(...checker.found);
  }
  return all;
}

/** The findings as lines, for scripts/checks/run-all.ts. */
export function check(root: string): string[] {
  return findings([root]).map((f) => `${f.file}:${f.line}: ${f.message} (A24, ${f.form})`);
}

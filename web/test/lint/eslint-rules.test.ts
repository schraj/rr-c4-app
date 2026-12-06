// Each boundary rule of eslint.config.js on a fixture that breaks it (refused) and, where the rule has an
// allowed case, on one that keeps it (allowed). The rules are built by the same makeConfig the repository uses,
// pointed at the fixture tree (fixtures/README.md).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { describe, expect, test } from "vitest";
import { SESSION_COOKIE_NAME, makeConfig } from "../../../eslint.config.js";

const tree = fileURLToPath(new URL("./fixtures/tree/", import.meta.url));
const eslint = new ESLint({ cwd: tree, overrideConfigFile: true, overrideConfig: makeConfig(tree) });

async function ruleIds(file: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: `${tree}${file}` });
  if (!result) throw new Error("ESLint returned no result");
  const fatal = result.messages.filter((m) => m.fatal);
  if (fatal.length > 0) throw new Error(`fixture does not parse: ${fatal.map((m) => m.message).join("; ")}`);
  return result.messages.map((m) => m.ruleId ?? "(none)");
}

async function expectRefused(file: string, code: string, rule: string) {
  expect(await ruleIds(file, code)).toContain(rule);
}

async function expectAllowed(file: string, code: string) {
  const boundaryRules = [
    "project/no-request-host",
    "no-restricted-syntax",
    "no-restricted-imports",
    "import-x/no-restricted-paths",
  ];
  expect((await ruleIds(file, code)).filter((id) => boundaryRules.includes(id))).toEqual([]);
}

const PATHS = "import-x/no-restricted-paths";
const IMPORTS = "no-restricted-imports";
const SYNTAX = "no-restricted-syntax";
const HOST = "project/no-request-host";

describe("A6: no host or origin from the request", () => {
  test("[A6] reading the Host header is refused", () =>
    expectRefused(
      "web/server/page.ts",
      `export const h = (req: { get(n: string): string }) => req.get("Host");`,
      HOST,
    ));
  test("[A6] reading the X-Forwarded-Host header is refused", () =>
    expectRefused(
      "web/server/page.ts",
      `export const h = (headers: Record<string, string>) => headers["x-forwarded-host"];`,
      HOST,
    ));
  test("[A6] req.hostname is refused", () =>
    expectRefused("web/server/page.ts", `export const h = (req: { hostname: string }) => req.hostname;`, HOST));
  test("[A6] the origin of request.url is refused", () =>
    expectRefused(
      "web/app/routes/page.tsx",
      `export const o = (request: Request) => new URL(request.url).origin;`,
      HOST,
    ));
  test("[A6] the host of a variable holding request.url's URL is refused", () =>
    expectRefused(
      "web/app/routes/page.tsx",
      `export function h(request: Request) { const url = new URL(request.url); return url.host; }`,
      HOST,
    ));
  test("[A6] the Host header read as req.headers.host is refused", () =>
    expectRefused(
      "web/server/page.ts",
      `export const h = (req: { headers: { host?: string } }) => req.headers.host;`,
      HOST,
    ));
  test("[A6] Express's req.host is refused", () =>
    expectRefused("web/server/page.ts", `export const h = (req: { host: string }) => req.host;`, HOST));
  test("[A6] the host of a setting is allowed", () =>
    expectAllowed("web/server/page.ts", `export const h = (settings: { host: string }) => settings.host;`));
  test("[A6] the path of request.url is allowed", () =>
    expectAllowed("web/app/routes/page.tsx", `export const p = (request: Request) => new URL(request.url).pathname;`));
});

describe("A7: the session lives in auth/session", () => {
  test("[A7] iron-session imported outside auth/session is refused", () =>
    expectRefused(
      "web/server/page.ts",
      `import { getIronSession } from "iron-session"; export { getIronSession };`,
      IMPORTS,
    ));
  test("[A7] iron-session imported in auth/session is allowed", () =>
    expectAllowed(
      "web/server/auth/session.ts",
      `import { getIronSession } from "iron-session"; export { getIronSession };`,
    ));
  test("[A7] naming the sign-in cookie outside auth/session is refused", () =>
    expectRefused("web/app/routes/page.tsx", `export const name = "${SESSION_COOKIE_NAME}";`, SYNTAX));
  test("[A7] the sign-in cookie named in a template or inside a longer text is refused", async () => {
    await expectRefused("web/app/routes/page.tsx", "export const name = `" + SESSION_COOKIE_NAME + "`;", SYNTAX);
    await expectRefused("web/server/page.ts", `export const header = "${SESSION_COOKIE_NAME}=x; Path=/";`, SYNTAX);
  });
  test("[A7] naming the sign-in cookie in auth/session is allowed", () =>
    expectAllowed("web/server/auth/session.ts", `export const name = "${SESSION_COOKIE_NAME}";`));
  test("[A7] the name the lint guards is the name auth/session gives the cookie", () => {
    const source = readFileSync(new URL("../../server/auth/session.ts", import.meta.url), "utf8");
    expect(/const COOKIE_NAME = "([^"]+)";/.exec(source)?.[1]).toBe(SESSION_COOKIE_NAME);
  });
});

describe("A14: only mail/transport builds a mail connection", () => {
  test("[A14] nodemailer imported outside mail/transport is refused", async () => {
    const code = `import nodemailer from "nodemailer"; export { nodemailer };`;
    for (const file of ["web/server/health/index.ts", "web/server/page.ts", "web/app/routes/page.tsx"]) {
      await expectRefused(file, code, IMPORTS);
    }
    // A deep import of one of its parts, and an import from core/, are refused too.
    await expectRefused(
      "web/server/page.ts",
      `import SMTPConnection from "nodemailer/lib/smtp-connection"; export { SMTPConnection };`,
      IMPORTS,
    );
    await expectRefused("web/server/core/db/repo.ts", code, IMPORTS);
  });
  test("[A14] nodemailer imported in mail/transport is allowed", () =>
    expectAllowed("web/server/mail/transport.ts", `import nodemailer from "nodemailer"; export { nodemailer };`));
});

describe("A9: the client is the socket's peer, read in one module", () => {
  test("[A9] remoteAddress read outside client-address.ts is refused", () =>
    expectRefused(
      "web/server/page.ts",
      `export const a = (s: { remoteAddress?: string }) => s.remoteAddress;`,
      SYNTAX,
    ));
  test("[A9] remoteAddress read in client-address.ts is allowed", () =>
    expectAllowed(
      "web/server/client-address.ts",
      `export const a = (s: { remoteAddress?: string }) => s.remoteAddress;`,
    ));
  test("[A9] remoteAddress taken by destructuring or by a bracketed name is refused", async () => {
    await expectRefused(
      "web/server/page.ts",
      `export const a = (s: { remoteAddress?: string }) => { const { remoteAddress } = s; return remoteAddress; };`,
      SYNTAX,
    );
    await expectRefused(
      "web/server/page.ts",
      `export const a = (s: { remoteAddress?: string }) => s["remoteAddress"];`,
      SYNTAX,
    );
  });
  test("[A9] req.ips is refused", () =>
    expectRefused("web/server/page.ts", `export const a = (req: { ips: string[] }) => req.ips;`, SYNTAX));
  test("[A9] the Forwarded and X-Real-IP headers are refused", async () => {
    for (const name of ["Forwarded", "x-real-ip"]) {
      await expectRefused(
        "web/server/page.ts",
        `export const h = (headers: Record<string, string>) => headers["${name}"];`,
        SYNTAX,
      );
    }
  });
  test("[A9] req.ip is refused", () =>
    expectRefused("web/server/page.ts", `export const a = (req: { ip: string }) => req.ip;`, SYNTAX));
  test("[A9] the X-Forwarded-For header is refused outside client-address.ts", () =>
    expectRefused(
      "web/server/page.ts",
      `export const h = (headers: Record<string, string>) => headers["X-Forwarded-For"];`,
      SYNTAX,
    ));
  test("[A9] client-address.ts may read X-Forwarded-For, and no other forwarding header, nor req.ip", async () => {
    await expectAllowed(
      "web/server/client-address.ts",
      `export const h = (headers: Record<string, string>) => headers["x-forwarded-for"];`,
    );
    for (const code of [
      `export const h = (headers: Record<string, string>) => headers["Forwarded"];`,
      `export const h = (headers: Record<string, string>) => headers[\`x-real-ip\`];`,
      `export const a = (req: { ip: string }) => req.ip;`,
      `export const a = (req: { ips: string[] }) => req.ips;`,
    ]) {
      await expectRefused("web/server/client-address.ts", code, SYNTAX);
    }
  });
});

describe("A12: the test routes and core/testing.ts", () => {
  test("[A12] [A33] core/testing.ts imported from a route is refused", () =>
    expectRefused(
      "web/app/routes/page.tsx",
      `import { fixture } from "../../server/core/testing.ts"; export { fixture };`,
      PATHS,
    ));
  test("[A12] core/testing.ts imported from testing/routes.ts is allowed", () =>
    expectAllowed("web/server/testing/routes.ts", `import { fixture } from "../core/testing.ts"; export { fixture };`));
  test("[A12] testing/routes.ts imported from anywhere but server/index.ts is refused", () =>
    expectRefused("web/server/page.ts", `import { fixture } from "./testing/routes.ts"; export { fixture };`, PATHS));
  test("[A12] testing/routes.ts imported from server/index.ts is allowed", () =>
    expectAllowed("web/server/index.ts", `import { fixture } from "./testing/routes.ts"; export { fixture };`));
  test("[A12] testing/routes.ts loaded by a dynamic import() is refused", () =>
    expectRefused("web/server/page.ts", `export const load = () => import("./testing/routes.ts");`, SYNTAX));
  test("[A12] testing/routes.ts still refuses iron-session and kysely", async () => {
    await expectRefused("web/server/testing/routes.ts", `import "iron-session";`, IMPORTS);
    await expectRefused("web/server/testing/routes.ts", `import "kysely";`, IMPORTS);
  });
});

describe("A19: the time comes from the injected clock", () => {
  test("[A19] Date.now() outside the clock module is refused", () =>
    expectRefused("web/server/page.ts", `export const t = () => Date.now();`, SYNTAX));
  test("[A19] new Date() outside the clock module is refused", () =>
    expectRefused("web/server/core/limits/policy.ts", `export const t = () => new Date();`, SYNTAX));
  test("[A19] Date() called as a function outside the clock module is refused", () =>
    expectRefused("web/server/page.ts", `export const t = () => Date();`, SYNTAX));
  test("[A19] performance.now() outside the clock module is refused", () =>
    expectRefused("web/server/core/db/deadline.ts", `export const t = () => performance.now();`, SYNTAX));
  test("[A19] process.hrtime and process.hrtime.bigint outside the clock module are refused", async () => {
    await expectRefused("web/server/page.ts", `export const t = () => process.hrtime();`, SYNTAX);
    await expectRefused("web/server/page.ts", `export const t = () => process.hrtime.bigint();`, SYNTAX);
  });
  test("[A19] the clock module may read the time", () =>
    expectAllowed("web/server/clock.ts", `export const now = () => new Date(Date.now());`));
  test("[A19] a query using the database's clock is refused", () =>
    expectRefused(
      "web/server/core/db/repo.ts",
      "export const q = `UPDATE accounts SET created_at = SYSUTCDATETIME()`;",
      SYNTAX,
    ));
  test("[A19] GETDATE and CURRENT_TIMESTAMP in a string are refused", async () => {
    await expectRefused("web/server/core/db/repo.ts", `export const q = "SELECT GETDATE()";`, SYNTAX);
    await expectRefused("web/server/core/db/repo.ts", `export const q = "SELECT CURRENT_TIMESTAMP";`, SYNTAX);
  });
});

describe("A23: only core/db/ talks to the database", () => {
  test("[A23] kysely imported outside core/db/ is refused", () =>
    expectRefused("web/server/page.ts", `import { Kysely } from "kysely"; export { Kysely };`, IMPORTS));
  test("[A23] tedious imported outside core/db/ is refused", () =>
    expectRefused("web/server/core/limits/policy.ts", `import "tedious";`, IMPORTS));
  test("[A23] kysely imported in core/db/ is allowed", () =>
    expectAllowed("web/server/core/db/repo.ts", `import { Kysely } from "kysely"; export { Kysely };`));
  test("[A23] a route that imports a repository is refused", () =>
    expectRefused(
      "web/app/routes/page.tsx",
      `import { fixture } from "../../server/core/db/repo.ts"; export { fixture };`,
      PATHS,
    ));
  test("[A23] core/index.ts re-exporting a type or a value of core/db/ is refused", async () => {
    await expectRefused("web/server/core/index.ts", `export type { fixture } from "./db/repo.ts";`, PATHS);
    await expectRefused("web/server/core/index.ts", `export * from "./db/repo.ts";`, PATHS);
  });
  test("[A23] web/kysely.config.ts importing core/db/config.ts is allowed", () =>
    expectAllowed("web/kysely.config.ts", `import { fixture } from "./server/core/db/config.ts"; export { fixture };`));
  test("[A23] [A33] a production file importing web/test/ is refused", () =>
    expectRefused("web/server/page.ts", `import { fixture } from "../test/support/db.ts"; export { fixture };`, PATHS));
  test("[A23] tests under web/test/ may use kysely and core's modules", () =>
    expectAllowed(
      "web/test/support/db.ts",
      `import "kysely"; import { fixture } from "../../server/core/db/repo.ts"; export { fixture };`,
    ));
});

describe("A33: the boundary of core", () => {
  test("[A33] a deep relative import from core/db/migrations/ that leaves core is refused", () =>
    expectRefused(
      "web/server/core/db/migrations/0002.ts",
      `import { fixture } from "../../../config.ts"; export { fixture };`,
      PATHS,
    ));
  test("[A33] an alias import of core/limits/ is refused", () =>
    expectRefused(
      "web/server/page.ts",
      `import { fixture } from "~/server/core/limits/policy.ts"; export { fixture };`,
      PATHS,
    ));
  test("[A33] a re-export of a module inside core is refused", () =>
    expectRefused("web/server/page.ts", `export * from "./core/limits/policy.ts";`, PATHS));
  test("[A33] ./core and ./core/index.ts are allowed", () =>
    expectAllowed(
      "web/server/page.ts",
      `import { fixture } from "./core"; import { fixture as f } from "./core/index.ts"; export { fixture, f };`,
    ));
  test("[A33] core/open.ts imported from a route is refused", () =>
    expectRefused(
      "web/app/routes/page.tsx",
      `import { fixture } from "../../server/core/open.ts"; export { fixture };`,
      PATHS,
    ));
  test("[A33] core/open.ts imported from server/index.ts is allowed", () =>
    expectAllowed("web/server/index.ts", `import { fixture } from "./core/open.ts"; export { fixture };`));
  test("[A33] core/open.ts imported from testing/routes.ts is refused", () =>
    expectRefused(
      "web/server/testing/routes.ts",
      `import { fixture } from "../core/open.ts"; export { fixture };`,
      PATHS,
    ));
  test("[A33] a dynamic import() in web/app/ is refused", () =>
    expectRefused("web/app/routes/page.tsx", `export const load = () => import("./other.tsx");`, SYNTAX));
  const packagesRefusedInCore = [
    "express",
    "@react-router/node",
    "react-router",
    "react",
    "react-dom/server",
    "iron-session",
    "cookie",
    "helmet",
    "pino",
    "winston",
    "node:http",
  ];
  for (const name of packagesRefusedInCore) {
    test(`[A33] core/ importing ${name} is refused`, () =>
      expectRefused("web/server/core/limits/policy.ts", `import "${name}";`, IMPORTS));
  }
});

describe("A34: no image and no inline style in the pages", () => {
  const refused: Array<[string, string]> = [
    ["an <img>", `export const C = () => <img alt="" />;`],
    ["an <svg>", `export const C = () => <svg />;`],
    ["a <picture>", `export const C = () => <picture />;`],
    ["an <object>", `export const C = () => <object />;`],
    ["an <embed>", `export const C = () => <embed />;`],
    ["a <style> element", `export const C = () => <style>{"p{}"}</style>;`],
    ["an image button", `export const C = () => <input type="image" alt="" />;`],
    ["a poster attribute", `export const C = () => <video poster="/a.png" />;`],
    ["a style attribute", `export const C = () => <p style={{ color: "red" }} />;`],
    ["an icon link from links()", `export const links = () => [{ rel: "icon", href: "/favicon.ico" }];`],
    ["an image preload from links()", `export const links = () => [{ rel: "preload", as: "image", href: "/a.png" }];`],
  ];
  for (const [what, code] of refused) {
    test(`[A34] ${what} in web/app/ is refused`, () => expectRefused("web/app/routes/page.tsx", code, SYNTAX));
  }
  test("[A34] a page with text, a form and a stylesheet link is allowed", () =>
    expectAllowed(
      "web/app/routes/page.tsx",
      `export const links = () => [{ rel: "stylesheet", href: "/a.css" }];
       export const C = () => <form method="post"><label htmlFor="e">E-mail:</label><input id="e" /><button type="submit">Go</button></form>;`,
    ));
});

describe("A1: what the application writes goes through the logger", () => {
  test("[A1] [QR-08] a console call in application code is refused", async () => {
    await expectRefused("web/server/page.ts", `export const f = (p: string) => console.log(p);`, "no-console");
    await expectRefused("web/app/routes/page.tsx", `export const f = (p: string) => console.error(p);`, "no-console");
    await expectRefused("web/server/core/accounts/x.ts", `export const f = (p: string) => console.info(p);`, "no-console");
  });
  test("[A1] the seed script may print what it did", async () => {
    expect(await ruleIds("web/server/core/db/seed.ts", `console.log("nothing inserted");\nexport {};`)).not.toContain(
      "no-console",
    );
  });
});

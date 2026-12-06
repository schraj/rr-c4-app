// ESLint: the TypeScript rules, plus the rules that hold the design's boundaries (docs/system-design.md,
// section 8 and the statements of section 15). Each boundary rule has a fixture that breaks it, run as a named
// test in web/test/lint/ against makeConfig(<the fixture tree>), so the rules tested are the rules in force.
import { fileURLToPath } from "node:url";
import tseslint from "typescript-eslint";
import importX from "eslint-plugin-import-x";
import { createTypeScriptImportResolver } from "eslint-import-resolver-typescript";
import noRequestHost from "./eslint-rules/no-request-host.js";

// Application code: what the boundary rules govern. Tests under web/test/ are exempt from every boundary rule.
const PRODUCTION = ["web/app/**/*.{ts,tsx}", "web/server/**/*.{ts,tsx}", "web/kysely.config.ts"];

// The one module allowed each thing (A7, A9, A14, A19).
const SESSION_MODULE = "web/server/auth/session.ts";
const MAIL_MODULE = "web/server/mail/transport.ts";
const CLIENT_ADDRESS_MODULE = "web/server/client-address.ts";
const CLOCK_MODULE = "web/server/clock.ts";

// The sign-in cookie's name, which only the session module may name (A7).
export const SESSION_COOKIE_NAME = "rr_auth";

// Headers that carry a client address set by a proxy, which A9 ignores, in any letter case.
const FORWARDING_HEADERS = "/^(x-forwarded-for|forwarded|x-real-ip|x-client-ip|true-client-ip|cf-connecting-ip)$/i";
// The headers client-address.ts may not read either: it reads X-Forwarded-For, from a trusted proxy only.
const OTHER_FORWARDING_HEADERS = "/^(forwarded|x-real-ip|x-client-ip|true-client-ip|cf-connecting-ip)$/i";

const selectors = {
  // A7: the cookie is named only in auth/session.
  cookieName: [
    {
      selector: `Literal[value=/${SESSION_COOKIE_NAME}/]`,
      message: "Only auth/session names the sign-in cookie (A7).",
    },
    {
      selector: `TemplateElement[value.cooked=/${SESSION_COOKIE_NAME}/]`,
      message: "Only auth/session names the sign-in cookie (A7).",
    },
  ],
  // A9: only client-address.ts reads the peer address...
  peerAddress: [
    {
      selector: "MemberExpression[property.name='remoteAddress']",
      message: "Only server/client-address.ts reads the peer address (A9).",
    },
    {
      selector: "MemberExpression[property.value='remoteAddress']",
      message: "Only server/client-address.ts reads the peer address (A9).",
    },
    {
      selector: "ObjectPattern > Property[key.name='remoteAddress']",
      message: "Only server/client-address.ts reads the peer address (A9).",
    },
  ],
  // ...and nothing reads Express's proxy-derived address or a forwarding header.
  forwarded: [
    {
      selector: "MemberExpression[property.name='ip']",
      message: "req.ip is not used: the client is the socket's peer, made by clientAddressOf (A9).",
    },
    {
      selector: "MemberExpression[property.name='ips']",
      message: "req.ips is not used: the client is the socket's peer, made by clientAddressOf (A9).",
    },
    {
      selector: `Literal[value=${FORWARDING_HEADERS}]`,
      message: "Forwarding headers are ignored: the client is the socket's peer (A9).",
    },
    {
      selector: `TemplateElement[value.cooked=${FORWARDING_HEADERS}]`,
      message: "Forwarding headers are ignored: the client is the socket's peer (A9).",
    },
  ],
  // A9: in client-address.ts, X-Forwarded-For is read (from a trusted proxy only); the rest stays refused.
  forwardedInClientAddress: [
    {
      selector: "MemberExpression[property.name='ip']",
      message: "req.ip is not used: Express's trust proxy stays off (A6, A9).",
    },
    {
      selector: "MemberExpression[property.name='ips']",
      message: "req.ips is not used: Express's trust proxy stays off (A6, A9).",
    },
    {
      selector: `Literal[value=${OTHER_FORWARDING_HEADERS}]`,
      message: "Only X-Forwarded-For is read, and only from a trusted proxy (A9).",
    },
    {
      selector: `TemplateElement[value.cooked=${OTHER_FORWARDING_HEADERS}]`,
      message: "Only X-Forwarded-For is read, and only from a trusted proxy (A9).",
    },
  ],
  // A19: the time comes only from the injected clock.
  clockCall: [
    {
      selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
      message: "Use the injected clock, not Date.now() (A19).",
    },
    {
      selector: "NewExpression[callee.name='Date'][arguments.length=0]",
      message: "Use the injected clock, not new Date() (A19).",
    },
    {
      selector: "CallExpression[callee.name='Date']",
      message: "Use the injected clock, not Date() (A19).",
    },
    {
      selector: "MemberExpression[object.name='performance'][property.name='now']",
      message: "Use the injected clock's elapsed(), not performance.now() (A19).",
    },
    {
      selector: "MemberExpression[object.name='process'][property.name='hrtime']",
      message: "Use the injected clock's elapsed(), not process.hrtime (A19).",
    },
  ],
  // A19: no query uses the database's clock.
  databaseClock: [
    {
      selector: "Literal[value=/\\b(GETDATE|GETUTCDATE|SYSDATETIME|SYSUTCDATETIME|CURRENT_TIMESTAMP)\\b/i]",
      message: "No query uses the database's clock (A19).",
    },
    {
      selector: "TemplateElement[value.raw=/\\b(GETDATE|GETUTCDATE|SYSDATETIME|SYSUTCDATETIME|CURRENT_TIMESTAMP)\\b/i]",
      message: "No query uses the database's clock (A19).",
    },
  ],
  // A33: no dynamic import in application code, so every import is visible to the path rules.
  dynamicImport: [{ selector: "ImportExpression", message: "No dynamic import() in application code (A33)." }],
  // A34: no image of any kind, and no inline style, in the pages.
  images: [
    ...["img", "svg", "picture", "object", "embed", "style"].map((name) => ({
      selector: `JSXOpeningElement[name.name='${name}']`,
      message: `No <${name}> in the pages (A34).`,
    })),
    {
      selector: "JSXOpeningElement[name.name='input']:has(JSXAttribute[name.name='type'][value.value='image'])",
      message: "No image buttons: legacy's are text buttons here (A34).",
    },
    { selector: "JSXAttribute[name.name='poster']", message: "No poster images (A34)." },
    { selector: "JSXAttribute[name.name='style']", message: "No inline styles: the look is Simple.css's (A34, A35)." },
    { selector: "Property[key.name='rel'][value.value='icon']", message: "No icon links (A34)." },
    { selector: "Property[key.name='as'][value.value='image']", message: "No image preloads (A34)." },
  ],
};

function restrictedSyntax(...groups) {
  return ["error", ...groups.flatMap((group) => selectors[group])];
}

// Packages: each is imported only where its statement allows.
const packages = {
  ironSession: { name: "iron-session", message: "Only auth/session uses iron-session (A7)." },
  // A14: only mail/transport builds a mail connection; the pattern also catches nodemailer's deep imports.
  mail: {
    path: { name: "nodemailer", message: "Only mail/transport builds a mail connection (A14)." },
    pattern: { group: ["nodemailer/*"], message: "Only mail/transport builds a mail connection (A14)." },
  },
  database: [
    { name: "kysely", message: "Only core/db/ uses Kysely (A23)." },
    { name: "tedious", message: "Only core/db/ uses the database driver (A23)." },
  ],
  // A33: core stays plain TypeScript: no web framework, cookies or logging library.
  webInCore: [
    "express*",
    "@react-router/*",
    "react-router*",
    "react",
    "react-dom*",
    "iron-session",
    "cookie*",
    "helmet",
    "pino*",
    "winston*",
    "node:http*",
  ],
};

function restrictedImports({ ironSession = false, database = false, mail = false, core = false }) {
  const paths = [
    ...(ironSession ? [packages.ironSession] : []),
    ...(database ? packages.database : []),
    ...(mail ? [packages.mail.path] : []),
  ];
  const patterns = [
    ...(mail ? [packages.mail.pattern] : []),
    ...(core
      ? [{ group: packages.webInCore, message: "core/ imports no web framework, cookie or logging package (A33)." }]
      : []),
  ];
  return ["error", { paths, patterns }];
}

/** The resolved-path boundaries (A12, A23, A33), for files under `root`. */
function pathZones(kind) {
  const core = "./web/server/core";
  const fromTests = {
    target: PRODUCTION.map((g) => `./${g}`),
    from: "./web/test",
    message: "Production code never imports web/test/ (A23, A33).",
  };
  const coreOnlyThroughIndex = (allowed, why) => ({
    target: "./web",
    from: core,
    except: ["./index.ts", ...allowed],
    message: `Outside core/, import only core/index.ts${why} (A33).`,
  });
  const testRoutesOnlyFromIndex = {
    target: "./web",
    from: "./web/server/testing/routes.ts",
    message: "Only server/index.ts imports testing/routes.ts (A12).",
  };
  switch (kind) {
    case "server-index":
      return [fromTests, coreOnlyThroughIndex(["./open.ts"], ", or core/open.ts from server/index.ts")];
    case "test-routes":
      return [fromTests, coreOnlyThroughIndex(["./testing.ts"], ", or core/testing.ts from testing/routes.ts")];
    case "kysely-config":
      return [
        fromTests,
        coreOnlyThroughIndex(["./db/config.ts"], ", or core/db/config.ts from kysely.config.ts"),
        testRoutesOnlyFromIndex,
      ];
    case "core":
      return [
        {
          target: core,
          from: "./web",
          // A package npm installs under web/node_modules (a version other than the hoisted one) is a package, which
          // the package rules govern, not a module of the application.
          except: ["./server/core", "./node_modules"],
          message: "core/ imports nothing outside core/ (A33).",
        },
        {
          // core/index.ts is what the rest of the application may import, so nothing of core/db/ passes through it,
          // not even a type (A23).
          target: `${core}/index.ts`,
          from: `${core}/db`,
          message: "core/index.ts re-exports nothing of core/db/ (A23).",
        },
      ];
    default:
      return [fromTests, coreOnlyThroughIndex([], ""), testRoutesOnlyFromIndex];
  }
}

export function makeConfig(root) {
  const zoneRule = (kind) => ["error", { basePath: root, zones: pathZones(kind) }];
  return tseslint.config(
    {
      ignores: [
        "**/node_modules/**",
        "**/build/**",
        "**/.react-router/**",
        "web/test/lint/fixtures/**",
        "scripts/checks/fixtures/**",
        "**/test-results/**",
        "**/playwright-report/**",
        "reports/**",
        ".local/**",
      ],
    },
    ...tseslint.configs.recommended,
    {
      files: PRODUCTION,
      plugins: { "import-x": importX, project: { rules: { "no-request-host": noRequestHost } } },
      settings: {
        "import-x/resolver-next": [createTypeScriptImportResolver({ project: `${root}/web/tsconfig.json` })],
      },
      rules: {
        "project/no-request-host": "error",
        // What the application writes goes through the logger, which masks credentials (A1, A11); a console call
        // would write past it.
        "no-console": "error",
        "no-restricted-syntax": restrictedSyntax(
          "cookieName",
          "peerAddress",
          "forwarded",
          "clockCall",
          "databaseClock",
          "dynamicImport",
        ),
        "no-restricted-imports": restrictedImports({ ironSession: true, database: true, mail: true }),
        "import-x/no-restricted-paths": zoneRule("other"),
      },
    },
    {
      files: ["web/app/**/*.{ts,tsx}"],
      rules: {
        "no-restricted-syntax": restrictedSyntax(
          "cookieName",
          "peerAddress",
          "forwarded",
          "clockCall",
          "databaseClock",
          "dynamicImport",
          "images",
        ),
      },
    },
    {
      files: [SESSION_MODULE],
      rules: {
        "no-restricted-syntax": restrictedSyntax(
          "peerAddress",
          "forwarded",
          "clockCall",
          "databaseClock",
          "dynamicImport",
        ),
        "no-restricted-imports": restrictedImports({ database: true, mail: true }),
      },
    },
    {
      files: [MAIL_MODULE],
      rules: { "no-restricted-imports": restrictedImports({ ironSession: true, database: true }) },
    },
    {
      files: [CLIENT_ADDRESS_MODULE],
      rules: {
        "no-restricted-syntax": restrictedSyntax(
          "cookieName",
          "forwardedInClientAddress",
          "clockCall",
          "databaseClock",
          "dynamicImport",
        ),
      },
    },
    {
      files: [CLOCK_MODULE],
      rules: {
        "no-restricted-syntax": restrictedSyntax(
          "cookieName",
          "peerAddress",
          "forwarded",
          "databaseClock",
          "dynamicImport",
        ),
      },
    },
    // The seed script is a command-line tool run once by `npm run db:seed`; it prints what it did.
    { files: ["web/server/core/db/seed.ts"], rules: { "no-console": "off" } },
    { files: ["web/server/index.ts"], rules: { "import-x/no-restricted-paths": zoneRule("server-index") } },
    { files: ["web/server/testing/routes.ts"], rules: { "import-x/no-restricted-paths": zoneRule("test-routes") } },
    { files: ["web/kysely.config.ts"], rules: { "import-x/no-restricted-paths": zoneRule("kysely-config") } },
    {
      files: ["web/server/core/**/*.ts"],
      rules: {
        "no-restricted-imports": restrictedImports({ ironSession: true, database: true, mail: true, core: true }),
        "import-x/no-restricted-paths": zoneRule("core"),
      },
    },
    {
      files: ["web/server/core/db/**/*.ts"],
      rules: { "no-restricted-imports": restrictedImports({ mail: true, core: true }) },
    },
  );
}

export default makeConfig(fileURLToPath(new URL(".", import.meta.url)));

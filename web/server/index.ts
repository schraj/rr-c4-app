// Starts the application: Express with the security headers, the redirect from legacy's addresses and static
// files, then React Router's pages.
// Run with `node server/index.ts` after `npm run build` (Node strips the types; no compile step).
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import express, { type Express } from "express";
import helmet from "helmet";
import { createPageHandler } from "#server-build";
import { readSettings, type Settings } from "./config.ts";
import { legacyAddresses } from "./legacy-addresses.ts";
import { createLogger, type Logger } from "./logger.ts";

const clientBuild = fileURLToPath(new URL("../build/client", import.meta.url));

export interface ServerDependencies {
  settings: Settings;
  logger: Logger;
}

export function createServer({ logger }: ServerDependencies): Express {
  const server = express();
  server.disable("x-powered-by");

  // A new nonce for every response; every script React Router writes carries it (A10).
  server.use((_req, res, next) => {
    res.locals["nonce"] = randomBytes(16).toString("base64");
    next();
  });
  server.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", (_req, res) => `'nonce-${(res as express.Response).locals["nonce"] as string}'`],
          styleSrc: ["'self'"],
          imgSrc: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          objectSrc: ["'none'"],
        },
      },
      frameguard: { action: "deny" },
    }),
  );

  // Legacy's .aspx addresses redirect to the same path without .aspx (A36), with the headers above.
  server.use(legacyAddresses);

  // Built files. A miss falls through to React Router's not-found page; no directory redirect (A35).
  server.use("/assets", express.static(`${clientBuild}/assets`, { immutable: true, maxAge: "1y", redirect: false }));
  server.use(express.static(clientBuild, { maxAge: "1h", redirect: false }));

  server.all("/{*splat}", createPageHandler({ logger }));
  return server;
}

if (import.meta.main) {
  const settings = readSettings();
  const logger = createLogger();
  createServer({ settings, logger }).listen(settings.port, () => {
    logger.info({ port: settings.port }, "listening");
  });
}

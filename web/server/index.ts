// Starts the application: the one clock and the one core instance, then Express with the security headers, the
// empty answer to /favicon.ico, the redirect from legacy's addresses, /health, static files, the test routes when
// switched on, React Router's pages (a Host header they cannot read answered 400), and the one Express error handler.
// Run with `node server/index.ts` after `npm run build` (Node strips the types; no compile step).
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import express, { type Express } from "express";
import helmet from "helmet";
import { createPageHandler } from "#server-build";
import { systemClock } from "./clock.ts";
import { readSettings, type Settings } from "./config.ts";
import type { Clock, Core } from "./core/index.ts";
import { closeCore, openCore } from "./core/open.ts";
import { expressErrorHandler } from "./express-errors.ts";
import { healthHandler } from "./health/index.ts";
import { refusingUnreadableHost } from "./host-header.ts";
import { legacyAddresses } from "./legacy-addresses.ts";
import { createLogger, type Logger } from "./logger.ts";
import { createMailCheck } from "./mail/transport.ts";
import { refuseSecondProcess } from "./single-process.ts";
import { mountTestRoutes } from "./testing/routes.ts";

const clientBuild = fileURLToPath(new URL("../build/client", import.meta.url));
// A path whose last segment has a file extension, such as /form-checks.js or /favicon.ico.
const FILE_EXTENSION = /\.[^/.]+$/;

export interface ServerDependencies {
  settings: Settings;
  logger: Logger;
  /** The one core instance; the pages (through the load context) and the test routes share it (A33). */
  core: Core;
  /** The one clock; the session and health read the time from it (A19). */
  clock: Clock;
}

export function createServer({ settings, logger, core, clock }: ServerDependencies): Express {
  // Built once, at start: a MAIL_TLS_CA_FILE that cannot be read stops the start here.
  const mailCheck = createMailCheck(settings.mail);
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
      // Not helmet's "no-referrer": under it a browser sends "Origin: null" with the application's own form posts,
      // which the cross-site check refuses (A8, D-23). "same-origin" still sends nothing to another site.
      referrerPolicy: { policy: "same-origin" },
    }),
  );

  // Legacy has no icon; a browser's request for one gets an empty answer rather than a failure (A35).
  server.get("/favicon.ico", (_req, res) => {
    res.status(204).end();
  });

  // Legacy's .aspx addresses redirect to the same path without .aspx (A36), with the headers above.
  server.use(legacyAddresses);

  // The database and the mail relay, for a monitor (A15). Outside the attempt limits, which live inside core (A9).
  server.get("/health", healthHandler({ core, mailCheck, clock, logger }));

  // Built files. A miss falls through to React Router's not-found page; no directory redirect (A35).
  server.use("/assets", express.static(`${clientBuild}/assets`, { immutable: true, maxAge: "1y", redirect: false }));
  // The other built files (scripts, the favicon) are looked for only when the last path segment has a file
  // extension. Looking a file up uses libuv's thread pool, where argon2 hashes queue under load, so a page request
  // that went through here would wait behind every hash in flight (system design, section 11, the risk row "The
  // argon2id hash blocks Node's thread pool under load"; integration test "[A1] hashing under load …").
  const builtFiles = express.static(clientBuild, { maxAge: "1h", redirect: false });
  server.use((req, res, next) => (FILE_EXTENSION.test(req.path) ? builtFiles(req, res, next) : next()));

  // Only when the setting is exactly "true" (config.ts); otherwise /__test/… reaches the not-found page (A12).
  if (settings.testRoutesEnabled) mountTestRoutes(server, core);

  const pages = createPageHandler({
    logger,
    core,
    session: { secret: settings.sessionSecret, clock },
    publicBaseUrl: settings.publicBaseUrl,
    contactEmail: settings.contactEmail,
  });
  server.all("/{*splat}", refusingUnreadableHost(pages));

  // Last: an error any middleware above raises is logged and handed to React Router's root (A35).
  server.use(expressErrorHandler({ logger, pages }));
  return server;
}

export interface Application {
  server: Express;
  core: Core;
  /** Closes the core's database pool. */
  close(): Promise<void>;
}

/** Builds the one core instance with the clock given, and the server around it. */
export function createApplication({
  settings,
  logger,
  clock,
}: {
  settings: Settings;
  logger: Logger;
  clock: Clock;
}): Application {
  const core = openCore({ settings: { db: settings.db }, clock, logger });
  const server = createServer({ settings, logger, core, clock });
  return { server, core, close: () => closeCore(core) };
}

import cluster from "node:cluster";
if (cluster.isPrimary && process.env["WORKERS"]) cluster.fork();
if (import.meta.main) {
  refuseSecondProcess();
  const settings = readSettings();
  const logger = createLogger();
  const application = createApplication({ settings, logger, clock: systemClock });
  const listener = application.server.listen(settings.port, () => {
    logger.info({ port: settings.port, testRoutes: settings.testRoutesEnabled }, "listening");
  });
  const shutdown = (signal: NodeJS.Signals) => {
    logger.info({ signal }, "shutting down");
    listener.close(() => {
      application.close().then(
        () => process.exit(0),
        () => process.exit(1),
      );
    });
    listener.closeAllConnections();
  };
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}

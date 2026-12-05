// The server bundle's entry (vite.config.ts): React Router's request handler and its load context.
// server/index.ts imports it as "#server-build" (web/package.json "imports"), the built bundle at run time.
import { createRequestHandler } from "@react-router/express";
import type { RequestHandler } from "express";
import { RouterContextProvider, type ServerBuild } from "react-router";
import * as build from "virtual:react-router/server-build";
import { coreContext, loggerContext, nonceContext } from "../app/context.ts";
import type { Core } from "./core/index.ts";
import type { Logger } from "./logger.ts";

export interface PageServices {
  logger: Logger;
  /** The one core instance, built by server/index.ts (A33). */
  core: Core;
}

export function createPageHandler(services: PageServices): RequestHandler {
  return createRequestHandler({
    build: build as unknown as ServerBuild,
    getLoadContext(_req, res) {
      const context = new RouterContextProvider();
      context.set(nonceContext, res.locals["nonce"] as string);
      context.set(loggerContext, services.logger);
      context.set(coreContext, services.core);
      return context;
    },
  });
}

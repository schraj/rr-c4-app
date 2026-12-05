// The server bundle's entry (vite.config.ts): React Router's request handler and its load context.
// server/index.ts imports it as "#server-build" (web/package.json "imports"), the built bundle at run time.
import { createRequestHandler } from "@react-router/express";
import type { RequestHandler } from "express";
import { RouterContextProvider, type ServerBuild } from "react-router";
import * as build from "virtual:react-router/server-build";
import {
  clientAddressContext,
  contactEmailContext,
  coreContext,
  handedOffContext,
  loggerContext,
  nonceContext,
  publicBaseUrlContext,
  sessionContext,
} from "../app/context.ts";
import { currentUser, signIn, signOut, type SessionSettings } from "./auth/session.ts";
import { clientAddressOf } from "./client-address.ts";
import { isHandedOff } from "./express-errors.ts";
import type { Core } from "./core/index.ts";
import type { Logger } from "./logger.ts";

export interface PageServices {
  logger: Logger;
  /** The one core instance, built by server/index.ts (A33). */
  core: Core;
  /** The session's secret and the one clock (A8, A19). */
  session: SessionSettings;
  /** PUBLIC_BASE_URL (A5). */
  publicBaseUrl: URL;
  /** CONTACT_EMAIL, the footer's mail link (S-01.04.04). */
  contactEmail: string;
}

export function createPageHandler(services: PageServices): RequestHandler {
  return createRequestHandler({
    build: build as unknown as ServerBuild,
    async getLoadContext(req, res) {
      const context = new RouterContextProvider();
      context.set(nonceContext, res.locals["nonce"] as string);
      context.set(handedOffContext, isHandedOff(res));
      context.set(loggerContext, services.logger);
      context.set(coreContext, services.core);
      context.set(clientAddressContext, clientAddressOf({ remoteAddress: String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress) }));
      context.set(publicBaseUrlContext, services.publicBaseUrl);
      context.set(contactEmailContext, services.contactEmail);
      const current = await currentUser(req, res, services.session);
      context.set(sessionContext, {
        user: current.user,
        renewIfDue: current.renewIfDue,
        signIn: (details) => signIn(req, res, services.session, details),
        signOut: () => signOut(req, res, services.session),
      });
      return context;
    },
  });
}

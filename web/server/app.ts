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
import { clientAddressOfRequest } from "./client-address.ts";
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
  /** TRUSTED_PROXY_ADDRESSES (A9). */
  trustedProxies: readonly string[];
}

const READS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Whether a form post's Origin is the public address's host under another scheme. React Router refuses a post whose
 * Origin is not the request's own origin, unless the Origin's host is in allowedActionOrigins; that list holds the
 * public host, so that a post from the public https origin passes behind a proxy that forwards plain HTTP. A host
 * entry matches every scheme, so the scheme is checked here (A8). Only the Origin header and the configuration are
 * read, never the request's host (A6).
 */
function otherSchemeOfPublicHost(origin: string | undefined, publicBaseUrl: URL): boolean {
  if (origin === undefined || origin === "null") return false;
  try {
    const url = new URL(origin);
    return url.host === publicBaseUrl.host && url.protocol !== publicBaseUrl.protocol;
  } catch {
    // React Router refuses an Origin that is not a URL itself.
    return false;
  }
}

export function createPageHandler(services: PageServices): RequestHandler {
  const handler = createRequestHandler({
    build: { ...(build as unknown as ServerBuild), allowedActionOrigins: [services.publicBaseUrl.host] },
    async getLoadContext(req, res) {
      const context = new RouterContextProvider();
      context.set(nonceContext, res.locals["nonce"] as string);
      context.set(handedOffContext, isHandedOff(res));
      context.set(loggerContext, services.logger);
      context.set(coreContext, services.core);
      context.set(clientAddressContext, clientAddressOfRequest(req, services.trustedProxies));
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
  return (req, res, next) => {
    if (!READS.has(req.method) && otherSchemeOfPublicHost(req.headers.origin, services.publicBaseUrl)) {
      // As React Router answers a post from another origin.
      res.status(400).type("text/plain").send("Bad Request");
      return;
    }
    return handler(req, res, next);
  };
}

// Shared by server.js (production) and server-dev.js (development).
import crypto from "node:crypto";
import helmet from "helmet";

export const requestLog = [];

// Settings read per request so one process can serve each variant the spike measures.
export const mode = { favicon: process.env.SPIKE_NO_FAVICON !== "1", expressErrors: process.env.SPIKE_EXPRESS_ERRORS ?? "plain" };

export function before(server) {
  server.disable("x-powered-by");
  server.use((req, _res, next) => { if (!req.path.startsWith("/__spike")) requestLog.push(req.method + " " + req.originalUrl); next(); });
  server.get("/__spike/log", (_req, res) => res.json(requestLog));
  server.post("/__spike/log/clear", (_req, res) => { requestLog.length = 0; res.sendStatus(204); });
  server.post("/__spike/mode", express_json, (req, res) => { Object.assign(mode, req.body); res.json(mode); });
  server.use((_req, res, next) => { res.locals.nonce = crypto.randomBytes(16).toString("base64"); next(); });
  server.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", (_req, res) => `'nonce-${res.locals.nonce}'`],
          styleSrc: ["'self'"],
          imgSrc: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          objectSrc: ["'none'"],
        },
      },
    }),
  );
  server.get("/favicon.ico", (_req, res, next) => (mode.favicon ? res.sendStatus(204) : next()));
  // An Express-level failure React Router never sees.
  server.get("/__boom", () => { throw new Error("express-level failure"); });
}

function express_json(req, _res, next) {
  let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { req.body = b ? JSON.parse(b) : {}; next(); });
}

// "routed": every Express-level error is rendered by React Router's root ErrorBoundary.
export function after(server, rrHandler) {
  server.use((err, req, res, next) => {
    if (mode.expressErrors !== "routed" || res.headersSent) return next(err);
    const status = err.status ?? err.statusCode ?? 500;
    // @react-router/express builds the Request from req.originalUrl, so both are rewritten.
    req.url = req.originalUrl = `/__express-error/${status}`;
    req.method = "GET";
    rrHandler(req, res, next);
  });
}

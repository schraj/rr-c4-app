// A page request whose Host header the router cannot read is answered 400, not 500.
//
// React Router's Express adapter builds each request's URL from the Host header (new URL(`http://${host}…`)) and
// throws on a host that does not parse: an IPv6 address with a zone index ("[fe80::1%eth0]", which Node's own HTTP
// client sends to a link-local peer), a space, a "%", a port over 65535. It does so first, before the load context,
// the session or any loader or action has run, and hands the error to Express. That one error is answered 400, as
// IIS answers an invalid host name; every other error goes on as before (A11). The header itself is not read here:
// nothing in the application uses its value (A6; lint rule project/no-request-host).
import type { RequestHandler } from "express";

/** Whether an error is the adapter's failure to build this request's URL: an invalid URL ending in its own path. */
export function isUnreadableRequestUrl(error: unknown, originalUrl: string): boolean {
  if (!(error instanceof TypeError)) return false;
  const { code, input } = error as TypeError & { code?: unknown; input?: unknown };
  return code === "ERR_INVALID_URL" && typeof input === "string" && input.endsWith(originalUrl);
}

/** The page handler, with the adapter's failure to build the request's URL answered 400. */
export function refusingUnreadableHost(pages: RequestHandler): RequestHandler {
  return (req, res, next) =>
    pages(req, res, (error?: unknown) => {
      if (isUnreadableRequestUrl(error, req.originalUrl) && !res.headersSent) {
        res.status(400).type("text/plain").send("Bad Request");
        return;
      }
      next(error);
    });
}

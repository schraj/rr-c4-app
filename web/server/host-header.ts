// A request whose Host header is not a usable host is refused with 400, before anything reads it.
//
// React Router's Express adapter builds each request's URL from the Host header (new URL(`http://${host}…`)), and
// throws on a host that does not parse: an IPv6 address with a zone index ("[fe80::1%eth0]", which Node's own
// HTTP client sends to a link-local peer), a space, a "%", a port over 65535. Unrefused, that throw is a 500.
// Legacy's IIS refuses an invalid host name with 400 too. Nothing in the application uses the Host header's
// value: links and return addresses come from PUBLIC_BASE_URL (A5, A6).
import type { RequestHandler } from "express";

// A host name or a bracketed IPv6 literal, with an optional port: no userinfo, zone index, path or space, so that
// the adapter's own reading of the header (its host name, then its port) gives back this same host.
const HOST = /^(?:\[[0-9A-Fa-f:.]+\]|[A-Za-z0-9._~-]+)(?::[0-9]+)?$/;

/** Whether a Host header can be read as the adapter reads it. A request without one is left to the adapter. */
export function isUsableHost(host: string | undefined): boolean {
  return host === undefined || (HOST.test(host) && URL.canParse(`http://${host}/`));
}

export const refuseUnusableHost: RequestHandler = (req, res, next) => {
  if (isUsableHost(req.get("host"))) {
    next();
    return;
  }
  res.status(400).type("text/plain").send("Bad Request");
};

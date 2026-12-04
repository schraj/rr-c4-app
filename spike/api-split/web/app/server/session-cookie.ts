// The only module that names the sign-in cookie. It holds the API's opaque ticket;
// the web never opens it (no iron-session in this package).
export const COOKIE = "rr_session";
const ATTRS = "HttpOnly; SameSite=Lax; Path=/; Secure";
export function readTicket(request: Request): string | null {
  const header = request.headers.get("Cookie") ?? "";
  for (const part of header.split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i) === COOKIE) return decodeURIComponent(part.slice(i + 1));
  }
  return null;
}
export function setTicket(ticket: string, expiresAt: number | null, now = Date.now()): string {
  const persist = expiresAt === null ? "" : `; Max-Age=${Math.max(0, Math.floor((expiresAt - now) / 1000))}`;
  return `${COOKIE}=${encodeURIComponent(ticket)}; ${ATTRS}${persist}`;
}
export function clearTicket(): string {
  return `${COOKIE}=; ${ATTRS}; Max-Age=0`;
}

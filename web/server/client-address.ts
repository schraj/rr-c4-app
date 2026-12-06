// The only maker of a ClientAddress (A9): the socket's peer address, or, when that peer is a proxy named in
// TRUSTED_PROXY_ADDRESSES, the address that proxy appended to X-Forwarded-For. Express's req.ip and trust proxy are
// never used, and a peer not named has its forwarding headers ignored, so a client cannot choose its own limiter key.
import { isIP, type Socket } from "node:net";
import type { IncomingMessage } from "node:http";
import type { ClientAddress } from "./core/index.ts";

/** What a socket that has no peer address left (closed before the request was handled) is given. */
export const NO_PEER_ADDRESS = "unknown";

/** An IPv4 address as a dual-stack listener reports it (::ffff:a.b.c.d), unmapped; any other text unchanged. */
function unmapped(address: string): string {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  return mapped?.[1] ?? address;
}

/**
 * The client's address. The socket's peer address, as Node reports it (a link-local IPv6 peer keeps its zone index,
 * "fe80::1%eth0", which the limiter's grouping drops). It never throws: a socket with no peer address left is given
 * NO_PEER_ADDRESS, and all such clients share one group, so the attempt limits still apply to them (A9).
 *
 * When the peer is one of `trustedProxies`, the X-Forwarded-For entries are read from the right, the end the proxy
 * appended to, past any other trusted proxy; the first that is not one is the client. Entries to its left were
 * written by the client and are never read. If the header is missing or an entry read is not an IP address, the
 * peer's own address is the client: such clients share the proxy's budget rather than choose their own.
 */
export function clientAddressOf(
  socket: Pick<Socket, "remoteAddress">,
  forwardedFor?: string | string[],
  trustedProxies: readonly string[] = [],
): ClientAddress {
  const peer = socket.remoteAddress ?? NO_PEER_ADDRESS;
  const trusted = new Set(trustedProxies.map(unmapped));
  if (!trusted.has(unmapped(peer)) || forwardedFor === undefined) return peer as ClientAddress;
  const entries = (Array.isArray(forwardedFor) ? forwardedFor.join(",") : forwardedFor).split(",").map((e) => e.trim());
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const entry = unmapped(entries[i] ?? "");
    if (isIP(entry) === 0) return peer as ClientAddress;
    if (!trusted.has(entry) || i === 0) return entry as ClientAddress;
  }
  return peer as ClientAddress;
}

/** The client's address for a request: its socket's peer and its X-Forwarded-For header, as above. */
export function clientAddressOfRequest(req: IncomingMessage, trustedProxies: readonly string[]): ClientAddress {
  return clientAddressOf(req.socket, req.headers["x-forwarded-for"], trustedProxies);
}

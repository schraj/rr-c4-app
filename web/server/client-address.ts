// The only maker of a ClientAddress (A9): the socket's peer address. Express's req.ip and forwarding headers are
// never read, so a client cannot choose its own limiter key.
import type { Socket } from "node:net";
import type { ClientAddress } from "./core/index.ts";

/** What a socket that has no peer address left (closed before the request was handled) is given. */
export const NO_PEER_ADDRESS = "unknown";

/**
 * The socket's peer address, as Node reports it (a link-local IPv6 peer keeps its zone index, "fe80::1%eth0", which
 * the limiter's grouping drops). It never throws: a socket with no peer address left is given NO_PEER_ADDRESS, and
 * all such clients share one group, so the attempt limits still apply to them (A9).
 */
export function clientAddressOf(socket: Pick<Socket, "remoteAddress">): ClientAddress {
  return (socket.remoteAddress ?? NO_PEER_ADDRESS) as ClientAddress;
}

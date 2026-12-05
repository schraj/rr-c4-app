// The only maker of a ClientAddress (A9): the socket's peer address. Express's req.ip and forwarding headers are
// never read, so a client cannot choose its own limiter key.
import type { Socket } from "node:net";
import type { ClientAddress } from "./core/index.ts";

export function clientAddressOf(socket: Pick<Socket, "remoteAddress">): ClientAddress {
  const address = socket.remoteAddress;
  if (address === undefined) throw new Error("the connection has no peer address");
  return address as ClientAddress;
}

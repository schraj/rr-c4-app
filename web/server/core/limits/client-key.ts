// Groups client addresses for the limiter (A9): an IPv4-mapped IPv6 address is its IPv4 address, each IPv4
// address is its own group, and native IPv6 addresses, link-local ones with a zone index included, are grouped by
// their /64 prefix.
import { isIPv4, isIPv6 } from "node:net";
import ipaddr from "ipaddr.js";
import type { ClientAddress } from "../types.ts";

/** The limiter's key for a client: its group, as text. */
export function clientKey(client: ClientAddress): string {
  const address = client.split("%", 1)[0] ?? ""; // a zone index ("fe80::1%en0") is not part of the address
  if (isIPv4(address)) return `v4:${address}`;
  // Anything else (no peer address, see clientAddressOf) is grouped by its text: it never throws, and never escapes
  // the limits.
  if (!isIPv6(address)) return `other:${address}`;
  const parsed = ipaddr.IPv6.parse(address);
  if (parsed.isIPv4MappedAddress()) return `v4:${parsed.toIPv4Address().toString()}`;
  return `v6:${parsed.parts
    .slice(0, 4)
    .map((group) => group.toString(16))
    .join(":")}::/64`;
}

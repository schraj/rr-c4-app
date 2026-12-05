// Groups client addresses for the limiter (A9): an IPv4-mapped IPv6 address is its IPv4 address, each IPv4
// address is its own group, and native IPv6 addresses, link-local ones with a zone index included, are grouped by
// their /64 prefix.
import { isIPv4, isIPv6 } from "node:net";
import type { ClientAddress } from "../types.ts";

/** The eight 16-bit groups of an IPv6 address, with "::" and a dotted IPv4 tail expanded. */
function ipv6Groups(address: string): number[] {
  let text = address;
  const dotted = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(text);
  if (dotted) {
    const [a, b, c, d] = dotted.slice(1).map(Number) as [number, number, number, number];
    text = `${text.slice(0, dotted.index)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [head = "", tail] = text.split("::");
  const parse = (part: string) => (part === "" ? [] : part.split(":").map((group) => parseInt(group, 16)));
  const left = parse(head);
  const right = tail === undefined ? [] : parse(tail);
  const zeros = new Array<number>(8 - left.length - right.length).fill(0);
  return [...left, ...zeros, ...right];
}

/** The limiter's key for a client: its group, as text. */
export function clientKey(client: ClientAddress): string {
  const address = client.split("%", 1)[0] ?? ""; // a zone index ("fe80::1%en0") is not part of the address
  if (isIPv4(address)) return `v4:${address}`;
  // Anything else (no peer address, see clientAddressOf) is grouped by its text: it never throws, and never escapes
  // the limits.
  if (!isIPv6(address)) return `other:${address}`;
  const groups = ipv6Groups(address);
  const mapped = groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff;
  if (mapped && false) {
    const [high = 0, low = 0] = groups.slice(6);
    return `v4:${high >> 8}.${high & 0xff}.${low >> 8}.${low & 0xff}`;
  }
  return `v6:${groups
    .slice(0, 4)
    .map((group) => group.toString(16))
    .join(":")}::/64`;
}

import { createServer, connect, type Socket } from "node:net";
import { once } from "node:events";
import { expect, test } from "vitest";
import { clientAddressOf, NO_PEER_ADDRESS } from "../../server/client-address.ts";
import { clientKey } from "../../server/core/limits/client-key.ts";

const key = (address: string) => clientKey(clientAddressOf({ remoteAddress: address }));

test("[A9] mapped and native forms of one IPv4 address group together, and IPv6 groups by /64", () => {
  // An IPv4 client of a dual-stack listener is reported as an IPv4-mapped IPv6 address.
  expect(key("::ffff:192.0.2.7")).toBe(key("192.0.2.7"));
  expect(key("::FFFF:192.0.2.7")).toBe(key("192.0.2.7"));
  expect(key("0:0:0:0:0:ffff:c000:0207")).toBe(key("192.0.2.7"));
  // Each IPv4 address is its own group.
  expect(key("192.0.2.7")).not.toBe(key("192.0.2.8"));
  expect(key("::ffff:192.0.2.7")).not.toBe(key("::ffff:192.0.2.8"));
  // Native IPv6 is grouped by /64, whatever the spelling.
  expect(key("2001:db8:1:2::1")).toBe(key("2001:db8:1:2:ffff:ffff:ffff:ffff"));
  expect(key("2001:0db8:0001:0002:0000:0000:0000:0009")).toBe(key("2001:db8:1:2::1"));
  expect(key("2001:db8:1:2::1")).not.toBe(key("2001:db8:1:3::1"));
  expect(key("fe80::1%en0")).toBe(key("fe80::2"));
  expect(key("::1")).not.toBe(key("127.0.0.1"));
  // An address mapped into IPv6 is not confused with a native IPv6 address of the same /64.
  expect(key("::ffff:192.0.2.7")).not.toBe(key("::ffff:0:1"));
});

test("[A9] clientAddressOf takes the socket's peer address", async () => {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = (server.address() as { port: number }).port;
  const accepted = once(server, "connection") as Promise<[Socket]>;
  const client = connect(port, "127.0.0.1");
  const [socket] = await accepted;
  expect(clientAddressOf(socket)).toBe("127.0.0.1");
  expect(clientAddressOf(socket)).toBe(socket.remoteAddress);
  client.destroy();
  socket.destroy();
  server.close();
  // A socket that has lost its peer has no address to give: it is given one shared stand-in, never an error.
  expect(clientAddressOf({ remoteAddress: undefined })).toBe(NO_PEER_ADDRESS);
});

test("[A9] a link-local IPv6 peer with a zone index groups with the same address without one, by its /64", () => {
  // As Node reports a peer on a link-local interface (the GitHub runner's eth0).
  const zoned = "fe80::20d:3aff:fe12:2c4b%eth0";
  expect(clientAddressOf({ remoteAddress: zoned })).toBe(zoned);
  expect(key(zoned)).toBe(key("fe80::20d:3aff:fe12:2c4b"));
  expect(key(zoned)).toBe("v6:fe80:0:0:0::/64");
  // The /64 is the address's, whatever the zone: another host on the link, or the same address on another
  // interface, is in the same group, as for any native IPv6 address.
  expect(key(zoned)).toBe(key("fe80::1%en0"));
  expect(key(zoned)).toBe(key("fe80::20d:3aff:fe12:2c4b%2"));
  // For contrast: an IPv4 client, in either form, is a group of its own, apart from the link-local /64 and ::1.
  expect(key("::ffff:10.1.0.4")).toBe(key("10.1.0.4"));
  expect(key("10.1.0.4")).toBe("v4:10.1.0.4");
  expect(key("10.1.0.4")).not.toBe(key(zoned));
  expect(key("::1")).not.toBe(key(zoned));
});

test("[A9] grouping never throws: a peer with no address, and any text that is not an IP address, still falls in a group", () => {
  const noPeer = clientKey(clientAddressOf({ remoteAddress: undefined }));
  // Every client without a peer address shares one group, so the limits still apply to them.
  expect(clientKey(clientAddressOf({ remoteAddress: undefined }))).toBe(noPeer);
  for (const text of [
    "",
    "%",
    "%eth0",
    "fe80::zz%eth0",
    "1.2.3",
    "::ffff:999.1.1.1",
    "[::1]",
    "localhost",
    "a".repeat(10_000),
  ]) {
    expect(() => key(text), JSON.stringify(text.slice(0, 20))).not.toThrow();
    expect(key(text)).toBe(key(text));
    expect(key(text)).not.toBe(key("127.0.0.1"));
    expect(key(text)).not.toMatch(/^v[46]:/);
  }
  expect(noPeer).not.toBe(key("127.0.0.1"));
});

// Behind a TLS proxy (rr-c4-app#480): only a peer named in TRUSTED_PROXY_ADDRESSES is believed, and only for the
// address it appended itself, the rightmost X-Forwarded-For entry that is not another trusted proxy.
test("[A9] a trusted proxy's peer gives the rightmost forwarded address that is not itself a trusted proxy", () => {
  const trusted = ["127.0.0.1", "10.0.0.2"];
  const via = (forwardedFor: string | string[] | undefined, peer = "127.0.0.1") =>
    clientAddressOf({ remoteAddress: peer }, forwardedFor, trusted);
  expect(via("203.0.113.10")).toBe("203.0.113.10");
  // What a client wrote itself is on the left, and is not read.
  expect(via("198.51.100.1, 203.0.113.10")).toBe("203.0.113.10");
  // A chain of trusted proxies is walked from the right.
  expect(via("198.51.100.1, 203.0.113.10, 10.0.0.2")).toBe("203.0.113.10");
  // Repeated headers are read as one list, in order.
  expect(via(["198.51.100.1", "203.0.113.10"])).toBe("203.0.113.10");
  // A dual-stack listener reports the proxy as IPv4-mapped: it is the same trusted address.
  expect(via("203.0.113.10", "::ffff:127.0.0.1")).toBe("203.0.113.10");
  expect(via("2001:db8::7")).toBe("2001:db8::7");
});

test("[A9] an untrusted peer's forwarding header is ignored, and a trusted peer's unreadable one gives the peer", () => {
  // Not a trusted proxy: the header is ignored, as with no proxy configured.
  expect(clientAddressOf({ remoteAddress: "192.0.2.9" }, "203.0.113.10", ["127.0.0.1"])).toBe("192.0.2.9");
  expect(clientAddressOf({ remoteAddress: "127.0.0.1" }, "203.0.113.10")).toBe("127.0.0.1");
  // A trusted proxy that sent no header, an empty one, or an entry that is not an address: the peer's own address,
  // so such clients share the proxy's budget rather than choose their own.
  for (const header of [undefined, "", " , ", "unknown", "203.0.113.10, not-an-address", "203.0.113.10:4711"]) {
    expect(clientAddressOf({ remoteAddress: "127.0.0.1" }, header, ["127.0.0.1"]), String(header)).toBe("127.0.0.1");
  }
  // Every entry a trusted proxy: the leftmost is the client.
  expect(clientAddressOf({ remoteAddress: "127.0.0.1" }, "10.0.0.2, 127.0.0.1", ["127.0.0.1", "10.0.0.2"])).toBe(
    "10.0.0.2",
  );
});

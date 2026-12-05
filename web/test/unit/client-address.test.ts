import { createServer, connect, type Socket } from "node:net";
import { once } from "node:events";
import { expect, test } from "vitest";
import { clientAddressOf } from "../../server/client-address.ts";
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
  // A socket that has lost its peer has no address to give.
  expect(() => clientAddressOf({ remoteAddress: undefined })).toThrow();
});

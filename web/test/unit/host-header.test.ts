// The Host header a request may carry (host-header.ts): a host the router's adapter can read, or none.
import { expect, test } from "vitest";
import { isUsableHost } from "../../server/host-header.ts";

test("[A6] a Host header is usable only as a host name or a bracketed IPv6 address, with an optional port", () => {
  for (const host of [
    undefined,
    "localhost",
    "localhost:3000",
    "recruitments.example.edu",
    "127.0.0.1:3000",
    "[::1]:3000",
    "[fe80::20d:3aff:fe12:2c4b]:3000",
    "[::ffff:10.1.0.4]",
    "EVIL.example:65535",
  ]) {
    expect(isUsableHost(host), String(host)).toBe(true);
  }
  for (const host of [
    "",
    " ",
    "[fe80::20d:3aff:fe12:2c4b%eth0]:3000", // the zone index Node's client sends to a link-local peer
    "[fe80::1%25eth0]",
    "a%b",
    "bad host",
    "x:65536",
    "x:99999",
    "y:99999@x", // userinfo: the adapter would read "y" and the port 99999
    "user@x",
    "[1:2]",
    "[::1",
    "999.1.1.1",
    ":3000",
    "x/y",
    "x?y",
    "x#y",
    "x\\y",
  ]) {
    expect(isUsableHost(host), JSON.stringify(host)).toBe(false);
  }
});

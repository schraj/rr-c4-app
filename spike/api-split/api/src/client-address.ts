import { isIP } from "node:net";
// Groups a client address the way A9 keys it: IPv4 as is (v4-mapped IPv6 unwrapped), IPv6 by /64.
export function clientGroup(address: string): string | null {
  let a = address.trim();
  if (a.toLowerCase().startsWith("::ffff:") && isIP(a.slice(7)) === 4) a = a.slice(7);
  const v = isIP(a);
  if (v === 4) return a;
  if (v !== 6) return null;
  const [head, tail = ""] = a.toLowerCase().split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const full = a.includes("::") ? [...h, ...Array(8 - h.length - t.length).fill("0"), ...t] : h;
  return full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}

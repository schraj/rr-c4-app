import { spawn } from "node:child_process";
import net from "node:net";
import os from "node:os";
import { afterAll, describe, expect, it } from "vitest";
import { KEY, SECRET } from "./helpers.js";

const PORT = 3291;
let pid: number | undefined;
afterAll(() => { if (pid) process.kill(pid); }); // the PID recorded at spawn, nothing else

const connect = (host: string) => new Promise<string>((resolve) => {
  const s = net.connect({ host, port: PORT }, () => { s.destroy(); resolve("connected"); });
  s.setTimeout(2000, () => { s.destroy(); resolve("timeout"); });
  s.on("error", (e: NodeJS.ErrnoException) => resolve(e.code ?? "error"));
});

describe("listen address", () => {
  it("[A29] the built API listens on 127.0.0.1 only by default", async () => {
    const child = spawn(process.execPath, ["dist/src/server.js"], {
      env: { ...process.env, API_CLIENT_KEY: KEY, TICKET_SECRET: SECRET, API_PORT: String(PORT), API_HOST: "" },
      stdio: ["ignore", "pipe", "inherit"],
    });
    pid = child.pid;
    const line = await new Promise<string>((res) => child.stdout!.once("data", (d) => res(String(d))));
    expect(line).toContain(`api listening 127.0.0.1:${PORT}`);
    expect(await connect("127.0.0.1")).toBe("connected");
    expect(await connect("::1")).toBe("ECONNREFUSED");
    const external = Object.entries(os.networkInterfaces()).flatMap(([name, list]) =>
      (list ?? []).filter((i) => !i.internal).map((i) => (i.address.startsWith("fe80:") ? `${i.address}%${name}` : i.address)));
    console.log("non-loopback addresses tried:", external);
    expect(external.length).toBeGreaterThan(0);
    for (const a of external) expect(await connect(a), a).not.toBe("connected");
  });
});

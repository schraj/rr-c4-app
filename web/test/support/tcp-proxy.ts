// A TCP proxy in front of the test database, so a test can make the database refuse, stall or answer slowly
// without touching the container: "forward" passes bytes on (after `delayMs`, if set), "stall" accepts and passes
// nothing, "refuse" drops every connection at once. Close it in the test's own teardown.
import { connect, createServer, type Socket } from "node:net";
import { once } from "node:events";

export type ProxyMode = "forward" | "stall" | "refuse";

export interface TcpProxy {
  readonly port: number;
  mode: ProxyMode;
  /** Each chunk, in either direction, is passed on this many milliseconds late. */
  delayMs: number;
  /** Sets the mode; "refuse" also drops the connections already open. */
  setMode(mode: ProxyMode): void;
  close(): Promise<void>;
}

export async function startTcpProxy(target: { host: string; port: number }): Promise<TcpProxy> {
  const sockets = new Set<Socket>();
  const track = (socket: Socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("error", () => socket.destroy());
  };
  const server = createServer((client) => {
    track(client);
    if (proxy.mode === "refuse") {
      client.destroy();
      return;
    }
    const upstream = connect(target.port, target.host);
    track(upstream);
    const pipe = (from: Socket, to: Socket) => {
      from.on("data", (chunk) => {
        if (proxy.mode !== "forward") return; // stalled: nothing gets through
        if (proxy.delayMs > 0) setTimeout(() => to.write(chunk), proxy.delayMs);
        else to.write(chunk);
      });
      from.on("close", () => to.destroy());
    };
    pipe(client, upstream);
    pipe(upstream, client);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const proxy: TcpProxy = {
    port: (server.address() as { port: number }).port,
    mode: "forward",
    delayMs: 0,
    setMode(mode) {
      proxy.mode = mode;
      if (mode === "refuse") for (const socket of sockets) socket.destroy();
    },
    async close() {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
  return proxy;
}

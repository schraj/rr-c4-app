// A TCP proxy in front of the test database or a test mail relay, so a test can make it refuse, stall or answer slowly
// without touching the container: "forward" passes bytes on (after `delayMs`, if set), "stall" accepts and passes
// nothing, "refuse" drops every connection at once; `stallAfter(n)` passes n more chunks from clients and then
// stalls. It counts the connections it accepted, and those still open.
// Close it in the test's own teardown.
import { connect, createServer, type Socket } from "node:net";
import { once } from "node:events";

export type ProxyMode = "forward" | "stall" | "refuse";

export interface TcpProxy {
  readonly port: number;
  mode: ProxyMode;
  /** Each chunk, in either direction, is passed on this many milliseconds late. */
  delayMs: number;
  /** Connections accepted from clients since the proxy started, refused ones included. */
  readonly accepted: number;
  /** Connections from clients still open. */
  readonly open: number;
  /**
   * Passes on `chunks` more chunks from clients (and everything the server sends meanwhile), then stalls from the
   * next one: so a request can stall after the pool's own check of the connection has gone through.
   */
  stallAfter(chunks: number): void;
  /** Sets the mode; "refuse" also drops the connections already open. */
  setMode(mode: ProxyMode): void;
  close(): Promise<void>;
}

export async function startTcpProxy(target: { host: string; port: number }): Promise<TcpProxy> {
  const sockets = new Set<Socket>();
  const clients = new Set<Socket>();
  let accepted = 0;
  // Chunks from clients still to pass before stalling, when stallAfter was called.
  let passBeforeStall: number | undefined;
  const track = (socket: Socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("error", () => socket.destroy());
  };
  const server = createServer((client) => {
    accepted += 1;
    clients.add(client);
    client.on("close", () => clients.delete(client));
    track(client);
    if (proxy.mode === "refuse") {
      client.destroy();
      return;
    }
    const upstream = connect(target.port, target.host);
    track(upstream);
    const pipe = (from: Socket, to: Socket) => {
      from.on("data", (chunk) => {
        if (from === client && passBeforeStall !== undefined) {
          if (passBeforeStall === 0) {
            passBeforeStall = undefined;
            proxy.mode = "stall";
          } else passBeforeStall -= 1;
        }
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
    get accepted() {
      return accepted;
    },
    get open() {
      return clients.size;
    },
    stallAfter(chunks) {
      passBeforeStall = chunks;
    },
    setMode(mode) {
      passBeforeStall = undefined;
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

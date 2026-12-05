// A stand-in for the new application's test routes, for the tests of the parity suite's setup (e2e/drivers/new.ts,
// e2e/fixtures.ts): it records each request in order and answers with the status set for its path.
import { createServer, type IncomingMessage } from "node:http";
import { once } from "node:events";
import type { AddressInfo } from "node:net";

export interface StubRequest {
  method: string;
  path: string;
  contentType: string | undefined;
  body: string;
}

export interface StubTarget {
  readonly url: string;
  readonly requests: StubRequest[];
  /** The status each path answers with; 404 for a path not set. */
  statuses: Map<string, { status: number; body?: string }>;
  close(): Promise<void>;
}

async function bodyOf(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

export async function startStubTarget(): Promise<StubTarget> {
  const requests: StubRequest[] = [];
  const statuses = new Map<string, { status: number; body?: string }>();
  const server = createServer((req, res) => {
    void bodyOf(req).then((body) => {
      const path = req.url ?? "";
      requests.push({ method: req.method ?? "", path, contentType: req.headers["content-type"], body });
      const answer = statuses.get(path) ?? { status: 404, body: "not found" };
      res.writeHead(answer.status, { "Content-Type": "text/plain" });
      res.end(answer.body ?? "");
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    statuses,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

// One Node process (A13): server/index.ts, started as a cluster worker, refuses to start. The primary is a small
// script of the test's own that forks the real entry point of the production build.
import { execFile } from "node:child_process";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { expect, test } from "vitest";

const run = promisify(execFile);
const webDir = fileURLToPath(new URL("../..", import.meta.url));

// Forks server/index.ts once; reports how the worker ended, what it wrote, and whether it began listening. A
// worker still running after 15 s is stopped by the primary (its own child) and reported as such.
const PRIMARY = `
import cluster from "node:cluster";
// The primary runs from -e, which a worker must not inherit.
cluster.setupPrimary({ exec: "server/index.ts", execArgv: [], silent: true });
const worker = cluster.fork();
let output = "";
worker.process.stdout.on("data", (chunk) => (output += chunk));
worker.process.stderr.on("data", (chunk) => (output += chunk));
let listening = false;
cluster.on("listening", () => (listening = true));
const timer = setTimeout(() => worker.process.kill("SIGKILL"), 15000);
worker.on("exit", (code, signal) => {
  clearTimeout(timer);
  console.log(JSON.stringify({ code, signal, listening, output }));
});
`;

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as { port: number };
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return port;
}

test("[A13] the application refuses to start as a cluster worker", async () => {
  // Every setting valid, so that only the refusal can stop the start.
  const env = { ...process.env, PORT: String(await freePort()) };
  const { stdout } = await run(process.execPath, ["--input-type=module", "-e", PRIMARY], {
    cwd: webDir,
    env,
    timeout: 30_000,
  });
  const result = JSON.parse(stdout.trim().split("\n").at(-1) ?? "{}") as {
    code: number | null;
    signal: string | null;
    listening: boolean;
    output: string;
  };
  expect(result.listening, result.output).toBe(false);
  expect(result.signal, result.output).toBeNull();
  expect(result.code, result.output).not.toBe(0);
  expect(result.output).toContain("refuses to start as a cluster worker");
});

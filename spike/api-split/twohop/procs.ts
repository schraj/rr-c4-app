// Starts the production builds of api/ and web/ and records their PIDs; stops them only by those PIDs.
import { spawn, type ChildProcess } from "node:child_process";
import http from "node:http";
import { fileURLToPath } from "node:url";

export const KEY = "k".repeat(40);
export const API_PORT = 3202;
export const WEB_PORT = 3102;
const root = fileURLToPath(new URL("..", import.meta.url));

export type Proc = { name: string; pid: number; child: ChildProcess; exited: Promise<void> };

async function start(name: string, cwd: string, args: string[], env: Record<string, string>, ready: RegExp): Promise<Proc> {
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  const exited = new Promise<void>((r) => child.once("exit", () => r()));
  let out = "";
  await new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${name} did not start: ${out}`)), 15_000);
    const on = (d: Buffer) => { out += d; if (ready.test(out)) { clearTimeout(t); resolve(); } };
    child.stdout!.on("data", on);
    child.stderr!.on("data", (d) => { out += d; });
  });
  console.log(`[procs] started ${name} pid ${child.pid}`);
  return { name, pid: child.pid!, child, exited };
}

export const startApi = () =>
  start("api", `${root}api`, ["dist/src/server.js"], { API_CLIENT_KEY: KEY, TICKET_SECRET: "s".repeat(40), API_PORT: String(API_PORT), TEST_ROUTES_ENABLED: "true" }, /api listening/);

export const startWeb = (extra: Record<string, string> = {}) =>
  start("web", `${root}web`, ["server.js"], {
    PORT: String(WEB_PORT), WEB_HOSTS: "127.0.0.1,::1", API_URL: `http://127.0.0.1:${API_PORT}`, API_CLIENT_KEY: KEY, NODE_ENV: "production", ...extra,
  }, /web listening ::1/);

export async function stop(p: Proc | undefined) {
  if (!p || p.child.exitCode !== null || p.child.signalCode !== null) return;
  process.kill(p.pid, "SIGTERM"); // by the recorded PID only
  await p.exited;
  console.log(`[procs] stopped ${p.name} pid ${p.pid}`);
}

export type Res = { status: number; headers: http.IncomingHttpHeaders; body: string; ms: number };

/** One HTTP request from a chosen local address (127.0.0.1 or ::1), so the web sees two distinct visitors. */
export function call(opts: { from: "127.0.0.1" | "::1"; port?: number; method?: string; path: string; headers?: Record<string, string>; form?: Record<string, string>; json?: unknown }): Promise<Res> {
  const body = opts.form ? new URLSearchParams(opts.form).toString() : opts.json !== undefined ? JSON.stringify(opts.json) : undefined;
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.form) headers["content-type"] = "application/x-www-form-urlencoded";
  if (opts.json !== undefined) headers["content-type"] = "application/json";
  const t0 = performance.now();
  return new Promise((resolve, reject) => {
    const req = http.request({ host: opts.from, localAddress: opts.from, port: opts.port ?? WEB_PORT, method: opts.method ?? "GET", path: opts.path, headers, agent: false }, (res) => {
      let b = "";
      res.setEncoding("utf8");
      res.on("data", (c) => (b += c));
      res.on("end", () => resolve({ status: res.statusCode!, headers: res.headers, body: b, ms: performance.now() - t0 }));
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

export const api = (path: string, init: { method?: string; headers?: Record<string, string>; json?: unknown } = {}) =>
  call({ from: "127.0.0.1", port: API_PORT, path, method: init.method, headers: { "x-api-key": KEY, ...(init.headers ?? {}) }, json: init.json });

export const signInForm = (UserName: string, Password: string, remember = false) =>
  ({ UserName, Password, ...(remember ? { RememberMe: "on" } : {}) });

export const FAILURE = "Your login attempt was not successful. Please try again.";
export const LIMITED = "Too many attempts. Please try again later.";
export const cookieOf = (r: Res) => (r.headers["set-cookie"] ?? []).find((c) => c.startsWith("rr_session="));
export const ticketOf = (r: Res) => cookieOf(r)?.split(";")[0].slice("rr_session=".length);
export const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

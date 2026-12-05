// /health over the database and the mail relay (A15, QR-11), on the production server. Each test runs on one
// process whose clock the test moves; the 15 s cache and the one-minute back-off read that clock, while the 4.5 s
// deadlines run on real timers. The database and the relay are made to refuse or stall through TCP proxies, in a
// database of this file's own; no container is stopped or paused.
import type { Server } from "node:http";
import request from "supertest";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import type { Settings } from "../../server/config.ts";
import type { Clock } from "../../server/core/index.ts";
import { startTestApp } from "../support/app.ts";
import { timed } from "../support/core.ts";
import { insertBeforePages, raising } from "../support/express-stack.ts";
import { createScratchDatabase, testDatabaseSettings } from "../support/db.ts";
import {
  caFiles,
  credentials,
  mailSettings,
  makeCertificate,
  startRelay,
  startStallingRelay,
  type Certificate,
  type Relay,
  type RelayKind,
} from "../support/relay.ts";
import { startTcpProxy, type TcpProxy } from "../support/tcp-proxy.ts";

const HEALTH_BOUND_MS = 5000;

let scratch: Awaited<ReturnType<typeof createScratchDatabase>>;
let certificate: Certificate;
let files: ReturnType<typeof caFiles>;
let caFile: string;
const teardown: (() => Promise<void>)[] = [];

beforeAll(async () => {
  scratch = await createScratchDatabase("rr_c4_health");
  certificate = await makeCertificate();
  files = caFiles();
  caFile = files.write("relay.pem", certificate);
});
afterAll(async () => {
  files.remove();
  await scratch.drop();
});
afterEach(async () => {
  for (const step of teardown.splice(0).reverse()) await step();
});

/** A clock that moves only when the test moves it. */
function manualClock() {
  let now = Date.UTC(2026, 11, 5, 12);
  const clock: Clock = { now: () => new Date(now), elapsed: () => now };
  return { clock, advance: (ms: number) => (now += ms) };
}

const database = () => testDatabaseSettings(scratch.name);

async function databaseProxy(): Promise<TcpProxy> {
  const settings = database();
  const proxy = await startTcpProxy({ host: settings.host, port: settings.port });
  teardown.push(() => proxy.close());
  return proxy;
}

async function relay(kind: RelayKind, login = credentials()): Promise<Relay & { login: typeof login }> {
  const started = await startRelay(kind, certificate, login);
  teardown.push(async () => {
    expect(started.record.messages).toBe(0);
    await started.close();
  });
  return { ...started, login };
}

async function relayProxy(port: number): Promise<TcpProxy> {
  const proxy = await startTcpProxy({ host: "127.0.0.1", port });
  teardown.push(() => proxy.close());
  return proxy;
}

/** The production server, listening on a port of its own; `poll` asks it for /health. */
function startApp(overrides: Partial<Settings>, clock?: Clock) {
  const started = startTestApp(overrides, clock);
  const listener: Server = started.app.listen(0, "127.0.0.1");
  teardown.push(async () => {
    await new Promise<void>((resolve) => listener.close(() => resolve()));
    await started.close();
  });
  return { ...started, poll: () => request(listener).get("/health") };
}

const unhealthy = (...failing: string[]) => ({ status: "unhealthy", failing });

test("[A15] [QR-11] health is healthy with both", async () => {
  const mail = await relay("normal");
  const app = startApp({ db: database(), mail: mailSettings({ port: mail.port, ...mail.login, caFile }) });
  const answer = await app.poll();
  expect(answer.status).toBe(200);
  expect(answer.body).toEqual({ status: "healthy" });
  expect(answer.headers["content-type"]).toMatch(/^application\/json/);
  expect(answer.headers["cache-control"]).toBe("no-store");
  // The check used the A14 connection: TLS, then AUTH as the configured user.
  expect(mail.record.secured).toBe(1);
  expect(mail.record.auths).toEqual([{ user: mail.login.user, secure: true }]);
});

test("[A15] [QR-11] health is unhealthy without database, and healthy again on the next call after it returns", async () => {
  const mail = await relay("normal");
  const proxy = await databaseProxy();
  proxy.setMode("refuse");
  const settings = database();
  // The application starts while the database cannot be reached.
  const app = startApp({
    db: { ...settings, host: "127.0.0.1", port: proxy.port },
    mail: mailSettings({ port: mail.port, ...mail.login, caFile }),
  });
  const down = await app.poll();
  expect(down.status).toBe(503);
  expect(down.body).toEqual(unhealthy("database"));
  expect(down.headers["cache-control"]).toBe("no-store");
  for (const value of [settings.host, String(proxy.port), settings.user, settings.database, "127.0.0.1"]) {
    expect(down.text).not.toContain(value);
  }
  // The database is checked on every call: the first poll after it answers again is healthy, on the same process.
  proxy.setMode("forward");
  const back = await app.poll();
  expect(back.status).toBe(200);
  expect(back.body).toEqual({ status: "healthy" });
});

test("[A15] [QR-11] health is unhealthy without mail relay, and healthy again within a minute after it returns", async () => {
  const mail = await relay("normal");
  const proxy = await relayProxy(mail.port);
  proxy.setMode("refuse");
  const { clock, advance } = manualClock();
  // The application starts while the relay cannot be reached.
  const app = startApp({ db: database(), mail: mailSettings({ port: proxy.port, ...mail.login, caFile }) }, clock);
  const expectPoll = async (status: number, attempts: number) => {
    const answer = await app.poll();
    expect(answer.status).toBe(status);
    expect(answer.body).toEqual(status === 200 ? { status: "healthy" } : unhealthy("mail"));
    expect(proxy.accepted).toBe(attempts);
  };

  await expectPoll(503, 1);
  // While it fails, no new attempt within a minute of the last one, even once the relay is back.
  advance(30_000);
  await expectPoll(503, 1);
  proxy.setMode("forward");
  advance(29_999);
  await expectPoll(503, 1);
  // A minute after the failure, with the relay back: healthy.
  advance(1);
  await expectPoll(200, 2);
  // A success is reused for 15 s: no new connection...
  advance(14_999);
  await expectPoll(200, 2);
  // ...and the first poll after them, with the relay gone, is unhealthy.
  proxy.setMode("refuse");
  advance(1);
  await expectPoll(503, 3);

  // One log line per change of state, with the error code and nothing else about the relay.
  const lines = app.records.filter((r) => typeof r["msg"] === "string" && (r["msg"] as string).startsWith("health:"));
  expect(lines.map((r) => [r["level"], r["dependency"], r["msg"]])).toEqual([
    [40, "mail", "health: dependency failing"],
    [30, "mail", "health: dependency answers again"],
    [40, "mail", "health: dependency failing"],
  ]);
  for (const line of [lines[0], lines[2]]) expect(line?.["code"]).toMatch(/^[A-Z_]+$/);
  // Neither a body nor any log record carries the credentials, the relay's address, or an error text.
  const secrets = [mail.login.password, mail.login.user, "127.0.0.1", "localhost"];
  const ports = [mail.port, proxy.port];
  for (const record of app.records) {
    for (const value of Object.values(record)) {
      if (typeof value === "number") expect(ports).not.toContain(value);
      if (typeof value === "string") {
        for (const secret of [...secrets, ...ports.map(String)]) expect(value).not.toContain(secret);
      }
    }
    expect(Object.keys(record)).not.toContain("err");
  }
});

test("[A15] a relay that greets and then stalls gives 503 by the 5 s bound", async () => {
  const stalling = await startStallingRelay();
  teardown.push(() => stalling.close());
  const login = credentials();
  const app = startApp({ db: database(), mail: mailSettings({ port: stalling.port, ...login, caFile }) });
  const { result: answer, ms } = await timed(() => app.poll());
  expect(answer.status).toBe(503);
  expect(answer.body).toEqual(unhealthy("mail"));
  expect(ms).toBeLessThan(HEALTH_BOUND_MS);
  // The check closed its socket: the relay sees the connection end, without waiting for any timeout of its own.
  expect(stalling.connections).toBe(1);
  await expect.poll(() => stalling.closes, { timeout: 500 }).toBe(1);
});

test("[A15] a database that stalls during SELECT 1 gives 503 by the 5 s bound, releases the connection, and the next poll after it returns is 200", async () => {
  const mail = await relay("normal");
  const proxy = await databaseProxy();
  const settings = database();
  const app = startApp({
    db: { ...settings, host: "127.0.0.1", port: proxy.port },
    mail: mailSettings({ port: mail.port, ...mail.login, caFile }),
  });
  expect((await app.poll()).status).toBe(200);
  const pooled = proxy.open;
  expect(pooled).toBeGreaterThan(0);

  // The pool checks an idle connection with a query of its own before handing it on; that one goes through, and
  // the health check's SELECT 1 is the one that stalls.
  proxy.stallAfter(1);
  const { result: answer, ms } = await timed(() => app.poll());
  expect(proxy.mode).toBe("stall");
  expect(answer.status).toBe(503);
  expect(answer.body).toEqual(unhealthy("database"));
  // It answered at its own deadline, not at the pool's acquire timeout (2 s).
  expect(ms).toBeGreaterThan(4000);
  expect(ms).toBeLessThan(HEALTH_BOUND_MS);
  // The stalled connection is destroyed at the deadline, not returned to the pool or left to the driver's own
  // cancel timeout (1 s after its request timeout).
  await expect.poll(() => proxy.open, { timeout: 250 }).toBe(pooled - 1);

  proxy.setMode("forward");
  expect((await app.poll()).status).toBe(200);
});

test("[A15] 50 parallel polls with the relay down make one mail attempt", async () => {
  const mail = await relay("wrong-password");
  const proxy = await relayProxy(mail.port);
  proxy.setMode("refuse");
  const { clock, advance } = manualClock();
  const app = startApp({ db: database(), mail: mailSettings({ port: proxy.port, ...mail.login, caFile }) }, clock);
  const fifty = async () => {
    const answers = await Promise.all(Array.from({ length: 50 }, () => app.poll()));
    // All unhealthy, none refused by an attempt limit.
    expect(answers.map((a) => a.status)).toEqual(Array(50).fill(503));
    for (const answer of answers) expect(answer.body).toEqual(unhealthy("mail"));
  };

  // The relay down: one connection attempt for 50 polls.
  await fifty();
  expect(proxy.accepted).toBe(1);

  // The relay up but refusing the credentials: one login for 50 polls, and none more within the minute.
  proxy.setMode("forward");
  advance(60_000);
  await fifty();
  expect(proxy.accepted).toBe(2);
  expect(mail.record.auths).toHaveLength(1);
  advance(59_999);
  expect((await app.poll()).status).toBe(503);
  expect(mail.record.auths).toHaveLength(1);
  advance(1);
  expect((await app.poll()).status).toBe(503);
  expect(mail.record.auths).toHaveLength(2);
});

test("[A10] [QR-18] /health's answers, 200 and 503, carry the security headers", async () => {
  const mail = await relay("normal");
  const proxy = await databaseProxy();
  const settings = database();
  const app = startApp({
    db: { ...settings, host: "127.0.0.1", port: proxy.port },
    mail: mailSettings({ port: mail.port, ...mail.login, caFile }),
  });
  const healthy = await app.poll();
  proxy.setMode("refuse");
  const failing = await app.poll();
  expect([healthy.status, failing.status]).toEqual([200, 503]);
  for (const answer of [healthy, failing]) {
    const csp = (answer.headers["content-security-policy"] as string).split(";").map((d) => d.trim());
    expect(csp).toEqual([
      "default-src 'self'",
      expect.stringMatching(/^script-src 'self' 'nonce-[A-Za-z0-9+/=]+'$/),
      "style-src 'self'",
      "img-src 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "object-src 'none'",
    ]);
    expect(answer.headers["x-frame-options"]).toBe("DENY");
    expect(answer.headers["x-content-type-options"]).toBe("nosniff");
  }
});

test("[A15] /health is answered before the static files and the pages, and an error raised in Express still reaches the one error handler", async () => {
  const mail = await relay("normal");
  const app = startApp({ db: database(), mail: mailSettings({ port: mail.port, ...mail.login, caFile }) });
  // The order of the production stack: /health, then the static files, then the pages, then the error handler last.
  const stack = (
    app.app.router as unknown as { stack: { route?: { path: string }; name: string; handle: { length: number } }[] }
  ).stack;
  const health = stack.findIndex((layer) => layer.route?.path === "/health");
  const statics = stack.flatMap((layer, index) => (layer.name === "serveStatic" ? [index] : []));
  const pages = stack.findIndex((layer) => layer.route?.path === "/{*splat}");
  expect(health).toBeGreaterThan(-1);
  expect(statics.length).toBeGreaterThan(0);
  expect(statics.every((index) => health < index && index < pages)).toBe(true);
  expect(stack.at(-1)?.handle.length).toBe(4);

  // An error raised in Express on every request after /health: /health still answers, and a page's request goes to
  // the one error handler, which draws the error page.
  insertBeforePages(
    app.app,
    raising(() => new Error("rr-c4-wi7 raised in Express")),
  );
  const answer = await app.poll();
  expect([answer.status, answer.body]).toEqual([200, { status: "healthy" }]);
  const page = await request(app.app).get("/login").redirects(0);
  expect(page.status).toBe(500);
  expect(page.text).toContain("Unknown Error");
  const logged = app.records.filter((r) => JSON.stringify(r).includes("rr-c4-wi7 raised in Express"));
  expect(logged).toHaveLength(1);
});
